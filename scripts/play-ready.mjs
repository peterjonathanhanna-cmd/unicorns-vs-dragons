// Exit 0 when this folder's game is answering on 127.0.0.1:<port>.
import http from 'node:http';

const port = Number(process.argv[2] || 8765);
const req = http.get(
  { hostname: '127.0.0.1', port, path: '/', timeout: 800 },
  (res) => {
    let body = '';
    res.on('data', (chunk) => {
      body += chunk;
      if (body.length > 8000) res.destroy();
    });
    res.on('end', () => {
      const ok = res.statusCode === 200 && body.includes('Unicorns vs Dragons');
      process.exit(ok ? 0 : 2);
    });
  },
);
req.on('timeout', () => {
  req.destroy();
  process.exit(1);
});
req.on('error', () => process.exit(1));
