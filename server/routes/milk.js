const express = require('express');
const { getDb } = require('../db');
const router = express.Router();

router.get('/', async (req, res) => {
  const db = await getDb();
  const { date, session } = req.query;
  let sql = 'SELECT * FROM milk_records';
  const params = [];
  const conditions = [];
  if (date) { conditions.push('date = ?'); params.push(date); }
  if (session) { conditions.push('session = ?'); params.push(session); }
  if (conditions.length) sql += ' WHERE ' + conditions.join(' AND ');
  sql += ' ORDER BY date DESC, session DESC';
  res.json(await db.prepare(sql).all(...params));
});

router.get('/today', async (req, res) => {
  const db = await getDb();
  const today = new Date().toISOString().split('T')[0];
  const rows = await db.prepare('SELECT * FROM milk_records WHERE date = ? ORDER BY session DESC').all(today);
  let am = 0, pm = 0, cows = 0;
  for (const r of rows) {
    if (r.session === 'AM') am += r.yield_liters;
    else pm += r.yield_liters;
    cows = r.cows_milked || cows;
  }
  res.json({ date: today, am, pm, total: am + pm, cows_milked: cows, records: rows });
});

router.get('/stats', async (req, res) => {
  const db = await getDb();
  const days7 = await db.prepare(`
    SELECT date, SUM(yield_liters) as total
    FROM milk_records
    WHERE date >= (CURRENT_DATE - INTERVAL '7 days')::date::text
    GROUP BY date ORDER BY date ASC
  `).all();
  const days30 = await db.prepare(`
    SELECT date, SUM(yield_liters) as total
    FROM milk_records
    WHERE date >= (CURRENT_DATE - INTERVAL '30 days')::date::text
    GROUP BY date ORDER BY date ASC
  `).all();
  const avgPerCow = await db.prepare(`
    SELECT AVG(yield_liters / NULLIF(cows_milked, 0)) as avg
    FROM milk_records WHERE date >= (CURRENT_DATE - INTERVAL '7 days')::date::text
  `).get();
  res.json({ days7, days30, avgPerCow: avgPerCow?.avg || 0 });
});

router.post('/', async (req, res) => {
  const db = await getDb();
  const { date, session, yield_liters, cows_milked, temperature, fat_percent, batch_code, notes } = req.body;
  if (!date || !session || yield_liters == null) return res.status(400).json({ error: 'date, session, yield_liters required' });
  const result = await db.prepare('INSERT INTO milk_records (date, session, yield_liters, cows_milked, temperature, fat_percent, batch_code, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id')
    .run(date, session, yield_liters, cows_milked || null, temperature || null, fat_percent || null, batch_code || null, notes || null);
  res.status(201).json({ id: result.lastInsertRowid });
});

router.put('/:id', async (req, res) => {
  const db = await getDb();
  const existing = await db.prepare('SELECT * FROM milk_records WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  const { date, session, yield_liters, cows_milked, temperature, fat_percent, batch_code, notes } = req.body;
  await db.prepare('UPDATE milk_records SET date=?, session=?, yield_liters=?, cows_milked=?, temperature=?, fat_percent=?, batch_code=?, notes=? WHERE id=?')
    .run(date || existing.date, session || existing.session, yield_liters ?? existing.yield_liters, cows_milked ?? existing.cows_milked, temperature ?? existing.temperature, fat_percent ?? existing.fat_percent, batch_code ?? existing.batch_code, notes ?? existing.notes, req.params.id);
  res.json({ id: Number(req.params.id), ...existing, ...req.body });
});

router.delete('/:id', async (req, res) => {
  const db = await getDb();
  const result = await db.prepare('DELETE FROM milk_records WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ deleted: true });
});

module.exports = router;
