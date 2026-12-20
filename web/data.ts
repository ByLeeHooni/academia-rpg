// Document facade for the existing sheet editors and React Three Fiber scene.
type Data = Record<string, unknown>;
type Row = { path: string; version: number; data: Data };
type Ref = { path: string; id: string; list: boolean; filters?: Data[] };
type User = { uid: string; getIdToken: (force?: boolean) => Promise<string> };
type Auth = { currentUser: User | null };
let auth: Auth;
export const db = { path: "" };
export function connectIdentity(a: Auth) {
  auth = a;
}
function ref(base: { path: string }, parts: string[], list: boolean): Ref {
  if (parts.some((x) => !x || x.includes("/")))
    throw Error("Identificador inválido");
  const path = [base.path, ...parts].filter(Boolean).join("/");
  return { path, id: parts.at(-1)!, list };
}
export const doc = (base: { path: string }, ...parts: string[]) =>
  ref(
    base,
    parts.length ? parts : [crypto.randomUUID().replaceAll("-", "")],
    false,
  );
export const collection = (base: { path: string }, ...parts: string[]) =>
  ref(base, parts, true);
export const where = (key: string, op: string, value: unknown) => ({
  key,
  op,
  value,
});
export const orderBy = (key: string, direction: string) => ({ key, direction });
export const limit = (limit: number) => ({ limit });
export const query = (ref: Ref, ...filters: Data[]) => ({ ...ref, filters });
export const arrayUnion = (...values: unknown[]) => ({ $union: values });
export const serverTimestamp = () => ({ $now: true });
class Stamp {
  constructor(public $ms: number) {}
  toMillis() {
    return this.$ms;
  }
  isEqual(other: Stamp) {
    return this.$ms === other?.$ms;
  }
}
async function rpc(
  route: string,
  payload: unknown,
  uid = auth.currentUser?.uid,
): Promise<Row[]> {
  const session = auth.currentUser;
  if (!session || uid !== session.uid) throw Error("Sessão encerrada");
  const r = await fetch("/api/" + route, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + (await session.getIdToken()),
    },
    body: JSON.stringify(payload),
  });
  if (auth.currentUser?.uid !== uid) throw Error("Sessão alterada");
  if (!r.ok)
    throw Object.assign(
      Error((await r.text()).slice(0, 160) || "Erro de conexão"),
      { code: r.status === 403 ? "permission-denied" : r.status },
    );
  return JSON.parse(await r.text(), (_, v) =>
    v && typeof v.$ms === "number" ? new Stamp(v.$ms) : v,
  );
}
function snapshot(ref: Ref, row?: Row) {
  return {
    id: ref.id,
    ref,
    exists: () => !!row,
    data: () => row && structured(row.data),
  };
}
function structured(data: Data) {
  return JSON.parse(JSON.stringify(data), (_, v) =>
    v && typeof v.$ms === "number" ? new Stamp(v.$ms) : v,
  );
}
function page(rows: Row[], old: Row[] = []) {
  const view = (row: Row) =>
    snapshot({ ...doc(db, ...row.path.split("/")) }, row);
  const before = new Map(old.map((r) => [r.path, r.version])),
    now = new Set(rows.map((r) => r.path));
  const changes = rows
    .filter((r) => before.get(r.path) !== r.version)
    .map((r) => ({
      type: before.has(r.path) ? "modified" : "added",
      doc: view(r),
    }));
  for (const row of old)
    if (!now.has(row.path)) changes.push({ type: "removed", doc: view(row) });
  const docs = rows.map(view);
  return {
    docs,
    empty: !rows.length,
    size: docs.length,
    docChanges: () => changes,
    forEach: (f: (d: ReturnType<typeof view>) => void) => docs.forEach(f),
  };
}
export async function getDoc(ref: Ref) {
  return snapshot(ref, (await rpc("read", ref))[0]);
}
export async function getDocs(ref: Ref) {
  return page(await rpc("read", ref));
}
export const getDocFromServer = getDoc,
  getDocsFromServer = getDocs;
