'use strict';

const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const test = require('node:test');
const { createPanelAccess, portNumber } = require('../panel-access');

function panel() {
  const password = `${randomBytes(20).toString('hex')}:suffix`;
  const access = createPanelAccess(password, 3000);
  const authorization = 'Basic ' + Buffer.from(`operator:${password}`).toString('base64');
  return { access, authorization };
}

function request(access, { host = '127.0.0.1:3000', path = '/', method = 'GET', headers = {} } = {}) {
  const response = { statusCode: 200, headers: {}, proceeded: false };
  const res = {
    status(code) { response.statusCode = code; return this; },
    set(name, value) { response.headers[name] = value; return this; },
    send() { return this; },
  };
  access.http({ path, method, headers: { host, ...headers } }, res, () => { response.proceeded = true; });
  return response;
}

test('rejects absent and short credentials and invalid ports at startup', () => {
  assert.throws(() => createPanelAccess(undefined, 3000), /PANEL_PASSWORD/);
  assert.throws(() => createPanelAccess('short-example', 3000), /PANEL_PASSWORD/);
  assert.equal(portNumber('3000', 'PORT'), 3000);
  for (const invalid of [0, 'bad', 70000, '4.2']) {
    assert.throws(() => portNumber(invalid, 'PORT'), /PORT/);
  }
});

test('challenges protected routes and issues a scoped cookie after dashboard authentication', () => {
  const { access, authorization } = panel();
  const unauthenticated = request(access);
  assert.equal(unauthenticated.statusCode, 401);
  assert.match(unauthenticated.headers['WWW-Authenticate'], /^Basic /);
  assert.equal(request(access, { headers: { authorization: 'Basic abc' } }).statusCode, 401);
  const dashboard = request(access, { headers: { authorization } });
  assert.equal(dashboard.proceeded, true);
  assert.equal(dashboard.headers['Set-Cookie'], undefined);
  const authenticated = request(access, { path: '/api/socket-session', headers: { authorization } });
  assert.equal(authenticated.proceeded, true);
  assert.match(authenticated.headers['Set-Cookie'], /; Path=\/ws; HttpOnly; SameSite=Strict$/);
  assert.equal(authenticated.headers['Cache-Control'], 'no-store');
  assert.equal(request(access, { path: '/ping' }).proceeded, true);
});

test('accepts authenticated requests only for the configured local host and browser origin', () => {
  const { access, authorization } = panel();
  assert.equal(request(access, { host: 'other.invalid:3000', headers: { authorization } }).statusCode, 403);
  assert.equal(request(access, {
    method: 'POST', headers: { authorization, origin: 'http://127.0.0.1:3001' },
  }).statusCode, 403);
  assert.equal(request(access, {
    method: 'POST', headers: { authorization, 'sec-fetch-site': 'same-site' },
  }).statusCode, 403);
  assert.equal(request(access, {
    method: 'POST', headers: { authorization, origin: 'http://127.0.0.1:3000' },
  }).proceeded, true);
});

test('the live stream accepts the dashboard session on its exact origin and path', () => {
  const { access, authorization } = panel();
  const cookie = request(access, { path: '/api/socket-session', headers: { authorization } }).headers['Set-Cookie'].split(';')[0];
  const headers = { host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000', cookie };
  assert.equal(access.permitsUpgrade({ url: '/ws', headers }), true);
  assert.equal(access.permitsUpgrade({ url: '/ws', headers: { ...headers, cookie: undefined } }), false);
  assert.equal(access.permitsUpgrade({ url: '/ws', headers: { ...headers, origin: undefined } }), false);
  assert.equal(access.permitsUpgrade({ url: '/ws', headers: { ...headers, origin: 'http://localhost:3000' } }), false);
  assert.equal(access.permitsUpgrade({ url: '/', headers }), false);
});

test('a restarted panel requires a fresh socket session', () => {
  const before = panel();
  const after = panel();
  const issueCookie = ({ access, authorization }) => request(access, {
    path: '/api/socket-session', headers: { authorization },
  }).headers['Set-Cookie'].split(';')[0];
  const headers = { host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000' };
  assert.equal(after.access.permitsUpgrade({ url: '/ws', headers: { ...headers, cookie: issueCookie(before) } }), false);
  assert.equal(after.access.permitsUpgrade({ url: '/ws', headers: { ...headers, cookie: issueCookie(after) } }), true);
});
