// -----------------------------------------------------------------------------
// Curb cloud client (https://app.energycurb.com/api, OAuth2 through Auth0).
//
// Only the REST part is used: login (password grant), the list of locations
// and the latest power readings. `fetch` is injectable so the tests never
// touch the network. Tokens stay in memory: nothing is written to disk and
// nothing secret is ever logged.
// -----------------------------------------------------------------------------

const AUTH_URL = 'https://energycurb.auth0.com/oauth/token';
const API_URL = 'https://app.energycurb.com/api';
const AUDIENCE = 'app.energycurb.com/api';
const REQUEST_TIMEOUT_MS = 10_000;
// Renew the token a little before it really expires.
const EXPIRY_MARGIN_MS = 60_000;

export class CurbError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'CurbError';
    this.status = status;
  }
}

export class CurbClient {
  /**
   * @param {{ username: string, password: string, client_id: string, client_secret: string }} credentials
   * @param {typeof fetch} [fetchImpl]
   */
  constructor(credentials, fetchImpl = globalThis.fetch) {
    this.credentials = credentials;
    this.fetch = fetchImpl;
    this.token = null;
    this.tokenExpiresAt = 0;
  }

  async request(url, options = {}) {
    let response;
    try {
      response = await this.fetch(url, {
        ...options,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new CurbError(`Curb cloud unreachable: ${err.message}`);
    }
    if (!response.ok) {
      throw new CurbError(`Curb cloud answered HTTP ${response.status}`, response.status);
    }
    return response.json();
  }

  async login() {
    const {
      username,
      password,
      client_id: clientId,
      client_secret: clientSecret,
    } = this.credentials;
    const body = await this.request(AUTH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        grant_type: 'password',
        audience: AUDIENCE,
        username,
        password,
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });
    if (!body.access_token) {
      throw new CurbError('Curb login returned no access token');
    }
    this.token = body.access_token;
    this.tokenExpiresAt = Date.now() + (Number(body.expires_in) || 3600) * 1000 - EXPIRY_MARGIN_MS;
  }

  async get(path) {
    if (!this.token || Date.now() >= this.tokenExpiresAt) {
      await this.login();
    }
    try {
      return await this.request(`${API_URL}${path}`, {
        headers: { Authorization: `Bearer ${this.token}` },
      });
    } catch (err) {
      if (err.status !== 401) throw err;
      // The token was revoked: log in again once.
      await this.login();
      return this.request(`${API_URL}${path}`, {
        headers: { Authorization: `Bearer ${this.token}` },
      });
    }
  }

  /** @returns {Promise<Array<{ id: string, name: string }>>} */
  async getLocations() {
    const body = await this.get('/locations');
    const list = Array.isArray(body) ? body : (body.locations ?? []);
    return list.map((location) => ({
      id: String(location.id),
      name: location.name ?? location.label ?? String(location.id),
    }));
  }

  /** Circuit labels of a location (best effort, ids are the fallback). */
  async getCircuitLabels(locationId) {
    const body = await this.get(`/config/${encodeURIComponent(locationId)}`);
    return new Map((body.circuits ?? []).map((c) => [String(c.id), c.label ?? c.name]));
  }

  /**
   * Latest readings of a location, in watts.
   * @returns {Promise<{ consumption: number, production: number, net: number,
   *   circuits: Array<{ id: string, label: string, power: number }> }>}
   */
  async getLatest(locationId) {
    const body = await this.get(`/latest/${encodeURIComponent(locationId)}`);
    const watts = (value) => (Number.isFinite(Number(value)) ? Math.round(Number(value)) : 0);
    return {
      consumption: watts(body.consumption),
      production: watts(body.production),
      net: watts(body.net),
      circuits: (body.circuits ?? []).map((circuit) => ({
        id: String(circuit.id),
        label: circuit.label ?? circuit.name ?? String(circuit.id),
        power: watts(circuit.w),
      })),
    };
  }
}
