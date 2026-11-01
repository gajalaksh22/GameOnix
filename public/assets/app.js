// GameOnix single-page app. Views are rendered from hash routes: #/home, #/create, #/games, ...
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const state = {
  user: null,
  games: [],
  cache: {}, // id -> full game (with html)
  level: 'Beginner',
  style: 'Platformer',
  prompt: '',
  ref: '',
  filter: 'all',
  q: '',
  sort: 'newest',
  busy: false,
};

const TEMPLATES = [
  { style: 'Platformer', name: 'Platform Adventure', prompt: 'A platform game with five coins, moving platforms, enemies to avoid and a treasure chest at the end of the level.' },
  { style: 'Top Down', name: 'Top Down Forest', prompt: 'A top-down forest explorer where I collect keys, avoid wandering monsters and open a treasure chest.' },
  { style: 'Maze', name: 'Maze Escape', prompt: 'A maze escape game with a torch light around the player, hidden keys, an exit door and a countdown timer.' },
  { style: 'Space Shooter', name: 'Space Shooter', prompt: 'A neon space shooter where asteroids split into smaller pieces and I collect power-ups.' },
  { style: 'Racing', name: 'Racing', prompt: 'A racing game with a red car, traffic to dodge, increasing speed and a distance score.' },
  { style: 'Flappy Bird', name: 'Flappy Bird Style', prompt: 'A flappy-style game where a bird flies through pipe gaps, the score rises with every pipe and the speed increases slowly.' },
];
const PICKER = ['Platformer', 'Top Down', 'Maze', 'Space Shooter', 'Racing', 'Collection'];
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
const STATUS_LABEL = { published: 'Published', in_progress: 'In Progress', archived: 'Archived' };
const SOON = {
  'time-machine': ['Game Time Machine', 'Go back to any earlier version of a game and branch from it. This feature is on the roadmap.'],
  community: ['Community', 'Share your games and play what others have built. This feature is on the roadmap.'],
  analytics: ['Analytics', 'See plays, favourites and how your games perform. This feature is on the roadmap.'],
};

// ---------- helpers ----------
async function api(path, opt = {}) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opt });
  if (res.status === 401) { location.href = '/'; throw new Error('Please log in'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}
const fmtDate = (ts) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const initial = () => (state.user?.name || '?').trim().charAt(0).toUpperCase();
async function loadGames() { state.games = await api('/api/games'); }
async function fullGame(id) {
  if (!state.cache[id]) state.cache[id] = await api('/api/games/' + id);
  return state.cache[id];
}
function slug(t) { return String(t || 'game').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'game'; }
async function downloadGame(id) {
  const g = await fullGame(id);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([g.html], { type: 'text/html' }));
  a.download = slug(g.title) + '.html';
  a.click();
}

// ---------- shell ----------
const NAV = [
  ['home', 'Home', 'home'], ['create', 'Create Game', 'sparkle'], ['games', 'My Games', 'gamepad'], ['templates', 'Templates', 'grid'],
  ['agents', 'Agents', 'bot'], ['time-machine', 'Game Time Machine', 'clock'], ['community', 'Community', 'users'],
  ['analytics', 'Analytics', 'chart'], ['settings', 'Settings', 'gear'],
];

function renderShell() {
  $('#root').innerHTML = `
  <div class="app">
    <aside class="sidebar" id="sidebar">
      <a href="#/home" class="brand-link">${logoHTML()}</a>
      <nav class="nav" id="nav">
        ${NAV.map(([k, label, icon]) => `<a href="#/${k}" data-k="${k}">${ic(icon, 22)}<span>${label}</span></a>`).join('')}
      </nav>
      <button class="upgrade" id="upgrade">
        <b>${ic('crown', 22)}Upgrade<span class="go">${ic('chev', 18)}</span></b>
        <p>Unlock advanced features and more game styles.</p>
      </button>
    </aside>
    <div class="main" id="main">
      <header class="topbar">
        <div class="left"><button class="iconbtn menu-toggle" id="menuToggle" aria-label="Open menu">${ic('menu', 22)}</button><div id="topLeft" style="display:contents"></div></div>
        <div class="right">
          <button class="iconbtn" id="bell" aria-label="Notifications">${ic('bell', 22)}</button>
          <button class="user" id="userBtn" aria-haspopup="menu"><span class="avatar">${esc(initial())}</span><span class="nm">${esc(state.user.name)}</span>${ic('chevd', 16)}</button>
          <div class="dropdown" id="userMenu" hidden>
            <a href="#/settings">${ic('gear', 18)}Settings</a>
            <button id="logout">${ic('logout', 18)}Log out</button>
          </div>
        </div>
      </header>
      <main class="view" id="view"></main>
    </div>
  </div>`;

  $('#upgrade').onclick = () => toast('Premium plans are coming soon.');
  $('#bell').onclick = () => toast('You have no new notifications.');
  $('#menuToggle').onclick = () => $('#sidebar').classList.toggle('open');
  $('#userBtn').onclick = (e) => { e.stopPropagation(); $('#userMenu').hidden = !$('#userMenu').hidden; };
  $('#logout').onclick = async () => { await fetch('/api/logout', { method: 'POST' }); location.href = '/'; };
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#userMenu')) $('#userMenu') && ($('#userMenu').hidden = true);
    if (!e.target.closest('.gmenu') && !e.target.closest('[data-menu]')) $$('.gmenu').forEach((m) => m.remove());
    if (!e.target.closest('#sidebar') && !e.target.closest('#menuToggle')) $('#sidebar')?.classList.remove('open');
  });
}

