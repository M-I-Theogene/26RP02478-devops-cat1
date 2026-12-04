const express = require('express');
const { getDb } = require('../db');
const router = express.Router();

router.get('/', async (req, res) => {
  const db = await getDb();
  const { status, buyer } = req.query;
  let sql = 'SELECT * FROM sales';
  const params = [];
  const conditions = [];
  if (status) { conditions.push('status = ?'); params.push(status); }
  if (buyer) { conditions.push('buyer ILIKE ?'); params.push(`%${buyer}%`); }
  if (conditions.length) sql += ' WHERE ' + conditions.join(' AND ');
  sql += ' ORDER BY date DESC';
  res.json(await db.prepare(sql).all(...params));
});

router.get('/stats', async (req, res) => {
  const db = await getDb();
  const totalRevenue = (await db.prepare("SELECT COALESCE(SUM(amount), 0) as s FROM sales WHERE status = 'Paid'").get()).s;
  const totalLiters = (await db.prepare('SELECT COALESCE(SUM(liters), 0) as s FROM sales').get()).s;
  const totalExpenses = (await db.prepare('SELECT COALESCE(SUM(amount), 0) as s FROM expenses').get()).s;
  const buyers = (await db.prepare('SELECT COUNT(DISTINCT buyer) as c FROM sales').get()).c;
  const avgRate = (await db.prepare('SELECT COALESCE(AVG(rate_per_liter), 0) as a FROM sales').get()).a;
  const profitTrend = await db.prepare(`
    SELECT date, SUM(amount) as revenue FROM sales GROUP BY date ORDER BY date ASC
  `).all();
  res.json({ totalRevenue, totalLiters, totalExpenses, buyers, avgRate, profitTrend });
});

router.get('/:id', async (req, res) => {
  const db = await getDb();
  const row = await db.prepare('SELECT * FROM sales WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(row);
});

router.post('/', async (req, res) => {
  const db = await getDb();
  const { buyer, liters, rate_per_liter, amount, date, payment_method, status, notes } = req.body;
  if (!buyer || liters == null || rate_per_liter == null || !date) return res.status(400).json({ error: 'buyer, liters, rate_per_liter, date required' });
  const finalAmount = amount || (liters * rate_per_liter);
  const result = await db.prepare('INSERT INTO sales (buyer, liters, rate_per_liter, amount, date, payment_method, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id')
    .run(buyer, liters, rate_per_liter, finalAmount, date, payment_method || 'Cash', status || 'Paid', notes || null);
  res.status(201).json({ id: result.lastInsertRowid, amount: finalAmount });
});

router.put('/:id', async (req, res) => {
  const db = await getDb();
  const existing = await db.prepare('SELECT * FROM sales WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  const { buyer, liters, rate_per_liter, amount, date, payment_method, status, notes } = req.body;
  const finalAmount = amount ?? (liters * rate_per_liter);
  await db.prepare('UPDATE sales SET buyer=?, liters=?, rate_per_liter=?, amount=?, date=?, payment_method=?, status=?, notes=? WHERE id=?')
    .run(buyer || existing.buyer, liters ?? existing.liters, rate_per_liter ?? existing.rate_per_liter, finalAmount ?? existing.amount, date || existing.date, payment_method || existing.payment_method, status || existing.status, notes ?? existing.notes, req.params.id);
  res.json({ id: Number(req.params.id), ...existing, ...req.body });
});

router.delete('/:id', async (req, res) => {
  const db = await getDb();
  const result = await db.prepare('DELETE FROM sales WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ deleted: true });
});

module.exports = router;
