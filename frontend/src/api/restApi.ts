import type { Api } from '.';
import { RuleError } from './errors';

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
let signedOut = () => {};
/** Called when the server no longer accepts the session. */
export const onSignedOut = (listener: () => void) => { signedOut = listener; };

const csrfToken = () => document.cookie.split('; ').find((c) => c.startsWith('XSRF-TOKEN='))?.slice('XSRF-TOKEN='.length) ?? '';

function send(method: Method, path: string, body?: unknown) {
  return fetch(`/api${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      // Proves the request comes from this app. Other sites cannot read the cookie.
      ...(method !== 'GET' && { 'X-XSRF-TOKEN': csrfToken() }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => { throw new Error('We can’t reach Solmare right now. Check your connection and try again.'); });
}

async function call<T>(method: Method, path: string, body?: unknown): Promise<T> {
  let response = await send(method, path, body);
  // An empty 403 means the CSRF cookie is missing or old. Fetch a new one and try once more.
  if (response.status === 403 && method !== 'GET' && !response.headers.get('Content-Type')) {
    await send('GET', '/session');
    response = await send(method, path, body);
  }
  if (response.status === 204) return null as T;
  const answer = await response.json().catch(() => null);
  if (response.ok) return answer;
  if (response.status === 401 && path !== '/session') signedOut();
  if (response.status < 500 && answer?.message) throw new RuleError(answer.message, answer.field ?? undefined);
  throw new Error('Solmare had a problem. Try again in a moment.');
}

const get = <T>(path: string, query: Record<string, string | number | undefined> = {}) => {
  const words = Object.entries(query).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)]);
  return call<T>('GET', words.length ? `${path}?${new URLSearchParams(words)}` : path);
};
/** Without an id the record is created. */
const save = <T>(path: string, input: unknown, id?: string) => (id ? call<T>('PUT', `${path}/${id}`, input) : call<T>('POST', path, input));

export const restApi: Api = {
  getSession: () => get('/session'),
  signIn: (email, password) => call('POST', '/session', { email, password }),
  signOut: () => call('DELETE', '/session'),
  setPassword: (token, password) => call('POST', '/password', { token, password }),
  canSignUp: async () => (await get<{ available: boolean }>('/sign-up')).available,
  sendSignUpCode: (email) => call('POST', '/sign-up', { email }),
  confirmSignUp: (input) => call('POST', '/sign-up/confirm', input),
  getDashboard: () => get('/dashboard'),

  getTasks: () => get('/tasks'),
  addTask: (input) => call('POST', '/tasks', input),
  setTaskDone: (id, done) => call('PUT', `/tasks/${id}/done`, { done }),

  getTrips: (filter) => get('/trips', { ...filter }),
  getTripsBetween: (start, end) => get('/trips/between', { start, end }),
  getTrip: (id) => get(`/trips/${id}`),
  saveTrip: (input, id) => save('/trips', input, id),
  moveTrip: (id, status, note) => call('POST', `/trips/${id}/status`, { status, note }),
  getQuote: (input) => get('/quote', { ...input }),

  getVillas: () => get('/villas'),
  getVilla: (id) => get(`/villas/${id}`),
  saveVilla: (input, id) => save('/villas', input, id),
  getFreeVillas: (start, end, guests) => get('/villas/free', { start, end, guests }),
  addBlock: (villaId, block) => call('POST', `/villas/${villaId}/closures`, block),
  removeBlock: (villaId, blockId) => call('DELETE', `/villas/${villaId}/closures/${blockId}`),

  getContacts: (kind, search) => get('/contacts', { kind, search }),
  getContact: (id) => get(`/contacts/${id}`),
  getContactTrips: (id) => get(`/contacts/${id}/trips`),
  saveContact: (input, id) => save('/contacts', input, id),

  getVehicles: () => get('/vehicles'),
  saveVehicle: (input, id) => save('/vehicles', input, id),
  getTransfers: (tripId) => get('/transfers', { tripId }),
  saveTransfer: (input, id) => save('/transfers', input, id),
  removeTransfer: (id) => call('DELETE', `/transfers/${id}`),

  getFeeRules: () => get('/fee-rules'),
  saveFeeRule: (input, id) => save('/fee-rules', input, id),
  getPayments: (tripId) => get('/payments', { tripId }),
  takeTestPayment: (tripId, cents, outcome) => call('POST', '/payments', { tripId, cents, outcome: outcome.toUpperCase() }),
  refundPayment: (id) => call('POST', `/payments/${id}/refund`),

  getStaff: () => get('/admin/staff'),
  getConcierges: () => get('/concierges'),
  saveStaff: (input, id) => save('/admin/staff', input, id),
  makePasswordLink: async (id) => (await call<{ token: string }>('POST', `/admin/staff/${id}/password-link`)).token,
  getFlags: () => get('/flags'),
  setFlag: (key, on) => call('PUT', `/admin/flags/${key}`, { on }),
  getAudit: (search) => get('/admin/audit', { search }),
  getCrmLog: () => get('/admin/crm'),
  syncCrm: () => call('POST', '/admin/crm'),
};
