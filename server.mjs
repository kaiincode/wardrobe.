import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import outfit from './api/outfit.js';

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

function json(response, status, value) {
  response.writeHead(status, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'});
  response.end(JSON.stringify(value));
}

function isLocalOrigin(hostname) {
  return localNames.has(hostname) ||
    Object.values(networkInterfaces()).flat().some(entry => entry?.address === hostname);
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
  const body = ['GET', 'HEAD'].includes(request.method) ? undefined : Readable.toWeb(request);
  const result = await outfit.fetch(new Request(url, {
    method:request.method, headers:request.headers, body, duplex:'half',
  }));
  response.writeHead(result.status, Object.fromEntries(result.headers));
  response.end(await result.text());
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
