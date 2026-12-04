const express = require('express');
const { getDb } = require('../db');
const router = express.Router();

router.get('/', async (req, res) => {
  const db = await getDb();
  const { category } = req.query;
  let sql = 'SELECT * FROM expenses';
  const params = [];
  if (category) { sql += ' WHERE category = ?'; params.push(category); }
  sql += ' ORDER BY date DESC';
  res.json(await db.prepare(sql).all(...params));
});

router.get('/stats', async (req, res) => {
  const db = await getDb();
  const totalExpenses = (await db.prepare('SELECT COALESCE(SUM(amount), 0) as s FROM expenses').get()).s;
  const byCategory = await db.prepare('SELECT category, SUM(amount) as total FROM expenses GROUP BY category ORDER BY total DESC').all();
  const thisMonth = (await db.prepare(`SELECT COALESCE(SUM(amount), 0) as s FROM expenses
    WHERE date >= DATE_TRUNC('month', CURRENT_DATE)::date::text`).get()).s;
  res.json({ totalExpenses, byCategory, thisMonth });
});

router.get('/:id', async (req, res) => {
  const db = await getDb();
  const row = await db.prepare('SELECT * FROM expenses WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(row);
});

router.post('/', async (req, res) => {
  const db = await getDb();
  const { category, item, amount, date, paid_to, payment_method, notes } = req.body;
  if (!category || !item || amount == null || !date) return res.status(400).json({ error: 'category, item, amount, date required' });
  const result = await db.prepare('INSERT INTO expenses (category, item, amount, date, paid_to, payment_method, notes) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id')
    .run(category, item, amount, date, paid_to || null, payment_method || 'Cash', notes || null);
  res.status(201).json({ id: result.lastInsertRowid });
});

router.put('/:id', async (req, res) => {
  const db = await getDb();
  const existing = await db.prepare('SELECT * FROM expenses WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  const { category, item, amount, date, paid_to, payment_method, notes } = req.body;
  await db.prepare('UPDATE expenses SET category=?, item=?, amount=?, date=?, paid_to=?, payment_method=?, notes=? WHERE id=?')
    .run(category || existing.category, item || existing.item, amount ?? existing.amount, date || existing.date, paid_to ?? existing.paid_to, payment_method || existing.payment_method, notes ?? existing.notes, req.params.id);
  res.json({ id: Number(req.params.id), ...existing, ...req.body });
});

router.delete('/:id', async (req, res) => {
  const db = await getDb();
  const result = await db.prepare('DELETE FROM expenses WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ deleted: true });
});

module.exports = router;
