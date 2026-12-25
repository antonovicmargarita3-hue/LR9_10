const { App, HttpError } = require('./app');
const fs = require('fs');
const path = require('path');

const app = new App();
const soldiersPath = path.join(__dirname, 'data', 'soldiers.json');
const unitsPath    = path.join(__dirname, 'data', 'units.json');

const readData  = (p) => JSON.parse(fs.readFileSync(p, 'utf-8'));
const writeData = (p, data) => fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf-8');

const nextId = (items) => (items.length ? Math.max(...items.map(i => i.id)) + 1 : 1);

// ---------- Валидация ----------
function validateSoldier(body, isPartial = false) {
  const errors = [];
  const required = ['fullName', 'rank', 'age', 'isActive', 'enlistmentDate', 'skills'];

  if (!isPartial) {
    for (const f of required) if (body[f] === undefined) errors.push(`Поле ${f} обязательно`);
  }
  if (body.fullName !== undefined && (typeof body.fullName !== 'string' || !body.fullName.trim()))
    errors.push('fullName должен быть непустой строкой');
  if (body.rank !== undefined && (typeof body.rank !== 'string' || !body.rank.trim()))
    errors.push('rank должен быть непустой строкой');
  if (body.age !== undefined && (typeof body.age !== 'number' || body.age < 18 || body.age > 100))
    errors.push('age должен быть числом от 18 до 100');
  if (body.isActive !== undefined && typeof body.isActive !== 'boolean')
    errors.push('isActive должен быть boolean');
  if (body.enlistmentDate !== undefined &&
      (typeof body.enlistmentDate !== 'string' || isNaN(Date.parse(body.enlistmentDate))))
    errors.push('enlistmentDate должен быть корректной датой');
  if (body.skills !== undefined && !Array.isArray(body.skills))
    errors.push('skills должен быть массивом');

  return errors;
}

function validateUnit(body, isPartial = false) {
  const errors = [];
  const required = ['name', 'type', 'personnelCount', 'isCombatReady', 'formationDate', 'equipment'];

  if (!isPartial) {
    for (const f of required) if (body[f] === undefined) errors.push(`Поле ${f} обязательно`);
  }
  if (body.name !== undefined && (typeof body.name !== 'string' || !body.name.trim()))
    errors.push('name должен быть непустой строкой');
  if (body.type !== undefined && (typeof body.type !== 'string' || !body.type.trim()))
    errors.push('type должен быть непустой строкой');
  if (body.personnelCount !== undefined && (typeof body.personnelCount !== 'number' || body.personnelCount < 1))
    errors.push('personnelCount должен быть числом > 0');
  if (body.isCombatReady !== undefined && typeof body.isCombatReady !== 'boolean')
    errors.push('isCombatReady должен быть boolean');
  if (body.formationDate !== undefined &&
      (typeof body.formationDate !== 'string' || isNaN(Date.parse(body.formationDate))))
    errors.push('formationDate должен быть корректной датой');
  if (body.equipment !== undefined && !Array.isArray(body.equipment))
    errors.push('equipment должен быть массивом');

  return errors;
}

// ---------- Middleware логирования ----------
app.use(async (req, res) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
});

// ---------- Задание 7: маршруты регистрируются через app.get/post/put/patch/delete ----------

// главная
app.get('/', (req, res) => {
  res.send('Армейский API. Используй /soldiers и /units');
});

// ---- SOLDIERS ----
app.get('/soldiers', (req, res) => {
  res.json(readData(soldiersPath));
});

app.get('/soldiers/:id', (req, res) => {
  const soldiers = readData(soldiersPath);
  const soldier = soldiers.find(s => s.id === Number(req.params.id));
  if (!soldier) return res.status(404).json({ error: 'Солдат не найден' });
  res.json(soldier);
});

app.post('/soldiers', (req, res) => {
  const errors = validateSoldier(req.body);
  if (errors.length) return res.status(400).json({ errors });

  const soldiers = readData(soldiersPath);
  const newSoldier = {
    id: nextId(soldiers),
    fullName: req.body.fullName,
    rank: req.body.rank,
    age: req.body.age,
    isActive: req.body.isActive,
    enlistmentDate: req.body.enlistmentDate,
    skills: req.body.skills
  };
  soldiers.push(newSoldier);
  writeData(soldiersPath, soldiers);
  res.status(201).json(newSoldier);
});

