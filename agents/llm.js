// One wrapper for every provider. Pick with LLM_PROVIDER in .env:
//   groq | gemini | openai | anthropic
// Groq, Gemini and OpenAI all speak the OpenAI "chat completions" format, so they share one code path.

const PROVIDERS = {
  groq: {
    keyVar: 'GROQ_API_KEY',
    url: 'https://api.groq.com/openai/v1/chat/completions',
    model: 'openai/gpt-oss-120b',
  },
  gemini: {
    keyVar: 'GEMINI_API_KEY',
    url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    model: 'gemini-3.8-flash',
  },
  openai: {
    keyVar: 'OPENAI_API_KEY',
    url: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o',
  },
  anthropic: {
    keyVar: 'ANTHROPIC_API_KEY',
    model: 'claude-sonnet-5-5',
  },
};

function config(forName) {
  const name = (forName || process.env.LLM_PROVIDER || 'anthropic').toLowerCase();
  const p = PROVIDERS[name];
  if (!p) throw new Error(`Unknown LLM_PROVIDER "${name}". Use groq, gemini, openai or anthropic.`);
  const key = process.env[p.keyVar];
  if (!key) throw new Error(`${p.keyVar} is missing in .env (LLM_PROVIDER=${name}). Add it, or set MOCK_MODE=1 to test.`);
  // Model override is per provider (GROQ_MODEL, GEMINI_MODEL, OPENAI_MODEL, ANTHROPIC_MODEL)
  // so a model name for one provider can never leak into another.
  const model = process.env[`${name.toUpperCase()}_MODEL`] || p.model;
  return { name, p, key, model };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Groq's free tier allows only ~8000 tokens per minute (input + requested output),
// so on Groq we cap the output size. Override with LLM_MAX_TOKENS in .env.
function capTokens(name, maxTokens) {
  const envCap = Number(process.env.LLM_MAX_TOKENS);
  if (envCap > 0) return Math.min(maxTokens, envCap);
  return name === 'groq' ? Math.min(maxTokens, 6500) : maxTokens;
}

// If the main model stays overloaded, these are tried next (Gemini only).
const FALLBACKS = { gemini: ['gemini-3.6-flash', 'gemini-3.5-flash-lite'] };
const RETRYABLE = new Set([429, 500, 502, 503, 504]);

async function askOpenAICompatible({ name, p, key, model }, system, user, maxTokens) {
  const limit = capTokens(name, maxTokens);
  const models = [model, ...(process.env[`${name.toUpperCase()}_MODEL`] ? [] : FALLBACKS[name] || [])];
  let lastErr;

  for (const m of models) {
    const body = {
      model: m,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    };
    // Groq's gpt-oss is a reasoning model: thinking tokens count against the limit, so keep them low.
    if (name === 'groq' && /gpt-oss/i.test(m)) body.reasoning_effort = 'low';
    // OpenAI's newer models want max_completion_tokens; the others use max_tokens.
    body[name === 'openai' ? 'max_completion_tokens' : 'max_tokens'] = limit;

    // Temporary errors (rate limit 429, overload 503, ...): wait, then retry this model.
    for (let attempt = 1; attempt <= 4; attempt++) {
      let res, data;
      try {
        res = await fetch(p.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
          body: JSON.stringify(body),
        });
        data = await res.json().catch(() => ({}));
      } catch (netErr) {
        lastErr = new Error(`${name} network error: ${netErr.message}`);
        lastErr.temporary = true;
        console.warn(`[llm] ${m}: network error, retry ${attempt}/4`);
        await sleep(3000 * attempt);
        continue;
      }
      if (res.ok) {
        const choice = data.choices?.[0];
        if (choice?.finish_reason === 'length') {
          const e = new Error(`${name} output was cut off (token limit reached). Raise LLM_MAX_TOKENS in .env or switch LLM_PROVIDER.`);
          e.truncated = true;
          throw e;
        }
        return choice?.message?.content || '';
      }

      const msg = data?.error?.message || data?.[0]?.error?.message || res.statusText;
      lastErr = new Error(`${name} API error (${res.status}): ${msg}`);
      lastErr.temporary = RETRYABLE.has(res.status);
      if (!lastErr.temporary) throw lastErr; // real error (bad key, wrong model...) - stop

      let wait = 4000 * 2 ** (attempt - 1); // 4s, 8s, 16s, 32s
      const t = /try again in\s+(?:(\d+)m)?\s*([\d.]+)(ms|s)/i.exec(msg);
      if (res.status === 429 && t) wait = (Number(t[1] || 0) * 60 + Number(t[2]) * (t[3] === 'ms' ? 0.001 : 1)) * 1000;
      wait = Math.min(Math.max(wait, 2000) + 1000, 70000);
      console.warn(`[llm] ${m}: ${res.status}, waiting ${Math.round(wait / 1000)}s, retry ${attempt}/4`);
      await sleep(wait);
    }
    if (models.length > 1 && m !== models.at(-1)) console.warn(`[llm] ${m} still busy, trying next model`);
  }
  throw lastErr;
}

let anthropicClient;
async function askAnthropic({ key, model }, system, user, maxTokens) {
  const Anthropic = require('@anthropic-ai/sdk');
  anthropicClient ??= new Anthropic({ apiKey: key });
  const stream = anthropicClient.messages.stream({
    model,
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: user }],
  });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === 'max_tokens') {
    const e = new Error('anthropic output was cut off (max_tokens reached). Raise the limit or simplify the idea.');
    e.truncated = true;
    throw e;
  }
  return msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
}

/**
 * Run one agent call.
 * If the main provider is temporarily unavailable (overloaded / rate limited) even after retries,
 * any OTHER provider whose API key is set in .env is tried automatically.
 * Turn this off with LLM_FALLBACK=0.
 */
async function ask(system, user, maxTokens = 16000) {
  const primary = config();
  const run = (cfg) =>
    cfg.name === 'anthropic'
      ? askAnthropic(cfg, system, user, maxTokens)
      : askOpenAICompatible(cfg, system, user, maxTokens);

  try {
    return await run(primary);
  } catch (err) {
    const temporary = err.temporary || [429, 500, 502, 503, 504, 529].includes(err.status);
    if (!temporary || process.env.LLM_FALLBACK === '0') throw err;

    const others = Object.keys(PROVIDERS).filter((n) => n !== primary.name && process.env[PROVIDERS[n].keyVar]);
    for (const n of others) {
      console.warn(`[llm] ${primary.name} unavailable (${err.message}) - switching to ${n}`);
      try {
        return await run(config(n));
      } catch (e2) {
        if (!(e2.temporary || [429, 500, 502, 503, 504, 529].includes(e2.status))) throw e2;
      }
    }
    throw err;
  }
}

module.exports = { ask };
