import { cp, mkdir } from 'node:fs/promises';

const output = new URL('./dist/', import.meta.url);
await mkdir(output, { recursive:true });
const publicFiles = ['index.html', 'styles.css', 'app.js', 'catalog.js', 'artwork.js', 'assets'];
await Promise.all(publicFiles.map(name =>
  cp(new URL(name, import.meta.url), new URL(name, output), { recursive:true }),
));
