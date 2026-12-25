#[path = "../../server/src/policy.rs"]
mod policy;
use policy::{Access, Docs, get as lookup};
use serde::Deserialize;
use serde_json::{Value as V, json};
use std::collections::{HashMap, HashSet};
type Error = u16;
const DENY: u16 = 403;
const BAD: u16 = 400;
include!("../../server/src/documents.rs");

#[derive(Deserialize)]
struct Input {
    uid: String,
    ms: i64,
    docs: Docs,
    versions: HashMap<String, i64>,
    query: Option<Read>,
    batch: Option<Batch>,
}

fn execute(input: Input) -> Result<V, Error> {
    let Input {
        uid,
        ms,
        docs,
        versions,
        query,
        batch,
    } = input;
    let access = Access {
        uid: &uid,
        gm: docs.contains_key(&format!("gms/{uid}")),
        docs: &docs,
    };
    if let Some(q) = query {
        if !valid(&q.path, q.list) || q.filters.len() > 8 {
            return Err(BAD);
        }
        let mut out = Vec::new();
        for (p, v) in &versions {
            let d = lookup(&docs, p);
            if !access.read(p, d, q.list) {
                if q.list {
                    continue;
                }
                return Err(DENY);
            }
            if q.filters.iter().all(|f| matches_filter(d, f)) {
                out.push(json!({"path":p,"data":d,"version":v}))
            }
        }
        out.sort_by(|a, b| a["path"].as_str().cmp(&b["path"].as_str()));
        for f in q.filters {
            if let Some(k) = f["key"].as_str()
                && f["direction"] == "desc"
            {
                out.sort_by_key(|v| std::cmp::Reverse(v["data"][k].as_i64().unwrap_or(0)))
            }
            if let Some(n) = f["limit"].as_u64() {
                out.truncate(n.min(u32::MAX as u64) as usize)
            }
        }
        return Ok(V::Array(out));
    }
    let b = batch.ok_or(BAD)?;
    if b.writes.len() > 500 || b.checks.len() > 500 {
        return Err(BAD);
    }
    for (p, v) in b.checks {
        if let Some(d) = docs.get(&p)
            && !access.read(&p, d, false)
        {
            return Err(DENY);
        }
        if versions.get(&p).copied().unwrap_or(0) != v {
            return Err(409);
        }
    }
    let mut paths = HashSet::new();
    let mut next = docs.clone();
    if let [w] = b.writes.as_slice()
        && w.op == "set"
        && w.path.ends_with("/live/affirmations")
        && valid(&w.path, false)
    {
        let changes = access.affirm(&w.path, &w.data, ms, &mut next).ok_or(DENY)?;
        return Ok(V::Array(
            changes
                .iter()
                .map(|p| json!({"path":p,"data":lookup(&next,p),"root":root(p)}))
                .collect(),
        ));
    }
    for w in b.writes {
        if !valid(&w.path, false) || !paths.insert(w.path.clone()) {
            return Err(BAD);
        }
        let val = apply(lookup(&docs, &w.path), &w.op, w.data, ms)?;
        if val.is_null() {
            next.remove(&w.path);
        } else {
            next.insert(w.path, val);
        }
    }
    let mut out = Vec::new();
    for p in paths {
        if !access.write(&p, &next, ms) {
            return Err(DENY);
        }
        if docs.get(&p) != next.get(&p) {
            out.push(json!({"path":p,"data":lookup(&next,&p),"root":root(&p)}))
        }
    }
    Ok(V::Array(out))
}

// The Worker creates a fresh instance per request. Only the host supplies pointers.
#[unsafe(no_mangle)]
pub extern "C" fn alloc(n: usize) -> *mut u8 {
    vec![0u8; n].leak().as_mut_ptr()
}
#[unsafe(no_mangle)]
pub unsafe extern "C" fn process(ptr: *const u8, n: usize) -> u64 {
    let bytes = unsafe { std::slice::from_raw_parts(ptr, n) };
    let response = serde_json::from_slice(bytes)
        .map_err(|_| BAD)
        .and_then(execute);
    let out = serde_json::to_vec(&response).unwrap().leak();
    ((out.as_ptr() as u64) << 32) | out.len() as u64
}
