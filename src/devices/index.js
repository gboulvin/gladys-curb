// -----------------------------------------------------------------------------
// Curb devices: ONE Gladys device per Curb location (a home's energy monitor),
// with its total consumption, solar production, net power and one power
// feature per circuit.
//
// Everything lives here: the registry of the known locations (discovered from
// the cloud), the discovery payload, the poller and the scene trigger.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'devices' });

export const DEVICE_TYPE = 'location';
// Scene trigger key, as declared in the manifest. Keys are forever.
export const HIGH_CONSUMPTION_TRIGGER = 'high_consumption';
export const SCENE_TRIGGER_KEYS = [HIGH_CONSUMPTION_TRIGGER];

const TOTALS = {
  consumption: 'Consumption',
  production: 'Production',
  net: 'Net power',
};
const MAX_WATTS = 100_000;
const HEARTBEAT_MS = 30 * 60 * 1000;

// Known locations: { id, name, circuits: [{ id, label }] }, filled by refreshLocations.
let locations = [];
// Last consumption per location, to fire the trigger on the rising edge only.
const wasHigh = new Map();
// Last readings per location, for the widget and the scene action.
const lastReadings = new Map();
// Poll throttle (see createPoller).
const lastReads = new Map();

export function getLocations() {
  return locations;
}

export function getLastReadings(locationId) {
  return lastReadings.get(locationId);
}

/** Forget everything (config change, tests). */
export function resetState() {
  locations = [];
  wasHigh.clear();
  lastReadings.clear();
  lastReads.clear();
}

function powerFeature(ids, key, name, readOnly = true) {
  return {
    name,
    external_id: ids.feature(key),
    category: DEVICE_FEATURE_CATEGORIES.ENERGY_SENSOR,
    type: DEVICE_FEATURE_TYPES.ENERGY_SENSOR.POWER,
    unit: DEVICE_FEATURE_UNITS.WATT,
    min: -MAX_WATTS,
    max: MAX_WATTS,
    read_only: readOnly,
    has_feedback: false,
    keep_history: true,
  };
}

export function consumptionFeatureId(gladys, locationId) {
  return gladys.externalIds(DEVICE_TYPE, locationId).feature('consumption');
}

export function productionFeatureId(gladys, locationId) {
  return gladys.externalIds(DEVICE_TYPE, locationId).feature('production');
}

export function buildDevice(gladys, location) {
  const ids = gladys.externalIds(DEVICE_TYPE, location.id);
  return {
    name: `Curb ${location.name}`,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      ...Object.entries(TOTALS).map(([key, name]) => powerFeature(ids, key, name)),
      ...location.circuits.map((circuit) =>
        powerFeature(ids, `circuit-${circuit.id}`, circuit.label),
      ),
    ],
  };
}

export function buildDiscoveredDevices(gladys) {
  return locations.map((location) => buildDevice(gladys, location));
}

export function findLocationByDevice(gladys, device) {
  return locations.find(
    (location) => gladys.externalIds(DEVICE_TYPE, location.id).device === device.external_id,
  );
}

/**
 * Ask the cloud for the locations and their circuits, and remember them.
 * A location whose circuit list cannot be read keeps the ids as labels.
 */
export async function refreshLocations(client) {
  const found = await client.getLocations();
  const next = [];
  for (const location of found) {
    const latest = await client.getLatest(location.id);
    const labels = await client.getCircuitLabels(location.id).catch((err) => {
      logger.warn(`Circuit labels unavailable for a location: ${err.message}`);
      return new Map();
    });
    next.push({
      ...location,
      circuits: latest.circuits.map((circuit) => ({
        id: circuit.id,
        label: labels.get(circuit.id) ?? circuit.label,
      })),
    });
  }
  locations = next;
  return locations;
}

/**
 * Read one location, publish its states and fire the trigger when the
 * consumption crosses the threshold upwards (one event per crossing, never
 * one per poll).
 */
export async function pollLocation(gladys, client, location, config) {
  const ids = gladys.externalIds(DEVICE_TYPE, location.id);
  const latest = await client.getLatest(location.id);
  lastReadings.set(location.id, latest);

  const states = [
    ...Object.keys(TOTALS).map((key) => ({
      device_feature_external_id: ids.feature(key),
      state: latest[key],
    })),
    ...latest.circuits
      .filter((circuit) => location.circuits.some((known) => known.id === circuit.id))
      .map((circuit) => ({
        device_feature_external_id: ids.feature(`circuit-${circuit.id}`),
        state: circuit.power,
      })),
  ];
  // Only changed values are sent (rate limit); the heartbeat keeps them dated.
  await gladys.publishChangedStates(states, { heartbeat: HEARTBEAT_MS });

  const high = latest.consumption >= config.high_power_threshold;
  if (high && !wasHigh.get(location.id)) {
    await gladys.publishSceneEvent(HIGH_CONSUMPTION_TRIGGER, {
      device: ids.device,
      location: location.name,
      power: latest.consumption,
      threshold: config.high_power_threshold,
    });
  }
  wasHigh.set(location.id, high);
  return latest;
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * `onPoll` dispatcher honouring the user's `poll_frequency` (seconds) by
 * skipping the polls in between. Resolves `true` when the device was read.
 */
export function createPoller() {
  return async function pollDevice(gladys, client, device, config) {
    const location = findLocationByDevice(gladys, device);
    if (!location) return false;
    const now = Date.now();
    const lastRead = lastReads.get(location.id);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await pollLocation(gladys, client, location, config);
    lastReads.set(location.id, now);
    return true;
  };
}
