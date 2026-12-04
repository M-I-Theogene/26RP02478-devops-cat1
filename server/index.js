require('express-async-errors');

const express = require('express');
const cors = require('cors');
const path = require('path');
const { seed } = require('./seed');
const { getDb } = require('./db');
const { router: authRouter, requireAuth } = require('./routes/auth');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false, limit: '10kb' }));

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));

app.use('/assets', express.static(path.join(__dirname, '..', 'public', 'assets')));

app.use(authRouter);

app.get('/healthz', async (req, res) => {
  const db = await getDb();
  await db.prepare('SELECT 1 AS connected').get();
  res.json({ status: 'ok', database: 'connected' });
});

app.use(requireAuth);

app.use('/api/herd', require('./routes/herd'));
app.use('/api/milk', require('./routes/milk'));
app.use('/api/inventory', require('./routes/inventory'));
app.use('/api/sales', require('./routes/sales'));
app.use('/api/expenses', require('./routes/expenses'));
app.use('/api/settings', require('./routes/settings'));

async function getHerdStats(db) {
  const total = (await db.prepare('SELECT COUNT(*) as c FROM animals').get()).c;
  const byStatus = await db.prepare('SELECT status, COUNT(*) as count FROM animals GROUP BY status').all();
  const healthy = (await db.prepare("SELECT COUNT(*) as c FROM animals WHERE status IN ('Milking','Dry')").get()).c;
  const treatment = (await db.prepare("SELECT COUNT(*) as c FROM animals WHERE status = 'Treatment'").get()).c;
  const vaccinationsDue = (await db.prepare(`SELECT COUNT(*) as c FROM health_records
    WHERE next_followup <= (CURRENT_DATE + INTERVAL '30 days')::date::text
      AND next_followup >= CURRENT_DATE::text`).get()).c;
  return { total, byStatus, healthy, treatment, vaccinationsDue };
}

async function getMilkToday(db) {
  const today = new Date().toISOString().split('T')[0];
  const rows = await db.prepare('SELECT session, SUM(yield_liters) as total, SUM(cows_milked) as cows FROM milk_records WHERE date = ? GROUP BY session').all(today);
  let am = 0, pm = 0, cows = 0;
  rows.forEach(r => { if (r.session === 'AM') { am = r.total; cows = Math.max(cows, r.cows); } else { pm = r.total; cows = Math.max(cows, r.cows); } });
  return { total: am + pm, am, pm, cows_milked: cows };
}

async function getMilkStats(db) {
  const days7 = await db.prepare(`SELECT date, SUM(yield_liters) as total FROM milk_records
    WHERE date >= (CURRENT_DATE - INTERVAL '7 days')::date::text GROUP BY date ORDER BY date`).all();
  return { days7 };
}

async function getInventoryStats(db) {
  const items = await db.prepare('SELECT * FROM inventory_items').all();
  let fodder = 0, concentrate = 0, medication = 0;
  items.forEach(i => {
    if (i.category === 'Fodder') fodder = i.current_stock;
    else if (i.category === 'Concentrate') concentrate += i.current_stock;
    else medication += i.current_stock;
  });
  return { fodder, concentrate, medication, daysCover: Math.round((fodder + concentrate) / 350) };
}

async function getSalesStats(db) {
  const totalRevenue = (await db.prepare('SELECT COALESCE(SUM(amount),0) as t FROM sales').get()).t;
  const totalExpenses = (await db.prepare('SELECT COALESCE(SUM(amount),0) as t FROM expenses').get()).t;
  const buyers = (await db.prepare('SELECT COUNT(DISTINCT buyer) as c FROM sales').get()).c;
  const profitTrend = await db.prepare('SELECT date, SUM(amount) as revenue FROM sales GROUP BY date ORDER BY date DESC LIMIT 30').all();
  return { totalRevenue, totalExpenses, buyers, profitTrend };
}

async function getExpenseStats(db) {
  const byCategory = await db.prepare('SELECT category, SUM(amount) as total FROM expenses GROUP BY category').all();
  return { byCategory };
}

app.get('/', async (req, res) => {
  const db = await getDb();
  const herdStats = await getHerdStats(db);
  const milkToday = await getMilkToday(db);
  const milkStats = await getMilkStats(db);
  const salesStats = await getSalesStats(db);
  res.render('dashboard', { pageTitle: 'Dashboard', activePage: 'dashboard', herdStats, milkToday, milkStats, salesStats });
});

app.get('/herd', async (req, res) => {
  const db = await getDb();
  const animals = await db.prepare('SELECT * FROM animals ORDER BY id').all();
  const stats = await getHerdStats(db);
  const healthRecords = await db.prepare('SELECT h.*, a.tag as animal_tag FROM health_records h LEFT JOIN animals a ON h.animal_id = a.id ORDER BY h.date DESC').all();
  res.render('herd', { pageTitle: 'Herd & Health', activePage: 'herd', animals, stats, healthRecords });
});

app.get('/milk', async (req, res) => {
  const db = await getDb();
  const milkToday = await getMilkToday(db);
  const milkStats = await getMilkStats(db);
  const recentRecords = await db.prepare('SELECT * FROM milk_records ORDER BY date DESC, session DESC LIMIT 10').all();
  res.render('milk', { pageTitle: 'Milk Production', activePage: 'milk', milkToday, stats: milkStats, recentRecords });
});

app.get('/inventory', async (req, res) => {
  const db = await getDb();
  const items = await db.prepare('SELECT * FROM inventory_items ORDER BY id').all();
  const stats = await getInventoryStats(db);
  res.render('inventory', { pageTitle: 'Inventory & Feed', activePage: 'inventory', items, stats });
});

app.get('/sales', async (req, res) => {
  const db = await getDb();
  const sales = await db.prepare('SELECT * FROM sales ORDER BY date DESC LIMIT 10').all();
  const expenses = await db.prepare('SELECT * FROM expenses ORDER BY date DESC LIMIT 10').all();
  const salesStats = await getSalesStats(db);
  const expStats = await getExpenseStats(db);
  res.render('sales', { pageTitle: 'Sales & Accounting', activePage: 'sales', sales, expenses, salesStats, expStats });
});

app.get('/settings', async (req, res) => {
  const db = await getDb();
  const settings = await db.prepare('SELECT * FROM settings WHERE id = 1').get();
  res.render('settings', { pageTitle: 'Settings', activePage: 'settings', settings });
});

app.use((error, req, res, next) => {
  console.error('Request failed:', error);
  if (res.headersSent) return next(error);
  if (req.path.startsWith('/api/')) return res.status(500).json({ error: 'Internal server error' });
  return res.status(500).send('Internal server error');
});

seed().then(() => {
  app.listen(PORT, HOST, () => {
    console.log(`\n  HerdHub server running at http://${HOST}:${PORT}\n`);
  });
}).catch(e => {
  console.error('Failed to seed database:', e);
  process.exit(1);
});
