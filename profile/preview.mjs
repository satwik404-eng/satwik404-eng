import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const port = Number(process.env.PORT ?? 4177);
createServer(async (request, response) => {
  const pathname = request.url.split('?')[0];
  const isCard = /^\/profile\/cards\/[a-z\d-]+\.svg$/.test(pathname);
  if (!isCard && pathname !== '/' && pathname !== '/preview.html') {
    response.writeHead(404).end();
    return;
  }
  const resource = new URL(isCard ? '..' + pathname : '../preview.html', import.meta.url);
  try {
    const bytes = await readFile(resource);
    response.writeHead(200, {
      'Content-Type': isCard ? 'image/svg+xml' : 'text/html; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache',
    }).end(bytes);
  } catch {
    response.writeHead(404).end();
  }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`));
