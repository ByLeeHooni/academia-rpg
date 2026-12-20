mod policy;
mod storage;
use anyhow::{Result, ensure};
use axum::{
    Json, Router,
    extract::{
        DefaultBodyLimit, State,
        ws::{Message, WebSocketUpgrade},
    },
    http::{HeaderMap, StatusCode},
    response::IntoResponse,
    routing::{get, post},
};
use deadpool_postgres::{Manager, Pool};
use policy::{Access, Docs, get as lookup};
use serde::Deserialize;
use serde_json::{Value as V, json};
use std::{
    collections::{HashMap, HashSet},
    env,
    sync::Arc,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use storage::Storage;
use tokio::sync::{Mutex, broadcast};
use tower_http::services::ServeDir;
type App = Arc<Service>;
struct Service {
    pool: Pool,
    store: Storage,
    events: broadcast::Sender<Vec<String>>,
    client: reqwest::Client,
    identity: String,
    tokens: Mutex<HashMap<String, (String, Instant)>>,
}
type Error = (StatusCode, &'static str);
const DENY: Error = (StatusCode::FORBIDDEN, "Acesso negado.");
const BAD: Error = (StatusCode::BAD_REQUEST, "Dados inválidos.");
fn internal(e: impl std::fmt::Display) -> Error {
    eprintln!("Falha no serviço: {e}");
    (StatusCode::INTERNAL_SERVER_ERROR, "Falha no servidor.")
}
fn now() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_millis() as i64
}
impl Service {
    async fn identify(&self, token: &str) -> Result<String, Error> {
        let denied = (StatusCode::UNAUTHORIZED, "Sessão expirada.");
        if token.len() > 8192 || token.is_empty() {
            return Err(denied);
        }
        if let Some((uid, time)) = self.tokens.lock().await.get(token)
            && time.elapsed().as_secs() < 90
        {
            return Ok(uid.clone());
        }
        let r = self
            .client
            .post(&self.identity)
            .json(&json!({"idToken":token}))
            .send()
            .await
            .map_err(|_| denied)?;
        if !r.status().is_success() {
            return Err(denied);
        }
        let data = r.json::<V>().await.map_err(|_| denied)?;
        let user = &data["users"][0];
        if user["disabled"] == true {
            return Err(denied);
        }
        let uid = user["localId"].as_str().ok_or(denied)?.to_string();
        let mut tokens = self.tokens.lock().await;
        tokens.retain(|_, (_, t)| t.elapsed().as_secs() < 90);
        tokens.insert(token.into(), (uid.clone(), Instant::now()));
        Ok(uid)
    }
    async fn uid(&self, h: &HeaderMap) -> Result<String, Error> {
        self.identify(
            h.get("authorization")
                .and_then(|v| v.to_str().ok())
                .and_then(|s| s.strip_prefix("Bearer "))
                .ok_or(DENY)?,
        )
        .await
    }
}
async fn live(ws: WebSocketUpgrade, State(s): State<App>) -> impl IntoResponse {
    ws.max_message_size(8192).on_upgrade(move|mut socket|async move{
 let Ok(Some(Ok(Message::Text(token))))=tokio::time::timeout(Duration::from_secs(12),socket.recv()).await else{return};
 if s.identify(&token).await.is_err(){return}
 let mut events=s.events.subscribe();
 // Only announce changed resource types. All data reads are re-authorized.
 if socket.send(Message::Text("null".into())).await.is_err(){return}
 let mut tick=tokio::time::interval(Duration::from_secs(25));
 let expiry=tokio::time::sleep(Duration::from_secs(1800));tokio::pin!(expiry);
 loop{tokio::select!{
  _=&mut expiry=>break,
  event=events.recv()=>{
    let msg=match event{Ok(k)=>json!(k).to_string(),Err(_)=>"null".into()};
    if socket.send(Message::Text(msg.into())).await.is_err(){break}
  },
  _=tick.tick()=>{if socket.send(Message::Ping(Default::default())).await.is_err(){break}},
  msg=socket.recv()=>if !matches!(msg,Some(Ok(Message::Pong(_)|Message::Ping(_)))){break}
 }}
 })
}
#[derive(Deserialize)]
struct Read {
    path: String,
    list: bool,
    #[serde(default)]
    filters: Vec<V>,
}
#[derive(Deserialize)]
struct Write {
    op: String,
    path: String,
    #[serde(default)]
    data: V,
}
#[derive(Deserialize)]
struct Batch {
    checks: HashMap<String, i64>,
    writes: Vec<Write>,
}
fn valid(path: &str, list: bool) -> bool {
    path.len() <= 1000
        && path.split('/').count() % 2 == usize::from(list)
        && path.split('/').all(|p| {
            !p.is_empty()
                && !matches!(p, "." | ".." | "__proto__" | "constructor" | "prototype")
                && !p
                    .chars()
                    .any(|c| c.is_control() || matches!(c, '<' | '>' | '"' | '\'' | '\\'))
        })
}
fn root(path: &str) -> String {
    let parts = path.split('/').collect::<Vec<_>>();
    parts[(parts.len() - 1) / 2 * 2].into()
}
fn matches_filter(d: &V, f: &V) -> bool {
    let Some(field) = f["key"].as_str() else {
        return true;
    };
    let value = field.split('.').fold(d, |v, k| &v[k]);
    match f["op"].as_str() {
        Some("==") => *value == f["value"],
        Some("array-contains") => value.as_array().is_some_and(|a| a.contains(&f["value"])),
        _ => true,
    }
}
// Load only access-control facts, plus complete rows requested for the operation.
const FACTS: &str = "SELECT path,CASE WHEN parent='cards' THEN jsonb_build_object('ownerUid',data->'ownerUid','sharedWith',data->'sharedWith','character',jsonb_build_object('camp',data#>'{character,camp}','name',data#>'{character,name}','ultimate',data#>'{character,ultimate}','stamina',data#>'{character,stamina}')) WHEN parent='campaigns' THEN jsonb_build_object('ownerUid',data->'ownerUid','members',data->'members','tribunalEnabled',data->'tribunalEnabled') WHEN parent='spritePacks' THEN '{}'::jsonb WHEN parent LIKE 'campaigns/%/tribunals' THEN data-'messages' ELSE data END FROM documents WHERE parent IN ('campaigns','cards','gms','spritePacks','campaignInvites','campaignJoinClaims','handles') OR parent LIKE 'campaigns/%/tribunals' OR parent LIKE 'campaigns/%/live'";
async fn facts(tx: &deadpool_postgres::Transaction<'_>) -> Result<Docs> {
    Ok(tx
        .query(FACTS, &[])
        .await?
        .into_iter()
        .map(|row| (row.get(0), row.get(1)))
        .collect())
}
async fn read(
    State(s): State<App>,
    headers: HeaderMap,
    Json(q): Json<Read>,
) -> Result<Json<V>, Error> {
    let uid = s.uid(&headers).await?;
    if !valid(&q.path, q.list) || q.filters.len() > 8 {
        return Err(BAD);
    }
    let mut client = s.pool.get().await.map_err(internal)?;
    let tx = client
        .build_transaction()
        .isolation_level(tokio_postgres::IsolationLevel::RepeatableRead)
        .read_only(true)
        .start()
        .await
        .map_err(internal)?;
    // Reads need the viewer's role, the parent campaign and (for votes)
    // the phase. Never load the entire library to authorize a single sprite.
    let mut keys = vec![format!("gms/{uid}")];
    let parts = q.path.split('/').collect::<Vec<_>>();
    match parts.as_slice() {
        ["campaigns", camp, rest @ ..] => {
            keys.push(format!("campaigns/{camp}"));
            if let ["tribunals", room, "votes", ..] = rest {
                keys.push(format!("campaigns/{camp}/tribunals/{room}"));
            }
        }
        ["cards", card, "private", ..] => keys.push(format!("cards/{card}")),
        _ => {}
    }
    let mut docs = Docs::new();
    for row in tx.query("SELECT path, data - 'avatar' - 'cover' - 'messages' FROM documents WHERE path=ANY($1) OR ($2 AND parent='campaigns')", &[&keys, &(parts[0]=="cards"||q.path=="campaigns")]).await.map_err(internal)? {
       docs.insert(row.get(0),row.get(1));
    }
    let access = Access {
        uid: &uid,
        gm: docs.contains_key(&format!("gms/{uid}")),
        docs: &docs,
    };
    let rows = tx
        .query(
            if q.list {
                "SELECT path,data,version,sprite FROM documents WHERE parent=$1 ORDER BY path"
            } else {
                "SELECT path,data,version,sprite FROM documents WHERE path=$1"
            },
            &[&q.path],
        )
        .await
        .map_err(internal)?;
    tx.commit().await.map_err(internal)?;
    drop(client);
    let mut out = Vec::new();
    for row in rows {
        let path: String = row.get(0);
        let mut data: V = row.get(1);
        if !access.read(&path, &data, q.list) {
            if !q.list {
                return Err(DENY);
            }
            continue;
        }
        if !q.filters.iter().all(|f| matches_filter(&data, f)) {
            continue;
        }
        if let Some(key) = row.get::<_, Option<String>>(3) {
            data["dataUrl"] = json!(s.store.read(&key).await.map_err(internal)?)
        }
        out.push(json!({"path":path,"data":data,"version":row.get::<_,i64>(2)}))
    }
    for f in q.filters {
        if let Some(k) = f["key"].as_str()
            && f["direction"] == "desc"
        {
            out.sort_by_key(|v| std::cmp::Reverse(v["data"][k].as_i64().unwrap_or(0)))
        }
        if let Some(n) = f["limit"].as_u64() {
            out.truncate(n as usize)
        }
    }
    Ok(Json(V::Array(out)))
}
fn apply(old: &V, op: &str, data: V, ms: i64) -> Result<V, Error> {
    if op == "delete" {
        return Ok(V::Null);
    }
    if !data.is_object()
        || !matches!(op, "update" | "merge" | "set")
        || op == "update" && old.is_null()
    {
        return Err(BAD);
    }
    let mut row = if op == "set" || old.is_null() {
        json!({})
    } else {
        old.clone()
    };
    for (key, val) in data.as_object().unwrap() {
        let mut slot = &mut row;
        let path = if op == "update" {
            key.split('.').collect::<Vec<_>>()
        } else {
            vec![key.as_str()]
        };
        for field in path {
            if !slot.is_null() && !slot.is_object() {
                return Err(BAD);
            }
            slot = &mut slot[field]
        }
        if val["$now"] == true {
            *slot = json!({"$ms":ms})
        } else if let Some(items) = val["$union"].as_array() {
            let mut v = slot.as_array().cloned().unwrap_or_default();
            for item in items {
                if !v.contains(item) {
                    v.push(item.clone())
                }
            }
            *slot = V::Array(v)
        } else {
            *slot = val.clone()
        }
    }
    Ok(row)
}
async fn save(
    tx: &deadpool_postgres::Transaction<'_>,
    store: &Storage,
    path: &str,
    mut data: V,
) -> Result<()> {
    let parent = path.rsplit_once('/').unwrap().0;
    let key = if matches!(root(path).as_str(), "frames" | "sprites") && !data.is_null() {
        store.put(&mut data).await?
    } else {
        None
    };
    tx.execute("INSERT INTO discarded_sprites(key) SELECT sprite FROM documents WHERE path=$1 AND sprite IS NOT NULL ON CONFLICT DO NOTHING",&[&path]).await?;
    if data.is_null() {
        tx.execute("DELETE FROM documents WHERE path=$1", &[&path])
            .await?;
    } else {
        tx.execute("INSERT INTO documents(path,parent,data,sprite) VALUES($1,$2,$3,$4) ON CONFLICT(path) DO UPDATE SET data=$3,sprite=$4,version=nextval('doc_version')",&[&path,&parent,&data,&key]).await?;
    }
    Ok(())
}
async fn commit(
    State(s): State<App>,
    headers: HeaderMap,
    Json(batch): Json<Batch>,
) -> Result<Json<V>, Error> {
    let uid = s.uid(&headers).await?;
    if batch.checks.len() > 500
        || batch.writes.len() > 500
        || batch.writes.iter().any(|w| !valid(&w.path, false))
    {
        return Err(BAD);
    }
    let mut client = s.pool.get().await.map_err(internal)?;
    let tx = client.transaction().await.map_err(internal)?;
    tx.query_one("SELECT pg_advisory_xact_lock(812976)", &[])
        .await
        .map_err(internal)?;
    let mut docs = facts(&tx).await.map_err(internal)?;
    let mut paths = batch
        .writes
        .iter()
        .map(|w| w.path.clone())
        .collect::<HashSet<_>>();
    if paths.len() != batch.writes.len() {
        return Err(BAD);
    }
    let linked_cards = paths
        .iter()
        .filter_map(|p| p.strip_prefix("pub/").map(|id| format!("cards/{id}")))
        .collect::<Vec<_>>();
    let keys = paths
        .iter()
        .chain(batch.checks.keys())
        .chain(linked_cards.iter())
        .cloned()
        .collect::<Vec<_>>();
    let mut versions = HashMap::new();
    for row in tx
        .query(
            "SELECT path,data,version FROM documents WHERE path=ANY($1)",
            &[&keys],
        )
        .await
        .map_err(internal)?
    {
        let path: String = row.get(0);
        docs.insert(path.clone(), row.get(1));
        versions.insert(path, row.get::<_, i64>(2));
    }
    let access = Access {
        uid: &uid,
        gm: docs.contains_key(&format!("gms/{uid}")),
        docs: &docs,
    };
    for (p, v) in batch.checks {
        if let Some(d) = docs.get(&p)
            && !access.read(&p, d, false)
        {
            return Err(DENY);
        }
        if versions.get(&p).copied().unwrap_or(0) != v {
            return Err((StatusCode::CONFLICT, "Os dados mudaram."));
        }
    }
    let ms = now();
    let mut next = docs.clone();
    for w in batch.writes {
        let value = apply(lookup(&docs, &w.path), &w.op, w.data, ms)?;
        if value.is_null() {
            next.remove(&w.path);
        } else {
            next.insert(w.path, value);
        }
    }
    if !paths.iter().all(|p| access.write(p, &next, ms)) {
        return Err(DENY);
    }
    let mut roots = HashSet::new();
    for p in paths.drain() {
        let value = lookup(&next, &p);
        if docs.get(&p) == next.get(&p) {
            continue;
        }
        save(&tx, &s.store, &p, value.clone())
            .await
            .map_err(internal)?;
        roots.insert(root(&p));
    }
    tx.commit().await.map_err(internal)?;
    if !roots.is_empty() {
        let _ = s.events.send(roots.into_iter().collect());
    }
    Ok(Json(json!([])))
}

async fn import(app: &Service, file: String) -> Result<()> {
    use std::io::BufRead;
    let input = std::io::BufReader::new(std::fs::File::open(file)?);
    let mut client = app.pool.get().await?;
    let tx = client.transaction().await?;
    tx.batch_execute("LOCK TABLE documents IN EXCLUSIVE MODE")
        .await?;
    ensure!(
        tx.query_opt("SELECT 1 FROM documents LIMIT 1", &[])
            .await?
            .is_none(),
        "Importação exige uma base vazia."
    );
    let mut count = 0;
    let mut frames = 0;
    let mut seen = HashSet::new();
    for line in input.lines() {
        let row: V = serde_json::from_str(&line?)?;
        let path = row["path"].as_str().unwrap_or("");
        ensure!(
            valid(path, false) && row["data"].is_object(),
            "Registro inválido"
        );
        ensure!(
            seen.insert(path.to_owned()),
            "Documento repetido na importação"
        );
        save(&tx, &app.store, path, row["data"].clone()).await?;
        let persisted = tx
            .query_one("SELECT data,sprite FROM documents WHERE path=$1", &[&path])
            .await?;
        let mut restored: V = persisted.get(0);
        if let Some(key) = persisted.get::<_, Option<String>>(1) {
            restored["dataUrl"] = json!(app.store.read(&key).await?);
            frames += 1;
        }
        ensure!(
            restored == row["data"],
            "Falha na conferência do documento {}",
            count + 1
        );
        count += 1;
    }
    ensure!(count > 0, "Arquivo vazio");
    tx.commit().await?;
    println!("{count} documentos importados e verificados, {frames} sprites");
    Ok(())
}
#[tokio::main]
async fn main() -> Result<()> {
    let tls = postgres_native_tls::MakeTlsConnector::new(native_tls::TlsConnector::new()?);
    let manager = Manager::new(env::var("DATABASE_URL")?.parse()?, tls);
    let pool = Pool::builder(manager).max_size(12).build()?;
    pool.get()
        .await?
        .batch_execute(include_str!("../schema.sql"))
        .await?;
    let addr: std::net::SocketAddr = env::var("BIND")
        .unwrap_or_else(|_| {
            env::var("PORT")
                .map(|port| format!("0.0.0.0:{port}"))
                .unwrap_or_else(|_| "127.0.0.1:8787".into())
        })
        .parse()?;
    let endpoint = if cfg!(debug_assertions) && env::var("LOCAL_AUTH_EMULATOR").is_ok() {
        ensure!(
            addr.ip().is_loopback()
                && env::var("DATABASE_URL")?.contains("@127.0.0.1:")
                && (env::var("LOCAL_SPRITES").is_ok()
                    || env::var("R2_ENDPOINT").is_ok_and(|s| s == "http://127.0.0.1:19789")),
            "Teste somente local"
        );
        "http://127.0.0.1:19099/identitytoolkit.googleapis.com"
    } else {
        "https://identitytoolkit.googleapis.com"
    };
    let identity = format!(
        "{endpoint}/v1/accounts:lookup?key={}",
        env::var("FIREBASE_API_KEY")?
    );
    let app = Arc::new(Service {
        pool,
        identity,
        store: Storage::open()?,
        events: broadcast::channel(256).0,
        client: reqwest::Client::builder()
            .timeout(Duration::from_secs(10))
            .build()?,
        tokens: Mutex::new(HashMap::new()),
    });
    if let Some(cmd) = env::args().nth(1) {
        ensure!(cmd == "import");
        return import(
            &app,
            env::args()
                .nth(2)
                .ok_or(anyhow::anyhow!("Arquivo obrigatório"))?,
        )
        .await;
    }
    let worker = app.clone();
    tokio::spawn(async move {
        loop {
            tokio::time::sleep(Duration::from_secs(60)).await;
            if let Ok(client)=worker.pool.get().await&&let Ok(rows)=client.query("SELECT key FROM discarded_sprites WHERE expired_at<now()-interval '1 minute' LIMIT 50",&[]).await{
 for row in rows{let key:String=row.get(0);if worker.store.remove(&key).await.is_ok(){let _=client.execute("DELETE FROM discarded_sprites WHERE key=$1",&[&key]).await;}}
 }
        }
    });
    let routes = Router::new()
        .route("/api/read", post(read))
        .route("/api/commit", post(commit))
        .route("/api/live", get(live))
        .route(
            "/api/health",
            get(async |State(s): State<App>| {
                if s.pool.get().await.is_ok()
                    && tokio::fs::try_exists("dist/index.html")
                        .await
                        .unwrap_or(false)
                    && tokio::fs::try_exists("dist/js/transport.js")
                        .await
                        .unwrap_or(false)
                {
                    StatusCode::OK
                } else {
                    StatusCode::SERVICE_UNAVAILABLE
                }
            }),
        )
        .layer(DefaultBodyLimit::max(10 * 1024 * 1024))
        .fallback_service(ServeDir::new("dist"))
        .with_state(app);
    let listener = tokio::net::TcpListener::bind(addr).await?;
    println!("Reverie em http://{addr}");
    axum::serve(listener, routes).await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn patch_preserves_other_stats() {
        let old = json!({"character":{"stamina":{"value":30,"max":30},"name":"M"}});
        let result = apply(&old, "update", json!({"character.stamina.value":24}), 1).unwrap();
        assert_eq!(
            result,
            json!({"character":{"stamina":{"value":24,"max":30},"name":"M"}})
        );
    }
    #[test]
    fn invite_is_idempotent() {
        let data = json!({"members":["a"]});
        assert_eq!(
            apply(&data, "update", json!({"members":{"$union":["a"]}}), 1).unwrap(),
            data
        );
    }
    #[test]
    fn master_is_scoped_to_campaign() {
        let mut docs = Docs::new();
        docs.insert("campaigns/a".into(), json!({"ownerUid":"gm"}));
        docs.insert("campaigns/b".into(), json!({"ownerUid":"other"}));
        let path = "cards/x";
        let card = json!({"ownerUid":"player","character":{"camp":"a"}});
        docs.insert(path.into(), card.clone());
        let acl = Access {
            uid: "gm",
            docs: &docs,
            gm: true,
        };
        assert!(acl.read(path, &card, false));
        assert!(!acl.read(
            path,
            &json!({"ownerUid":"player","character":{"camp":"b"}}),
            false
        ));
        let mut next = docs.clone();
        next.get_mut(path).unwrap()["character"]["name"] = json!("Teste");
        assert!(acl.write(path, &next, 1));
        next.get_mut(path).unwrap()["ownerUid"] = json!("gm");
        assert!(!acl.write(path, &next, 1));
        next.remove(path);
        assert!(!acl.write(path, &next, 1));
    }
    #[test]
    fn cannot_assign_a_missing_pack() {
        let docs = Docs::from([
            ("campaigns/a".into(), json!({"ownerUid":"gm"})),
            ("cards/x".into(), json!({"character":{"camp":"a"}})),
        ]);
        let acl = Access {
            uid: "gm",
            docs: &docs,
            gm: true,
        };
        let mut next = docs.clone();
        next.insert("campaigns/a/cast/x".into(), json!({"pack":"p"}));
        assert!(!acl.write("campaigns/a/cast/x", &next, 1));
        next.insert("spritePacks/p".into(), json!({}));
        assert!(acl.write("campaigns/a/cast/x", &next, 1));
    }
}
