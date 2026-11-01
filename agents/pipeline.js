// The multi-agent pipeline:
//
//   user prompt
//       |
//   [1] PLANNER   -> turns the idea into a tight game design spec (JSON)
//       |
//   [2] CODER     -> writes the complete single-file HTML5 game
//       |
//   [3] REVIEWER  -> static QA: finds bugs, missing features, unsafe code
//       |   (issues found?)
//   [4] FIXER     -> repairs the game; loop back to REVIEWER (max MAX_FIX_ROUNDS)
//       |
//   final game HTML
//
// Each agent is just a different system prompt + task. Add more (Artist,
// Sound designer, Balancer...) by adding another function and calling it below.
const { ask } = require('./llm');

// Fix rounds. On Groq's free tier (8000 tokens/min) the Reviewer/Fixer calls are too big,
// so they are skipped by default there. Override with MAX_FIX_ROUNDS in .env.
const MAX_FIX_ROUNDS =
  process.env.MAX_FIX_ROUNDS !== undefined && process.env.MAX_FIX_ROUNDS !== ''
    ? Number(process.env.MAX_FIX_ROUNDS)
    : (process.env.LLM_PROVIDER || '').toLowerCase() === 'groq' ? 0 : 2;

const PLANNER_SYS = `You are the PLANNER agent of a game studio that builds small browser games.
Turn the player's idea into a concise, buildable design spec for a SINGLE-FILE HTML5 canvas game
(no external assets, no libraries, no network). Reply with ONLY valid JSON:
{
  "title": "short game title",
  "genre": "...",
  "core_loop": "what the player does every few seconds",
  "controls": { "keyboard": "...", "touch": "..." },
  "win_lose": "how you win / lose / score",
  "entities": ["player", "enemies", "..."],
  "difficulty_curve": "how it gets harder",
  "visual_style": "palette + shapes drawn with canvas primitives",
  "audio": "optional WebAudio beeps, started only after a user click",
  "must_have": ["start screen", "pause", "game over + restart", "score + high score in localStorage"]
}
Keep scope small enough to be fully finished and fun in one file.`;

const CODER_SYS = `You are the CODER agent. Build the game described by the design spec as ONE complete,
self-contained HTML file (inline <style> and <script>). Rules:
- Vanilla JS + <canvas> only. No external URLs, fonts, images, CDNs, fetch/XHR, or imports.
- Responsive: canvas scales to the window; works with keyboard AND touch/mouse.
- Include a start screen, pause (P / Esc), game over with restart, score, and best score (guard localStorage with try/catch).
- Use requestAnimationFrame with delta-time. Draw everything with canvas shapes/text.
- Clean, readable code with brief comments. It must run with zero errors.
Reply with ONLY the HTML document, starting with <!DOCTYPE html>. No markdown fences, no commentary.`;

const REVIEWER_SYS = `You are the REVIEWER agent (QA). You receive a game spec and its HTML source.
Mentally run the code and check: syntax errors, undefined variables, broken game loop, controls not working,
missing start/pause/game-over/restart, unwinnable or trivial gameplay, external network/resource usage,
and anything that could freeze the browser (infinite loops). Reply with ONLY valid JSON:
{ "ok": true|false, "issues": ["specific, actionable problem", "..."] }
Set ok=true only if the game would work correctly as-is. Be strict but do not invent problems.`;

const FIXER_SYS = `You are the FIXER agent. You receive a game's HTML and a list of issues from QA.
Fix every issue, keep everything that already works, and return the COMPLETE corrected HTML file only,
starting with <!DOCTYPE html>. No markdown fences, no commentary.`;

// ---------- helpers ----------
function extractJSON(text) {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('Agent did not return JSON');
  return JSON.parse(m[0]);
}

function extractHTML(text) {
  let t = text.trim().replace(/^```(?:html)?\s*/i, '').replace(/```\s*$/, '');
  const start = t.search(/<!DOCTYPE html>|<html/i);
  if (start > 0) t = t.slice(start);
  const end = t.toLowerCase().lastIndexOf('</html>');
  if (!/<html|<!doctype/i.test(t)) throw new Error('Agent did not return an HTML document');
  // No closing tag means the model's reply was cut off: the script would be broken and the game blank.
  if (end === -1) throw new Error('The generated game was cut off before it finished (no </html>). Raise LLM_MAX_TOKENS or switch provider, then try again.');
  t = t.slice(0, end + 7);
  // Every <script> must be closed, otherwise the game cannot run.
  const opens = (t.match(/<script\b/gi) || []).length, closes = (t.match(/<\/script>/gi) || []).length;
  if (opens !== closes) throw new Error('The generated game has an unclosed <script> (output was cut off). Please try again.');
  return t;
}

