---
name: Persistence snapshot reset & flush race
description: Why you can't clear DB-backed in-memory state via restart, and the shutdown-flush coalescing rule.
---

## Resetting a DB-backed in-memory snapshot

The bot persists a single `bot_state` snapshot: load-on-boot + flush-on-shutdown + periodic save. This means **a normal restart conserves state** — you cannot wipe seeded/test data by deleting the DB row and restarting, because the dying process's SIGTERM flush re-writes its in-memory copy before the new process loads, and the running process re-saves every 15s anyway.

**How to actually reset:** temporarily make `loadState()` early-`return` (skip import), restart so the bot boots with empty memory, wait one periodic-save cycle (>15s) so it overwrites the row with an empty snapshot, verify, then revert the edit and restart. Racing the row-delete against a restart is not reliable.

**Why:** flush-on-exit + load-on-boot is exactly the persistence guarantee working as designed; the only way to clear is a boot whose memory starts empty.

## Shutdown flush must not be gated by a plain boolean

An in-flight `saving` boolean that makes `saveState()` return immediately turns the shutdown flush into a no-op: `await saveState()` resolves instantly while the real write is still running, then `process.exit()` kills it → latest state lost.

**Rule:** serialize saves via a shared in-flight promise (callers `await` the same promise), and give shutdown a dedicated `flushState()` that awaits any in-flight save **then** does one final save pass, wrapped in a timeout guard.
