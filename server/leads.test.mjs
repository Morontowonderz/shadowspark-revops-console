import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHmac, randomBytes } from 'node:crypto';
import { ingest } from './leads.mjs';

test('only acknowledges fresh, authenticated, durable audit events', async t => {
  const key = randomBytes(32).toString('hex');
  const saved = [];
  let fail = false;
  const server = createServer((req,res) => ingest(req,res,async (_,data) => {
    if (fail) throw Error();
    saved.push(data);
  }));
  await new Promise(resolve => server.listen(0,'127.0.0.1', resolve));
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port + '/api/leads';
  const lead = {source:'audit_modal',contactName:'Fixture',phoneOrWhatsapp:'00000000000',
    leadSource:'revenue-concierge-audit',submittedAt:new Date().toISOString(),niche:'Synthetic'};
  async function send(data, secret=key) {
    const body = JSON.stringify(data);
    const signature = createHmac('sha256',secret).update(body).digest('hex');
    return (await fetch(url,{method:'POST',body,headers:{'content-type':'application/json','x-shadowspark-signature':signature}})).status;
  }
  delete process.env.SHADOWSPARK_LEAD_WEBHOOK_SECRET;
  assert.equal(await send(lead),503);
  process.env.SHADOWSPARK_LEAD_WEBHOOK_SECRET = key;
  assert.equal((await fetch(url)).status,405);
  assert.equal(await send(lead,'wrong'),401);
  assert.equal(await send({...lead,submittedAt:new Date(0).toISOString()}),401);
  assert.equal(await send({...lead,unknown:true}),422);
  assert.equal(await send({...lead,eventId:"invalid"}),422);
  assert.equal(await send({...lead,notes:'x'.repeat(9000)}),413);
  fail=true;
  assert.equal(await send(lead),503);
  assert.equal(saved.length,0);
  fail=false;
  assert.equal(await send(lead),204);
  assert.deepEqual(saved,[lead]);
});

test('uses signed event identity across fresh attempts and retains legacy byte identity', async () => {
  const { persist } = await import('./leads.mjs');
  const ids = [];
  const db = { query: async (_sql, [id]) => ids.push(id) };
  const eventId = 'bfabc423-7321-455b-8e34-d994aa575ae3';
  for (const submittedAt of ['2026-01-01T00:00:00Z', '2026-01-01T00:30:00Z']) {
    const data = { eventId, submittedAt };
    await persist(Buffer.from(JSON.stringify(data)), data, db);
  }
  await persist(Buffer.from('{}'), {}, db);
  assert.deepEqual(ids.slice(0, 2), [eventId, eventId]);
  assert.match(ids[2], /^[a-f0-9]{64}$/);
});
