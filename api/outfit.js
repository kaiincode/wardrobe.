import { aiOutfit, outfitCandidates, preferences } from '../outfits.js';

let active = false;
let lastAttempt = 0;

function json(status, value, headers = {}) {
  return Response.json(value, {status, headers:{'Cache-Control':'no-store', ...headers}});
}

async function input(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json') || !request.body) return null;
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request.body) {
    bytes += chunk.length;
    if (bytes > 8192) return null;
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return null;
  }
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return json(405, {error:'Use POST.'}, {Allow:'POST'});
    if (request.headers.get('origin') !== new URL(request.url).origin) {
      return json(403, {error:'Use the wardrobe page to make this request.'});
    }
    const settings = preferences(await input(request));
    if (!settings) return json(400, {error:'Pick Work or Weekend.'});
    const candidates = outfitCandidates(settings);
    if (!candidates.length) {
      return json(200, {outfit:null, message:'No complete outfit is available. Return clean pieces to the rotation.'});
    }
    const fallback = {source:'local', outfit:candidates[0]};
    const key = process.env.OPENROUTER_API_KEY?.trim();
    if (!key || !settings.useAI || candidates.length === 1 || active || Date.now() - lastAttempt < 1000) return json(200, fallback);
    active = true;
    lastAttempt = Date.now();
    try {
      return json(200, {source:'ai', outfit:await aiOutfit(candidates, settings.occasion, key)});
    } catch (error) {
      console.warn('OpenRouter outfit request did not complete:', error.status ?? error.cause?.code ?? error.name);
      return json(200, fallback);
    } finally {
      active = false;
    }
  },
};
