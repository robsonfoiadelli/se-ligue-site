import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
export class Snapshot {
  constructor(
    rows = [],
    revision = 0,
    loadedBuckets = null,
    writeOnlyBuckets = [],
  ) {
    this.revision = Number(revision);
    this.loadedBuckets = loadedBuckets ? new Set(loadedBuckets) : null;
    this.writeOnlyBuckets = new Set(writeOnlyBuckets);
    this.docs = new Map(
      rows.map((r) => [r.bucket + "\0" + r.id, JSON.parse(r.payload)]),
    );
    this.changed = new Map();
    this.deleted = new Set();
    this.byBucket = new Map();
    this.bucketVersions = new Map();
    this.ids = new Map();
    for (const [key, value] of this.docs) {
      const [bucket, id] = key.split("\0");
      if (!this.byBucket.has(bucket)) this.byBucket.set(bucket, new Map());
      this.byBucket.get(bucket).set(id, value);
      this.ids.set(
        bucket,
        Math.max(this.ids.get(bucket) || 0, Number(id) || 0),
      );
    }
  }
  key(bucket, id) {
    return bucket + "\0" + String(id);
  }
  version(bucket) {
    return this.bucketVersions.get(bucket) || 0;
  }
  assertLoaded(bucket, writing = false) {
    if (writing && this.writeOnlyBuckets.has(bucket)) return;
    if (this.loadedBuckets && !this.loadedBuckets.has(bucket))
      throw Error("Consulta fora do escopo de leitura: " + bucket);
  }
  all(bucket) {
    this.assertLoaded(bucket);
    return [...(this.byBucket.get(bucket)?.values() || [])].map((v) =>
      structuredClone(v),
    );
  }
  get(bucket, id) {
    this.assertLoaded(bucket);
    const v = this.docs.get(this.key(bucket, id));
    return v === undefined ? null : structuredClone(v);
  }
  put(bucket, id, value) {
    this.assertLoaded(bucket, true);
    if (!/^[a-z][a-z0-9_-]{0,63}$/.test(bucket) || String(id).length > 190)
      throw Error("Identificador inválido.");
    const k = this.key(bucket, id),
      v = structuredClone(value);
    this.bucketVersions.set(bucket, this.version(bucket) + 1);
    this.docs.set(k, v);
    if (!this.byBucket.has(bucket)) this.byBucket.set(bucket, new Map());
    this.byBucket.get(bucket).set(String(id), v);
    this.ids.set(bucket, Math.max(this.ids.get(bucket) || 0, Number(id) || 0));
    this.changed.set(k, v);
    this.deleted.delete(k);
    return structuredClone(v);
  }
  add(bucket, value) {
    this.assertLoaded(bucket);
    const id = (this.ids.get(bucket) || 0) + 1;
    return this.put(bucket, id, { ...value, id });
  }
  remove(bucket, id) {
    this.assertLoaded(bucket);
    const k = this.key(bucket, id);
    this.bucketVersions.set(bucket, this.version(bucket) + 1);
    this.docs.delete(k);
    this.byBucket.get(bucket)?.delete(String(id));
    this.changed.delete(k);
    this.deleted.add(k);
  }
  setting(key, fallback = "") {
    return this.get("settings", key)?.value ?? fallback;
  }
  set(key, value) {
    this.put("settings", key, { name: key, value });
  }
}
export async function createStore({
  driver = process.env.DB_DRIVER || "sqlite",
  path = process.env.DATA_DIR || "./data",
  mysqlUrl = process.env.DATABASE_URL,
} = {}) {
  let sqlite, pool;
  mkdirSync(resolve(path), { recursive: true });
  if (driver === "mysql") {
    if (!mysqlUrl) throw Error("Configure DATABASE_URL para MySQL.");
    const mysql = await import("mysql2/promise");
    pool = mysql.createPool(mysqlUrl);
    await pool.query(
      "CREATE TABLE IF NOT EXISTS sl_documents (bucket VARCHAR(64) NOT NULL,id VARCHAR(190) NOT NULL,payload MEDIUMTEXT NOT NULL,PRIMARY KEY(bucket,id)) ENGINE=InnoDB",
    );
    await pool.query(
      "CREATE TABLE IF NOT EXISTS sl_revision(id INT PRIMARY KEY,revision BIGINT NOT NULL) ENGINE=InnoDB",
    );
    await pool.query("INSERT IGNORE INTO sl_revision VALUES(1,0)");
  } else {
    const { DatabaseSync } = await import("node:sqlite");
    sqlite = new DatabaseSync(resolve(path, "seligue.sqlite"));
    sqlite.exec(
      "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=10000; CREATE TABLE IF NOT EXISTS sl_documents(bucket TEXT,id TEXT,payload TEXT NOT NULL,PRIMARY KEY(bucket,id));CREATE TABLE IF NOT EXISTS sl_revision(id INTEGER PRIMARY KEY,revision INTEGER NOT NULL);INSERT OR IGNORE INTO sl_revision VALUES(1,0);",
    );
  }
  let queue = Promise.resolve();
  async function lock(fn) {
    const before = queue;
    let release;
    queue = new Promise((r) => (release = r));
    await before;
    try {
      return await fn();
    } finally {
      release();
    }
  }
  async function transact(fn, write, options = {}) {
    const buckets = options.buckets;
    if (
      buckets !== undefined &&
      (!Array.isArray(buckets) ||
        !buckets.length ||
        buckets.some(
          (b) => typeof b !== "string" || !/^[a-z][a-z0-9_-]{0,63}$/.test(b),
        ))
    )
      throw Error("Escopo de leitura inválido.");
    const writeOnly = options.writeOnlyBuckets || [];
    if (
      !Array.isArray(writeOnly) ||
      writeOnly.some(
        (b) => typeof b !== "string" || !/^[a-z][a-z0-9_-]{0,63}$/.test(b),
      ) ||
      (!write && writeOnly.length) ||
      (writeOnly.length && !buckets)
    )
      throw Error("Escopo de gravação inválido.");
    return lock(async () => {
      let conn;
      try {
        if (pool) {
          conn = await pool.getConnection();
          if (write) {
            await conn.beginTransaction();
            await conn.query(
              "SELECT revision FROM sl_revision WHERE id=1 FOR UPDATE",
            );
          }
        } else if (write) sqlite.exec("BEGIN IMMEDIATE");
        const query =
          "SELECT bucket,id,payload FROM sl_documents" +
          (buckets
            ? " WHERE bucket IN (" + buckets.map(() => "?").join(",") + ")"
            : "");
        const docs = pool
          ? (await conn.query(query, buckets || []))[0]
          : sqlite.prepare(query).all(...(buckets || []));
        const rev = pool
          ? (
              await conn.query("SELECT revision FROM sl_revision WHERE id=1")
            )[0][0].revision
          : sqlite.prepare("SELECT revision FROM sl_revision WHERE id=1").get()
              .revision;
        const s = new Snapshot(docs, rev, buckets, writeOnly),
          out = await fn(s);
        if (write) {
          for (const k of s.deleted) {
            const [bucket, id] = k.split("\0");
            if (pool)
              await conn.execute(
                "DELETE FROM sl_documents WHERE bucket=? AND id=?",
                [bucket, id],
              );
            else
              sqlite
                .prepare("DELETE FROM sl_documents WHERE bucket=? AND id=?")
                .run(bucket, id);
          }
          const changedRevision = [...s.changed.keys(), ...s.deleted].some(
            (k) =>
              ![
                "sessions",
                "import_previews",
                "password_resets",
                "backups",
              ].includes(k.split("\0")[0]),
          );
          const values = [...s.changed].map(([k, v]) => [
            ...k.split("\0"),
            JSON.stringify(v),
          ]);
          if (pool) {
            for (let i = 0; i < values.length; i += 100) {
              const chunk = values.slice(i, i + 100);
              await conn.query(
                "INSERT INTO sl_documents(bucket,id,payload) VALUES ? ON DUPLICATE KEY UPDATE payload=VALUES(payload)",
                [chunk],
              );
            }
            if (changedRevision)
              await conn.query(
                "UPDATE sl_revision SET revision=revision+1 WHERE id=1",
              );
            await conn.commit();
          } else {
            const q = sqlite.prepare(
              "INSERT INTO sl_documents(bucket,id,payload) VALUES(?,?,?) ON CONFLICT(bucket,id) DO UPDATE SET payload=excluded.payload",
            );
            for (const v of values) q.run(...v);
            if (changedRevision)
              sqlite.exec(
                "UPDATE sl_revision SET revision=revision+1 WHERE id=1",
              );
            sqlite.exec("COMMIT");
          }
        }
        return out;
      } catch (e) {
        if (write) {
          if (conn) await conn.rollback();
          else if (sqlite?.isTransaction) sqlite.exec("ROLLBACK");
        }
        throw e;
      } finally {
        conn?.release();
      }
    });
  }
  return {
    read: (fn, options) => transact(fn, false, options),
    transaction: (fn, options) => transact(fn, true, options),
    close: async () => {
      await queue;
      if (pool) await pool.end();
      else sqlite.close();
    },
    driver,
  };
}
