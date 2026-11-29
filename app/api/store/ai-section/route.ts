import { createClient } from '@supabase/supabase-js';
import { AI_TOOL, DEFAULT_MODEL, DAILY_LIMIT, aiSystemPrompt, cleanPrompt, friendlyAiError, readAiResponse } from '@/lib/store/ai';
import { instantiate } from '@/lib/store/library';
import type { PageId } from '@/lib/store/theme';

// POST { businessId, prompt, page } with the signed-in owner's token.
// The merchant's own Anthropic key is read inside the database (owner only), used once, and never sent to the browser.
const json = (body: Record<string, unknown>, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: Request) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Please sign in again.' }, 401);
  let body: { businessId?: unknown; prompt?: unknown; page?: unknown; storeName?: unknown };
  try { body = await req.json(); } catch { return json({ error: 'Bad request.' }, 400); }
  const businessId = typeof body.businessId === 'string' ? body.businessId : '';
  const prompt = cleanPrompt(body.prompt);
  const page = (['home', 'collection', 'product', 'cart', 'page'] as const).find((p) => p === body.page) ?? 'home';
  if (!/^[0-9a-f-]{36}$/i.test(businessId)) return json({ error: 'Bad request.' }, 400);
  if (prompt.length < 8) return json({ error: 'Describe the section in a few more words.' }, 400);

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: taken, error: takeErr } = await supabase.rpc('xenon_ai_take', { p_business: businessId, p_limit: DAILY_LIMIT });
  if (takeErr) {
    if (/no_key/.test(takeErr.message)) return json({ code: 'no_key', error: 'Add your Anthropic API key first (Preferences, AI assistant).' }, 400);
    if (/not_owner|jwt|permission/i.test(takeErr.message)) return json({ error: 'You can only use this on your own store.' }, 403);
    if (/function .*xenon_ai_take|does not exist/i.test(takeErr.message)) return json({ error: 'The AI assistant needs a one-time database update (run store_ai.sql).' }, 500);
    return json({ error: 'Could not start the request.' }, 500);
  }
  if (taken?.limited) return json({ error: `You have reached today's limit of ${DAILY_LIMIT} AI sections. It resets at midnight.` }, 429);
  const key = typeof taken?.key === 'string' ? taken.key : '';
  if (!key) return json({ code: 'no_key', error: 'Add your Anthropic API key first (Preferences, AI assistant).' }, 400);

  const storeName = typeof body.storeName === 'string' ? body.storeName.slice(0, 80) : 'this store';
  let res: Response;
  try {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.XENON_AI_MODEL || DEFAULT_MODEL, max_tokens: 1500,
        system: aiSystemPrompt(storeName), messages: [{ role: 'user', content: prompt }],
        tools: [AI_TOOL], tool_choice: { type: 'tool', name: AI_TOOL.name },
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch {
    return json({ error: 'The AI service did not answer in time. Try again.' }, 504);
  }
  const text = await res.text();
  if (!res.ok) return json({ error: friendlyAiError(res.status, text) }, 502);
  let parsed: unknown; try { parsed = JSON.parse(text); } catch { parsed = null; }
  const out = readAiResponse(parsed);
  if (!out) return json({ error: 'The AI did not return a usable section. Try again with a little more detail.' }, 502);
  // same safe reader as saved themes: unknown settings are dropped and values are clamped
  const sec = instantiate({ id: 'ai', name: out.name, type: out.type, settings: out.settings }, page as PageId);
  if (!sec) return json({ error: 'The AI answer could not be used. Try again.' }, 502);
  return json({ type: out.type, name: out.name, settings: sec.s });
}
