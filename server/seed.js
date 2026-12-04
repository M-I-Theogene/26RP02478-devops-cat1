const { getDb } = require('./db');

async function seed() {
  const db = await getDb();

  const countResult = await db.prepare('SELECT COUNT(*) as c FROM animals').get();
  if (countResult && countResult.c > 0) {
    console.log('Database already seeded. Skipping.');
    return;
  }

  console.log('Seeding database...');

  const insertAnimal = db.prepare('INSERT INTO animals (tag, breed, born_date, status, sire, dam, notes) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const animals = [
    ['DP-001', 'Holstein Friesian', '2021-03-12', 'Milking', null, null, 'Top producer'],
    ['DP-002', 'Jersey', '2022-07-08', 'Milking', null, null, null],
    ['DP-003', 'Holstein Friesian', '2020-01-22', 'Dry', null, null, 'Due to calve soon'],
    ['DP-004', 'Guernsey', '2023-11-05', 'Pregnant', null, null, 'Due Jan 2027'],
    ['DP-005', 'Holstein Friesian', '2025-04-14', 'Calf', null, null, 'Weaned'],
    ['DP-006', 'Jersey', '2021-09-30', 'Treatment', null, null, 'Mastitis - on antibiotics'],
    ['DP-007', 'Ayrshire', '2022-02-18', 'Milking', null, null, null],
    ['DP-008', 'Holstein Friesian', '2021-05-20', 'Milking', null, null, null],
    ['DP-009', 'Jersey', '2022-03-15', 'Milking', null, null, null],
    ['DP-010', 'Holstein Friesian', '2020-08-10', 'Milking', null, null, null],
    ['DP-011', 'Guernsey', '2023-01-25', 'Pregnant', null, null, null],
    ['DP-012', 'Holstein Friesian', '2021-11-30', 'Milking', null, null, null],
    ['DP-013', 'Ayrshire', '2022-06-12', 'Milking', null, null, null],
    ['DP-014', 'Jersey', '2020-04-18', 'Dry', null, null, null],
    ['DP-015', 'Holstein Friesian', '2021-08-22', 'Milking', null, null, null],
    ['DP-016', 'Holstein Friesian', '2025-06-01', 'Calf', null, null, null],
    ['DP-017', 'Jersey', '2021-02-14', 'Milking', null, null, null],
    ['DP-018', 'Holstein Friesian', '2022-10-08', 'Milking', null, null, null],
    ['DP-019', 'Guernsey', '2021-07-19', 'Milking', null, null, null],
    ['DP-020', 'Holstein Friesian', '2020-12-03', 'Milking', null, null, null],
    ['DP-021', 'Ayrshire', '2022-04-27', 'Milking', null, null, null],
    ['DP-022', 'Jersey', '2021-01-09', 'Milking', null, null, null],
    ['DP-023', 'Holstein Friesian', '2023-03-14', 'Pregnant', null, null, null],
    ['DP-024', 'Holstein Friesian', '2021-06-25', 'Milking', null, null, null],
    ['DP-025', 'Jersey', '2022-09-11', 'Milking', null, null, null],
    ['DP-026', 'Holstein Friesian', '2020-11-17', 'Dry', null, null, null],
    ['DP-027', 'Guernsey', '2021-04-02', 'Milking', null, null, null],
    ['DP-028', 'Holstein Friesian', '2022-12-20', 'Milking', null, null, null],
    ['DP-029', 'Ayrshire', '2021-09-08', 'Milking', null, null, null],
    ['DP-030', 'Jersey', '2023-05-30', 'Pregnant', null, null, null],
    ['DP-031', 'Holstein Friesian', '2021-03-18', 'Milking', null, null, null],
    ['DP-032', 'Holstein Friesian', '2022-01-29', 'Milking', null, null, null],
    ['DP-033', 'Jersey', '2020-07-14', 'Milking', null, null, null],
    ['DP-034', 'Holstein Friesian', '2021-12-05', 'Milking', null, null, null],
    ['DP-035', 'Guernsey', '2022-08-23', 'Milking', null, null, null],
    ['DP-036', 'Holstein Friesian', '2025-02-20', 'Calf', null, null, null],
    ['DP-037', 'Ayrshire', '2021-05-11', 'Milking', null, null, null],
    ['DP-038', 'Jersey', '2020-10-06', 'Milking', null, null, null],
    ['DP-039', 'Holstein Friesian', '2022-02-17', 'Milking', null, null, null],
    ['DP-040', 'Holstein Friesian', '2021-11-22', 'Milking', null, null, null],
    ['DP-041', 'Jersey', '2023-04-09', 'Pregnant', null, null, null],
    ['DP-042', 'Holstein Friesian', '2021-08-30', 'Milking', null, null, null],
    ['DP-043', 'Guernsey', '2022-05-16', 'Milking', null, null, null],
    ['DP-044', 'Holstein Friesian', '2020-06-21', 'Dry', null, null, null],
    ['DP-045', 'Ayrshire', '2021-10-13', 'Milking', null, null, null],
    ['DP-046', 'Jersey', '2022-07-04', 'Milking', null, null, null],
    ['DP-047', 'Holstein Friesian', '2021-01-28', 'Milking', null, null, null],
  ];
  for (const a of animals) await insertAnimal.run(...a);

  const insertHealth = db.prepare('INSERT INTO health_records (animal_id, record_type, date, description, vet_name, next_followup) VALUES (?, ?, ?, ?, ?, ?)');
  const healthRecords = [
    [6, 'Treatment', '2026-08-22', 'Mastitis detected - started 5-day antibiotic course', 'Dr. Uwimana', '2026-08-27'],
    [1, 'Vaccination', '2026-08-20', 'FMD booster administered, next due in 6 months', 'Dr. Uwimana', '2027-02-20'],
    [2, 'Vaccination', '2026-08-20', 'FMD booster administered', 'Dr. Uwimana', '2027-02-20'],
    [7, 'Vaccination', '2026-08-20', 'FMD booster administered', 'Dr. Uwimana', '2027-02-20'],
    [3, 'Routine Check', '2026-08-18', 'General check - all vitals normal, BCS 3.5/5', 'Dr. Uwimana', null],
    [4, 'Pregnancy Check', '2026-08-15', 'Confirmed 4 months pregnant - due Jan 2027', 'Dr. Uwimana', '2026-09-15'],
  ];
  for (const h of healthRecords) await insertHealth.run(...h);

  const insertMilk = db.prepare('INSERT INTO milk_records (date, session, yield_liters, cows_milked, temperature, fat_percent, batch_code, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const milkRecords = [
    ['2026-08-25', 'AM', 82, 28, 4.1, 3.8, 'AM-001', 'Good quality'],
    ['2026-08-25', 'AM', 76, 28, 4.0, 3.6, 'AM-002', 'Normal'],
    ['2026-08-25', 'PM', 80, 28, 4.2, 3.9, 'PM-001', 'Excellent yield'],
    ['2026-08-25', 'PM', 74, 28, 4.1, 3.7, 'PM-002', 'Normal'],
    ['2026-08-24', 'AM', 80, 27, 4.0, 3.7, 'AM-001', null],
    ['2026-08-24', 'PM', 78, 27, 4.1, 3.8, 'PM-001', null],
    ['2026-08-23', 'AM', 78, 28, 4.1, 3.7, 'AM-001', null],
    ['2026-08-23', 'PM', 76, 28, 4.0, 3.6, 'PM-001', null],
    ['2026-08-22', 'AM', 79, 28, 4.0, 3.8, 'AM-001', null],
    ['2026-08-22', 'PM', 77, 28, 4.1, 3.7, 'PM-001', null],
    ['2026-08-21', 'AM', 76, 27, 4.1, 3.7, 'AM-001', null],
    ['2026-08-21', 'PM', 74, 27, 4.0, 3.6, 'PM-001', null],
    ['2026-08-20', 'AM', 78, 28, 4.0, 3.8, 'AM-001', null],
    ['2026-08-20', 'PM', 75, 28, 4.1, 3.7, 'PM-001', null],
  ];
  for (const m of milkRecords) await insertMilk.run(...m);

  const insertItem = db.prepare('INSERT INTO inventory_items (name, category, unit, current_stock, max_capacity, reorder_threshold, cost_per_unit, supplier) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const items = [
    ['Green Fodder', 'Fodder', 'kg', 2400, 5000, 1500, 59, 'Farm cut'],
    ['Dairy Concentrate 21%', 'Concentrate', 'kg', 480, 800, 200, 577, 'RwandaAgri Supply'],
    ['Mastitis Antibiotics', 'Medication', 'units', 12, 50, 15, 22177, 'Rwanda Vet Pharmacy'],
    ['FMD Vaccine', 'Vaccine', 'doses', 35, 60, 20, 12567, 'Rwanda Vet Pharmacy'],
    ['Calf Starter', 'Concentrate', 'kg', 200, 400, 80, 739, 'RwandaAgri Supply'],
    ['Minerals & Supplements', 'Supplement', 'kg', 45, 100, 20, 3253, 'RwandaAgri Supply'],
  ];
  for (const i of items) await insertItem.run(...i);

  const insertSale = db.prepare('INSERT INTO sales (buyer, liters, rate_per_liter, amount, date, payment_method, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const salesData = [
    ['Musanze Dairy Cooperative', 1200, 1257, 1508019, '2026-08-22', 'Bank Transfer', 'Paid', null],
    ['Kigali Fresh Foods', 900, 1301, 1170932, '2026-08-20', 'Mobile Money', 'Paid', null],
    ['Ruhengeri Market', 600, 1257, 754010, '2026-08-18', 'Cash', 'Pending', null],
    ['Musanze Dairy Cooperative', 1150, 1257, 1445924, '2026-08-15', 'Bank Transfer', 'Paid', null],
    ['Kigali Community Cafe', 250, 1359, 340044, '2026-08-12', 'Cash', 'Paid', null],
  ];
  for (const s of salesData) await insertSale.run(...s);

  const insertExpense = db.prepare('INSERT INTO expenses (category, item, amount, date, paid_to, payment_method, notes) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const expensesData = [
    ['Feed', 'Dairy concentrate', 561811, '2026-08-23', 'RwandaAgri Supply', 'Bank Transfer', '2 tons bulk'],
    ['Vet', 'Mastitis antibiotics', 266121, '2026-08-22', 'Dr. Uwimana', 'Cash', 'DP-006 treatment'],
    ['Labor', 'Weekly wages', 280905, '2026-08-21', '2 workers', 'Cash', 'Mon-Fri'],
    ['Utilities', 'Electricity', 125668, '2026-08-20', 'REG', 'Mobile Money', 'Aug bill'],
    ['Feed', 'Green fodder', 325259, '2026-08-19', 'Farm cut', 'Cash', 'Napier grass'],
  ];
  for (const e of expensesData) await insertExpense.run(...e);

  const settingsCount = await db.prepare('SELECT COUNT(*) as c FROM settings').get();
  if (settingsCount && settingsCount.c === 0) {
    await db.prepare('INSERT INTO settings (id) VALUES (1)').run();
  }

  console.log('Seed complete!');
  console.log(`  ${animals.length} animals`);
  console.log(`  ${healthRecords.length} health records`);
  console.log(`  ${milkRecords.length} milk records`);
  console.log(`  ${items.length} inventory items`);
  console.log(`  ${salesData.length} sales`);
  console.log(`  ${expensesData.length} expenses`);
}

if (require.main === module) {
  seed().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
}

module.exports = { seed };
