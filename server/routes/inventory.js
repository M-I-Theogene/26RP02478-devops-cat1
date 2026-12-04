const express = require('express');
const { getDb } = require('../db');
const router = express.Router();

router.get('/', async (req, res) => {
  const db = await getDb();
  const { category } = req.query;
  let sql = 'SELECT * FROM inventory_items';
  const params = [];
  if (category) { sql += ' WHERE category = ?'; params.push(category); }
  sql += ' ORDER BY name ASC';
  res.json(await db.prepare(sql).all(...params));
});

router.get('/stats', async (req, res) => {
  const db = await getDb();
  const items = await db.prepare('SELECT * FROM inventory_items').all();
  let totalValue = 0;
  const lowStock = [];
  for (const i of items) {
    totalValue += i.current_stock * i.cost_per_unit;
    if (i.current_stock <= i.reorder_threshold) lowStock.push(i.name);
  }
  const fodder = items.filter(i => i.category === 'Fodder').reduce((s, i) => s + i.current_stock, 0);
  const concentrate = items.filter(i => i.category === 'Concentrate').reduce((s, i) => s + i.current_stock, 0);
  const medication = items.filter(i => i.category === 'Medication').reduce((s, i) => s + i.current_stock, 0);
  const daysCover = fodder > 0 ? Math.round(fodder / 130) : 0;
  res.json({ totalItems: items.length, totalValue, lowStock, fodder, concentrate, medication, daysCover });
});

router.get('/transactions', async (req, res) => {
  const db = await getDb();
  const { item_id } = req.query;
  let sql = 'SELECT t.*, i.name as item_name FROM inventory_transactions t JOIN inventory_items i ON t.item_id = i.id';
  const params = [];
  if (item_id) { sql += ' WHERE t.item_id = ?'; params.push(item_id); }
  sql += ' ORDER BY t.created_at DESC';
  res.json(await db.prepare(sql).all(...params));
});

router.get('/:id', async (req, res) => {
  const db = await getDb();
  const row = await db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(row);
});

router.post('/', async (req, res) => {
  const db = await getDb();
  const { name, category, unit, current_stock, max_capacity, reorder_threshold, cost_per_unit, supplier } = req.body;
  if (!name || !category || !unit) return res.status(400).json({ error: 'name, category, unit required' });
  const result = await db.prepare('INSERT INTO inventory_items (name, category, unit, current_stock, max_capacity, reorder_threshold, cost_per_unit, supplier) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id')
    .run(name, category, unit, current_stock || 0, max_capacity || null, reorder_threshold || null, cost_per_unit || null, supplier || null);
  res.status(201).json({ id: result.lastInsertRowid });
});

router.put('/:id', async (req, res) => {
  const db = await getDb();
  const existing = await db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  const { name, category, unit, current_stock, max_capacity, reorder_threshold, cost_per_unit, supplier } = req.body;
  await db.prepare('UPDATE inventory_items SET name=?, category=?, unit=?, current_stock=?, max_capacity=?, reorder_threshold=?, cost_per_unit=?, supplier=?, updated_at=CURRENT_TIMESTAMP::text WHERE id=?')
    .run(name || existing.name, category || existing.category, unit || existing.unit, current_stock ?? existing.current_stock, max_capacity ?? existing.max_capacity, reorder_threshold ?? existing.reorder_threshold, cost_per_unit ?? existing.cost_per_unit, supplier ?? existing.supplier, req.params.id);
  res.json({ id: Number(req.params.id), ...existing, ...req.body });
});

router.delete('/:id', async (req, res) => {
  const db = await getDb();
  const result = await db.prepare('DELETE FROM inventory_items WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ deleted: true });
});

router.post('/transaction', async (req, res) => {
  const db = await getDb();
  const { item_id, type, quantity, cost, notes, created_by } = req.body;
  if (!item_id || !type || quantity == null) return res.status(400).json({ error: 'item_id, type, quantity required' });
  const item = await db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(item_id);
  if (!item) return res.status(404).json({ error: 'Item not found' });
  const newStock = type === 'in' ? item.current_stock + quantity : item.current_stock - quantity;
  if (newStock < 0) return res.status(400).json({ error: 'Insufficient stock' });
  await db.prepare('UPDATE inventory_items SET current_stock = ?, updated_at = CURRENT_TIMESTAMP::text WHERE id = ?').run(newStock, item_id);
  const result = await db.prepare('INSERT INTO inventory_transactions (item_id, type, quantity, cost, notes, created_by) VALUES (?, ?, ?, ?, ?, ?) RETURNING id')
    .run(item_id, type, quantity, cost || null, notes || null, created_by || null);
  res.status(201).json({ id: result.lastInsertRowid, new_stock: newStock });
});

module.exports = router;
