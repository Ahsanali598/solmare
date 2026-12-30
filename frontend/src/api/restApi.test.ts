import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RuleError } from './errors';
import { onSignedOut, restApi } from './restApi';

const answer = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: body === undefined ? {} : { 'Content-Type': 'application/json' } });
const server = vi.fn<typeof fetch>();

beforeEach(() => { vi.stubGlobal('fetch', server); document.cookie = 'XSRF-TOKEN=abc'; });
afterEach(() => { vi.unstubAllGlobals(); server.mockReset(); });

it('sends the CSRF token with changes only', async () => {
  server.mockImplementation(async () => answer(200, []));
  await restApi.getTasks();
  await restApi.syncCrm();
  expect(server.mock.calls[0][1]?.headers).not.toHaveProperty('X-XSRF-TOKEN');
  expect(server.mock.calls[1][1]?.headers).toHaveProperty('X-XSRF-TOKEN', 'abc');
});

it('fetches a new CSRF cookie once when the old one is refused', async () => {
  server.mockResolvedValueOnce(answer(403)).mockResolvedValueOnce(answer(204)).mockResolvedValueOnce(answer(200, []));
  await restApi.syncCrm();
  expect(server.mock.calls.map((c) => c[0])).toEqual(['/api/admin/crm', '/api/session', '/api/admin/crm']);
});

it('turns a refused rule into a message for its field', async () => {
  server.mockResolvedValue(answer(422, { message: 'Already booked.', field: 'start' }));
  const error = await restApi.getTrip('1').catch((e: unknown) => e);
  expect(error).toBeInstanceOf(RuleError);
  expect(error).toMatchObject({ message: 'Already booked.', field: 'start' });
});

it('never shows server errors to people, and explains a lost connection', async () => {
  server.mockResolvedValueOnce(answer(500, { message: 'stack trace' }));
  await expect(restApi.getTasks()).rejects.toThrow('Solmare had a problem');
  server.mockRejectedValueOnce(new TypeError('Failed to fetch'));
  await expect(restApi.getTasks()).rejects.toThrow('can’t reach Solmare');
});

it('reports an ended session, but not a wrong password', async () => {
  const listener = vi.fn();
  onSignedOut(listener);
  server.mockResolvedValueOnce(answer(401, { message: 'No match.' }));
  await expect(restApi.signIn('a', 'b')).rejects.toThrow('No match.');
  expect(listener).not.toHaveBeenCalled();
  server.mockResolvedValueOnce(answer(401));
  await expect(restApi.getTasks()).rejects.toThrow();
  expect(listener).toHaveBeenCalledOnce();
});

it('leaves empty filters out of the address', async () => {
  server.mockResolvedValue(answer(200, {}));
  await restApi.getTrips({ search: 'a&b', status: '', page: 2 });
  expect(server.mock.calls[0][0]).toBe('/api/trips?search=a%26b&page=2');
});
