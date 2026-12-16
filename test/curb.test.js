import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CurbClient, CurbError } from '../src/curb.js';

const credentials = { username: 'u', password: 'p', client_id: 'id', client_secret: 's' };

// Fake cloud: routes by URL, records the calls.
function fakeFetch(routes) {
  const calls = [];
  const impl = async (url, options) => {
    calls.push({ url, options });
    const route = routes[url.replace('https://app.energycurb.com/api', '')] ?? routes[url];
    const result = typeof route === 'function' ? route(calls.length) : route;
    if (!result) return { ok: false, status: 404, json: async () => ({}) };
    if (result.status) return { ok: false, status: result.status, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => result };
  };
  return { impl, calls };
}

const AUTH = 'https://energycurb.auth0.com/oauth/token';

test('logs in once, then reuses the token', async () => {
  const { impl, calls } = fakeFetch({
    [AUTH]: { access_token: 'tok', expires_in: 3600 },
    '/locations': { locations: [{ id: 'L1', name: 'Home' }] },
  });
  const client = new CurbClient(credentials, impl);
  assert.deepEqual(await client.getLocations(), [{ id: 'L1', name: 'Home' }]);
  await client.getLocations();
  assert.equal(calls.filter((c) => c.url === AUTH).length, 1);
  assert.equal(calls.at(-1).options.headers.Authorization, 'Bearer tok');
});

test('getLatest maps watts and circuits', async () => {
  const { impl } = fakeFetch({
    [AUTH]: { access_token: 'tok' },
    '/latest/L1': {
      consumption: 1234.6,
      production: 200,
      net: 1034,
      circuits: [
        { id: 'c1', label: 'Oven', w: 800 },
        { id: 'c2', w: null },
      ],
    },
  });
  const latest = await new CurbClient(credentials, impl).getLatest('L1');
  assert.deepEqual(latest, {
    consumption: 1235,
    production: 200,
    net: 1034,
    circuits: [
      { id: 'c1', label: 'Oven', power: 800 },
      { id: 'c2', label: 'c2', power: 0 },
    ],
  });
});

test('a 401 triggers one new login and a retry', async () => {
  let latestCalls = 0;
  const { impl, calls } = fakeFetch({
    [AUTH]: { access_token: 'tok' },
    '/locations': () => (++latestCalls === 1 ? { status: 401 } : { locations: [] }),
  });
  assert.deepEqual(await new CurbClient(credentials, impl).getLocations(), []);
  assert.equal(calls.filter((c) => c.url === AUTH).length, 2);
});

test('errors are CurbError and never contain the credentials', async () => {
  const { impl } = fakeFetch({ [AUTH]: { status: 403 } });
  await assert.rejects(new CurbClient(credentials, impl).getLocations(), (err) => {
    assert.ok(err instanceof CurbError);
    assert.equal(err.status, 403);
    assert.ok(!err.message.includes('p'.repeat(8)));
    return true;
  });
  const down = new CurbClient(credentials, async () => {
    throw new Error('offline');
  });
  await assert.rejects(down.getLocations(), /unreachable/);
});
