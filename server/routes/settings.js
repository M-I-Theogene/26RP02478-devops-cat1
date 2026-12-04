const express = require('express');
const { getDb } = require('../db');
const router = express.Router();

router.get('/', async (req, res) => {
  const db = await getDb();
  const settings = await db.prepare('SELECT * FROM settings WHERE id = 1').get();
  if (!settings) {
    await db.prepare('INSERT INTO settings (id) VALUES (1)').run();
    return res.json(await db.prepare('SELECT * FROM settings WHERE id = 1').get());
  }
  res.json(settings);
});

router.put('/', async (req, res) => {
  const db = await getDb();
  let settings = await db.prepare('SELECT * FROM settings WHERE id = 1').get();
  if (!settings) {
    await db.prepare('INSERT INTO settings (id) VALUES (1)').run();
    settings = await db.prepare('SELECT * FROM settings WHERE id = 1').get();
  }
  const { farm_name, owner_name, phone, email, location, milk_price, low_stock_threshold, date_format, weight_unit, notifications_milk, notifications_health, notifications_inventory, notifications_sales, notifications_weekly } = req.body;
  await db.prepare(`UPDATE settings SET
    farm_name=?, owner_name=?, phone=?, email=?, location=?,
    currency=?, milk_price=?, low_stock_threshold=?, date_format=?, weight_unit=?,
    notifications_milk=?, notifications_health=?, notifications_inventory=?,
    notifications_sales=?, notifications_weekly=?, updated_at=CURRENT_TIMESTAMP::text
    WHERE id=1`).run(
    farm_name ?? settings.farm_name, owner_name ?? settings.owner_name,
    phone ?? settings.phone, email ?? settings.email, location ?? settings.location,
    'RWF', milk_price ?? settings.milk_price,
    low_stock_threshold ?? settings.low_stock_threshold, date_format ?? settings.date_format,
    weight_unit ?? settings.weight_unit, notifications_milk ?? settings.notifications_milk,
    notifications_health ?? settings.notifications_health, notifications_inventory ?? settings.notifications_inventory,
    notifications_sales ?? settings.notifications_sales, notifications_weekly ?? settings.notifications_weekly
  );
  res.json(await db.prepare('SELECT * FROM settings WHERE id = 1').get());
});

module.exports = router;
