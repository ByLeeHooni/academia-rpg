use serde_json::{Value as V, json};
use std::collections::HashMap;
pub type Docs = HashMap<String, V>;
pub fn get<'a>(d: &'a Docs, key: &str) -> &'a V {
    d.get(key).unwrap_or(&V::Null)
}
fn contains(list: &V, id: &str) -> bool {
    list.as_array().is_some_and(|a| a.iter().any(|x| x == id))
}
fn changed_only(old: &V, new: &V, fields: &[&str]) -> bool {
    [old, new].iter().all(|v| {
        v.as_object().is_some_and(|o| {
            o.keys()
                .all(|k| fields.contains(&k.as_str()) || old.get(k) == new.get(k))
        })
    })
}
pub struct Access<'a> {
    pub uid: &'a str,
    pub docs: &'a Docs,
    pub gm: bool,
}
impl Access<'_> {
    fn camp(&self, id: &str) -> &V {
        get(self.docs, &format!("campaigns/{id}"))
    }
    fn card(&self, id: &str) -> &V {
        get(self.docs, &format!("cards/{id}"))
    }
    fn vote_target(&self, suspect: &str, camp: &str, room: &V) -> bool {
        if self.card(suspect)["character"]["camp"] == camp {
            return true;
        }
        let Some(slot) = suspect.strip_prefix("test-seat-").and_then(|v| v.parse::<usize>().ok()) else {
            return false;
        };
        if room["testsEnabled"] == false || slot >= 16 || suspect != format!("test-seat-{slot}") {
            return false;
        }
        // Mirror seatNumber in the arena. Memorials also occupy a seat.
        let count = self.docs.iter()
            .filter(|(path, card)| path.starts_with("cards/") && card["character"]["camp"] == camp)
            .take(16)
            .count();
        !(0..count).any(|i| (i * 16 + count / 2) / count == slot)
    }
    fn master(&self, id: &str) -> bool {
        self.gm && self.camp(id)["ownerUid"] == self.uid
    }
    fn member(&self, id: &str) -> bool {
        self.master(id) || contains(&self.camp(id)["members"], self.uid)
    }
    fn trial(&self, id: &str) -> bool {
        self.master(id) || (self.member(id) && self.camp(id)["tribunalEnabled"] == true)
    }
    fn manages(&self, c: &V) -> bool {
        c["character"]["camp"]
            .as_str()
            .is_some_and(|s| self.master(s))
    }
    fn mine(&self, id: &V, camp: &str) -> bool {
        id.as_str().is_some_and(|s| {
            self.card(s)["ownerUid"] == self.uid && self.card(s)["character"]["camp"] == camp
        })
    }
    // A ballot is per account, but its author must have a living character.
    // Older clients omitted characterId on readiness and vote documents.
    fn can_play(&self, actor: &V, camp: &str) -> bool {
        let eligible = |card: &V| {
            card["ownerUid"] == self.uid
                && card["character"]["camp"] == camp
                && !matches!(card["extra"]["st"].as_str(), Some("Morto" | "Executado"))
        };
        if actor.is_null() {
            return self.docs.iter().any(|(path, card)| {
                path.starts_with("cards/") && path.matches('/').count() == 1 && eligible(card)
            });
        }
        actor.as_str().is_some_and(|id| !id.contains('/') && eligible(self.card(id)))
    }
    pub fn read(&self, path: &str, data: &V, list: bool) -> bool {
        let u = self.uid;
        match path.split('/').collect::<Vec<_>>().as_slice() {
            ["gms" | "users" | "campaignJoinClaims", id] => *id == u,
            ["users", id, "private", _] => *id == u || self.gm,
            ["profiles" | "handles" | "campaignInvites", _] => !list,
            ["pub" | "shared", _] => true,
            ["gm", _] => self.gm,
            ["pend" | "log", _] => self.gm || data["uid"] == u,
            ["spritePacks", _] | ["spritePacks", _, "frames", _] => !list || self.gm,
            ["cards", _] => {
                data["ownerUid"] == u || contains(&data["sharedWith"], u) || self.manages(data)
            }
            ["cards", id, "private", "secrets"] => {
                self.card(id)["ownerUid"] == u || self.manages(self.card(id))
            }
            ["campaigns", id] => self.member(id),
            ["campaigns", id, "private", "invite"] => self.master(id),
            ["campaigns", id, "tribunals" | "cast", _] => self.trial(id),
            ["campaigns", id, "tribunals", room, "votes", voter] => {
                self.trial(id)
                    && (self.master(id)
                        || *voter == u
                        || get(self.docs, &format!("campaigns/{id}/tribunals/{room}"))["phase"]
                            == "encerrado")
            }
            [
                "campaigns",
                id,
                "tribunals",
                _,
                "live" | "presence" | "participation" | "sprites",
                _,
            ] => self.trial(id),
            _ => false,
        }
    }
    pub fn write(&self, path: &str, next: &Docs, now: i64) -> bool {
        let id = self.uid;
        let old = get(self.docs, path);
        let d = get(next, path);
        let del = d.is_null();
        let new = old.is_null();
        let owned = old["ownerUid"] == id;
        if !del
            && d.get("id").is_some()
            && (path.starts_with("campaigns/")
                || path.starts_with("cards/")
                || path.starts_with("pub/"))
            && d["id"] != path.rsplit('/').next().unwrap()
        {
            return false;
        }
        match path.split('/').collect::<Vec<_>>().as_slice() {
            ["users", user] => *user == id,
            ["profiles", user] if *user == id && !del => {
                let h = d["handle"].as_str().unwrap_or("");
                let changed = old["handle"] != d["handle"];
                (3..=32).contains(&h.len())
                    && !h.starts_with('.')
                    && !h.ends_with('.')
                    && h.bytes().all(|b| {
                        b.is_ascii_lowercase() || b.is_ascii_digit() || matches!(b, b'_' | b'.')
                    })
                    && !h.contains("..")
                    && !(h.starts_with("__") && h.ends_with("__"))
                    && d["name"]
                        .as_str()
                        .is_some_and(|s| !s.trim().is_empty() && s.chars().count() <= 40)
                    && d["bio"].as_str().is_some_and(|s| s.chars().count() <= 190)
                    && get(next, &format!("handles/{h}"))["uid"] == id
                    && if changed {
                        d["handleChangedAt"] == json!({"$ms":now})
                            && old["handleChangedAt"]["$ms"].as_i64().unwrap_or(0) + 604800000
                                <= now
                    } else {
                        old["handleChangedAt"] == d["handleChangedAt"]
                    }
            }
            ["handles", handle] => {
                let profile = get(next, &format!("profiles/{id}"));
                if del {
                    old["uid"] == id && profile["handle"] != *handle
                } else {
                    (new || old["uid"] == id) && d["uid"] == id && profile["handle"] == *handle
                }
            }
            ["shared", "meta"] | ["gm", "data"] => self.gm,
            ["pend", _] => {
                if new {
                    d["uid"] == id && self.card(d["cid"].as_str().unwrap_or(""))["ownerUid"] == id
                } else {
                    self.gm || del && old["uid"] == id
                }
            }
            ["log", _] => {
                if del {
                    self.gm
                } else {
                    (new || old["uid"] == id) && d["uid"] == id
                }
            }
            ["cards", _] => {
                if del {
                    return owned;
                }
                let camp = &d["character"]["camp"];
                ((new || owned)
                    && d["ownerUid"] == id
                    && camp.as_str().is_some_and(|c| {
                        c.is_empty() || self.member(c) || camp == &old["character"]["camp"]
                    }))
                    || (self.manages(old)
                        && changed_only(old, d, &["character", "inventory", "skills", "extra"])
                        && camp == &old["character"]["camp"])
            }
            ["cards", card, "private", "secrets"] => {
                self.card(card)["ownerUid"] == id || self.manages(self.card(card))
            }
            ["pub", card] => {
                if del {
                    return owned || self.card(card)["ownerUid"] == id;
                }
                let c = get(next, &format!("cards/{card}"));
                (c["ownerUid"] == id || self.manages(self.card(card)))
                    && d["ownerUid"] == c["ownerUid"]
                    && d["camp"] == c["character"]["camp"]
                    && d["name"] == c["character"]["name"]
                    && d["avatar"] == c["character"]["avatar"]
            }
            ["spritePacks", _] => {
                self.gm
                    && (del
                        || d["name"]
                            .as_str()
                            .is_some_and(|s| !s.trim().is_empty() && s.chars().count() <= 60)
                            && d["slots"].is_array()
                            && d["version"].is_i64())
            }
            ["spritePacks", pack, "frames", pose] => {
                self.gm
                    && (del
                        || next.contains_key(&format!("spritePacks/{pack}"))
                            && matches!(
                                *pose,
                                "idle"
                                    | "happy"
                                    | "angry"
                                    | "despair"
                                    | "thinking"
                                    | "talking"
                                    | "shock"
                                    | "confused"
                                    | "point"
                                    | "hurt"
                                    | "sad"
                                    | "dead"
                            )
                            && d["dataUrl"].is_string())
            }
            ["campaignInvites", token] => {
                let row = if del { old } else { d };
                (new || owned)
                    && row["token"] == *token
                    && row["ownerUid"] == id
                    && row["campaignId"].as_str().is_some_and(|c| self.master(c))
            }
            ["campaignJoinClaims", user] => *user == id && (del || d["uid"] == id),
            ["campaigns", c] => {
                if self.gm && (new || owned) && (del || d["ownerUid"] == id) {
                    return true;
                }
                let claim = get(self.docs, &format!("campaignJoinClaims/{id}"));
                let invite = get(
                    self.docs,
                    &format!("campaignInvites/{}", claim["token"].as_str().unwrap_or("")),
                );
                let mut members = old["members"].as_array().cloned().unwrap_or_default();
                if !contains(&old["members"], id) {
                    members.push(json!(id))
                }
                !new && claim["campaignId"] == *c
                    && invite["campaignId"] == *c
                    && invite["ownerUid"] == old["ownerUid"]
                    && changed_only(old, d, &["members"])
                    && d["members"] == V::Array(members)
            }
            ["campaigns", c, "private", "invite"] => self.master(c),
            ["campaigns", c, "cast", card] => {
                self.master(c)
                    && (del
                        || self.card(card)["character"]["camp"] == *c
                            && d["pack"]
                                .as_str()
                                .is_some_and(|p| next.contains_key(&format!("spritePacks/{p}"))))
            }
            ["campaigns", c, "tribunals", _] => {
                if self.master(c) {
                    return del
                        || d["ownerUid"] == id
                            && d["campaignId"] == *c
                            && matches!(
                                d["phase"].as_str(),
                                Some("preparacao" | "debate" | "votacao" | "encerrado")
                            );
                }
                if !self.trial(c)
                    || old["phase"] != "debate"
                    || !changed_only(old, d, &["messages"])
                {
                    return false;
                }
                let (Some(before), Some(after)) =
                    (old["messages"].as_array(), d["messages"].as_array())
                else {
                    return false;
                };
                let Some(msg) = after.last() else {
                    return false;
                };
                after.len() <= 300
                    && after.len() == before.len() + 1
                    && after.starts_with(before)
                    && msg["uid"] == id
                    && msg["text"]
                        .as_str()
                        .is_some_and(|s| !s.is_empty() && s.chars().count() <= 500)
                    && self.can_play(&msg["characterId"], c)
            }
            ["campaigns", c, "tribunals", room, kind, key] if self.trial(c) => {
                let base = format!("campaigns/{c}/tribunals/{room}");
                let r = get(self.docs, &base);
                let live = get(self.docs, &format!("{base}/live/state"));
                if del {
                    return self.master(c)
                        || matches!(*kind, "sprites" | "presence") && old["uid"] == id;
                }
                if r.is_null() || r["deleting"] == true {
                    return false;
                }
                match *kind {
                    "presence" | "sprites" => {
                        let Some(card) = d["characterId"].as_str() else {
                            return false;
                        };
                        let ch = &self.card(card)["character"];
                        d["uid"] == id
                            && self.can_play(&d["characterId"], c)
                            && match *kind {
                                "presence" => {
                                    card == *key
                                        && d["name"] == ch["name"]
                                        && d["ultimate"] == ch["ultimate"]["name"]
                                        && d["speaking"].is_boolean()
                                }
                                _ => {
                                    format!("{card}--{}", d["expression"].as_str().unwrap_or(""))
                                        == *key
                                        && d["dataUrl"].is_string()
                                }
                            }
                    }
                    "votes" => {
                        *key == id
                            && d["uid"] == id
                            && self.can_play(&d["characterId"], c)
                            && r["phase"] == "votacao"
                            && d["suspectId"]
                                .as_str()
                                .is_some_and(|s| self.vote_target(s, c, r))
                    }
                    "participation" => {
                        *key == id
                            && self.can_play(&d["characterId"], c)
                            && ((r["phase"] == "preparacao"
                                && matches!(d["choice"].as_str(), Some("ready" | "wait"))
                                && d["key"]
                                    == live.get("round").cloned().unwrap_or(json!("initial")))
                                || (r["phase"] == "debate"
                                    && live["kind"] == "duel"
                                    && d["key"] == live["at"]
                                    && now < live["at"]["$ms"].as_i64().unwrap_or(0) + 90000
                                    && !self.mine(&live["actor"], c)
                                    && !self.mine(&live["target"], c)
                                    && matches!(d["choice"].as_str(), Some("left" | "right"))))
                    }
                    "live" if *key == "state" => {
                        if self.master(c) && matches!(d["kind"].as_str(), Some("phase" | "resume"))
                        {
                            return true;
                        }
                        let (Some(actor), Some(target)) =
                            (d["actor"].as_str(), d["target"].as_str())
                        else {
                            return false;
                        };
                        let cost = match d["kind"].as_str() {
                            Some("agree") => 3,
                            Some("duel") => 6,
                            _ => return false,
                        };
                        let value = self.card(actor)["character"]["stamina"]["value"]
                            .as_i64()
                            .unwrap_or(-1);
                        r["phase"] == "debate"
                            && live["kind"] != "duel"
                            && changed_only(live, d, &["actor", "target", "kind", "at"])
                            && d["at"] == json!({"$ms":now})
                            && self.can_play(&d["actor"], c)
                            && !matches!(self.card(target)["extra"]["st"].as_str(), Some("Morto" | "Executado"))
                            && actor != target
                            && self.card(target)["character"]["camp"] == *c
                            && value >= cost
                            && get(next, &format!("cards/{actor}"))["character"]["stamina"]["value"]
                                == value - cost
                    }
                    _ => false,
                }
            }
            _ => false,
        }
    }
}
