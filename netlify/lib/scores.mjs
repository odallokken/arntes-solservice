import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const PLAYERS = ['Arnt', 'Ola', 'Ørjan'];
const KEY = 'scoreboard';
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const COOKIE = 'club_session';

function sessionCookie(request, token) {
  const url = new URL(request.url);
  const local = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
  return `${COOKIE}=${token}; Path=/.netlify/functions/scores; Max-Age=${token ? SESSION_SECONDS : 0}; HttpOnly; SameSite=Lax${local ? '' : '; Secure'}`;
}

function sessionId(token, pin) {
  return createHmac('sha256', token).update(pin).digest('hex');
}
const ID = /^[a-zA-Z0-9-]{1,80}$/;
const START = [
  ['Arnt', 'Ola', 18], ['Arnt', 'Ørjan', 5], ['Ørjan', 'Arnt', 6],
  ['Ørjan', 'Ola', 16], ['Ola', 'Arnt', 22], ['Ola', 'Ørjan', 4],
];

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function initial() {
  return { version: 1, results: START.map(([winner, loser, points], index) => ({
    id: `seed-${index}`, winner, loser, points, at: 0, seed: true,
  })), deleted: [] };
}

function validTimestamp(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= 8640000000000000;
}

function validEntry(entry) {
  return entry && typeof entry.id === 'string' && ID.test(entry.id)
    && PLAYERS.includes(entry.winner) && PLAYERS.includes(entry.loser) && entry.winner !== entry.loser
    && Number.isSafeInteger(entry.points) && entry.points > 0
    && validTimestamp(entry.at);
}

// Store hundredths as integers, so every gain exactly matches the opponent's loss.
function ratingDelta(winnerBefore, loserBefore, points) {
  const expected = 1 / (1 + 10 ** ((loserBefore - winnerBefore) / 40000));
  return Math.round(3200 * points * (1 - expected));
}

function ratings(data, baselineOnly = false) {
  const values = Object.fromEntries(PLAYERS.map(name => [name, 150000]));
  for (const result of data.results) {
    if (!result.rating || (baselineOnly && result.rating.kind !== 'baseline')) continue;
    if (result.rating.kind === 'game' && (result.rating.winnerBefore !== values[result.winner]
        || result.rating.loserBefore !== values[result.loser])) throw new Error('Inconsistent rating history');
    values[result.winner] += result.rating.delta;
    values[result.loser] -= result.rating.delta;
    if (!Number.isSafeInteger(values[result.winner]) || !Number.isSafeInteger(values[result.loser])) {
      throw new HttpError(400, 'Poengsummen er for stor til å beregne rating.');
    }
  }
  return values;
}

function migrate(data) {
  data.version = 2;
  data.ratingStartedAt = Date.now();
  for (const result of [...data.results, ...data.deleted]) {
    result.rating = { kind: 'baseline', delta: result.points * 400 };
  }
}

function publicData(data) {
  const decimal = values => Object.fromEntries(Object.entries(values).map(([name, value]) => [name, value / 100]));
  return {
    version: 1,
    results: data.results.map(result => ({
      ...result, rating: result.rating && {
        ...result.rating, delta: result.rating.delta / 100,
        ...(result.rating.kind === 'game' ? {
          winnerBefore: result.rating.winnerBefore / 100, loserBefore: result.rating.loserBefore / 100,
        } : {}),
      },
    })),
    rating: {
      version: 1, startedAt: data.ratingStartedAt, base: decimal(ratings(data, true)), current: decimal(ratings(data)),
    },
  };
}

