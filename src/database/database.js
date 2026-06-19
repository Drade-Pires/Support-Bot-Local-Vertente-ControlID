import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import initSqlJs from "sql.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function createDatabase(dbPath, appResourcePath) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const SQL = await initSqlJs({
    locateFile: (file) => {
      const packagedPath = appResourcePath ? path.join(appResourcePath, file) : "";
      if (packagedPath && fs.existsSync(packagedPath)) {
        return packagedPath;
      }
      return path.join(__dirname, "../../node_modules/sql.js/dist", file);
    }
  });

  const existingData = fs.existsSync(dbPath) ? fs.readFileSync(dbPath) : undefined;
  const db = new SQL.Database(existingData);

  db.run(`
    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      path TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Geral',
      page_count INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      sources TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Geral',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  ensureColumn(db, "documents", "category", "TEXT NOT NULL DEFAULT 'Geral'");
  ensureColumn(db, "documents", "page_count", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "questions", "category", "TEXT NOT NULL DEFAULT 'Geral'");
  persist(db, dbPath);

  return {
    addDocument(document) {
      db.run("INSERT INTO documents (name, path, content, category, page_count) VALUES (?, ?, ?, ?, ?)", [
        document.name,
        document.path,
        document.content,
        document.category || "Geral",
        document.pageCount || 1
      ]);
      persist(db, dbPath);
      return { lastInsertRowid: lastDocumentId(db) };
    },

    listDocuments() {
      return queryRows(
        db,
        "SELECT id, name, path, category, created_at FROM documents ORDER BY created_at DESC"
      );
    },

    getAllDocumentsWithContent() {
      return queryRows(
        db,
        "SELECT id, name, path, content, category, page_count, created_at FROM documents ORDER BY created_at DESC"
      );
    },

    deleteDocument(id) {
      db.run("DELETE FROM documents WHERE id = ?", [id]);
      persist(db, dbPath);
      return { changes: db.getRowsModified() };
    },

    saveQuestion(entry) {
      db.run("INSERT INTO questions (question, answer, sources, category) VALUES (?, ?, ?, ?)", [
        entry.question,
        entry.answer,
        entry.sources,
        entry.category || "Geral"
      ]);
      persist(db, dbPath);
      return { lastInsertRowid: lastQuestionId(db) };
    },

    listQuestions() {
      return queryRows(
        db,
        "SELECT id, question, answer, sources, category, created_at FROM questions ORDER BY created_at ASC"
      ).map((item) => ({
        ...item,
        sources: safeJsonParse(item.sources, [])
      }));
    },

    clearQuestions() {
      db.run("DELETE FROM questions");
      persist(db, dbPath);
      return { changes: db.getRowsModified() };
    }
  };
}

function queryRows(db, sql, params = []) {
  const statement = db.prepare(sql);
  statement.bind(params);

  const rows = [];
  while (statement.step()) {
    rows.push(statement.getAsObject());
  }
  statement.free();
  return rows;
}

function ensureColumn(db, tableName, columnName, definition) {
  const columns = queryRows(db, `PRAGMA table_info(${tableName})`);
  const exists = columns.some((column) => column.name === columnName);
  if (!exists) {
    db.run(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
  }
}

function lastDocumentId(db) {
  const result = db.exec("SELECT id FROM documents ORDER BY id DESC LIMIT 1");
  return result[0]?.values?.[0]?.[0] || 0;
}

function lastQuestionId(db) {
  const result = db.exec("SELECT id FROM questions ORDER BY id DESC LIMIT 1");
  return result[0]?.values?.[0]?.[0] || 0;
}

function persist(db, dbPath) {
  fs.writeFileSync(dbPath, Buffer.from(db.export()));
}

function safeJsonParse(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}
