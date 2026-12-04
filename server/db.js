const { Pool, types } = require('pg');

types.setTypeParser(types.builtins.INT8, value => Number(value));

let pool = null;
let initialization = null;

const schema = [
  `CREATE TABLE IF NOT EXISTS animals (
    id SERIAL PRIMARY KEY, tag TEXT UNIQUE NOT NULL, breed TEXT NOT NULL,
    born_date TEXT, status TEXT DEFAULT 'Milking', sire TEXT, dam TEXT, notes TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP::text,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP::text
  )`,
  `CREATE TABLE IF NOT EXISTS health_records (
    id SERIAL PRIMARY KEY, animal_id INTEGER REFERENCES animals(id) ON DELETE SET NULL,
    record_type TEXT NOT NULL, date TEXT NOT NULL, description TEXT, vet_name TEXT,
    next_followup TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP::text
  )`,
  `CREATE TABLE IF NOT EXISTS milk_records (
    id SERIAL PRIMARY KEY, date TEXT NOT NULL, session TEXT NOT NULL,
    yield_liters DOUBLE PRECISION NOT NULL, cows_milked INTEGER, temperature DOUBLE PRECISION,
    fat_percent DOUBLE PRECISION, batch_code TEXT, notes TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP::text
  )`,
  `CREATE TABLE IF NOT EXISTS inventory_items (
    id SERIAL PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, unit TEXT NOT NULL,
    current_stock DOUBLE PRECISION DEFAULT 0, max_capacity DOUBLE PRECISION,
    reorder_threshold DOUBLE PRECISION, cost_per_unit DOUBLE PRECISION, supplier TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP::text,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP::text
  )`,
  `CREATE TABLE IF NOT EXISTS inventory_transactions (
    id SERIAL PRIMARY KEY, item_id INTEGER NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
    type TEXT NOT NULL, quantity DOUBLE PRECISION NOT NULL, cost DOUBLE PRECISION,
    notes TEXT, created_by TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP::text
  )`,
  `CREATE TABLE IF NOT EXISTS sales (
    id SERIAL PRIMARY KEY, buyer TEXT NOT NULL, liters DOUBLE PRECISION NOT NULL,
    rate_per_liter DOUBLE PRECISION NOT NULL, amount DOUBLE PRECISION NOT NULL,
    date TEXT NOT NULL, payment_method TEXT, status TEXT DEFAULT 'Paid', notes TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP::text
  )`,
  `CREATE TABLE IF NOT EXISTS expenses (
    id SERIAL PRIMARY KEY, category TEXT NOT NULL, item TEXT NOT NULL,
    amount DOUBLE PRECISION NOT NULL, date TEXT NOT NULL, paid_to TEXT,
    payment_method TEXT, notes TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP::text
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY, farm_name TEXT DEFAULT 'HerdHub Rwanda Dairy Cooperative',
    owner_name TEXT DEFAULT 'admin', phone TEXT DEFAULT '+250 7XX XXX XXX',
    email TEXT DEFAULT 'admin@herdhub.rw', location TEXT DEFAULT 'Musanze District, Rwanda',
    currency TEXT DEFAULT 'RWF', milk_price DOUBLE PRECISION DEFAULT 1257,
    low_stock_threshold INTEGER DEFAULT 5, date_format TEXT DEFAULT 'DD MMM YYYY',
    weight_unit TEXT DEFAULT 'Kilograms', notifications_milk INTEGER DEFAULT 1,
    notifications_health INTEGER DEFAULT 1, notifications_inventory INTEGER DEFAULT 1,
    notifications_sales INTEGER DEFAULT 0, notifications_weekly INTEGER DEFAULT 0,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP::text
  )`,
  `CREATE TABLE IF NOT EXISTS login_sessions (
    token_hash TEXT PRIMARY KEY, username TEXT NOT NULL, expires_at BIGINT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP::text
  )`,
  `CREATE TABLE IF NOT EXISTS data_migrations (
    id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP::text
  )`,
];

function parameterize(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

function createDb(poolInstance) {
  return {
    prepare(sql) {
      const text = parameterize(sql);
      return {
        async get(...params) {
          const result = await poolInstance.query(text, params);
          return result.rows[0];
        },
        async all(...params) {
          const result = await poolInstance.query(text, params);
          return result.rows;
        },
        async run(...params) {
          const result = await poolInstance.query(text, params);
          const id = result.rows[0]?.id;
          return {
            lastInsertRowid: id == null ? null : Number(id),
            changes: result.rowCount,
          };
        },
      };
    },
  };
}

async function initializeSchema(poolInstance) {
  for (const statement of schema) {
    await poolInstance.query(statement);
  }
}

async function getDb() {
  if (!pool) {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL must be set to connect to PostgreSQL.');
    }

    pool = new Pool({ connectionString: process.env.DATABASE_URL });
    initialization = initializeSchema(pool).catch(async error => {
      await pool.end();
      pool = null;
      initialization = null;
      throw error;
    });
  }

  await initialization;
  return createDb(pool);
}

async function closeDb() {
  if (!pool) return;
  await pool.end();
  pool = null;
  initialization = null;
}

module.exports = { getDb, closeDb };
