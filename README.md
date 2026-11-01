# Gameonix – AI game generator (multi-agent)

Login page first → after login you land on the Studio, type a game idea, and a team of AI agents builds a playable game.

```
Planner → Coder → Reviewer ⇄ Fixer → playable game (in a sandboxed iframe)
```

## 1. What to install

| Tool | Version | Get it |
|------|---------|--------|
| Node.js (includes npm) | 18 or newer (20+ recommended) | https://nodejs.org |
| An API key from ONE provider | – | Groq: console.groq.com · Gemini: aistudio.google.com · OpenAI: platform.openai.com · Anthropic: console.anthropic.com |
| A code editor (optional) | – | VS Code |

Check Node: `node -v`

## 2. Setup (run these in a terminal, inside the `gameonix` folder)

```bash
npm install                 # installs express, bcryptjs, jsonwebtoken, @anthropic-ai/sdk, etc.
cp .env.example .env        # Windows (cmd): copy .env.example .env
```

Open `.env` and set:

```
LLM_PROVIDER=groq                   # groq | gemini | openai | anthropic
GROQ_API_KEY=gsk_...                # only the key for the provider you chose
JWT_SECRET=any-long-random-string
```

## 3. Run

```bash
npm start
```

Open **http://localhost:3000** → sign up → you are taken to the Studio → describe a game → Generate.

Want to try the website without an API key first? Set `MOCK_MODE=1` in `.env` – the agents are simulated and a demo game is returned.

## 4. Project structure

```
gameonix/
├── server.js            Express server: pages, auth API, game API (generate, list, status, delete)
├── db.js                JSON-file storage for users + saved games (swap for a real DB later)
├── agents/
│   ├── llm.js           One wrapper for Groq / Gemini / OpenAI / Anthropic (retries + fallback)
│   └── pipeline.js      The multi-agent workflow (Planner, Coder, Reviewer, Fixer)
├── public/
│   ├── login.html       Sign in / sign up page (split-screen design)
│   ├── studio.html      App shell (sidebar + pages), loaded after login
│   └── assets/
│       ├── style.css    All styles (dark app + light home + login)
│       ├── ui.js        Icons, game artwork, robot mascots
│       └── app.js       The app: Home, Create Game, My Games, Templates, Agents, Settings, Play
├── data/db.json         Created automatically
└── .env                 Your secrets (never commit this)
```

## Pages

| Page | What it does |
|------|--------------|
| Login | Sign in or create an account |
| Home | Type an idea, pick a complexity, or start from a template; recent games |
| Create Game | Idea box, complexity, optional reference, game style, Generate |
| My Games | Filter (All / In Progress / Published / Archived), search, sort, stats, play / edit / archive / delete / download |
| Templates | Six ready-made ideas |
| Agents | Explains the Planner, Coder, Reviewer and Fixer agents |
| Settings | Profile and log out |
| Game Time Machine, Community, Analytics | "Coming soon" placeholders |

## 5. How it works

1. `/` shows the login page. A successful login sets a secure httpOnly cookie (JWT) and redirects to `/studio`.
2. `/studio` redirects back to login if you are not logged in.
3. Pressing Generate calls `POST /api/generate`. The server runs the agents one after another and streams progress to the browser, so you see Planner → Coder → Reviewer → Fixer light up.
4. The finished HTML game is saved to your account and played inside an `<iframe sandbox="allow-scripts">`, so AI-generated code cannot read your cookies or call your API.

## 6. Customising

- **Add an agent** (e.g. an "Artist" that designs the colour palette, or a "Balancer"): write a system prompt and call `ask()` in `agents/pipeline.js`.
- **Change provider/model**: `LLM_PROVIDER`, and optionally `GROQ_MODEL` / `GEMINI_MODEL` / `OPENAI_MODEL` / `ANTHROPIC_MODEL`, in `.env`.
- **More fix rounds**: `MAX_FIX_ROUNDS` in `pipeline.js`.
- **Generation limit**: `genLimiter` in `server.js` (20 per hour per user by default).

## 7. Before going public

- Set `NODE_ENV=production` and serve over HTTPS.
- Use a strong `JWT_SECRET`.
- Replace `db.js` with PostgreSQL/MongoDB/SQLite.
- Keep the generation rate limit – every game costs API credits.

## Troubleshooting

- `<PROVIDER>_API_KEY is missing` → check `.env` is in the project root, the key is in the field matching `LLM_PROVIDER`, and restart the server.
- Port in use → change `PORT` in `.env`.
- Blank game → click Generate again; the Reviewer catches most bugs but not all.
