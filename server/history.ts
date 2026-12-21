import { Database } from "bun:sqlite";
import { mkdirSync, closeSync, openSync } from "node:fs";
import { join } from "node:path";

type Turn = { seq: number; role: "user" | "assistant"; text: string };
type Chat = { id: string; title: string | null; updatedAt: string };
export type WorkThread = { id: string; conversationId: string; title: string; updatedAt: string };
export const isThreadId = (id: unknown): id is string => typeof id === "string" && /^ses_[\w-]{1,100}$/.test(id);
export const excerpt = (text: string, limit: number) => text.length > limit ? text.slice(0, limit - 1) + "…" : text;
const now = () => new Date().toISOString();

export function openHistory(dir: string) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const path = join(dir, "conversations.sqlite");
  closeSync(openSync(path, "a", 0o600));
  const db = new Database(path, { strict: true });
  db.exec(`PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS chats(id TEXT PRIMARY KEY, title TEXT, updatedAt TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS streams(id TEXT PRIMARY KEY, conversationId TEXT NOT NULL REFERENCES chats(id));
    CREATE TABLE IF NOT EXISTS turns(seq INTEGER PRIMARY KEY, streamId TEXT NOT NULL REFERENCES streams(id),
      key TEXT NOT NULL, role TEXT NOT NULL, text TEXT NOT NULL, UNIQUE(streamId, role, key));
    CREATE TABLE IF NOT EXISTS threads(id TEXT PRIMARY KEY, conversationId TEXT NOT NULL REFERENCES chats(id),
      title TEXT NOT NULL, updatedAt TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS thread_locks(id TEXT PRIMARY KEY, expires INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS streams_chat ON streams(conversationId);
    CREATE INDEX IF NOT EXISTS threads_chat ON threads(conversationId, updatedAt);`);
  const chat = (id: string) => db.query<Chat, [string]>("SELECT * FROM chats WHERE id = ?").get(id);
  const stream = (id: string) => db.query<{ conversationId: string }, [string]>("SELECT conversationId FROM streams WHERE id = ?").get(id)?.conversationId;
  const thread = (id: string) => db.query<WorkThread, [string]>("SELECT * FROM threads WHERE id = ?").get(id);
  const threads = (id?: string, limit = 40, offset = 0) => id
    ? db.query<WorkThread, [string, number, number]>("SELECT * FROM threads WHERE conversationId = ? ORDER BY updatedAt DESC, id DESC LIMIT ? OFFSET ?").all(id, limit, offset)
    : db.query<WorkThread, [number, number]>("SELECT * FROM threads ORDER BY updatedAt DESC, id DESC LIMIT ? OFFSET ?").all(limit, offset);
  const turns = (id: string, limit: number, before = Number.MAX_SAFE_INTEGER) => db.query<Turn, [string, number, number]>(`
    SELECT seq, role, text FROM turns JOIN streams ON streams.id = streamId WHERE conversationId = ? AND seq < ?
    ORDER BY seq DESC LIMIT ?`).all(id, before, limit).reverse();
  const touch = (id: string) => db.run("UPDATE chats SET updatedAt=? WHERE id=?", [now(), id]);
  return {
    close: () => db.close(), chat, stream, thread, threads, turns,
    list(offset: number) {
      return db.query<Chat, [number]>(`SELECT * FROM chats WHERE title IS NOT NULL OR
        EXISTS(SELECT 1 FROM threads WHERE conversationId=chats.id) ORDER BY updatedAt DESC, id DESC LIMIT 21 OFFSET ?`).all(offset);
    },
    start: db.transaction((id: string, resume?: string) => {
      const conversationId = resume || id;
      db.run("INSERT OR IGNORE INTO chats VALUES (?, NULL, ?)", [conversationId, now()]);
      db.run("INSERT INTO streams VALUES (?, ?)", [id, conversationId]);
      return conversationId;
    }),
    append: db.transaction((id: string, key: string, role: Turn["role"], text: string) => {
      const conversationId = stream(id);
      if (!conversationId) return false;
      const { changes } = db.run("INSERT OR IGNORE INTO turns(streamId,key,role,text) VALUES (?,?,?,?)", [id,key,role,text]);
      if (changes) {
        if (role === "user") db.run("UPDATE chats SET title=? WHERE id=? AND coalesce(title,'')=''", [excerpt(text.replace(/\s+/g, " "), 75), conversationId]);
        else db.run("UPDATE chats SET title='' WHERE id=? AND title IS NULL", [conversationId]);
        touch(conversationId);
      }
      return true;
    }),
    recordThread: db.transaction((id: string, conversationId: string, title: string) => {
      db.run("INSERT OR IGNORE INTO threads VALUES (?, ?, ?, ?)", [id, conversationId, title, now()]);
      touch(conversationId);
    }),
    touchThread(id: string) {
      db.run("UPDATE threads SET updatedAt=? WHERE id=?", [now(), id]);
      const owned = thread(id);
      if (owned) touch(owned.conversationId);
    },
    lockThread(id: string, expires: number) {
      return db.run(`INSERT INTO thread_locks VALUES (?,?) ON CONFLICT(id) DO UPDATE SET expires=excluded.expires
        WHERE thread_locks.expires < ?`, [id, expires, Date.now()]).changes === 1;
    },
    unlockThread(id: string, expires: number) {
      db.run("DELETE FROM thread_locks WHERE id=? AND expires=?", [id, expires]);
    },
  };
}

export function historyContext(history: ReturnType<typeof openHistory>, id: string) {
  const chat = history.chat(id);
  const turns = history.turns(id, 12).map(({ role, text }) => ({ role, text: excerpt(text, 440) }));
  const threads = history.threads(id, 8).map(({ id, title }) => ({ id, title }));
  return JSON.stringify({ topic: chat?.title, recentTurns: turns, linkedThreads: threads });
}
