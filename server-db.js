const Database = require("better-sqlite3");

const db = new Database("./server-users.db");

// Create table immediately (no serialize needed)
db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE,
        password TEXT,
        isPrivileged INTEGER DEFAULT 0
    )
`);

module.exports = db;