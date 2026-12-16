// Entry point: SDK wiring only. Handlers are registered BEFORE connect().
// The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR from the environment.

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { hasCredentials, normalizeConfig } from './src/config.js';
import { createPoller, resetState } from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { createClient, scan, testConnection } from './src/service.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

let config = normalizeConfig();
let curbClient = null;

// Lazily built client, dropped when the config changes.
const client = () => {
  curbClient ??= createClient(config);
  return curbClient;
};

async function applyConfig(raw) {
  const previous = config;
  config = normalizeConfig(raw);
  const credentialsChanged = ['username', 'password', 'client_id', 'client_secret'].some(
    (key) => previous[key] !== config[key],
  );
  if (credentialsChanged) {
    curbClient = null;
    resetState();
  }
}

// Discover the locations and publish them, then report the cloud status.
async function discover() {
  if (!hasCredentials(config)) {
    await gladys.setConnectionStatus(false, {
      en: 'Fill in your Curb credentials.',
      fr: 'Renseignez vos identifiants Curb.',
      de: 'Tragen Sie Ihre Curb-Zugangsdaten ein.',
      es: 'Introduzca sus credenciales de Curb.',
    });
    return;
  }
  try {
    const count = await scan(gladys, client());
    logger.info(`Published ${count} Curb location(s)`);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Curb discovery failed', err.message);
    await gladys.setConnectionStatus(false, {
      en: 'Cannot reach Curb, check the credentials.',
      fr: 'Curb est injoignable, vérifiez les identifiants.',
      de: 'Curb ist nicht erreichbar, prüfen Sie die Zugangsdaten.',
      es: 'No se puede acceder a Curb, compruebe las credenciales.',
    });
  }
  refreshWidgets(gladys);
}

gladys.onScanRequest(discover);

const pollDevice = createPoller();
gladys.onPoll(async (device) => {
  if (!hasCredentials(config)) return;
  try {
    await pollDevice(gladys, client(), device, config);
  } catch (err) {
    logger.error('Poll failed', err.message);
    throw err;
  }
});

gladys.onAction('test_connection', () => testConnection(config));

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { client, fields, config }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, client, config }),
    );
  }
}

gladys.onConfigUpdated(async (newConfig) => {
  await applyConfig(newConfig);
  await discover();
});

gladys.on('connected', async () => {
  try {
    await applyConfig(await gladys.getConfig());
    await discover();
  } catch (err) {
    logger.error('Post-connection initialization failed', err.message);
  }
});

gladys.handleShutdown((signal) => logger.info(`Received ${signal} -> graceful shutdown`));

logger.info('Starting the Curb integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