// ---------- router ----------
function route() {
  if (state.busy && state.genView) return; // keep the progress screen while generating
  const [name = 'home', arg] = (location.hash.slice(2) || 'home').split('/');
  const active = name === 'play' ? 'games' : name;
  $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.k === active));
  $('#sidebar').classList.remove('open');
  $('#userMenu').hidden = true;
  $('#main').classList.toggle('light', name === 'home');
  window.scrollTo(0, 0);
  const views = { home: viewHome, create: viewCreate, games: viewGames, templates: viewTemplates, agents: viewAgents, settings: viewSettings, play: viewPlay };
  if (SOON[name]) return viewSoon(name);
  (views[name] || viewHome)(arg);
}
function setTop(html) { $('#topLeft').innerHTML = html; }
function setView(html, title) { $('#view').innerHTML = html; document.title = (title ? title + ' · ' : '') + 'GameOnix'; }
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }

// ---------- shared pieces ----------
function levelSeg(prefix) {
  return `<div class="seg" role="group" aria-label="Complexity">${LEVELS.map((l) => `<button type="button" data-level="${l}" class="${state.level === l ? 'on' : ''}">${l}</button>`).join('')}</div>`;
}
function bindLevel(root) {
  $$('[data-level]', root).forEach((b) => (b.onclick = () => {
    state.level = b.dataset.level;
    $$('[data-level]', root).forEach((x) => x.classList.toggle('on', x === b));
    const sel = $('#level', root); if (sel) sel.value = state.level;
  }));
}
function gameCardMini(g) {
  return `<button class="rec" data-play="${g.id}"><span class="th">${art(g.style)}</span><span class="meta"><b>${esc(g.title)}</b><small>${esc(g.style === 'Custom' ? 'Custom' : g.style)}</small></span><span data-menu="${g.id}" class="iconbtn" role="button" aria-label="Options" style="width:30px;height:30px">${ic('dots', 18)}</span></button>`;
}

