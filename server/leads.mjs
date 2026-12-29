import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import pg from 'pg';
import { z } from 'zod';

const schema = z.object({
  leadSource: z.literal('revenue-concierge-audit'),
  eventId: z.string().uuid().optional(),
  submittedAt: z.string().datetime(),
  source: z.enum(['audit_modal', 'booking_locked']),
  niche: z.string().trim().min(1).max(60),
  contactName: z.string().trim().min(2).max(100),
  phoneOrWhatsapp: z.string().regex(/^\+?[\d\s()-]{7,30}$/),
  businessName: z.string().max(120).optional(),
  email: z.string().email().max(254).optional(),
  monthlyLeadsEstimate: z.string().max(40).optional(),
  notes: z.string().max(1000).optional(),
}).strict();

let pool;
export async function persist(body, data, db) {
  if (!db) {
    if (!process.env.LEAD_DATABASE_URL) throw new Error('Missing inbox');
    pool ??= new pg.Pool({ connectionString: process.env.LEAD_DATABASE_URL,
      max: 4, connectionTimeoutMillis: 2000, query_timeout: 3500 });
    db = pool;
  }
  await db.query('INSERT INTO public.audit_lead_inbox(event_id,payload) VALUES ($1,$2::jsonb) ON CONFLICT (event_id) DO NOTHING',
    [data.eventId ?? createHash('sha256').update(body).digest('hex'), JSON.stringify(data)]);
}

export async function ingest(req, res, save = persist) {
  function finish(status) {
    res.writeHead(status, { 'Cache-Control': 'no-store', Allow: 'POST' });
    res.end();
  }
  try {
    if (req.method !== 'POST') return finish(405);
    const key = process.env.SHADOWSPARK_LEAD_WEBHOOK_SECRET?.trim();
    if (!key || key.length < 32) return finish(503);
    const sig = req.headers['x-shadowspark-signature'] ?? '';
    if (!/^[a-f0-9]{64}$/.test(sig)) return finish(401);
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return finish(415);
    if (Number(req.headers['content-length']) > 8192) return finish(413);
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 8192) return finish(413);
      chunks.push(chunk);
    }
    const body = Buffer.concat(chunks);
    const expected = createHmac('sha256', key).update(body).digest();
    if (!timingSafeEqual(expected, Buffer.from(sig, 'hex'))) return finish(401);
    let payload;
    try { payload = JSON.parse(body.toString('utf8')); } catch { return finish(400); }
    const parsed = schema.safeParse(payload);
    if (!parsed.success) return finish(422);
    if (Math.abs(Date.now() - Date.parse(parsed.data.submittedAt)) > 300000) return finish(401);
    await save(body, parsed.data);
    return finish(204);
  } catch { return finish(503); }
}