const MOCK_GAME = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:#0b0b14;overflow:hidden}canvas{display:block;width:100%;height:100%}</style></head><body>
<canvas id="c"></canvas><script>
const c=document.getElementById('c'),x=c.getContext('2d');let W,H;
function rs(){W=c.width=innerWidth;H=c.height=innerHeight}addEventListener('resize',rs);rs();
let state='start',score=0,best=+(localStorage.getItem('best')||0),px=W/2,items=[],t=0,last=0;
function reset(){score=0;items=[];px=W/2;state='play'}
function move(e){const r=c.getBoundingClientRect();px=(e.touches?e.touches[0].clientX:e.clientX)-r.left}
addEventListener('mousemove',move);addEventListener('touchmove',move);
addEventListener('keydown',e=>{if(e.key==='ArrowLeft')px-=40;if(e.key==='ArrowRight')px+=40;if(e.key===' '&&state!=='play')reset()});
addEventListener('pointerdown',()=>{if(state!=='play')reset()});
function loop(ts){const dt=Math.min(.05,(ts-last)/1000);last=ts;x.fillStyle='#0b0b14';x.fillRect(0,0,W,H);
if(state==='play'){t+=dt;if(Math.random()<dt*(2+score/10))items.push({x:Math.random()*W,y:-20,bad:Math.random()<.35});
items.forEach(i=>i.y+=dt*(200+score*6));
items=items.filter(i=>{if(i.y>H-60&&Math.abs(i.x-px)<45){if(i.bad){state='over';best=Math.max(best,score);try{localStorage.setItem('best',best)}catch(e){}}else score++;return false}return i.y<H+30});}
items.forEach(i=>{x.fillStyle=i.bad?'#ff4d6d':'#4dffb8';x.beginPath();x.arc(i.x,i.y,14,0,7);x.fill()});
x.fillStyle='#7c5cff';x.fillRect(px-45,H-50,90,16);
x.fillStyle='#fff';x.font='20px sans-serif';x.fillText('Score '+score+'   Best '+best,16,30);
if(state!=='play'){x.textAlign='center';x.font='bold 36px sans-serif';x.fillText(state==='start'?'DEMO GAME (mock mode)':'Game Over',W/2,H/2-10);x.font='18px sans-serif';x.fillText('Catch green, dodge red. Click / Space to play',W/2,H/2+25);x.textAlign='left'}
requestAnimationFrame(loop)}requestAnimationFrame(loop);
</script></body></html>`;

// ---------- the pipeline ----------
/**
 * @param {string} prompt  the user's game idea
 * @param {(evt:object)=>void} emit  progress callback (sent live to the browser)
 */
async function generateGame(prompt, emit) {
  if (process.env.MOCK_MODE === '1') {
    for (const agent of ['planner', 'coder', 'reviewer']) {
      emit({ type: 'agent', agent, status: 'working' });
      await new Promise((r) => setTimeout(r, 700));
      emit({ type: 'agent', agent, status: 'done' });
    }
    return { title: 'Demo Catcher', html: MOCK_GAME };
  }

  // 1. PLANNER
  emit({ type: 'agent', agent: 'planner', status: 'working' });
  const spec = extractJSON(await ask(PLANNER_SYS, `Player's idea: ${prompt}`, 4000));
  emit({ type: 'agent', agent: 'planner', status: 'done', detail: spec.title });

  // 2. CODER
  emit({ type: 'agent', agent: 'coder', status: 'working' });
  let html = extractHTML(await ask(CODER_SYS, `Game design spec:\n${JSON.stringify(spec, null, 2)}`));
  emit({ type: 'agent', agent: 'coder', status: 'done' });

  // 3 + 4. REVIEWER <-> FIXER loop (skipped when MAX_FIX_ROUNDS = 0)
  if (MAX_FIX_ROUNDS === 0) {
    emit({ type: 'agent', agent: 'reviewer', status: 'done', detail: 'skipped (token limit)' });
    return { title: spec.title || 'Untitled Game', html };
  }
  for (let round = 1; round <= MAX_FIX_ROUNDS + 1; round++) {
    emit({ type: 'agent', agent: 'reviewer', status: 'working', detail: `round ${round}` });
    const review = extractJSON(
      await ask(REVIEWER_SYS, `SPEC:\n${JSON.stringify(spec)}\n\nHTML:\n${html}`, 1500)
    );
    if (review.ok || !review.issues?.length || round > MAX_FIX_ROUNDS) {
      emit({ type: 'agent', agent: 'reviewer', status: 'done', detail: review.ok ? 'approved' : 'shipping best version' });
      break;
    }
    emit({ type: 'agent', agent: 'reviewer', status: 'done', detail: `${review.issues.length} issue(s)` });

    emit({ type: 'agent', agent: 'fixer', status: 'working' });
    html = extractHTML(
      await ask(FIXER_SYS, `ISSUES:\n- ${review.issues.join('\n- ')}\n\nHTML:\n${html}`)
    );
    emit({ type: 'agent', agent: 'fixer', status: 'done' });
  }

  return { title: spec.title || 'Untitled Game', html };
}

module.exports = { generateGame };
