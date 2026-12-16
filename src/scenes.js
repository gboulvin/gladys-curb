// Scene actions, declared in the manifest `scene_actions` and registered by
// index.js. Throwing fails this action only; outputs are scalars declared in
// the manifest.

import { createLogger } from '@gladysassistant/integration-sdk';
import { findLocationByDevice, getLocations, pollLocation } from './devices/index.js';

const logger = createLogger({ name: 'scenes' });

/**
 * Read the Curb cloud now. `fields.device` (optional) restricts it to one
 * location; otherwise every location is read.
 */
export async function refreshReadings(gladys, client, device, config) {
  const targets = device
    ? [findLocationByDevice(gladys, { external_id: device })].filter(Boolean)
    : getLocations();
  if (targets.length === 0) {
    throw new Error('No Curb location found: scan for devices first.');
  }
  let consumption = 0;
  for (const location of targets) {
    consumption += (await pollLocation(gladys, client, location, config)).consumption;
  }
  return { locations: targets.length, consumption };
}

export const SCENE_ACTIONS = {
  async refresh_readings(gladys, { client, fields, config }) {
    logger.info('Scene action refresh_readings');
    const result = await refreshReadings(gladys, client(), fields.device, config);
    return { locations: result.locations, consumption: result.consumption };
  },
};
