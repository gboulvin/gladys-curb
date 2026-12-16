// Glue between the config, the Curb client and Gladys: builds the client from
// the credentials and runs the scan / connection test. No SDK wiring here.

import { CurbClient } from './curb.js';
import { hasCredentials } from './config.js';
import { buildDiscoveredDevices, refreshLocations } from './devices/index.js';

/** Build a Curb client from the config; throws when credentials are missing. */
export function createClient(config, fetchImpl) {
  if (!hasCredentials(config)) {
    throw new Error('Curb credentials are missing: fill in the configuration.');
  }
  return new CurbClient(config, fetchImpl);
}

/** Discover the locations and publish them as Gladys devices. */
export async function scan(gladys, client) {
  await refreshLocations(client);
  const devices = buildDiscoveredDevices(gladys);
  await gladys.publishDiscoveredDevices(devices);
  return devices.length;
}

/** `test_connection` manifest action: log in and count the locations. */
export async function testConnection(config, fetchImpl) {
  if (!hasCredentials(config)) {
    return {
      en: 'Fill in the username, password, client ID and client secret first.',
      fr: "Renseignez d'abord l'identifiant, le mot de passe, l'ID client et le secret client.",
      de: 'Tragen Sie zuerst Benutzername, Passwort, Client-ID und Client-Secret ein.',
      es: 'Rellene primero usuario, contraseña, ID de cliente y secreto de cliente.',
    };
  }
  try {
    const locations = await createClient(config, fetchImpl).getLocations();
    return {
      en: `Connected: ${locations.length} location(s) found.`,
      fr: `Connecté : ${locations.length} site(s) trouvé(s).`,
      de: `Verbunden: ${locations.length} Standort(e) gefunden.`,
      es: `Conectado: ${locations.length} ubicación(es) encontrada(s).`,
    };
  } catch (err) {
    return {
      en: `Connection failed: ${err.message}`,
      fr: `Échec de la connexion : ${err.message}`,
      de: `Verbindung fehlgeschlagen: ${err.message}`,
      es: `Error de conexión: ${err.message}`,
    };
  }
}
