import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const ROOM_CODE = /^[2-9A-HJ-NP-Z]{6}$/;
const ROUND_ID = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const SESSION = /^[a-f0-9]{64}\.[a-f0-9]{64}$/;
const ACTIONS = new Set(['create', 'state', 'start', 'solve', 'replay']);
const errorStatus = { invalid: 400, host_only: 403, not_found: 404, room_limit: 429 };

function send(response, status, body) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.end(JSON.stringify(body));
}

function hmac(secret, value) {
  return createHmac('sha256', secret).update(value).digest('hex');
}

function browserActor(request, response, secret, secure) {
  const name = secure ? '__Host-apagon-session' : 'apagon-session';
  const cookie = (request.headers.cookie || '').split(';')
    .map((part) => part.trim()).find((part) => part.startsWith(name + '='))?.slice(name.length + 1);
  if (cookie && SESSION.test(cookie)) {
    const [id, signature] = cookie.split('.');
    const expected = hmac(secret, 'session:' + id);
    if (timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'))) {
      return hmac(secret, 'actor:' + id);
    }
  }
  const id = randomBytes(32).toString('hex');
  const token = id + '.' + hmac(secret, 'session:' + id);
  response.setHeader('Set-Cookie',
    `${name}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200${secure ? '; Secure' : ''}`);
  return hmac(secret, 'actor:' + id);
}

async function readBody(request) {
  if (request.body != null) {
    if (typeof request.body === 'object' && !Buffer.isBuffer(request.body)) return request.body;
    const raw = String(request.body);
    if (raw.length > 2048) throw new Error('body too long');
    return JSON.parse(raw);
  }
  let body = '';
  for await (const part of request) {
    body += part;
    if (body.length > 2048) throw new Error('body too long');
  }
  return JSON.parse(body);
}

export function createGameHandler(environment) {
  return async function gameHandler(request, response) {
    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST');
      return send(response, 405, { error: 'invalid' });
    }
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] || '')
      || Number(request.headers['content-length']) > 2048) {
      return send(response, 400, { error: 'invalid' });
    }
    try {
      const origin = request.headers.origin;
      if (origin && new URL(origin).host !== request.headers.host) {
        return send(response, 403, { error: 'invalid' });
      }
    } catch {
      return send(response, 403, { error: 'invalid' });
    }

    const endpoint = environment.VITE_SUPABASE_URL;
    const key = environment.SUPABASE_SECRET_KEY;
    const secret = environment.APAGON_SESSION_SECRET;
    if (!endpoint || !key || !secret || !/^[a-f0-9]{64}$/i.test(secret)) {
      return send(response, 503, { error: 'unconfigured' });
    }

    let params;
    try {
      const { action, code, round, district, connections } = await readBody(request);
      if (!ACTIONS.has(action) || (action !== 'create' && !ROOM_CODE.test(code))
        || (['start', 'replay', 'solve'].includes(action) && !ROUND_ID.test(round))
        || (action === 'solve' && (!Number.isInteger(district) || district < 1 || district > 4
          || !Array.isArray(connections) || connections.length !== 4
          || connections.some((terminal) => !Number.isInteger(terminal) || terminal < 1 || terminal > 4)))) {
        return send(response, 400, { error: 'invalid' });
      }
      const secure = environment.VERCEL === '1' || Boolean(request.socket?.encrypted);
      params = {
        p_action: action,
        p_code: action === 'create' ? null : code,
        p_actor: browserActor(request, response, secret, secure),
        p_round: ['start', 'replay', 'solve'].includes(action) ? round : null,
        p_district: action === 'solve' ? district : null,
        p_connections: action === 'solve' ? connections : null,
      };
    } catch {
      return send(response, 400, { error: 'invalid' });
    }

    try {
      const headers = { apikey: key, 'Content-Type': 'application/json' };
      if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
      const upstream = await fetch(new URL('/rest/v1/rpc/apagon_game', endpoint), {
        method: 'POST',
        headers,
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(6500),
      });
      if (!upstream.ok) {
        const detail = await upstream.json().catch(() => ({}));
        console.error('APAGÓN database response:', upstream.status, detail.code);
        return send(response, 502, { error: 'connection' });
      }
      const result = await upstream.json();
      return send(response, errorStatus[result.error] || 200, result);
    } catch (error) {
      console.error('APAGÓN database request:', error.name);
      return send(response, 502, { error: 'connection' });
    }
  };
}
