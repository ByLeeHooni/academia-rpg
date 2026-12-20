use anyhow::{Result, ensure};
use base64::{Engine, engine::general_purpose::STANDARD};
use s3::{Bucket, Region, creds::Credentials};
use serde_json::Value;
use std::{env, path::PathBuf};

pub enum Storage {
    Local(PathBuf),
    Worker(reqwest::Client, String),
    Cloud(Box<Bucket>),
}
impl Storage {
    pub fn open() -> Result<Self> {
        if let Ok(dir) = env::var("LOCAL_SPRITES") {
            let root = PathBuf::from(dir);
            std::fs::create_dir_all(&root)?;
            ensure!(
                !root
                    .canonicalize()?
                    .starts_with(std::fs::canonicalize("dist")?),
                "Use uma pasta privada"
            );
            return Ok(Self::Local(root));
        }
        if let Ok(url) = env::var("STORAGE_WORKER") {
            use reqwest::header::{AUTHORIZATION, HeaderMap, HeaderValue};
            let token = env::var("STORAGE_TOKEN")?;
            ensure!(url.starts_with("https://") && token.trim().len() >= 32);
            let mut auth = HeaderValue::from_str(&format!("Bearer {}", token.trim()))?;
            auth.set_sensitive(true);
            let mut headers = HeaderMap::new();
            headers.insert(AUTHORIZATION, auth);
            let client = reqwest::Client::builder()
                .redirect(reqwest::redirect::Policy::none())
                .timeout(std::time::Duration::from_secs(15))
                .default_headers(headers)
                .build()?;
            return Ok(Self::Worker(client, url.trim_end_matches('/').into()));
        }
        let region = Region::Custom {
            region: "auto".into(),
            endpoint: env::var("R2_ENDPOINT")?,
        };
        let credentials = Credentials::new(
            Some(&env::var("R2_ACCESS_KEY_ID")?),
            Some(&env::var("R2_SECRET_ACCESS_KEY")?),
            None,
            None,
            None,
        )?;
        Ok(Self::Cloud(
            Bucket::new(&env::var("R2_BUCKET")?, region, credentials)?.with_path_style(),
        ))
    }
    pub async fn put(&self, data: &mut Value) -> Result<Option<String>> {
        let Some(url) = data.get("dataUrl").and_then(Value::as_str) else {
            return Ok(None);
        };
        let bytes = STANDARD.decode(
            url.strip_prefix("data:image/webp;base64,")
                .ok_or(anyhow::anyhow!("WebP inválido"))?,
        )?;
        ensure!(
            bytes.len() <= 510000
                && bytes.starts_with(b"RIFF")
                && bytes.get(8..12) == Some(b"WEBP"),
            "Sprite inválido"
        );
        let key = format!("{}.webp", uuid::Uuid::new_v4());
        match self {
            Self::Local(dir) => tokio::fs::write(dir.join(&key), bytes).await?,
            Self::Worker(client, url) => ensure!(
                client
                    .put(format!("{url}/{key}"))
                    .body(bytes)
                    .send()
                    .await?
                    .status()
                    == 204,
                "R2 PUT"
            ),
            Self::Cloud(bucket) => ensure!(
                (200..300).contains(
                    &bucket
                        .put_object_with_content_type(&key, &bytes, "image/webp")
                        .await?
                        .status_code()
                ),
                "R2 PUT"
            ),
        }
        data.as_object_mut().unwrap().remove("dataUrl");
        Ok(Some(key))
    }
    pub async fn read(&self, key: &str) -> Result<String> {
        let bytes = match self {
            Self::Local(dir) => tokio::fs::read(dir.join(key)).await?,
            Self::Worker(client, url) => {
                let r = client.get(format!("{url}/{key}")).send().await?;
                ensure!(r.status() == 200, "R2 GET");
                r.bytes().await?.to_vec()
            }
            Self::Cloud(bucket) => {
                let r = bucket.get_object(key).await?;
                ensure!(r.status_code() == 200, "R2 GET");
                r.to_vec()
            }
        };
        Ok(format!("data:image/webp;base64,{}", STANDARD.encode(bytes)))
    }
    pub async fn remove(&self, key: &str) -> Result<()> {
        match self {
            Self::Local(dir) => tokio::fs::remove_file(dir.join(key)).await?,
            Self::Worker(client, url) => ensure!(
                client.delete(format!("{url}/{key}")).send().await?.status() == 204,
                "R2 DELETE"
            ),
            Self::Cloud(bucket) => ensure!(
                (200..300).contains(&bucket.delete_object(key).await?.status_code()),
                "R2 DELETE"
            ),
        }
        Ok(())
    }
}
