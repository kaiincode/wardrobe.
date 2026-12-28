import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { aiOutfit, localOutfit, preferences } from './outfits.js';

const directory = fileURLToPath(new URL('.', import.meta.url));
const publicFiles = new Set(['index.html', 'styles.css', 'app.js', 'catalog.js', 'artwork.js']);
const formats = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};
const localNames = new Set(['localhost', '127.0.0.1', '[::1]']);
const key = process.env.OPENROUTER_API_KEY?.trim();
let active = false;
let lastAttempt = 0;

function json(response, status, value) {
  response.writeHead(status, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'});
  response.end(JSON.stringify(value));
}

function isLocalOrigin(hostname) {
  return localNames.has(hostname) ||
    Object.values(networkInterfaces()).flat().some(entry => entry?.address === hostname);
}

async function input(request) {
  if (!request.headers['content-type']?.startsWith('application/json')) return null;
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

async function api(request, response, url) {
  if (url.pathname !== '/api/outfit') {
    json(response, 404, {error:'Not found.'});
    return;
  }
  if (!isLocalOrigin(url.hostname)) {
    json(response, 403, {error:'Open the wardrobe using its local or Wi-Fi address.'});
    return;
  }
  if (request.method !== 'POST' || request.headers.origin !== url.origin) {
    json(response, 403, {error:'Use the wardrobe page to make this request.'});
    return;
  }
  const payload = await input(request);
  if (!payload) {
    json(response, 400, {error:'Invalid request.'});
    return;
  }
  const settings = preferences(payload);
  if (!settings) {
    json(response, 400, {error:'Pick an occasion and temperature.'});
    return;
  }
  if (!key || !settings.useAI) {
    json(response, 200, {source:'local', outfit:localOutfit(settings)});
    return;
  }
  if (active || Date.now() - lastAttempt < 2200) {
    json(response, 429, {error:'Please wait a moment before generating again.'});
    return;
  }
  active = true;
  lastAttempt = Date.now();
  try {
    const outfit = await aiOutfit(settings, key);
    json(response, 200, {source:'ai', outfit});
  } catch (error) {
    console.warn('OpenRouter outfit request did not complete:', error.status ?? error.cause?.code ?? error.name);
    json(response, 200, {
      source:'local', outfit:localOutfit(settings),
      message:'OpenRouter is unavailable. This outfit was paired locally.',
    });
  } finally {
    active = false;
  }
}

createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://' + request.headers.host);
    if (url.pathname.startsWith('/api/')) {
      await api(request, response, url);
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, {Allow:'GET, HEAD'}).end();
      return;
    }
    const pathname = decodeURIComponent(url.pathname);
    const file = resolve(directory, '.' + (pathname === '/' ? '/index.html' : pathname));
    const name = relative(directory, file);
    const type = formats[extname(file)];
    if (!type || (!publicFiles.has(name) && !name.startsWith('assets' + sep))) {
      response.writeHead(404).end();
      return;
    }
    const info = await stat(file);
    if (!info.isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {'Content-Type':type, 'Content-Length':info.size});
    if (request.method === 'HEAD') response.end();
    else createReadStream(file).on('error', () => response.destroy()).pipe(response);
  } catch {
    if (!response.headersSent) response.writeHead(404);
    response.end();
  }
}).listen(Number(process.env.PORT || 4173), '0.0.0.0', function () {
  console.log('wardrobe.  http://localhost:' + this.address().port);
});
