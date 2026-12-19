import * as SQLite from "expo-sqlite";

export type SavedExchange = {
  id: number;
  question: string;
  answer: string;
  createdAt: string;
};

export type CachedChatMessage = {
  role: "farmer" | "assistant";
  text: string;
  note?: string;
  language?: "kn" | "hi" | "te" | "en";
  imageUri?: string;
  sources?: string[];
};

let database: Promise<SQLite.SQLiteDatabase> | undefined;

async function getDatabase() {
  database ??= SQLite.openDatabaseAsync("kisansahayak.db");
  const db = await database;
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS exchanges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS chat_session (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      messages_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  return db;
}

export async function saveExchange(question: string, answer: string) {
  const db = await getDatabase();
  await db.runAsync("INSERT INTO exchanges (question, answer) VALUES (?, ?)", question, answer);
  await db.runAsync(
    "DELETE FROM exchanges WHERE id NOT IN (SELECT id FROM exchanges ORDER BY id DESC LIMIT 20)",
  );
}

export async function getRecentExchanges(): Promise<SavedExchange[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: number;
    question: string;
    answer: string;
    created_at: string;
  }>("SELECT id, question, answer, created_at FROM exchanges ORDER BY id DESC LIMIT 20");
  return rows.map(({ created_at, ...row }) => ({ ...row, createdAt: created_at }));
}

export async function saveChatMessages(messages: CachedChatMessage[]) {
  const db = await getDatabase();
  const trimmed = messages.slice(-40);
  await db.runAsync(
    `INSERT INTO chat_session (id, messages_json, updated_at)
     VALUES (1, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(id) DO UPDATE SET
       messages_json = excluded.messages_json,
       updated_at = CURRENT_TIMESTAMP`,
    JSON.stringify(trimmed),
  );
}

export async function loadChatMessages(): Promise<CachedChatMessage[]> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ messages_json: string }>(
    "SELECT messages_json FROM chat_session WHERE id = 1",
  );
  if (!row?.messages_json) {
    return [];
  }
  try {
    const parsed = JSON.parse(row.messages_json) as unknown;
    return Array.isArray(parsed) ? (parsed as CachedChatMessage[]) : [];
  } catch {
    return [];
  }
}

export async function clearExchanges() {
  const db = await getDatabase();
  await db.runAsync("DELETE FROM exchanges");
  await db.runAsync("DELETE FROM chat_session");
}
