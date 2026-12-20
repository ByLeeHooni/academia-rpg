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