type Change = { op: string; path: string; data?: Data };
export function writeBatch() {
  const uid = auth.currentUser?.uid;
  const checks: Record<string, number> = Object.create(null),
    writes: Change[] = [];
  return {
    async get(ref: Ref) {
      const row = (await rpc("read", ref, uid))[0];
      checks[ref.path] = row?.version || 0;
      return snapshot(ref, row);
    },
    set(ref: Ref, data: Data, opts?: { merge: boolean }) {
      writes.push({ op: opts?.merge ? "merge" : "set", path: ref.path, data });
    },
    update(ref: Ref, data: Data) {
      writes.push({ op: "update", path: ref.path, data });
    },
    delete(ref: Ref) {
      writes.push({ op: "delete", path: ref.path });
    },
    async commit() {
      if (writes.length) await rpc("commit", { checks, writes }, uid);
    },
  };
}
export async function runTransaction<T>(
  _: unknown,
  work: (tx: ReturnType<typeof writeBatch>) => Promise<T>,
) {
  for (let n = 0; ; n++) {
    const tx = writeBatch(),
      value = await work(tx);
    try {
      await tx.commit();
      return value;
    } catch (e) {
      if ((e as { code: number }).code !== 409 || n >= 3) throw e;
    }
  }
}
export const setDoc = (r: Ref, d: Data, o?: { merge: boolean }) => {
  const b = writeBatch();
  b.set(r, d, o);
  return b.commit();
};
export const updateDoc = (r: Ref, d: Data) => {
  const b = writeBatch();
  b.update(r, d);
  return b.commit();
};
export const deleteDoc = (r: Ref) => {
  const b = writeBatch();
  b.delete(r);
  return b.commit();
};
const feeds = new Set<(roots?: string[]) => void>();
let active: WebSocket | undefined,
  retry = 500;
function connect() {
  if (active || !feeds.size) return;
  const socket = (active = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/api/live",
  ));
  socket.onopen = async () => {
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw Error();
      socket.send(token);
    } catch {
      socket.close();
    }
  };
  socket.onmessage = (e) => {
    retry = 500;
    const roots = JSON.parse(e.data);
    feeds.forEach((f) => f(roots));
  };
  socket.onclose = () => {
    if (socket !== active) return;
    active = undefined;
    setTimeout(connect, retry);
    retry = Math.min(10000, retry * 2);
  };
}
export function onSnapshot(
  ref: Ref,
  cb: (value: unknown) => void,
  fail = (e: unknown) => console.error(e),
) {
  let old: Row[] | undefined,
    running = false,
    again = false;
  const uid = auth.currentUser?.uid,
    root = ref.path.split("/").at(ref.list ? -1 : -2)!;
  async function refresh(roots?: string[]) {
    if (
      roots &&
      !roots.includes(root) &&
      !(
        ["cards", "private", "cast", "tribunals"].includes(root) &&
        roots.includes("campaigns")
      )
    )
      return;
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      const rows = await rpc("read", ref, uid);
      if (!feeds.has(refresh)) return;
      if (
        !old ||
        rows.length !== old.length ||
        rows.some(
          (r, i) => r.path !== old![i]?.path || r.version !== old![i]?.version,
        )
      ) {
        const value = ref.list ? page(rows, old) : snapshot(ref, rows[0]);
        old = rows;
        cb(value);
      }
    } catch (e) {
      if (feeds.has(refresh)) fail(e);
    } finally {
      running = false;
      if (again && feeds.has(refresh)) {
        again = false;
        void refresh();
      }
    }
  }
  feeds.add(refresh);
  connect();
  void refresh();
  return () => {
    feeds.delete(refresh);
    if (!feeds.size) {
      active?.close();
      active = undefined;
    }
  };
}
