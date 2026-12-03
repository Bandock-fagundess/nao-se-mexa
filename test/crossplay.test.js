// v1.3 — crossplay PC + celular: mesmo servidor, mesmo protocolo. O único campo novo é 'dev' (opcional) nas
// mensagens create/join/solo, devolvido na lista de jogadores da sala para o ícone no lobby.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createGameServer } from '../server/index.js';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function client(port) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(`ws://localhost:${port}/ws`);
    const c = { ws, msgs: [] };
    ws.on('message', (d) => c.msgs.push(JSON.parse(d)));
    ws.on('open', () => res(c)); ws.on('error', rej);
  });
}
async function waitFor(c, pred, ms = 5000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const m = c.msgs.find(pred); if (m) return m; await sleep(20); }
  throw new Error('tempo esgotado');
}
const send = (c, m) => c.ws.send(JSON.stringify(m));
const lastRoom = (c) => c.msgs.filter(m => m.t === 'room').pop().room;

test('Crossplay: PC, celular e cliente antigo (sem dev) na mesma sala; partida começa para todos com o mesmo mapa', async () => {
  const srv = await createGameServer({ port: 0 });
  try {
    const pc = await client(srv.port), cel = await client(srv.port), old = await client(srv.port);
    send(pc, { t: 'create', name: 'PC', dev: 'pc' });
    const j = await waitFor(pc, m => m.t === 'joined');
    send(cel, { t: 'join', code: j.code, name: 'Celular', dev: 'mobile' });
    await waitFor(cel, m => m.t === 'joined');
    send(old, { t: 'join', code: j.code, name: 'Antigo' }); // cliente 1.2 (não manda 'dev')
    await waitFor(old, m => m.t === 'joined');
    await sleep(150);
    const room = lastRoom(pc);
    const by = Object.fromEntries(room.players.map(p => [p.name, p]));
    assert.equal(by.PC.dev, 'pc');
    assert.equal(by.Celular.dev, 'mobile');
    assert.equal('dev' in by.Antigo, false, 'cliente antigo: sem campo dev');
    send(cel, { t: 'ready', ready: true }); send(old, { t: 'ready', ready: true });
    await sleep(150);
    send(pc, { t: 'start' });
    const [a, b, c] = await Promise.all([pc, cel, old].map(x => waitFor(x, m => m.t === 'start', 15000)));
    assert.equal(a.seed, b.seed); assert.equal(a.seed, c.seed);
    assert.equal(a.mapHash, b.mapHash); assert.equal(a.mapHash, c.mapHash);
    assert.equal(Object.keys(a.names).length, 3);
    for (const x of [pc, cel, old]) x.ws.close();
  } finally { await srv.close(); }
});

test('Crossplay: valor de dev inválido é ignorado (sem ícone) e não quebra a sala', async () => {
  const srv = await createGameServer({ port: 0 });
  try {
    const c = await client(srv.port);
    send(c, { t: 'create', name: 'X', dev: '<script>' });
    await waitFor(c, m => m.t === 'joined');
    await sleep(80);
    const p = lastRoom(c).players[0];
    assert.equal(p.name, 'X'); assert.equal('dev' in p, false);
    c.ws.close();
  } finally { await srv.close(); }
});
