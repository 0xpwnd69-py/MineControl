'use strict';

const { createHash, randomBytes, timingSafeEqual } = require('node:crypto');

const SOCKET_PATH = '/ws';
const COOKIE_NAME = 'minecontrol_socket';

function digest(value) {
  return createHash('sha256').update(value).digest();
}

function portNumber(value, label) {
  const port = Number(value);
  if (!/^\d+$/.test(String(value)) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${label} must be a port from 1 to 65535.`);
  }
  return port;
}

function createPanelAccess(password, port) {
  if (typeof password !== 'string' || password.length < 16 || password.length > 1024 || password.trim() !== password) {
    throw new Error('Set PANEL_PASSWORD to a unique password of 16 to 1024 characters without surrounding spaces.');
  }
  const passwordDigest = digest(password);
  const session = randomBytes(32).toString('hex');
  const sessionDigest = digest(session);
  const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  if (port === 80) {
    hosts.add('127.0.0.1');
    hosts.add('localhost');
  }

  function originMatches(headers) {
    if (!hosts.has(headers.host)) return false;
    return headers.origin === new URL(`http://${headers.host}`).origin;
  }

  function acceptsPassword(header) {
    if (typeof header !== 'string') return false;
    const basic = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(header);
    if (!basic) return false;
    const credential = Buffer.from(basic[1], 'base64');
    const separator = credential.indexOf(58);
    return separator !== -1
      && timingSafeEqual(passwordDigest, digest(credential.subarray(separator + 1)));
  }

  function http(req, res, next) {
    const headers = req.headers;
    if (!hosts.has(headers.host)) return res.status(403).send('Local panel host required');
    const crossOrigin = headers.origin !== undefined && !originMatches(headers);
    const crossSiteRequest = ['cross-site', 'same-site'].includes(headers['sec-fetch-site']);
    if (crossOrigin || (crossSiteRequest && !['GET', 'HEAD'].includes(req.method))) {
      return res.status(403).send('Local panel origin required');
    }
    if (req.method === 'GET' && req.path === '/ping') return next();
    if (!acceptsPassword(headers.authorization)) {
      res.set('WWW-Authenticate', 'Basic realm="MineControl", charset="UTF-8"');
      return res.status(401).send('Authentication required');
    }
    res.set('Cache-Control', 'no-store');
    res.set('X-Frame-Options', 'DENY');
    if (req.method === 'GET' && (req.path === '/' || req.path === '/index.html')) {
      res.set('Set-Cookie', `${COOKIE_NAME}=${session}; Path=${SOCKET_PATH}; HttpOnly; SameSite=Strict`);
    }
    return next();
  }

  function permitsUpgrade(req) {
    if (req.url !== SOCKET_PATH || !originMatches(req.headers)) return false;
    const cookies = (req.headers.cookie || '').split(';').map(cookie => cookie.trim());
    const sessionCookie = cookies.find(cookie => cookie.startsWith(`${COOKIE_NAME}=`));
    if (!sessionCookie) return false;
    const supplied = sessionCookie.slice(COOKIE_NAME.length + 1);
    return timingSafeEqual(sessionDigest, digest(supplied));
  }

  return { http, permitsUpgrade };
}

module.exports = { createPanelAccess, portNumber };
