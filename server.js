require('dotenv').config();
const express = require('express');
const session = require('express-session');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'cambiar-esta-clave';
const SESSION_SECRET = process.env.SESSION_SECRET || 'dev-secret-cambiar';

const DATA_FILE = path.join(__dirname, 'data', 'data.json');
const UPLOADS_DIR = path.join(__dirname, 'public', 'uploads');

// Hash de la contraseña admin en memoria (se recalcula al iniciar, a partir del .env)
const ADMIN_PASS_HASH = bcrypt.hashSync(ADMIN_PASS, 10);

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 12 } // 12hs
}));

// ---------- utilidades de datos ----------
function readData() {
  const raw = fs.readFileSync(DATA_FILE, 'utf-8');
  return JSON.parse(raw);
}
function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}
function slugify(s) {
  return s
    .toString()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}
function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
}

// ---------- auth middleware ----------
function requireAuth(req, res, next) {
  if (req.session && req.session.isAdmin) return next();
  return res.status(401).json({ error: 'No autenticado' });
}

// ---------- login / logout ----------
app.post('/api/admin/login', (req, res) => {
  const { usuario, clave } = req.body;
  if (usuario === ADMIN_USER && bcrypt.compareSync(clave || '', ADMIN_PASS_HASH)) {
    req.session.isAdmin = true;
    return res.json({ ok: true });
  }
  return res.status(401).json({ ok: false, error: 'Usuario o contraseña incorrectos' });
});
app.post('/api/admin/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});
app.get('/api/admin/session', (req, res) => {
  res.json({ isAdmin: !!(req.session && req.session.isAdmin) });
});

// ---------- subida de imágenes (protegida) ----------
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const base = slugify(path.basename(file.originalname, path.extname(file.originalname)));
    cb(null, `${base}-${Date.now()}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 }, // 8MB
  fileFilter: (req, file, cb) => {
    if (/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) return cb(null, true);
    cb(new Error('Formato de imagen no soportado'));
  }
});
app.post('/api/admin/upload', requireAuth, upload.single('archivo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No se recibió ningún archivo' });
  res.json({ url: `/uploads/${req.file.filename}` });
});

// ---------- API pública: datos completos para la app ----------
app.get('/api/data', (req, res) => {
  try {
    const data = readData();
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: 'No se pudo leer la información' });
  }
});

// ---------- API admin: congreso ----------
app.put('/api/admin/congreso', requireAuth, (req, res) => {
  const data = readData();
  data.congreso = { ...data.congreso, ...req.body };
  writeData(data);
  res.json({ ok: true, congreso: data.congreso });
});

// ---------- API admin: helper genérico de CRUD por colección ----------
function crudRoutes(collectionName, idPrefix, onCreate) {
  // listar (uso interno del panel; ya viene todo en /api/data también)
  app.get(`/api/admin/${collectionName}`, requireAuth, (req, res) => {
    const data = readData();
    res.json(data[collectionName] || []);
  });
  // crear
  app.post(`/api/admin/${collectionName}`, requireAuth, (req, res) => {
    const data = readData();
    const item = { id: newId(idPrefix), ...req.body };
    if (typeof onCreate === 'function') onCreate(item);
    data[collectionName] = data[collectionName] || [];
    data[collectionName].push(item);
    writeData(data);
    res.json({ ok: true, item });
  });
  // editar
  app.put(`/api/admin/${collectionName}/:id`, requireAuth, (req, res) => {
    const data = readData();
    const list = data[collectionName] || [];
    const idx = list.findIndex(x => x.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'No encontrado' });
    list[idx] = { ...list[idx], ...req.body, id: list[idx].id };
    writeData(data);
    res.json({ ok: true, item: list[idx] });
  });
  // borrar
  app.delete(`/api/admin/${collectionName}/:id`, requireAuth, (req, res) => {
    const data = readData();
    const list = data[collectionName] || [];
    const next = list.filter(x => x.id !== req.params.id);
    data[collectionName] = next;
    writeData(data);
    res.json({ ok: true });
  });
}

// nota: "programa", "avalan" y "sponsors" tienen id autogenerado; "fotos", "organizan" y "contactos" también.
crudRoutes('programa', 'act', (item) => { item.codigoModerador = genCodigo(); });
crudRoutes('avalan', 'aval');
crudRoutes('sponsors', 'spon');
crudRoutes('fotos', 'foto');
crudRoutes('organizan', 'org');
crudRoutes('contactos', 'cont');

// crear en lote (para la importación masiva desde el panel)
app.post('/api/admin/programa/bulk', requireAuth, (req, res) => {
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (!items.length) return res.status(400).json({ error: 'No se recibieron actividades' });
  const data = readData();
  const created = items.map(it => ({
    id: newId('act'),
    codigoModerador: genCodigo(),
    dia: it.dia, hora: it.hora, tipo: it.tipo, bloque: it.bloque,
    titulo: it.titulo, disertantes: it.disertantes || [], extra: it.extra || '', sala: it.sala || ''
  }));
  data.programa = (data.programa || []).concat(created);
  writeData(data);
  res.json({ ok: true, count: created.length });
});

function genCodigo() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin caracteres ambiguos
  let s = '';
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

// regenerar el código de moderador de una actividad (por si se filtró o hay que renovarlo)
app.post('/api/admin/programa/:id/regenerar-codigo', requireAuth, (req, res) => {
  const data = readData();
  const item = (data.programa || []).find(x => x.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'No encontrado' });
  item.codigoModerador = genCodigo();
  writeData(data);
  res.json({ ok: true, codigoModerador: item.codigoModerador });
});

// ---------- Preguntas al orador ----------
// Un asistente envía una pregunta para una actividad puntual (público, sin login).
app.post('/api/preguntas', (req, res) => {
  const { actividadId, texto, nombre } = req.body;
  if (!actividadId || !texto || !texto.trim()) {
    return res.status(400).json({ error: 'Falta la actividad o el texto de la pregunta' });
  }
  const data = readData();
  const actividad = (data.programa || []).find(x => x.id === actividadId);
  if (!actividad) return res.status(404).json({ error: 'Actividad no encontrada' });

  const pregunta = {
    id: newId('preg'),
    actividadId,
    texto: texto.trim().slice(0, 500),
    nombre: (nombre || '').trim().slice(0, 80),
    fecha: new Date().toISOString(),
    leida: false
  };
  data.preguntas = data.preguntas || [];
  data.preguntas.push(pregunta);
  writeData(data);
  res.json({ ok: true });
});

// El orador/coordinador ve SOLO las preguntas de su actividad, usando el código privado.
// Nadie más puede verlas sin ese código (no requiere cuenta ni login).
app.get('/api/preguntas/:actividadId', (req, res) => {
  const { codigo } = req.query;
  const data = readData();
  const actividad = (data.programa || []).find(x => x.id === req.params.actividadId);
  if (!actividad) return res.status(404).json({ error: 'Actividad no encontrada' });
  if (!codigo || codigo.toUpperCase() !== actividad.codigoModerador) {
    return res.status(403).json({ error: 'Código incorrecto' });
  }
  const preguntas = (data.preguntas || [])
    .filter(p => p.actividadId === req.params.actividadId)
    .sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  res.json({ actividad: { titulo: actividad.titulo, hora: actividad.hora }, preguntas });
});

// marcar una pregunta como leída (el moderador, con su mismo código)
app.patch('/api/preguntas/:id', (req, res) => {
  const { codigo } = req.query;
  const data = readData();
  const pregunta = (data.preguntas || []).find(p => p.id === req.params.id);
  if (!pregunta) return res.status(404).json({ error: 'No encontrada' });
  const actividad = (data.programa || []).find(x => x.id === pregunta.actividadId);
  if (!actividad || !codigo || codigo.toUpperCase() !== actividad.codigoModerador) {
    return res.status(403).json({ error: 'Código incorrecto' });
  }
  pregunta.leida = !!req.body.leida;
  writeData(data);
  res.json({ ok: true });
});

// vista de administrador: todas las preguntas de todas las actividades (requiere login admin)
app.get('/api/admin/preguntas', requireAuth, (req, res) => {
  const data = readData();
  const actByid = new Map((data.programa || []).map(a => [a.id, a]));
  const preguntas = (data.preguntas || [])
    .slice()
    .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
    .map(p => ({ ...p, actividadTitulo: actByid.get(p.actividadId)?.titulo || '(actividad borrada)' }));
  res.json(preguntas);
});
app.delete('/api/admin/preguntas/:id', requireAuth, (req, res) => {
  const data = readData();
  data.preguntas = (data.preguntas || []).filter(p => p.id !== req.params.id);
  writeData(data);
  res.json({ ok: true });
});


// ---------- reordenar programa (opcional, drag&drop simple por índice) ----------
app.put('/api/admin/programa-orden', requireAuth, (req, res) => {
  const { ids } = req.body; // array de ids en el nuevo orden
  const data = readData();
  const map = new Map(data.programa.map(x => [x.id, x]));
  data.programa = ids.map(id => map.get(id)).filter(Boolean);
  writeData(data);
  res.json({ ok: true });
});

// ---------- archivos estáticos ----------
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/admin', express.static(path.join(__dirname, 'public', 'admin')));
app.use('/', express.static(path.join(__dirname, 'public', 'app')));

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
  console.log(`Panel admin en http://localhost:${PORT}/admin`);
});
