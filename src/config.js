// Integration configuration, filled in by the user from the manifest
// `config_schema`. Defaults MUST mirror the manifest `default` values.

export const DEFAULT_CONFIG = {
  username: '',
  password: '',
  client_id: '',
  client_secret: '',
  // Seconds between two reads of the Curb cloud (Gladys polls once a minute).
  poll_frequency: 60,
  // Consumption (W) above which the `high_consumption` scene trigger fires.
  high_power_threshold: 8000,
};

/**
 * Merge the user config with the defaults and force the types (a form can
 * send numbers as strings).
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const number = (key) => {
    const value = Number(raw[key] ?? DEFAULT_CONFIG[key]);
    return Number.isFinite(value) ? value : DEFAULT_CONFIG[key];
  };
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    poll_frequency: number('poll_frequency'),
    high_power_threshold: number('high_power_threshold'),
  };
}

/** True when every credential the Curb cloud needs is filled in. */
export function hasCredentials(config) {
  return ['username', 'password', 'client_id', 'client_secret'].every(
    (key) => typeof config[key] === 'string' && config[key].trim() !== '',
  );
}
