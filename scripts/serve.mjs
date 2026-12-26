// Serve public/ with the headers of public/_headers, for the browser tests. /api is answered by the tests.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const root = new URL('../public/', import.meta.url);
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
const headers = Object.fromEntries([...(await readFile(new URL('_headers', root), 'utf8')).matchAll(/^ +([\w-]+): (.+)$/gm)]
  .map(([, name, value]) => [name, value]));

createServer(async (request, response) => {
  // URL resolves `..` away, so a path cannot leave the root.
  const { pathname } = new URL(request.url, 'http://localhost');
  const file = pathname === '/' ? 'index.html' : pathname.slice(1);
  try {
    const body = await readFile(new URL(`./${file}`, root));
    response.writeHead(200, { ...headers, 'content-type': types[file.split('.').pop()] ?? 'text/plain' }).end(body);
  } catch { response.writeHead(404).end(); }
}).listen(Number(process.env.PORT ?? 8791), '127.0.0.1');
