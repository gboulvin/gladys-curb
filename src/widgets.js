// Dashboard widget: live power of each Curb location, plus a refresh button.
// Value tiles are bound to device features: the core keeps them live.

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { consumptionFeatureId, getLocations, productionFeatureId } from './devices/index.js';
import { hasCredentials } from './config.js';
import { refreshReadings } from './scenes.js';

export const CURB_STATUS_WIDGET = 'curb_status';
const REFRESH_ACTION = 'refresh';
// Keep the content small: the widget shows the first locations only.
const MAX_LOCATIONS = 3;

export const WIDGETS = {
  [CURB_STATUS_WIDGET]: {
    async get(gladys, { config }) {
      if (!hasCredentials(config) || getLocations().length === 0) {
        return {
          ttl_seconds: 300,
          components: [
            {
              type: 'status',
              items: [
                {
                  label: { en: 'Curb', fr: 'Curb', de: 'Curb', es: 'Curb' },
                  value: {
                    en: 'Not connected',
                    fr: 'Non connecté',
                    de: 'Nicht verbunden',
                    es: 'No conectado',
                  },
                  color: WIDGET_COLORS.WARNING,
                },
              ],
            },
          ],
        };
      }
      const tiles = getLocations()
        .slice(0, MAX_LOCATIONS)
        .flatMap((location) => [
          {
            type: 'value',
            label: {
              en: `${location.name}: consumption`,
              fr: `${location.name} : consommation`,
              de: `${location.name}: Verbrauch`,
              es: `${location.name}: consumo`,
            },
            icon: 'zap',
            device_feature: consumptionFeatureId(gladys, location.id),
          },
          {
            type: 'value',
            label: {
              en: `${location.name}: production`,
              fr: `${location.name} : production`,
              de: `${location.name}: Erzeugung`,
              es: `${location.name}: producción`,
            },
            icon: 'sun',
            device_feature: productionFeatureId(gladys, location.id),
          },
        ]);
      return {
        ttl_seconds: 300,
        components: [
          ...tiles,
          {
            type: 'button',
            label: {
              en: 'Refresh now',
              fr: 'Rafraîchir maintenant',
              de: 'Jetzt aktualisieren',
              es: 'Actualizar ahora',
            },
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: REFRESH_ACTION, params: {} },
          },
        ],
      };
    },

    async action(gladys, { actionKey, client, config }) {
      if (actionKey !== REFRESH_ACTION) {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      const { consumption } = await refreshReadings(gladys, client(), undefined, config);
      return {
        en: `Consumption: ${consumption} W`,
        fr: `Consommation : ${consumption} W`,
        de: `Verbrauch: ${consumption} W`,
        es: `Consumo: ${consumption} W`,
      };
    },
  },
};

/** Ask the core to re-pull every widget now (fire-and-forget). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
