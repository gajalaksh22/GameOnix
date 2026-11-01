// Tiny JSON-file "database" (users + saved games). Fine for a starter project.
// For production, swap this file for SQLite/Postgres/MongoDB - the exported
// functions are the only thing the rest of the app uses.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const FILE = path.join(__dirname, 'data', 'db.json');
let db = { users: [], games: [] };

if (fs.existsSync(FILE)) {
  try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { /* start fresh */ }
}

function save() {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
}

const id = () => crypto.randomUUID();

module.exports = {
  findUserByEmail: (email) => db.users.find((u) => u.email === email.toLowerCase()),
  findUserById: (uid) => db.users.find((u) => u.id === uid),
  createUser: ({ name, email, passwordHash }) => {
    const user = { id: id(), name, email: email.toLowerCase(), passwordHash, createdAt: Date.now() };
    db.users.push(user);
    save();
    return user;
  },
  saveGame: ({ userId, prompt, title, html, style = 'Custom', level = 'Beginner' }) => {
    const game = { id: id(), userId, prompt, title, html, style, level, status: 'published', createdAt: Date.now() };
    db.games.push(game);
    save();
    return game;
  },
  listGames: (userId) =>
    db.games
      .filter((g) => g.userId === userId)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((g) => ({
        id: g.id, prompt: g.prompt, title: g.title, createdAt: g.createdAt,
        style: g.style || 'Custom', level: g.level || 'Beginner', status: g.status || 'published',
        size: (g.html || '').length,
      })),
  getGame: (gid, userId) => db.games.find((g) => g.id === gid && g.userId === userId),
  setGameStatus: (gid, userId, status) => {
    const g = db.games.find((x) => x.id === gid && x.userId === userId);
    if (!g) return null;
    g.status = status;
    save();
    return g;
  },
  deleteGame: (gid, userId) => {
    const i = db.games.findIndex((x) => x.id === gid && x.userId === userId);
    if (i < 0) return false;
    db.games.splice(i, 1);
    save();
    return true;
  },
};
