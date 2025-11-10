// filepath: m:\Fllam\src\db\database.ts
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
export const openDb = async () => {
    return open({
        filename: './queue.db',
        driver: sqlite3.Database
    });
};
export async function initializeDb() {
    const db = await openDb();
    await db.exec(`
        CREATE TABLE IF NOT EXISTS jobs (
            id TEXT PRIMARY KEY,
            command TEXT NOT NULL,
            state TEXT NOT NULL,
            attempts INTEGER NOT NULL DEFAULT 0,
            max_retries INTEGER NOT NULL DEFAULT 3,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            retry_at TEXT,
            output TEXT
        );
    `);
    await db.exec(`
        CREATE TABLE IF NOT EXISTS dlq (
            id TEXT PRIMARY KEY,
            command TEXT NOT NULL,
            state TEXT NOT NULL,
            attempts INTEGER NOT NULL,
            max_retries INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            output TEXT
        );
    `);
    await db.exec(`
        CREATE TABLE IF NOT EXISTS config (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
    `);
    await db.close();
}
//# sourceMappingURL=database.js.map