// ---------- HOME ----------
function viewHome() {
  setTop(`<label class="searchbox">${ic('search', 18)}<input id="hsearch" type="search" placeholder="Search games, templates, or ideas..." aria-label="Search"></label>`);
  const recent = state.games.filter((g) => g.status !== 'archived').slice(0, 4);
  setView(`
  <section class="hero">
    <div>
      <div class="eyebrow">Welcome to GameOnix</div>
      <h1 style="margin-top:12px">Describe Your Idea.<br>Get a <span class="grad">Playable Game.</span></h1>
      <p class="sub" style="font-size:18px">Turn your imagination into interactive games using AI agents.</p>
    </div>
    <div class="hero-art" aria-hidden="true">
      <svg class="island" viewBox="0 0 240 180"><defs><linearGradient id="hi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd16f"/><stop offset="1" stop-color="#6c5ccf"/></linearGradient></defs>
        <path d="M10 90 q110-30 220 0 l-30 50 q-40 40-85 38 q-50 0-75-40z" fill="url(#hi)"/><path d="M10 90 q110-30 220 0 q-110-18-220 0z" fill="#9be08a"/>
        <rect x="90" y="30" width="22" height="58" fill="#8d8bdc"/><rect x="122" y="14" width="22" height="74" fill="#a39fe8"/><rect x="104" y="50" width="48" height="38" fill="#b7b3f2"/>
        <path d="M86 30 l15-22 15 22z M118 14 l15-22 15 22z" fill="#6a5be0"/></svg>
      <span class="chip3" style="right:190px;top:20px;background:linear-gradient(135deg,#8b5cf6,#6366f1)">${ic('gamepad', 30)}</span>
      <span class="chip3" style="right:100px;top:0;width:46px;height:46px;background:linear-gradient(135deg,#60a5fa,#38bdf8)">${ic('sparkle', 22)}</span>
      ${robot('white')}
    </div>
  </section>

  <section class="card idea">
    <div class="head"><b>${ic('sparkle', 20)}Describe your game idea</b>${levelSeg()}</div>
    <textarea id="hprompt" maxlength="500" placeholder="e.g. Create a platform game with five coins, moving platforms and a treasure chest...">${esc(state.prompt)}</textarea>
    <div class="foot">
      <button class="ghostadd" id="hadd"><span class="plus">${ic('plus', 16)}</span>Add reference (optional)</button>
      <button class="btn primary" id="hgen">${ic('sparkle', 18)}Generate Game →</button>
    </div>
  </section>

  <div class="row-between" style="margin-top:26px"><h2 class="section-title">${ic('gamepad', 22)}Try a Template</h2><a class="link" href="#/templates">View All ${ic('chev', 16)}</a></div>
  <div class="tpl-row">${TEMPLATES.map((t, i) => `<button class="tpl" data-tpl="${i}" aria-label="Use template ${esc(t.name)}">${art(t.style)}<span>${esc(t.name)}</span></button>`).join('')}</div>

  <div class="row-between" style="margin-top:26px"><h2 class="section-title">${ic('clock', 22)}Recent Games</h2><a class="link" href="#/games">View All ${ic('chev', 16)}</a></div>
  ${recent.length ? `<div class="recent">${recent.map(gameCardMini).join('')}</div>` : `<div class="empty">You haven't created a game yet. Describe an idea above or pick a template.</div>`}
  `, 'Home');

  const v = $('#view');
  bindLevel(v);
  $('#hprompt').oninput = (e) => (state.prompt = e.target.value);
  $('#hadd').onclick = () => go('#/create');
  $('#hgen').onclick = () => {
    const p = $('#hprompt').value.trim();
    if (p.length < 5) { toast('Describe your game a little more.'); return $('#hprompt').focus(); }
    state.prompt = p; state.style = 'Custom'; startGenerate();
  };
  $$('[data-tpl]', v).forEach((b) => (b.onclick = () => useTemplate(+b.dataset.tpl)));
  $('#hsearch').onkeydown = (e) => { if (e.key === 'Enter') { state.q = e.target.value; state.filter = 'all'; go('#/games'); } };
  bindGameClicks(v);
}
function useTemplate(i) {
  const t = TEMPLATES[i];
  state.prompt = t.prompt; state.style = t.style; state.ref = '';
  go('#/create');
}

// ---------- CREATE ----------
function viewCreate() {
  setTop(`<a class="backlink" href="#/home">${ic('back', 18)}Back to Home</a>`);
  setView(`
  <div class="create-grid create">
    <div>
      <h1>${ic('sparkle', 40)}Create Your <span class="grad">Game</span></h1>
      <p class="sub" style="font-size:18px">Describe your idea in natural language and let AI bring it to life.</p>
      <p class="sub" style="margin-top:4px;font-size:15px">From simple platformers to complex adventures — just type, create, play!</p>

      <div class="card in" style="margin-top:22px;padding:22px">
        <div class="fieldhead"><span class="avatar" style="width:34px;height:34px;border-radius:10px;background:rgba(124,92,255,.25);color:#a78bfa">${ic('sparkle', 18)}</span>Your Game Idea</div>
        <textarea id="prompt" maxlength="500" rows="4" placeholder="e.g. Create a platform game with three levels, collect coins, avoid enemies and reach the treasure chest.">${esc(state.prompt)}</textarea>
        <div class="counter" id="count">0/500</div>
        <div class="selrow">
          <div class="select"><span class="l">${ic('sparkle', 18)}</span>
            <select id="level" aria-label="Complexity">${LEVELS.map((l) => `<option ${state.level === l ? 'selected' : ''}>${l}</option>`).join('')}</select><span class="r">${ic('chevd', 16)}</span></div>
          <button class="btn ghost" id="refbtn" type="button" style="border-style:dashed" ${state.ref ? 'hidden' : ''}>${ic('plus', 16)}Add Reference (optional)</button>
          <label class="refbox" id="refbox" ${state.ref ? '' : 'hidden'}>${ic('plus', 16)}<input id="ref" maxlength="120" placeholder="e.g. like Flappy Bird, pixel art look" value="${esc(state.ref)}"></label>
        </div>
      </div>

      <div style="margin-top:26px">
        <div class="fieldhead"><span class="avatar" style="width:34px;height:34px;border-radius:10px;background:rgba(124,92,255,.25);color:#a78bfa">${ic('gamepad', 18)}</span>Choose Game Style (Optional)</div>
        <div class="styles" id="styles">${PICKER.map((s) => styleTile(s)).join('')}</div>
      </div>
      <button class="btn primary genbtn" id="gen">${ic('sparkle', 20)}Generate Game →</button>
      <div class="msg" id="msg" role="alert"></div>
    </div>

    <aside class="card power">
      <div class="pic">${art('Platformer')}</div>
      <div class="body">
        <h3>Powered by <span class="grad">AI Agents</span></h3>
        <p>Our AI agents work together to turn your idea into a fully playable game.</p>
        <div class="ag"><span class="bx c-violet">${ic('gamepad', 22)}</span><div><b>Planner Agent</b><small>Designs the mechanics, controls and goals.</small></div></div>
        <div class="ag"><span class="bx c-blue">${ic('sparkle', 22)}</span><div><b>Coder Agent</b><small>Builds the full game in HTML5 canvas.</small></div></div>
        <div class="ag"><span class="bx c-green">${ic('search', 22)}</span><div><b>Reviewer Agent</b><small>Tests the code and finds bugs.</small></div></div>
        <div class="ag"><span class="bx c-orange">${ic('flow', 22)}</span><div><b>Fixer Agent</b><small>Repairs every issue the reviewer finds.</small></div></div>
      </div>
    </aside>
  </div>`, 'Create Game');

  const v = $('#view');
  const ta = $('#prompt');
  const count = () => ($('#count').textContent = `${ta.value.length}/500`);
  count();
  ta.oninput = () => { state.prompt = ta.value; count(); };
  $('#level').onchange = (e) => (state.level = e.target.value);
  $('#refbtn').onclick = () => { $('#refbtn').hidden = true; $('#refbox').hidden = false; $('#ref').focus(); };
  $('#ref').oninput = (e) => (state.ref = e.target.value);
  viewCreateBindStyles();
  $('#gen').onclick = () => {
    if (ta.value.trim().length < 5) { $('#msg').textContent = 'Describe your game a little more (at least 5 characters).'; return ta.focus(); }
    startGenerate();
  };
}
function styleTile(s) {
  const on = state.style === s;
  return `<button type="button" class="sty ${on ? 'on' : ''}" data-s="${s}" aria-pressed="${on}">${on ? `<span class="tick">${ic('check', 13)}</span>` : ''}<div class="th">${art(s)}</div>${s}</button>`;
}
function viewCreateBindStyles() {
  $$('.sty').forEach((b) => (b.onclick = () => {
    state.style = state.style === b.dataset.s ? 'Custom' : b.dataset.s;
    $('#styles').innerHTML = PICKER.map((s) => styleTile(s)).join('');
    viewCreateBindStyles();
  }));
}

// ---------- GENERATE ----------
const AGENTS = [['planner', 'Planner', 'purple'], ['coder', 'Coder', 'blue'], ['reviewer', 'Reviewer', 'green'], ['fixer', 'Fixer', 'orange']];
async function startGenerate() {
  if (state.busy) return;
  const prompt = (state.prompt + (state.ref.trim() ? `\nReference / inspiration: ${state.ref.trim()}` : '')).trim();
  state.busy = true; state.genView = true;
  setTop(`<span class="eyebrow">Building your game</span>`);
  $('#main').classList.remove('light');
  setView(`
  <div class="card gen">
    <div class="eyebrow">AI agents at work</div>
    <h2>Your game team is building…</h2>
    <p class="pr">${esc(state.prompt.slice(0, 160))}${state.prompt.length > 160 ? '…' : ''}</p>
    <div class="steps">${AGENTS.map(([k, n, c]) => `<div class="step" data-a="${k}">${robot(c)}<b>${n}</b><small></small></div>`).join('')}</div>
    <div class="bar"><i id="pbar"></i></div>
    <div class="hint">This usually takes under a minute. If the AI service is busy it may take a little longer.</div>
  </div>`, 'Generating');

  const pct = { planner: [8, 25], coder: [30, 60], reviewer: [65, 88], fixer: [70, 92] };
  const setAgent = ({ agent, status, detail }) => {
    const el = $(`.step[data-a="${agent}"]`);
    if (!el) return;
    el.className = 'step ' + status;
    $('small', el).textContent = detail || (status === 'working' ? 'working…' : 'done');
    if (pct[agent]) $('#pbar').style.width = pct[agent][status === 'done' ? 1 : 0] + '%';
  };
  let failed = null, resultId = null;
  try {
    const res = await fetch('/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, level: state.level, style: state.style }) });
    if (res.status === 401) { location.href = '/'; return; }
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Request failed');
    const reader = res.body.getReader(), dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
        if (!line) continue;
        const evt = JSON.parse(line);
        if (evt.type === 'agent') setAgent(evt);
        else if (evt.type === 'error') throw new Error(evt.error);
        else if (evt.type === 'result') { resultId = evt.id; state.cache[evt.id] = { id: evt.id, title: evt.title, html: evt.html, prompt: state.prompt, style: state.style, level: state.level }; }
      }
    }
    if (!resultId) throw new Error('No game was returned. Please try again.');
    $('#pbar').style.width = '100%';
  } catch (err) { failed = err.message; }

  state.busy = false; state.genView = false;
  if (failed) {
    setView(`<div class="card gen"><div class="eyebrow" style="color:#ff8da3">Something went wrong</div><h2>We couldn't finish your game</h2><p class="pr">${esc(failed)}</p>
      <div style="display:flex;gap:12px;justify-content:center"><button class="btn primary" id="retry">${ic('refresh', 18)}Try again</button><a class="btn ghost" href="#/create">Edit idea</a></div></div>`, 'Error');
    $('#retry').onclick = () => startGenerate();
    return;
  }
  state.prompt = ''; state.ref = '';
  await loadGames().catch(() => {});
  go('#/play/' + resultId);
}

// ---------- MY GAMES ----------
function viewGames() {
  setTop('');
  const counts = (s) => state.games.filter((g) => g.status === s).length;
  setView(`
  <div class="games-top">
    <div><h1>My <span class="grad">Games</span></h1><p class="sub">All your created games in one place. Play, edit, share, or continue building.</p></div>
    <a class="btn primary" href="#/create" style="padding:15px 22px;font-size:15px">${ic('plus', 18)}Create New Game</a>
  </div>
  <div class="toolbar">
    <div class="tabs" id="tabs">
      ${[['all', 'All Games', 'gamepad'], ['in_progress', 'In Progress', 'clock'], ['published', 'Published', 'check'], ['archived', 'Archived', 'archive']]
        .map(([k, l, i]) => `<button class="tab ${state.filter === k ? 'on' : ''}" data-f="${k}">${ic(i, 17)}${l}</button>`).join('')}
    </div>
    <label class="searchbox">${ic('search', 17)}<input id="gsearch" type="search" placeholder="Search games..." value="${esc(state.q)}" aria-label="Search games"></label>
    <select class="sort" id="sort" aria-label="Sort"><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="name">Name A–Z</option></select>
  </div>
  <div class="games-layout">
    <div id="grid"></div>
    <aside>
      <div class="card side-card"><h3 class="section-title">${ic('chart', 20)}Your Stats</h3>
        <div class="stats">
          <div class="stat"><span class="bx" style="background:rgba(99,102,241,.25);color:#a5b4fc">${ic('gamepad', 22)}</span><div><b>${state.games.length}</b><small>Total Games</small></div></div>
          <div class="stat"><span class="bx" style="background:rgba(34,197,94,.22);color:#4ade80">${ic('check', 22)}</span><div><b>${counts('published')}</b><small>Published</small></div></div>
          <div class="stat"><span class="bx" style="background:rgba(245,158,11,.2);color:#fbbf24">${ic('clock', 22)}</span><div><b>${counts('in_progress')}</b><small>In Progress</small></div></div>
          <div class="stat"><span class="bx" style="background:rgba(148,163,184,.15);color:#cbd5e1">${ic('archive', 22)}</span><div><b>${counts('archived')}</b><small>Archived</small></div></div>
        </div></div>
      <div class="card side-card qa"><h3 class="section-title">${ic('bolt', 20)}Quick Actions</h3><div style="margin-top:10px">
        <a href="#/create">${ic('plus', 19)}Create New Game<span class="go">${ic('chev', 16)}</span></a>
        <a href="#/templates">${ic('grid', 19)}Browse Templates<span class="go">${ic('chev', 16)}</span></a>
        <a href="#/analytics">${ic('chart', 19)}View Analytics<span class="go">${ic('chev', 16)}</span></a>
        <a href="#/community">${ic('users', 19)}Explore Community<span class="go">${ic('chev', 16)}</span></a></div></div>
      <div class="card side-card storage">${storageHTML()}</div>
    </aside>
  </div>`, 'My Games');

  $('#sort').value = state.sort;
  $$('#tabs .tab').forEach((b) => (b.onclick = () => { state.filter = b.dataset.f; $$('#tabs .tab').forEach((x) => x.classList.toggle('on', x === b)); renderGrid(); }));
  $('#gsearch').oninput = (e) => { state.q = e.target.value; renderGrid(); };
  $('#sort').onchange = (e) => { state.sort = e.target.value; renderGrid(); };
  $('#upStorage')?.addEventListener('click', () => toast('Storage upgrades are coming soon.'));
  renderGrid();
}
function storageHTML() {
  const bytes = state.games.reduce((a, g) => a + (g.size || 0), 0);
  const mb = bytes / 1048576, pct = Math.max(2, Math.min(100, (mb / 1024) * 100));
  const label = mb < 1 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${mb.toFixed(1)} MB`;
  return `<div class="row-between"><b style="display:flex;gap:10px;align-items:center">${ic('db', 20)}Storage Usage</b><span>${label} / 1 GB</span></div>
    <div class="bar"><i style="width:${pct}%"></i></div>
    <button class="btn ghost" id="upStorage" style="width:100%">${ic('crown', 17)}Upgrade Storage</button>`;
}
function renderGrid() {
  let list = state.games.filter((g) => state.filter === 'all' || g.status === state.filter);
  const q = state.q.trim().toLowerCase();
  if (q) list = list.filter((g) => (g.title + ' ' + g.prompt + ' ' + g.style).toLowerCase().includes(q));
  list = [...list].sort((a, b) => state.sort === 'oldest' ? a.createdAt - b.createdAt : state.sort === 'name' ? a.title.localeCompare(b.title) : b.createdAt - a.createdAt);
  const grid = $('#grid');
  grid.innerHTML = list.length
    ? `<div class="gcards">${list.map(gameCard).join('')}</div>`
    : `<div class="empty">${state.games.length ? 'No games match this filter.' : 'No games yet. Click “Create New Game” to build your first one.'}</div>`;
  bindGameClicks(grid);
}
function gameCard(g) {
  const primary = g.status === 'in_progress' ? 'Continue' : 'Play';
  const second = g.status === 'archived'
    ? `<button class="btn ghost" data-act="status:published" data-id="${g.id}">${ic('restore', 16)}Restore</button>`
    : `<button class="btn ghost" data-act="edit" data-id="${g.id}">${ic('edit', 16)}Edit</button>`;
  return `<article class="gcard">
    <div class="pic">${art(g.style)}<span class="badge ${g.status}">${STATUS_LABEL[g.status]}</span><button class="dots" data-menu="${g.id}" aria-label="Game options">${ic('dots', 18)}</button></div>
    <h3 title="${esc(g.title)}">${esc(g.title)}</h3>
    <div class="tags">${g.style !== 'Custom' ? `<span class="tag genre">${esc(g.style)}</span>` : ''}<span class="tag ${g.level}">${esc(g.level)}</span></div>
    <div class="date">${ic('cal', 16)}${fmtDate(g.createdAt)}</div>
    <div class="acts"><button class="btn blue" data-play="${g.id}">${ic('play', 16)}${primary}</button>${second}<button class="btn ghost icon" data-menu="${g.id}" aria-label="More options">${ic('dots', 18)}</button></div>
  </article>`;
}
function bindGameClicks(root) {
  $$('[data-play]', root).forEach((b) => (b.onclick = (e) => { if (e.target.closest('[data-menu]')) return; go('#/play/' + b.dataset.play); }));
  $$('[data-act]', root).forEach((b) => (b.onclick = () => gameAction(b.dataset.act, b.dataset.id)));
  $$('[data-menu]', root).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); openMenu(b); }));
}
function openMenu(btn) {
  const id = btn.dataset.menu, g = state.games.find((x) => x.id === id);
  const had = btn.parentElement.querySelector(':scope > .gmenu');
  $$('.gmenu').forEach((m) => m.remove());
  if (had || !g) return;
  const holder = btn.closest('.gcard') || btn.closest('.rec');
  holder.style.position = 'relative';
  const items = [
    ['play', 'play', 'Play'], ['edit', 'edit', 'Edit / remix idea'], ['download', 'download', 'Download .html'],
    ...['published', 'in_progress', 'archived'].filter((s) => s !== g.status).map((s) => [`status:${s}`, s === 'archived' ? 'archive' : s === 'published' ? 'check' : 'clock', s === 'archived' ? 'Archive' : s === 'published' ? 'Mark as Published' : 'Mark as In Progress']),
    ['delete', 'trash', 'Delete'],
  ];
  const m = document.createElement('div');
  m.className = 'gmenu';
  m.innerHTML = items.map(([a, i, l]) => `<button data-a="${a}" class="${a === 'delete' ? 'danger' : ''}">${ic(i, 17)}${l}</button>`).join('');
  m.onclick = (e) => { e.stopPropagation(); const b = e.target.closest('button'); if (b) { m.remove(); gameAction(b.dataset.a, id); } };
  holder.appendChild(m);
}
async function gameAction(act, id) {
  const g = state.games.find((x) => x.id === id);
  try {
    if (act === 'play') return go('#/play/' + id);
    if (act === 'download') return downloadGame(id);
    if (act === 'edit') {
      state.prompt = g?.prompt || ''; state.style = g?.style || 'Custom'; state.level = g?.level || 'Beginner'; state.ref = '';
      return go('#/create');
    }
    if (act.startsWith('status:')) {
      await api('/api/games/' + id, { method: 'PATCH', body: JSON.stringify({ status: act.slice(7) }) });
      toast('Game updated.');
    }
    if (act === 'delete') {
      if (!confirm(`Delete “${g?.title}”? This cannot be undone.`)) return;
      await api('/api/games/' + id, { method: 'DELETE' });
      delete state.cache[id];
      toast('Game deleted.');
    }
    await loadGames();
    route();
  } catch (err) { toast(err.message); }
}

