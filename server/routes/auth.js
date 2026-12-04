const crypto = require('crypto');
const express = require('express');
const { getDb } = require('../db');

const router = express.Router();
const COOKIE_NAME = 'dairy_pro_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;
const loginAttempts = new Map();
const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'admin123';

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function readCookie(req, name) {
  const cookies = (req.headers.cookie || '').split(';');
  const entry = cookies.find(cookie => cookie.trim().startsWith(`${name}=`));
  return entry ? entry.trim().slice(name.length + 1) : null;
}

function setSessionCookie(req, res, token) {
  const secure = req.secure ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_MS / 1000}${secure}`);
}

function clearSessionCookie(req, res) {
  const secure = req.secure ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`);
}

function isLoginBlocked(ip) {
  const now = Date.now();
  for (const [key, attempts] of loginAttempts) {
    if (now - attempts.startedAt >= LOGIN_WINDOW_MS) loginAttempts.delete(key);
  }
  const attempts = loginAttempts.get(ip);
  return Boolean(attempts && attempts.count >= MAX_LOGIN_ATTEMPTS);
}

function recordLoginFailure(ip) {
  const now = Date.now();
  const attempts = loginAttempts.get(ip);
  if (!attempts || now - attempts.startedAt >= LOGIN_WINDOW_MS) {
    loginAttempts.set(ip, { count: 1, startedAt: now });
  } else {
    attempts.count += 1;
  }
}

function recordLoginSuccess(ip) {
  loginAttempts.delete(ip);
}

async function createSession(db, username, req, res) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  await db.prepare('DELETE FROM login_sessions WHERE expires_at <= ?').run(Date.now());
  await db.prepare('INSERT INTO login_sessions (token_hash, username, expires_at) VALUES (?, ?, ?)')
    .run(hashToken(token), username, expiresAt);
  setSessionCookie(req, res, token);
}

router.get('/setup', (req, res) => res.redirect('/login'));
router.post('/setup', (req, res) => res.redirect(303, '/login'));

router.get('/login', async (req, res, next) => {
  try {
    res.render('login', { pageTitle: 'Sign in', error: null });
  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const db = await getDb();
    const ip = req.ip;
    if (isLoginBlocked(ip)) {
      return res.status(429).render('login', {
        pageTitle: 'Sign in',
        error: 'Too many failed attempts. Please wait 15 minutes before trying again.',
      });
    }
    recordLoginFailure(ip);

    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    const usernameBuffer = Buffer.from(username);
    const passwordBuffer = Buffer.from(password);
    const expectedUsernameBuffer = Buffer.from(ADMIN_USERNAME);
    const expectedPasswordBuffer = Buffer.from(ADMIN_PASSWORD);
    const credentialsMatch = usernameBuffer.length === expectedUsernameBuffer.length
      && passwordBuffer.length === expectedPasswordBuffer.length
      && crypto.timingSafeEqual(usernameBuffer, expectedUsernameBuffer)
      && crypto.timingSafeEqual(passwordBuffer, expectedPasswordBuffer);
    if (!credentialsMatch) {
      return res.status(401).render('login', {
        pageTitle: 'Sign in',
        error: 'The username or password is incorrect.',
      });
    }

    recordLoginSuccess(ip);
    await createSession(db, ADMIN_USERNAME, req, res);
    res.redirect('/');
  } catch (error) {
    next(error);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const token = readCookie(req, COOKIE_NAME);
    if (token && /^[a-f0-9]{64}$/.test(token)) {
      const db = await getDb();
      await db.prepare('DELETE FROM login_sessions WHERE token_hash = ?').run(hashToken(token));
    }
    clearSessionCookie(req, res);
    res.redirect('/login');
  } catch (error) {
    next(error);
  }
});

async function requireAuth(req, res, next) {
  try {
    const db = await getDb();
    const token = readCookie(req, COOKIE_NAME);
    const session = token && /^[a-f0-9]{64}$/.test(token)
      ? await db.prepare(`SELECT username
          FROM login_sessions
          WHERE token_hash = ? AND expires_at > ?`)
        .get(hashToken(token), Date.now())
      : null;

    if (!session) {
      if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'Authentication required' });
      return res.redirect('/login');
    }

    req.user = session;
    res.locals.user = session;
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { router, requireAuth };
