require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const fs = require('fs-extra');
const path = require('path');

const app = express();
app.use(bodyParser.json());

// config
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'change_this_to_strong_secret';
const DATA_FILE = path.join(__dirname, 'store.json'); // stores hashed password + pv
const SCRIPT_FILE = path.join(__dirname, 'script.user.js'); // তোমার userscript এখানে রাখবে

// ensure store exists
async function initStore() {
  if (!(await fs.pathExists(DATA_FILE))) {
    const defaultObj = {
      passwordHash: null,
      pv: 1
    };
    await fs.writeJson(DATA_FILE, defaultObj, { spaces: 2 });
  }
}
initStore();

async function readStore() { return await fs.readJson(DATA_FILE); }
async function writeStore(obj) { await fs.writeJson(DATA_FILE, obj, { spaces: 2 }); }

// helper: require auth (JWT)
async function verifyToken(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ error: 'Missing token' });
  const token = auth.slice(7);

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const store = await readStore();
    if (!store.passwordHash) return res.status(403).json({ error: 'No password set' });
    if (!payload.pv || payload.pv !== store.pv) return res.status(401).json({ error: 'Token invalid/expired' });
    req.auth = payload;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Token invalid' });
  }
}

// endpoint: set initial password (only if none set)
app.post('/init-password', async (req, res) => {
  const { password } = req.body;
  if (!password || password.length < 6) return res.status(400).json({ error: 'Password min length 6' });
  const store = await readStore();
  if (store.passwordHash) return res.status(403).json({ error: 'Password already set' });

  const hash = await bcrypt.hash(password, 12);
  store.passwordHash = hash;
  store.pv = 1;
  await writeStore(store);
  res.json({ ok: true });
});

// login: provide password => get JWT
app.post('/login', async (req, res) => {
  const { password } = req.body;
  if (!password) return res.status(400).json({ error: 'Password required' });

  const store = await readStore();
  if (!store.passwordHash) return res.status(403).json({ error: 'No password set' });

  const ok = await bcrypt.compare(password, store.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

  const token = jwt.sign({ pv: store.pv }, JWT_SECRET, { expiresIn: '15m' }); // ছোট মেয়াদ
  res.json({ token, expiresIn: 15 * 60 });
});

// change password: requires valid token (so only logged-in user can change)
app.post('/change-password', verifyToken, async (req, res) => {
  const { newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) return res.status(400).json({ error: 'New password min length 6' });

  const store = await readStore();
  const newHash = await bcrypt.hash(newPassword, 12);
  store.passwordHash = newHash;
  store.pv = (store.pv || 0) + 1; // increment => invalidate old tokens
  await writeStore(store);
  res.json({ ok: true, pv: store.pv });
});

// serve script: requires token (so each fetch is authenticated)
app.get('/script', verifyToken, async (req, res) => {
  if (!(await fs.pathExists(SCRIPT_FILE))) return res.status(404).send('Script not found');
  const script = await fs.readFile(SCRIPT_FILE, 'utf8');
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.send(script);
});

// optional: health
app.get('/health', (req, res) => res.json({ ok: true }));

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