app.put('/soldiers/:id', (req, res) => {
  const soldiers = readData(soldiersPath);
  const id = Number(req.params.id);
  const idx = soldiers.findIndex(s => s.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Солдат не найден' });

  const errors = validateSoldier(req.body);
  if (errors.length) return res.status(400).json({ errors });

  const updated = {
    id,
    fullName: req.body.fullName,
    rank: req.body.rank,
    age: req.body.age,
    isActive: req.body.isActive,
    enlistmentDate: req.body.enlistmentDate,
    skills: req.body.skills
  };
  soldiers[idx] = updated;
  writeData(soldiersPath, soldiers);
  res.json(updated);
});

app.patch('/soldiers/:id', (req, res) => {
  const soldiers = readData(soldiersPath);
  const id = Number(req.params.id);
  const idx = soldiers.findIndex(s => s.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Солдат не найден' });

  const errors = validateSoldier(req.body, true);
  if (errors.length) return res.status(400).json({ errors });

  const updated = { ...soldiers[idx], ...req.body, id };
  soldiers[idx] = updated;
  writeData(soldiersPath, soldiers);
  res.json(updated);
});

app.delete('/soldiers/:id', (req, res) => {
  const soldiers = readData(soldiersPath);
  const id = Number(req.params.id);
  const idx = soldiers.findIndex(s => s.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Солдат не найден' });

  const removed = soldiers.splice(idx, 1)[0];
  writeData(soldiersPath, soldiers);
  res.json({ message: 'Солдат удалён', removed });
});

// ---- UNITS ----
app.get('/units', (req, res) => {
  res.json(readData(unitsPath));
});

app.get('/units/:id', (req, res) => {
  const units = readData(unitsPath);
  const unit = units.find(u => u.id === Number(req.params.id));
  if (!unit) return res.status(404).json({ error: 'Подразделение не найдено' });
  res.json(unit);
});

app.post('/units', (req, res) => {
  const errors = validateUnit(req.body);
  if (errors.length) return res.status(400).json({ errors });

  const units = readData(unitsPath);
  const newUnit = {
    id: nextId(units),
    name: req.body.name,
    type: req.body.type,
    personnelCount: req.body.personnelCount,
    isCombatReady: req.body.isCombatReady,
    formationDate: req.body.formationDate,
    equipment: req.body.equipment
  };
  units.push(newUnit);
  writeData(unitsPath, units);
  res.status(201).json(newUnit);
});

app.put('/units/:id', (req, res) => {
  const units = readData(unitsPath);
  const id = Number(req.params.id);
  const idx = units.findIndex(u => u.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Подразделение не найдено' });

  const errors = validateUnit(req.body);
  if (errors.length) return res.status(400).json({ errors });

  const updated = {
    id,
    name: req.body.name,
    type: req.body.type,
    personnelCount: req.body.personnelCount,
    isCombatReady: req.body.isCombatReady,
    formationDate: req.body.formationDate,
    equipment: req.body.equipment
  };
  units[idx] = updated;
  writeData(unitsPath, units);
  res.json(updated);
});

app.patch('/units/:id', (req, res) => {
  const units = readData(unitsPath);
  const id = Number(req.params.id);
  const idx = units.findIndex(u => u.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Подразделение не найдено' });

  const errors = validateUnit(req.body, true);
  if (errors.length) return res.status(400).json({ errors });

  const updated = { ...units[idx], ...req.body, id };
  units[idx] = updated;
  writeData(unitsPath, units);
  res.json(updated);
});

app.delete('/units/:id', (req, res) => {
  const units = readData(unitsPath);
  const id = Number(req.params.id);
  const idx = units.findIndex(u => u.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Подразделение не найдено' });

  const removed = units.splice(idx, 1)[0];
  writeData(unitsPath, units);
  res.json({ message: 'Подразделение удалено', removed });
});

// ---- Обработчик ошибок (задание 5, но оставляем) ----
app.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({
    error: err.expose ? err.message : 'Внутренняя ошибка сервера'
  });
});

// ---- Задание 6: app.listen(PORT, handler) ----
app.listen(3000, () => {
  console.log('Сервер запущен на http://localhost:3000');
});
