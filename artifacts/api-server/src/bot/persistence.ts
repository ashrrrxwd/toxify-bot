import { db, botStateTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { exportState, importState, type PersistedState } from "./store.js";
import { logger } from "../lib/logger.js";

const SNAPSHOT_KEY = "snapshot";
const SAVE_INTERVAL_MS = 15_000;
const FLUSH_TIMEOUT_MS = 3_000;
const DATE_TAG = "__date";

// JSON.stringify converts Date via toJSON before the replacer runs, so we read
// the original value off the holder (`this[key]`) to detect Date instances.
function replacer(this: Record<string, unknown>, key: string, value: unknown): unknown {
  const original = this[key];
  if (original instanceof Date) return { [DATE_TAG]: original.toISOString() };
  return value;
}

function reviver(_key: string, value: unknown): unknown {
  if (value && typeof value === "object" && DATE_TAG in value) {
    const iso = (value as Record<string, unknown>)[DATE_TAG];
    if (typeof iso === "string") return new Date(iso);
  }
  return value;
}

let saveTimer: ReturnType<typeof setInterval> | null = null;
let currentSave: Promise<void> | null = null;

export async function loadState(): Promise<void> {
  try {
    const rows = await db
      .select()
      .from(botStateTable)
      .where(eq(botStateTable.key, SNAPSHOT_KEY))
      .limit(1);
    if (rows.length === 0) {
      logger.info("No persisted bot state found — starting fresh");
      return;
    }
    const parsed = JSON.parse(rows[0].data, reviver) as PersistedState;
    importState(parsed);
    logger.info("Bot state restored from database");
  } catch (err) {
    logger.warn({ err }, "Failed to load bot state — starting fresh");
  }
}

async function persistSnapshot(): Promise<void> {
  const json = JSON.stringify(exportState(), replacer);
  await db
    .insert(botStateTable)
    .values({ key: SNAPSHOT_KEY, data: json })
    .onConflictDoUpdate({
      target: botStateTable.key,
      set: { data: json, updatedAt: new Date() },
    });
}

// Serializes saves: while one is in flight, concurrent callers await the same
// promise instead of being silently dropped.
export async function saveState(): Promise<void> {
  if (currentSave) return currentSave;
  currentSave = (async () => {
    try {
      await persistSnapshot();
    } catch (err) {
      logger.warn({ err }, "Failed to save bot state");
    } finally {
      currentSave = null;
    }
  })();
  return currentSave;
}

// Guarantees the latest in-memory state reaches the database: waits for any
// in-flight save to finish, then performs one final save pass. Used on shutdown.
export async function flushState(): Promise<void> {
  if (currentSave) {
    try {
      await currentSave;
    } catch {
      // ignored — a fresh save pass runs below regardless
    }
  }
  await saveState();
}

function withTimeout(p: Promise<void>, ms: number): Promise<void> {
  return Promise.race([
    p,
    new Promise<void>((resolve) => setTimeout(resolve, ms)),
  ]);
}

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "Flushing bot state before shutdown");
  if (saveTimer) clearInterval(saveTimer);
  await withTimeout(flushState(), FLUSH_TIMEOUT_MS);
  process.exit(0);
}

export function startPersistence(): void {
  saveTimer = setInterval(() => {
    void saveState();
  }, SAVE_INTERVAL_MS);
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
  process.once("SIGINT", () => void shutdown("SIGINT"));
}
