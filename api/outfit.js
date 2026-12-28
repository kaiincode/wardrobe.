import { aiOutfit, localOutfit, preferences } from '../outfits.js';

let active = false;
let lastAttempt = 0;

function json(response, status, value) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.end(JSON.stringify(value));
}

function isSameOrigin(request) {
  const origin = request.headers.origin;
  const hostHeader = request.headers['x-forwarded-host'] || request.headers.host || '';
  const host = String(hostHeader).split(',')[0].trim();
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function readBody(request) {
  if (!request.headers['content-type']?.startsWith('application/json')) return null;
  if (request.body !== undefined) {
    if (request.body && typeof request.body === 'object') {
      return JSON.stringify(request.body).length <= 2400 ? request.body : null;
    }
    if (typeof request.body === 'string' && request.body.length <= 2400) {
      try { return JSON.parse(request.body); }
      catch { return null; }
    }
    return null;
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > 2400) return null;
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { return null; }
}

export default async function handler(request, response) {
  if (request.method !== 'POST' || !isSameOrigin(request)) {
    json(response, 403, { error: 'Use the wardrobe page to make this request.' });
    return;
  }
  const payload = await readBody(request);
  if (!payload) {
    json(response, 400, { error: 'Invalid request.' });
    return;
  }
  const settings = preferences(payload);
  if (!settings) {
    json(response, 400, { error: 'Pick an occasion and temperature.' });
    return;
  }
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key || !settings.useAI) {
    json(response, 200, { source: 'local', outfit: localOutfit(settings) });
    return;
  }
  if (active || Date.now() - lastAttempt < 2200) {
    json(response, 429, { error: 'Please wait a moment before generating again.' });
    return;
  }
  active = true;
  lastAttempt = Date.now();
  try {
    const outfit = await aiOutfit(settings, key);
    json(response, 200, { source: 'ai', outfit });
  } catch (error) {
    console.warn('OpenRouter outfit request did not complete:', error.status ?? error.cause?.code ?? error.name);
    json(response, 200, {
      source: 'local',
      outfit: localOutfit(settings),
      message: 'OpenRouter is unavailable. This outfit was paired locally.',
    });
  } finally {
    active = false;
  }
}
