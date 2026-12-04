const express = require('express');
const { getDb } = require('../db');
const router = express.Router();

router.get('/', async (req, res) => {
  const db = await getDb();
  const { status, search } = req.query;
  let sql = 'SELECT * FROM animals';
  const params = [];
  const conditions = [];
  if (status) { conditions.push('status = ?'); params.push(status); }
  if (search) { conditions.push('(tag ILIKE ? OR breed ILIKE ?)'); params.push(`%${search}%`, `%${search}%`); }
  if (conditions.length) sql += ' WHERE ' + conditions.join(' AND ');
  sql += ' ORDER BY id ASC';
  res.json(await db.prepare(sql).all(...params));
});

router.get('/stats', async (req, res) => {
  const db = await getDb();
  const total = (await db.prepare('SELECT COUNT(*) as c FROM animals').get()).c;
  const byStatus = await db.prepare('SELECT status, COUNT(*) as count FROM animals GROUP BY status').all();
  const healthy = (await db.prepare("SELECT COUNT(*) as c FROM animals WHERE status = 'Milking' OR status = 'Dry'").get()).c;
  const treatment = (await db.prepare("SELECT COUNT(*) as c FROM animals WHERE status = 'Treatment'").get()).c;
  const vaccinationsDue = (await db.prepare(`SELECT COUNT(*) as c FROM health_records
    WHERE next_followup <= (CURRENT_DATE + INTERVAL '30 days')::date::text
      AND next_followup >= CURRENT_DATE::text`).get()).c;
  res.json({ total, healthy, treatment, vaccinationsDue, byStatus });
});

router.get('/:id', async (req, res) => {
  const db = await getDb();
  const row = await db.prepare('SELECT * FROM animals WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json(row);
});

router.post('/', async (req, res) => {
  const db = await getDb();
  const { tag, breed, born_date, status, sire, dam, notes } = req.body;
  if (!tag || !breed) return res.status(400).json({ error: 'tag and breed required' });
  try {
    const result = await db.prepare('INSERT INTO animals (tag, breed, born_date, status, sire, dam, notes) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id').run(tag, breed, born_date || null, status || 'Milking', sire || null, dam || null, notes || null);
    res.status(201).json({ id: result.lastInsertRowid, tag, breed, born_date, status: status || 'Milking' });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Tag already exists' });
    throw e;
  }
});

router.put('/:id', async (req, res) => {
  const db = await getDb();
  const existing = await db.prepare('SELECT * FROM animals WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Not found' });
  const { tag, breed, born_date, status, sire, dam, notes } = req.body;
  await db.prepare('UPDATE animals SET tag=?, breed=?, born_date=?, status=?, sire=?, dam=?, notes=?, updated_at=CURRENT_TIMESTAMP::text WHERE id=?')
    .run(tag || existing.tag, breed || existing.breed, born_date || existing.born_date, status || existing.status, sire ?? existing.sire, dam ?? existing.dam, notes ?? existing.notes, req.params.id);
  res.json({ id: Number(req.params.id), ...existing, ...req.body });
});

router.delete('/:id', async (req, res) => {
  const db = await getDb();
  const result = await db.prepare('DELETE FROM animals WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ deleted: true });
});

router.get('/health/all', async (req, res) => {
  const db = await getDb();
  const { animal_id } = req.query;
  let sql = 'SELECT h.*, a.tag as animal_tag FROM health_records h LEFT JOIN animals a ON h.animal_id = a.id';
  const params = [];
  if (animal_id) { sql += ' WHERE h.animal_id = ?'; params.push(animal_id); }
  sql += ' ORDER BY h.date DESC';
  res.json(await db.prepare(sql).all(...params));
});

router.post('/health', async (req, res) => {
  const db = await getDb();
  const { animal_id, record_type, date, description, vet_name, next_followup } = req.body;
  if (!record_type || !date) return res.status(400).json({ error: 'record_type and date required' });
  const result = await db.prepare('INSERT INTO health_records (animal_id, record_type, date, description, vet_name, next_followup) VALUES (?, ?, ?, ?, ?, ?) RETURNING id')
    .run(animal_id || null, record_type, date, description || null, vet_name || null, next_followup || null);
  res.status(201).json({ id: result.lastInsertRowid });
});

module.exports = router;
