const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');
const { Pool } = require('pg');
const { getDb, closeDb } = require('./db');

const SQLITE_PATH = process.env.SQLITE_DB_PATH || path.join(__dirname, 'dairy-pro.db');
const TABLES = [
  'animals',
  'health_records',
  'milk_records',
  'inventory_items',
  'inventory_transactions',
  'sales',
  'expenses',
  'settings',
  'data_migrations',
];

function quoteIdentifier(identifier) {
  if (!/^[a-z_][a-z0-9_]*$/i.test(identifier)) {
    throw new Error(`Unexpected SQLite column name: ${identifier}`);
  }
  return `"${identifier}"`;
}

async function migrate() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL must be set to connect to PostgreSQL.');
  }
  if (!fs.existsSync(SQLITE_PATH)) {
    throw new Error(`SQLite database not found: ${SQLITE_PATH}`);
  }

  const SQL = await initSqlJs();
  const sqlite = new SQL.Database(fs.readFileSync(SQLITE_PATH));
  const counts = {};
  const db = await getDb();
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    for (const table of TABLES) {
      const count = await db.prepare(`SELECT COUNT(*) AS count FROM "${table}"`).get();
      if (count.count > 0) {
        throw new Error(`PostgreSQL table "${table}" is not empty; refusing to import into it.`);
      }
    }

    await client.query('BEGIN');
    for (const table of TABLES) {
      const source = sqlite.exec(`SELECT * FROM "${table}"`)[0];
      if (!source || source.values.length === 0) {
        counts[table] = 0;
        continue;
      }

      const columns = source.columns.map(quoteIdentifier);
      const placeholders = source.columns.map((_, index) => `$${index + 1}`);
      const insert = `INSERT INTO "${table}" (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`;
      for (const row of source.values) {
        await client.query(insert, row);
      }
      counts[table] = source.values.length;
    }

    for (const table of TABLES.filter(name => name !== 'settings' && name !== 'data_migrations')) {
      await client.query(
        `SELECT setval(pg_get_serial_sequence($1, 'id'), COALESCE(MAX(id), 1), COUNT(*) > 0) FROM "${table}"`,
        [`public.${table}`],
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    sqlite.close();
    await pool.end();
    await closeDb();
  }

  for (const [table, count] of Object.entries(counts)) {
    console.log(`${table}: ${count} rows imported`);
  }
  console.log('SQLite data imported into PostgreSQL. Existing SQLite file was not modified.');
}

migrate().catch(error => {
  console.error('SQLite-to-PostgreSQL migration failed:', error);
  process.exitCode = 1;
});
