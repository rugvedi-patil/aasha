import { createServer } from 'node:http';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { DatabaseSync } from 'node:sqlite';
import { readFile } from 'node:fs/promises';

const derive = promisify(scrypt);
const db = new DatabaseSync(new URL('./aasha.sqlite', import.meta.url).pathname);
db.exec(`
  CREATE TABLE IF NOT EXISTS accounts (phone TEXT PRIMARY KEY, salt TEXT, hash TEXT);
  CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, phone TEXT, expires INTEGER);
`);
const port = Number(process.env.PORT || 3000);
const origin = `http://127.0.0.1:${port}`;
const lifetime = 86400;
const tokenHash = token => createHash('sha256').update(token).digest('hex');
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css' };

function reply(response, status, data, headers = {}) {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers });
  response.end(JSON.stringify(data));
}

function sessionCookie(token, age) {
  return `aasha_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}`;
}

async function account(request, response, path) {
  const token = request.headers.cookie?.match(/(?:^|; )aasha_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  const digest = token && tokenHash(token);
  const now = Date.now();
  if (path === '/api/session' && request.method === 'GET') {
    const session = digest && db.prepare('SELECT phone FROM sessions WHERE token = ? AND expires > ?').get(digest, now);
    return reply(response, 200, { phone: session?.phone ?? null });
  }
  if (request.method !== 'POST' || request.headers.origin !== origin) {
    return reply(response, 403, { error: 'Open Aasha at ' + origin + ' and try again.' });
  }
  if (path === '/api/logout') {
    if (digest) db.prepare('DELETE FROM sessions WHERE token = ?').run(digest);
    return reply(response, 200, {}, { 'Set-Cookie': sessionCookie('', 0) });
  }
  if (!['/api/signup', '/api/login'].includes(path)) return reply(response, 404, {});
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 4096) return reply(response, 413, { error: 'Input is too long.' });
    chunks.push(chunk);
  }
  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks));
  } catch {
    return reply(response, 400, { error: 'Invalid request.' });
  }
  const phone = typeof data?.phone === 'string' ? data.phone.replace(/[\s()-]/g, '') : '';
  const password = data?.password;
  if (!/^\+[1-9]\d{7,14}$/.test(phone) || typeof password !== 'string' || password.length < 12 || password.length > 128) {
    return reply(response, 400, { error: 'Enter a number with its country code and a password of 12–128 characters.' });
  }

  const existing = db.prepare('SELECT salt, hash FROM accounts WHERE phone = ?').get(phone);
  const salt = existing?.salt ?? randomBytes(16).toString('hex');
  const hash = await derive(password, salt, 64);
  if (path === '/api/signup') {
    const result = db.prepare('INSERT OR IGNORE INTO accounts VALUES (?, ?, ?)').run(phone, salt, hash.toString('hex'));
    if (!result.changes) return reply(response, 409, { error: 'Account could not be created. Try signing in.' });
  } else if (!existing || !timingSafeEqual(hash, Buffer.from(existing.hash, 'hex'))) {
    return reply(response, 401, { error: 'Phone number or password is incorrect.' });
  }
  if (digest) db.prepare('DELETE FROM sessions WHERE token = ?').run(digest);
  db.prepare('DELETE FROM sessions WHERE expires <= ?').run(now);
  const session = randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(tokenHash(session), phone, now + lifetime * 1000);
  return reply(response, 200, { phone }, { 'Set-Cookie': sessionCookie(session, lifetime) });
}

createServer(async (request, response) => {
  try {
    if (request.headers.host !== new URL(origin).host) return reply(response, 403, {});
    const path = new URL(request.url, origin).pathname;
    if (path.startsWith('/api/')) return await account(request, response, path);
    const name = path === '/' ? 'index.html' : path.slice(1);
    if (request.method !== 'GET' || !/^[a-z-]+\.(html|js|css)$/.test(name)) return reply(response, 404, {});
    const body = await readFile(new URL('./dist/' + name, import.meta.url));
    response.writeHead(200, { 'Content-Type': types[name.split('.').pop()] + '; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
    response.end(body);
  } catch (error) {
    reply(response, error.code === 'ENOENT' ? 404 : 500, { error: 'Could not complete this request.' });
  }
}).listen(port, '127.0.0.1', () => console.log('Aasha is running at ' + origin));