function validate(data) {
  if (!data || ![1, 2].includes(data.version) || !Array.isArray(data.results) || !Array.isArray(data.deleted)) {
    throw new Error('Invalid stored scoreboard');
  }
  if (data.sessions !== undefined && (!Array.isArray(data.sessions)
      || data.sessions.some(session => !session || !/^[a-f0-9]{64}$/.test(session.id) || !validTimestamp(session.expires)))) {
    throw new Error('Invalid stored sessions');
  }
  const ids = new Set();
  const sums = new Map(PLAYERS.map(name => [name, 0]));
  for (const entry of [...data.results, ...data.deleted]) {
    if (!validEntry(entry) || ids.has(entry.id) || typeof entry.seed !== 'boolean'
        || (!entry.seed && entry.id.startsWith('seed-'))) throw new Error('Invalid stored result');
    ids.add(entry.id);
  }
  const expectedSeeds = initial().results;
  if (expectedSeeds.some((seed, index) => Object.entries(seed).some(([key, value]) => data.results[index]?.[key] !== value))
      || data.results.slice(6).some(entry => entry.seed) || data.deleted.some(entry => entry.seed)) {
    throw new Error('Invalid starting scores');
  }
  for (const entry of data.results) sums.set(entry.winner, sums.get(entry.winner) + entry.points);
  if ([...sums.values()].some(sum => !Number.isSafeInteger(sum))) {
    throw new HttpError(400, 'Poengsummen er for stor.');
  }
  if (data.version === 1) return;
  if (!validTimestamp(data.ratingStartedAt)) throw new Error('Invalid rating state');
  for (const result of [...data.results, ...data.deleted]) {
    const rating = result.rating;
    if (rating === null && !result.seed) continue;
    if (!rating || !Number.isSafeInteger(rating.delta) || rating.delta < 0) throw new Error('Invalid result rating');
    if (rating.kind === 'baseline' && rating.delta === result.points * 400) continue;
    if (rating.kind !== 'game' || result.seed || result.points > 3
        || !Number.isSafeInteger(rating.winnerBefore) || !Number.isSafeInteger(rating.loserBefore)
        || rating.delta !== ratingDelta(rating.winnerBefore, rating.loserBefore, result.points)) {
      throw new Error('Invalid rated game result');
    }
  }
  ratings(data);
}

async function read(store) {
  let entry = await store.getWithMetadata(KEY, { type: 'json', consistency: 'strong' });
  if (!entry) {
    const data = initial();
    migrate(data);
    await store.setJSON(KEY, data, { onlyIfNew: true });
    entry = await store.getWithMetadata(KEY, { type: 'json', consistency: 'strong' });
  }
  if (!entry || typeof entry.etag !== 'string' || !entry.etag) throw new Error('Scoreboard initialization failed');
  validate(entry.data);
  return entry;
}

async function body(request) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) {
    throw new HttpError(415, 'Resultatet må sendes som JSON.');
  }
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, 'Resultatet mangler.');
  let size = 0;
  const chunks = [];
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 2048) {
      await reader.cancel();
      throw new HttpError(413, 'Resultatet er for stort.');
    }
    chunks.push(value);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new HttpError(400, 'Ugyldig JSON.'); }
}

function apply(data, method, input, preserveTimestamp) {
  if (method === 'POST') {
    const existing = [...data.results, ...data.deleted].find(entry => entry.id === input.id);
    if (existing) {
      if (existing.winner !== input.winner || existing.loser !== input.loser
          || existing.points !== input.points || (preserveTimestamp && existing.at !== input.at)) {
        throw new HttpError(409, 'Denne registreringen finnes allerede med andre verdier.');
      }
      return false;
    }
    let rating = null;
    if (!preserveTimestamp && input.points <= 3) {
      const current = ratings(data);
      const winnerBefore = current[input.winner], loserBefore = current[input.loser];
      rating = { kind: 'game', winnerBefore, loserBefore, delta: ratingDelta(winnerBefore, loserBefore, input.points) };
    }
    data.results.push({ ...input, seed: false, rating });
  } else {
    if (data.deleted.some(entry => entry.id === input.id)) return false;
    const last = data.results[data.results.length - 1];
    if (last.seed || last.id !== input.id) {
      throw new HttpError(409, 'Poengene er endret. Oppdater tavlen før du angrer siste registrering.');
    }
    data.deleted.push(data.results.pop());
  }
  return true;
}

