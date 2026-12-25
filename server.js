const App = require('./app');
const fs = require('fs');
const path = require('path');

const app = new App();
const soldiersPath = path.join(__dirname, 'data', 'soldiers.json');
const unitsPath = path.join(__dirname, 'data', 'units.json');
function readData(filePath) {
  const data = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(data);
}

function writeData(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}
app.get('/soldiers', (req, res) => {
  const soldiers = readData(soldiersPath);
  res.json(soldiers);
});
app.get('/soldiers/:id', (req, res) => {
  const soldiers = readData(soldiersPath);
  const id = Number(req.params.id);

  const soldier = soldiers.find(s => s.id === id);

  if (!soldier) {
    return res.status(404).json({ error: 'Солдат не найден' });
  }

  res.json(soldier);
});
app.get('/units', (req, res) => {
  const units = readData(unitsPath);
  res.json(units);
});
app.get('/units/:id', (req, res) => {
  const units = readData(unitsPath);
  const id = Number(req.params.id);

  const unit = units.find(u => u.id === id);

  if (!unit) {
    return res.status(404).json({ error: 'Подразделение не найдено' });
  }

  res.json(unit);
});
app.get('/', (req, res) => {
  res.send('Армейский API. Используй /soldiers и /units');
});

app.listen(3000, () => {
  console.log('Сервер запущен на http://localhost:3000');
});