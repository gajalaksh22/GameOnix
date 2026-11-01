require('dotenv').config();
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const db = require('./db');
const { generateGame } = require('./agents/pipeline');

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
if (!process.env.JWT_SECRET) console.warn('[warn] JWT_SECRET not set - using an insecure dev secret.');

const app = express();
app.use(express.json({ limit: '50kb' }));
app.use(cookieParser());

// ---------- auth helpers ----------
function sign(user) {
  return jwt.sign({ uid: user.id }, JWT_SECRET, { expiresIn: '7d' });
}
function setCookie(res, token) {
  res.cookie('gx_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 3600 * 1000,
  });
}
function currentUser(req) {
  try {
    const { uid } = jwt.verify(req.cookies.gx_token, JWT_SECRET);
    return db.findUserById(uid) || null;
  } catch {
    return null;
  }
}
function requireAuth(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'Please log in first.' });
  req.user = user;
  next();
}

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });
const genLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip, message: { error: 'Hourly generation limit reached. Try again later.' } });

// ---------- pages ----------
// "/" -> login page, or straight to the studio if already logged in
app.get('/', (req, res) => {
  if (currentUser(req)) return res.redirect('/studio');
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});
// The studio (prompt page) is only reachable after login
app.get('/studio', (req, res) => {
  if (!currentUser(req)) return res.redirect('/');
  res.sendFile(path.join(__dirname, 'public', 'studio.html'));
});
app.use('/assets', express.static(path.join(__dirname, 'public', 'assets')));

// ---------- auth API ----------
app.post('/api/register', authLimiter, async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name?.trim() || !/^\S+@\S+\.\S+$/.test(email || '') || (password || '').length < 8)
    return res.status(400).json({ error: 'Enter a name, a valid email and a password of 8+ characters.' });
  if (db.findUserByEmail(email)) return res.status(409).json({ error: 'That email is already registered.' });
  const user = db.createUser({ name: name.trim().slice(0, 60), email, passwordHash: await bcrypt.hash(password, 10) });
  setCookie(res, sign(user));
  res.json({ ok: true });
});

app.post('/api/login', authLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  const user = email && db.findUserByEmail(email);
  if (!user || !(await bcrypt.compare(password || '', user.passwordHash)))
    return res.status(401).json({ error: 'Wrong email or password.' });
  setCookie(res, sign(user));
  res.json({ ok: true });
});

app.post('/api/logout', (req, res) => {
  res.clearCookie('gx_token');
  res.json({ ok: true });
});

app.get('/api/me', requireAuth, (req, res) =>
  res.json({ name: req.user.name, email: req.user.email, since: req.user.createdAt }));

// ---------- game API ----------
// Streams newline-delimited JSON: agent progress events, then a final "result" event.
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const STYLES = ['Platformer', 'Top Down', 'Maze', 'Space Shooter', 'Racing', 'Collection', 'Flappy Bird', 'Custom'];
const STATUSES = ['published', 'in_progress', 'archived'];

app.post('/api/generate', requireAuth, genLimiter, async (req, res) => {
  const prompt = (req.body?.prompt || '').trim();
  const level = LEVELS.includes(req.body?.level) ? req.body.level : 'Beginner';
  const style = STYLES.includes(req.body?.style) ? req.body.style : 'Custom';
  if (prompt.length < 5 || prompt.length > 1000)
    return res.status(400).json({ error: 'Describe your game in 5-1000 characters.' });

  // Extra hints for the agents, built from the form choices
  let fullPrompt = prompt;
  if (style !== 'Custom') fullPrompt += `\nGame style / genre: ${style}.`;
  fullPrompt += `\nComplexity: ${level} (Beginner = simple mechanics; Intermediate = a few mechanics and enemy types; Advanced = richer mechanics, multiple levels or phases).`;

  res.setHeader('Content-Type', 'application/x-ndjson');
  res.setHeader('Cache-Control', 'no-cache');
  res.flushHeaders();
  const emit = (evt) => res.write(JSON.stringify(evt) + '\n');

  try {
    const { title, html } = await generateGame(fullPrompt, emit);
    const game = db.saveGame({ userId: req.user.id, prompt, title, html, style, level });
    emit({ type: 'result', id: game.id, title, html });
  } catch (err) {
    console.error('[generate]', err);
    emit({ type: 'error', error: err.message || 'Generation failed.' });
  }
  res.end();
});

app.get('/api/games', requireAuth, (req, res) => res.json(db.listGames(req.user.id)));

app.get('/api/games/:id', requireAuth, (req, res) => {
  const game = db.getGame(req.params.id, req.user.id);
  if (!game) return res.status(404).json({ error: 'Game not found.' });
  res.json(game);
});

app.patch('/api/games/:id', requireAuth, (req, res) => {
  const status = req.body?.status;
  if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  const game = db.setGameStatus(req.params.id, req.user.id, status);
  if (!game) return res.status(404).json({ error: 'Game not found.' });
  res.json({ ok: true });
});

app.delete('/api/games/:id', requireAuth, (req, res) => {
  if (!db.deleteGame(req.params.id, req.user.id)) return res.status(404).json({ error: 'Game not found.' });
  res.json({ ok: true });
});

app.listen(PORT, () => console.log(`Gameonix running -> http://localhost:${PORT}`));