// The store is injected so the same handler can be tested without a Netlify account.
export async function handleScores(request, store, pin) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
  try {
    const origin = request.headers.get('Origin');
    if (origin && origin !== new URL(request.url).origin) throw new HttpError(403, 'Denne nettsiden har ikke tilgang.');
    if (!/^\d{4}$/.test(pin || '')) throw new HttpError(503, 'Poengtjenesten er ikke ferdig konfigurert.');
    const digest = text => createHash('sha256').update(text).digest();
    const action = request.headers.get('X-Scores-Session');
    const login = action === 'login', logout = action === 'logout';
    if (action !== null && ((!login && !logout) || request.method !== 'POST')) {
      throw new HttpError(400, 'Ugyldig økthandling.');
    }
    const supplied = request.headers.get('X-Scores-Pin');
    const token = request.headers.get('Cookie')?.match(/(?:^|;\s*)club_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    const id = token && sessionId(token, pin);
    if ((login || supplied !== null) && !timingSafeEqual(digest(supplied || ''), digest(pin))) {
      throw new HttpError(401, 'Feil PIN-kode.');
    }
    if (logout && !id) {
      headers['Set-Cookie'] = sessionCookie(request, '');
      return new Response(JSON.stringify({ loggedOut: true }), { headers });
    }
    if (supplied === null && !id && !logout) throw new HttpError(401, 'Logg inn med PIN-koden.');
    if (!['GET', 'POST', 'DELETE'].includes(request.method)) throw new HttpError(405, 'Ukjent handling.');
    let input, preserveTimestamp = false;
    if (request.method !== 'GET' && !action) {
      input = await body(request);
      if (!input || typeof input.id !== 'string' || !ID.test(input.id) || input.id.startsWith('seed-')) {
        throw new HttpError(400, 'Ugyldig registrering.');
      }
      if (request.method === 'POST') {
        // Imports and older clients supply dates; new registrations use server time.
        preserveTimestamp = Object.hasOwn(input, 'at');
        const at = preserveTimestamp ? input.at : Date.now();
        if (!validTimestamp(at)) throw new HttpError(400, 'Registreringen har et ugyldig tidspunkt.');
        input = { id: input.id, winner: input.winner, loser: input.loser, points: input.points, at };
        if (!validEntry(input)) {
          throw new HttpError(400, 'Velg to forskjellige spillere og et positivt heltall som poeng.');
        }
      } else {
        input = { id: input.id };
      }
    }
    for (let attempt = 0; attempt < 5; attempt++) {
      const { data, etag } = await read(store);
      const now = Date.now();
      const sessions = (data.sessions || []).filter(session => session.expires > now);
      if (!logout && supplied === null && !sessions.some(session => session.id === id)) {
        throw new HttpError(401, 'Økten er utløpt. Logg inn på nytt.');
      }
      const migrated = data.version === 1;
      if (migrated) migrate(data);
      let changed = false, cookie;
      if (login || logout) {
        data.sessions = sessions.filter(session => session.id !== id);
        cookie = login ? randomBytes(32).toString('hex') : '';
        if (login) data.sessions.push({ id: sessionId(cookie, pin), expires: now + SESSION_SECONDS * 1000 });
        changed = login || data.sessions.length !== sessions.length;
      } else if (request.method !== 'GET') {
        changed = apply(data, request.method, input, preserveTimestamp);
      }
      validate(data);
      const response = () => {
        if (cookie !== undefined) headers['Set-Cookie'] = sessionCookie(request, cookie);
        return new Response(JSON.stringify(logout ? { loggedOut: true } : publicData(data)), { headers });
      };
      if (!migrated && !changed) return response();
      // Conditional writes keep simultaneous phone updates from overwriting each other.
      const saved = await store.setJSON(KEY, data, { onlyIfMatch: etag });
      if (saved.modified) return response();
    }
    throw new HttpError(409, 'Noen andre oppdaterer poengene. Prøv igjen.');
  } catch (error) {
    if (!(error instanceof HttpError)) console.error('Backgammon storage failed:', error);
    return new Response(JSON.stringify({
      error: error instanceof HttpError ? error.message : 'Poengtjenesten er utilgjengelig. Prøv igjen.',
    }), { status: error instanceof HttpError ? error.status : 500, headers });
  }
}