// ---------- TEMPLATES ----------
function viewTemplates() {
  setTop('');
  setView(`<h1>Game <span class="grad">Templates</span></h1><p class="sub">Start from a proven idea. Pick a template, tweak the description, and generate.</p>
  <div class="tpl-grid">${TEMPLATES.map((t, i) => `<article class="card tcard"><div class="pic">${art(t.style)}</div><h3>${esc(t.name)}</h3><p>${esc(t.prompt)}</p><button class="btn primary sm" data-tpl="${i}">${ic('sparkle', 16)}Use template</button></article>`).join('')}</div>`, 'Templates');
  $$('[data-tpl]').forEach((b) => (b.onclick = () => useTemplate(+b.dataset.tpl)));
}

// ---------- AGENTS ----------
function viewAgents() {
  setTop('');
  const cards = [
    ['violet', 'purple', 'Planner Agent', 'Understands your idea and plans the mechanics, controls, goals and difficulty curve.', ['Game Design', 'Mechanics', 'Planning']],
    ['blue', 'blue', 'Coder Agent', 'Converts the design into a complete, playable game written in HTML5 canvas and JavaScript.', ['Code Generation', 'HTML5 Canvas', 'Controls']],
    ['green', 'green', 'Reviewer Agent', 'Reads the generated game, checks that it is playable and lists any bugs or missing features.', ['Bug Detection', 'Playability', 'Quality Check']],
    ['orange', 'orange', 'Fixer Agent', 'Repairs every issue found by the reviewer, then sends the game back for another check.', ['Bug Fixing', 'Re-review Loop', 'Polish']],
  ];
  const steps = [['1', 'Plan', 'Planner Agent creates the game design', '#a78bfa'], ['2', 'Build', 'Coder Agent develops the game', '#60a5fa'], ['3', 'Test', 'Reviewer Agent checks the game', '#4ade80'], ['4', 'Fix & Deliver', 'Fixer repairs it and the game is ready', '#fb923c']];
  setView(`
  <section class="agents-hero">
    <div><div class="eyebrow">AI Agents</div><h1 style="margin-top:12px">Meet Your Game <span class="grad">Creation Team</span></h1>
      <p class="sub" style="font-size:17px;max-width:560px">Multiple AI agents work together to turn your idea into a complete, playable game — from design to testing.</p></div>
    <div class="team" aria-hidden="true">${robot('green')}${robot('purple')}${robot('white', 'big')}${robot('blue')}${robot('orange')}
      <span class="pill" style="left:6%;top:2%">Design</span><span class="pill" style="right:6%;top:0">Build</span><span class="pill" style="left:0;top:30%">Test</span><span class="pill" style="right:0;top:30%">Fix</span></div>
  </section>
  <h2 class="section-title" style="margin-top:22px">${ic('sparkle', 22)}Our AI Agents</h2>
  <p class="sub" style="margin-top:6px;font-size:15px">Each agent has a specific role to ensure high-quality game generation.</p>
  <div class="acards">${cards.map(([cls, col, n, d, tags]) => `<article class="card acard ${cls}"><div class="pic"><span class="active">Active</span>${robot(col)}</div><h3>${n}</h3><p>${d}</p><div class="tags">${tags.map((t) => `<span class="tag">${t}</span>`).join('')}</div></article>`).join('')}</div>
  <section class="card flow"><div class="head"><span class="bx">${ic('flow', 24)}</span><div><b>Agent Workflow</b><small>See how our agents collaborate to create your game.</small></div></div>
    <div class="fsteps">${steps.map(([n, t, d, c], i) => `${i ? `<span class="arrow">${ic('chev', 22)}</span>` : ''}<div class="fs"><span class="n" style="border-color:${c};color:${c}">${n}</span><div><b>${t}</b><small>${d}</small></div></div>`).join('')}</div></section>`, 'Agents');
}

