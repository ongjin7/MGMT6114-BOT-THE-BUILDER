import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";
import { put, get, copy, list, del } from "@vercel/blob";
import type { ProjectRecord } from "@/lib/project-types";
import { blobAuth, databaseUrl, storageMode } from "../env";

/**
 * Durable storage behind two small interfaces.
 *  - cloud: Neon Postgres (metadata/JSON) + private Vercel Blob (images).
 *  - local: JSON files under .data/ — LOCAL DEVELOPMENT ONLY, refused on Vercel.
 * Every project read/write is scoped by owner at the query level.
 */
export interface ProjectStore {
  insert(rec: ProjectRecord): Promise<void>;
  get(id: string, owner: string): Promise<ProjectRecord | null>;
  /** Optimistic update: succeeds only if the stored revision equals expectedRevision. */
  update(rec: ProjectRecord, expectedRevision: number): Promise<boolean>;
  listSaved(owner: string): Promise<ProjectRecord[]>;
  /** Permanently removes one project owned by `owner`; returns false if none matched. */
  remove(id: string, owner: string): Promise<boolean>;
}

export interface AssetStore {
  put(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<{ body: ReadableStream<Uint8Array> | Uint8Array; contentType: string } | null>;
  copy(fromKey: string, toKey: string): Promise<void>;
  getBytes(key: string): Promise<Uint8Array | null>;
  /** Permanently removes every asset stored under projects/<id>/. */
  removeProject(id: string): Promise<number>;
}


/* ------------------------------ Postgres ------------------------------ */

let schemaReady: Promise<void> | null = null;

function pg() {
  const sql = neon(databaseUrl());
  if (!schemaReady) {
    schemaReady = (async () => {
      await sql.query(`CREATE TABLE IF NOT EXISTS bot_projects (
        id uuid PRIMARY KEY,
        owner text NOT NULL,
        name text,
        status text NOT NULL,
        revision integer NOT NULL,
        data jsonb NOT NULL,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL
      )`);
      await sql.query(
        `CREATE INDEX IF NOT EXISTS bot_projects_owner_status ON bot_projects (owner, status, updated_at DESC)`,
      );
      await sql.query(`CREATE TABLE IF NOT EXISTS bot_usage (
        owner text NOT NULL, day date NOT NULL, kind text NOT NULL, count integer NOT NULL,
        PRIMARY KEY (owner, day, kind)
      )`);
      // AI spend for operations that deliberately don't write to the project (e.g. the Blender preview).
      await sql.query(`CREATE TABLE IF NOT EXISTS bot_ai_spend (
        id bigserial PRIMARY KEY,
        at timestamptz NOT NULL,
        owner text NOT NULL,
        project_id uuid NOT NULL,
        operation text NOT NULL,
        model text NOT NULL,
        ok boolean NOT NULL,
        input_tokens integer,
        output_tokens integer,
        est_usd numeric(12, 6)
      )`);
      await sql.query(`CREATE INDEX IF NOT EXISTS bot_ai_spend_project ON bot_ai_spend (project_id, at DESC)`);
    })().catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  return { sql, ready: schemaReady };
}

type Row = {
  id: string;
  owner: string;
  name: string | null;
  status: ProjectRecord["status"];
  revision: number;
  data: ProjectRecord["data"];
  created_at: string | Date;
  updated_at: string | Date;
};
const fromRow = (r: Row): ProjectRecord => ({
  id: r.id,
  owner: r.owner,
  name: r.name,
  status: r.status,
  revision: r.revision,
  data: r.data,
  createdAt: new Date(r.created_at).toISOString(),
  updatedAt: new Date(r.updated_at).toISOString(),
});

const postgresStore: ProjectStore = {
  async insert(rec) {
    const { sql, ready } = pg();
    await ready;
    await sql.query(
      `INSERT INTO bot_projects (id, owner, name, status, revision, data, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [rec.id, rec.owner, rec.name, rec.status, rec.revision, JSON.stringify(rec.data), rec.createdAt, rec.updatedAt],
    );
  },
  async get(id, owner) {
    const { sql, ready } = pg();
    await ready;
    const rows = (await sql.query(`SELECT * FROM bot_projects WHERE id = $1 AND owner = $2`, [
      id,
      owner,
    ])) as Row[];
    return rows[0] ? fromRow(rows[0]) : null;
  },
  async update(rec, expectedRevision) {
    const { sql, ready } = pg();
    await ready;
    const rows = (await sql.query(
      `UPDATE bot_projects SET name=$3, status=$4, revision=$5, data=$6, updated_at=$7
       WHERE id=$1 AND owner=$2 AND revision=$8 RETURNING id`,
      [rec.id, rec.owner, rec.name, rec.status, rec.revision, JSON.stringify(rec.data), rec.updatedAt, expectedRevision],
    )) as { id: string }[];
    return rows.length === 1;
  },
  async listSaved(owner) {
    const { sql, ready } = pg();
    await ready;
    const rows = (await sql.query(
      `SELECT * FROM bot_projects WHERE owner = $1 AND status = 'saved' ORDER BY updated_at DESC LIMIT 100`,
      [owner],
    )) as Row[];
    return rows.map(fromRow);
  },
  async remove(id, owner) {
    const { sql, ready } = pg();
    await ready;
    const rows = (await sql.query(`DELETE FROM bot_projects WHERE id = $1 AND owner = $2 RETURNING id`, [id, owner])) as { id: string }[];
    return rows.length === 1;
  },
};

const blobStore: AssetStore = {
  async put(key, bytes, contentType) {
    await put(key, Buffer.from(bytes), {
      ...blobAuth(),
      access: "private",
      contentType,
      addRandomSuffix: false,
      allowOverwrite: true,
    });
  },
  async get(key) {
    const res = await get(key, { ...blobAuth(), access: "private" });
    if (!res || !res.stream) return null;
    return { body: res.stream, contentType: res.blob.contentType ?? "application/octet-stream" };
  },
  async getBytes(key) {
    const res = await get(key, { ...blobAuth(), access: "private" });
    if (!res || !res.stream) return null;
    return new Uint8Array(await new Response(res.stream).arrayBuffer());
  },
  async copy(fromKey, toKey) {
    await copy(fromKey, toKey, { ...blobAuth(), access: "private", addRandomSuffix: false, allowOverwrite: true });
  },
  async removeProject(id) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid id");
    let removed = 0;
    let cursor: string | undefined;
    do {
      const page = await list({ ...blobAuth(), prefix: `projects/${id}/`, cursor, limit: 1000 });
      if (page.blobs.length) {
        await del(page.blobs.map((b) => b.url), blobAuth());
        removed += page.blobs.length;
      }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return removed;
  },
};

/* --------------------- Local dev store (never on Vercel) --------------------- */

const DATA_DIR = path.join(process.cwd(), ".data");
const safeKey = (key: string) => {
  if (!/^projects\/[0-9a-f-]{36}\/[a-z0-9_.-]+$/i.test(key)) throw new Error("Invalid asset key");
  return path.join(DATA_DIR, "assets", ...key.split("/"));
};
const projectFile = (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid id");
  return path.join(DATA_DIR, "projects", `${id}.json`);
};
async function writeAtomic(file: string, content: string | Uint8Array) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, content);
  // Windows/OneDrive can briefly lock the target (EPERM/EBUSY): retry, then fall back.
  for (let i = 0; i < 8; i++) {
    try {
      await fs.rename(tmp, file);
      return;
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code;
      if (code !== "EPERM" && code !== "EBUSY" && code !== "EACCES") throw e;
      await new Promise((r) => setTimeout(r, 25 * (i + 1)));
    }
  }
  await fs.writeFile(file, content);
  await fs.rm(tmp, { force: true });
}
async function readJsonFile<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch {
    return null;
  }
}

const locks = new Map<string, Promise<unknown>>();
function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  locks.set(key, run.catch(() => {}));
  return run;
}

/**
 * TEST HOOK (local development store only — this store is refused on Vercel): `.data/faults.json`
 * {"failWrites": n} makes the next n project writes throw, simulating a database outage.
 */
async function simulatedOutage() {
  const file = path.join(DATA_DIR, "faults.json");
  const f = await readJsonFile<{ failWrites?: number }>(file).catch(() => null);
  if (!f?.failWrites || f.failWrites <= 0) return;
  await fs.writeFile(file, JSON.stringify({ failWrites: f.failWrites - 1 }));
  throw new Error("Simulated database outage (local test hook)");
}

const localStore: ProjectStore = {
  async insert(rec) {
    await writeAtomic(projectFile(rec.id), JSON.stringify(rec));
  },
  async get(id, owner) {
    const rec = await readJsonFile<ProjectRecord>(projectFile(id));
    return rec && rec.owner === owner ? rec : null;
  },
  async update(rec, expectedRevision) {
    await simulatedOutage();
    // Serialise read-compare-write per project so the revision check is atomic (single dev process).
    return withLock(rec.id, async () => {
      const cur = await readJsonFile<ProjectRecord>(projectFile(rec.id));
      if (!cur || cur.owner !== rec.owner || cur.revision !== expectedRevision) return false;
      await writeAtomic(projectFile(rec.id), JSON.stringify(rec));
      return true;
    });
  },
  async listSaved(owner) {
    const dir = path.join(DATA_DIR, "projects");
    const files = await fs.readdir(dir).catch(() => [] as string[]);
    const recs = await Promise.all(
      files.filter((f) => f.endsWith(".json")).map((f) => readJsonFile<ProjectRecord>(path.join(dir, f))),
    );
    return recs
      .filter((r): r is ProjectRecord => !!r && r.owner === owner && r.status === "saved")
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },
  async remove(id, owner) {
    return withLock(id, async () => {
      const cur = await readJsonFile<ProjectRecord>(projectFile(id));
      if (!cur || cur.owner !== owner) return false;
      await fs.rm(projectFile(id), { force: true });
      return true;
    });
  },
};

const localAssets: AssetStore = {
  async put(key, bytes) {
    await writeAtomic(safeKey(key), bytes);
  },
  async get(key) {
    try {
      const body = new Uint8Array(await fs.readFile(safeKey(key)));
      return { body, contentType: contentTypeFor(key) };
    } catch {
      return null;
    }
  },
  async getBytes(key) {
    try {
      return new Uint8Array(await fs.readFile(safeKey(key)));
    } catch {
      return null;
    }
  },
  async copy(fromKey, toKey) {
    await fs.mkdir(path.dirname(safeKey(toKey)), { recursive: true });
    await fs.copyFile(safeKey(fromKey), safeKey(toKey));
  },
  async removeProject(id) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid id");
    const dir = path.join(DATA_DIR, "assets", "projects", id);
    const files = await fs.readdir(dir).catch(() => [] as string[]);
    await fs.rm(dir, { recursive: true, force: true });
    return files.length;
  },
};

export function contentTypeFor(key: string) {
  if (key.endsWith(".png")) return "image/png";
  if (key.endsWith(".webp")) return "image/webp";
  if (key.endsWith(".svg")) return "image/svg+xml";
  return "image/jpeg";
}

/** One AI call recorded outside the project record. */
export type SpendEntry = { at: string; owner: string; projectId: string; operation: string; model: string; ok: boolean; inputTokens?: number | null; outputTokens?: number | null; estUsd?: number | null };
export interface SpendLog {
  record(e: SpendEntry): Promise<void>;
  /** Most recent first; for checks and reporting. */
  list(projectId: string): Promise<SpendEntry[]>;
}

const postgresSpend: SpendLog = {
  async record(e) {
    const { sql, ready } = pg();
    await ready;
    await sql.query(
      `INSERT INTO bot_ai_spend (at, owner, project_id, operation, model, ok, input_tokens, output_tokens, est_usd) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [e.at, e.owner, e.projectId, e.operation, e.model, e.ok, e.inputTokens ?? null, e.outputTokens ?? null, e.estUsd ?? null],
    );
  },
  async list(projectId) {
    const { sql, ready } = pg();
    await ready;
    const rows = (await sql.query(`SELECT * FROM bot_ai_spend WHERE project_id = $1 ORDER BY at DESC LIMIT 500`, [projectId])) as Record<string, unknown>[];
    return rows.map((r) => ({ at: new Date(r.at as string).toISOString(), owner: r.owner as string, projectId: r.project_id as string, operation: r.operation as string, model: r.model as string, ok: r.ok as boolean, inputTokens: r.input_tokens as number | null, outputTokens: r.output_tokens as number | null, estUsd: r.est_usd === null ? null : Number(r.est_usd) }));
  },
};

const spendFile = () => path.join(DATA_DIR, "ai-spend.jsonl");
const localSpend: SpendLog = {
  async record(e) {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.appendFile(spendFile(), JSON.stringify(e) + "\n");
  },
  async list(projectId) {
    const text = await fs.readFile(spendFile(), "utf8").catch(() => "");
    return text.split("\n").filter(Boolean).map((l) => JSON.parse(l) as SpendEntry).filter((e) => e.projectId === projectId).reverse();
  },
};

export function stores(): { projects: ProjectStore; assets: AssetStore; spend: SpendLog; mode: "cloud" | "local" } {
  const mode = storageMode();
  return mode === "cloud"
    ? { projects: postgresStore, assets: blobStore, spend: postgresSpend, mode }
    : { projects: localStore, assets: localAssets, spend: localSpend, mode };
}
