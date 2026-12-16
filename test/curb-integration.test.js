import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { DEFAULT_CONFIG, hasCredentials, normalizeConfig } from '../src/config.js';
import {
  HIGH_CONSUMPTION_TRIGGER,
  buildDiscoveredDevices,
  createPoller,
  getLocations,
  resetState,
} from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { createClient, scan, testConnection } from '../src/service.js';
import { CURB_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({
  username: 'u',
  password: 'p',
  client_id: 'i',
  client_secret: 's',
});

// A fake Curb client: consumption is driven by the test.
function fakeClient(consumption = { value: 1000 }) {
  return {
    getLocations: async () => [{ id: 'L1', name: 'Home' }],
    getCircuitLabels: async () => new Map([['c1', 'Oven']]),
    getLatest: async () => ({
      consumption: consumption.value,
      production: 300,
      net: consumption.value - 300,
      circuits: [{ id: 'c1', label: 'c1', power: 800 }],
    }),
  };
}

beforeEach(() => resetState());

test('config defaults mirror the manifest and credentials are checked', () => {
  for (const field of manifest.config_schema) {
    if (field.default !== undefined) assert.equal(DEFAULT_CONFIG[field.key], field.default);
  }
  assert.equal(hasCredentials(DEFAULT_CONFIG), false);
  assert.equal(hasCredentials(config), true);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 60);
  assert.equal(normalizeConfig({ poll_frequency: '120' }).poll_frequency, 120);
  assert.throws(() => createClient(DEFAULT_CONFIG), /credentials/);
});

test('a scan publishes one device per location, with every feature field Gladys stores', async () => {
  const gladys = createFakeGladys();
  assert.equal(await scan(gladys, fakeClient()), 1);
  const [device] = buildDiscoveredDevices(gladys);
  assert.equal(device.name, 'Curb Home');
  assert.deepEqual(
    device.features.map((f) => f.name),
    ['Consumption', 'Production', 'Net power', 'Oven'],
  );
  for (const feature of device.features) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[key], undefined, `${feature.name}.${key}`);
    }
  }
  assert.equal(gladys.fake.discovered?.length ?? 1, 1);
});

test('polling publishes the states and fires high_consumption on the rising edge only', async () => {
  const gladys = createFakeGladys();
  const consumption = { value: 1000 };
  const client = fakeClient(consumption);
  await scan(gladys, client);
  const [device] = buildDiscoveredDevices(gladys);
  const poll = createPoller();
  const cfg = { ...config, poll_frequency: 0, high_power_threshold: 5000 };

  assert.equal(await poll(gladys, client, device, cfg), true);
  assert.equal(gladys.fake.sceneEvents.length, 0);
  assert.ok(
    gladys.fake.states.some((s) => s.state === 800),
    'circuit power published',
  );

  consumption.value = 6000;
  assert.equal(await poll(gladys, client, device, cfg), true);
  consumption.value = 7000;
  await poll(gladys, client, device, cfg);
  assert.equal(gladys.fake.sceneEvents.length, 1, 'no new event while it stays high');
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, HIGH_CONSUMPTION_TRIGGER);
  assert.equal(event.data.device, device.external_id);

  const trigger = manifest.scene_triggers.find((t) => t.key === event.key);
  const declared = [...trigger.fields, ...trigger.variables].map((f) => f.key);
  for (const key of Object.keys(event.data)) assert.ok(declared.includes(key), key);
});

test('the poller skips reads that are not due and ignores unknown devices', async () => {
  const gladys = createFakeGladys();
  const client = fakeClient();
  await scan(gladys, client);
  const [device] = buildDiscoveredDevices(gladys);
  const poll = createPoller();
  const slow = { ...config, poll_frequency: 600 };
  assert.equal(await poll(gladys, client, device, slow), true);
  assert.equal(await poll(gladys, client, device, slow), false);
  assert.equal(await poll(gladys, client, { external_id: 'nope' }, slow), false);
});

test('refresh_readings reads every location and returns the declared outputs', async () => {
  const gladys = createFakeGladys();
  const client = fakeClient();
  await assert.rejects(
    SCENE_ACTIONS.refresh_readings(gladys, { client: () => client, fields: {}, config }),
    /scan/,
  );
  await scan(gladys, client);
  const outputs = await SCENE_ACTIONS.refresh_readings(gladys, {
    client: () => client,
    fields: {},
    config,
  });
  assert.deepEqual(outputs, { locations: 1, consumption: 1000 });
  const declared = manifest.scene_actions[0].outputs.map((o) => o.key);
  assert.deepEqual(Object.keys(outputs).sort(), [...declared].sort());
  const [device] = buildDiscoveredDevices(gladys);
  const one = await SCENE_ACTIONS.refresh_readings(gladys, {
    client: () => client,
    fields: { device: device.external_id },
    config,
  });
  assert.equal(one.locations, 1);
});

test('the widget is valid, bound to published features, and its button refreshes', async () => {
  const gladys = createFakeGladys();
  const widget = WIDGETS[CURB_STATUS_WIDGET];
  const get = () => widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config });

  const empty = await get();
  assert.deepEqual(validateWidgetContent(empty), []);

  const client = fakeClient();
  await scan(gladys, client);
  const content = await get();
  assert.deepEqual(validateWidgetContent(content), []);
  const featureIds = new Set(
    buildDiscoveredDevices(gladys).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = content.components.filter((c) => c.device_feature);
  assert.equal(tiles.length, 2);
  for (const tile of tiles) assert.ok(featureIds.has(tile.device_feature));

  const { action } = content.components.find((c) => c.type === 'button');
  const toast = await widget.action(gladys, {
    actionKey: action.key,
    params: action.params,
    client: () => client,
    config,
  });
  assert.match(toast.en, /1000 W/);
  await assert.rejects(
    widget.action(gladys, { actionKey: 'x', params: {}, client: () => client, config }),
    /Unknown widget action/,
  );
  assert.ok(manifest.widgets.some((w) => w.key === CURB_STATUS_WIDGET));
});

test('the widget asks for credentials when none are set', async () => {
  const gladys = createFakeGladys();
  const content = await WIDGETS[CURB_STATUS_WIDGET].get(gladys, {
    config: normalizeConfig(),
  });
  assert.equal(content.components[0].type, 'status');
  assert.equal(getLocations().length, 0);
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});

test('testConnection reports missing credentials and failures, never throws', async () => {
  assert.match((await testConnection(normalizeConfig())).en, /Fill in/);
  const failing = async () => {
    throw new Error('boom');
  };
  const result = await testConnection(config, failing);
  assert.match(result.en, /Connection failed/);
  assert.ok(result.fr && result.de && result.es);
  const ok = async (url) => ({
    ok: true,
    status: 200,
    json: async () => (url.includes('auth0') ? { access_token: 't' } : { locations: [{ id: 1 }] }),
  });
  assert.match((await testConnection(config, ok)).en, /1 location/);
});