// ---------- SETTINGS / SOON ----------
function viewSettings() {
  setTop('');
  setView(`<h1>Account <span class="grad">Settings</span></h1><p class="sub">Your profile and session.</p>
  <div class="card settings"><div style="display:flex;gap:16px;align-items:center"><span class="avatar" style="width:60px;height:60px;font-size:26px">${esc(initial())}</span><div><b style="font-size:20px">${esc(state.user.name)}</b><div style="color:var(--mu)">${esc(state.user.email)}</div></div></div>
  <dl><dt>Games created</dt><dd>${state.games.length}</dd><dt>Member since</dt><dd>${state.user.since ? fmtDate(state.user.since) : '—'}</dd><dt>Plan</dt><dd>Free</dd></dl>
  <button class="btn ghost" id="so">${ic('logout', 18)}Log out</button></div>`, 'Settings');
  $('#so').onclick = () => $('#logout').click();
}
function viewSoon(k) {
  setTop('');
  setView(`<div class="card soon">${robot('blue')}<div class="eyebrow">Coming soon</div><h2>${SOON[k][0]}</h2><p>${SOON[k][1]}</p><a class="btn primary" href="#/create">${ic('sparkle', 18)}Create a game instead</a></div>`, SOON[k][0]);
}

// ---------- PLAY ----------
// The game frame is sandboxed (no same-origin), so the browser blocks localStorage inside it.
// This tiny shim gives games an in-memory localStorage so unguarded code does not crash.
const SHIM = '<script>try{localStorage.getItem("x")}catch(e){var __m={};Object.defineProperty(window,"localStorage",{value:{getItem:function(k){return k in __m?__m[k]:null},setItem:function(k,v){__m[k]=String(v)},removeItem:function(k){delete __m[k]},clear:function(){__m={}}}})}<\/script>';
function withStorageShim(html) {
  const m = /<head[^>]*>/i.exec(html) || /<html[^>]*>/i.exec(html);
  return m ? html.slice(0, m.index + m[0].length) + SHIM + html.slice(m.index + m[0].length) : SHIM + html;
}
async function viewPlay(id) {
  setTop(`<a class="backlink" href="#/games">${ic('back', 18)}Back to My Games</a>`);
  setView(`<div class="frame-wrap" id="fw">Loading game…</div>`, 'Play');
  let g;
  try { g = await fullGame(id); } catch (err) { $('#fw').textContent = err.message; return; }
  const meta = state.games.find((x) => x.id === id) || g;
  if (location.hash !== '#/play/' + id) return;
  setView(`
  <div class="play-head">
    <div><h1>${esc(g.title)}</h1>
      <div style="display:flex;gap:8px;margin-top:10px">${meta.style && meta.style !== 'Custom' ? `<span class="tag genre">${esc(meta.style)}</span>` : ''}<span class="tag ${esc(meta.level || 'Beginner')}">${esc(meta.level || 'Beginner')}</span></div></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn ghost" id="fs">${ic('expand', 17)}Fullscreen</button>
      <button class="btn ghost" id="dl">${ic('download', 17)}Download .html</button>
      <button class="btn primary" id="remix">${ic('edit', 17)}Edit idea</button>
    </div>
  </div>
  <div class="frame-wrap" id="fw"></div>
  <div class="card promptbox"><small>Your idea</small>${esc(g.prompt || meta.prompt || '')}</div>`, g.title);
  const f = document.createElement('iframe');
  f.setAttribute('sandbox', 'allow-scripts allow-pointer-lock'); // no allow-same-origin: generated code cannot reach your account
  f.setAttribute('allow', 'fullscreen');
  f.title = g.title;
  f.srcdoc = withStorageShim(g.html);
  $('#fw').replaceChildren(f);
  $('#fs').onclick = () => f.requestFullscreen?.();
  $('#dl').onclick = () => downloadGame(id);
  $('#remix').onclick = () => { state.prompt = g.prompt || meta.prompt || ''; state.style = meta.style || 'Custom'; state.level = meta.level || 'Beginner'; go('#/create'); };
}

// ---------- boot ----------
(async function boot() {
  try {
    state.user = await api('/api/me');
    await loadGames();
  } catch { return; }
  renderShell();
  window.addEventListener('hashchange', route);
  route();
})();
