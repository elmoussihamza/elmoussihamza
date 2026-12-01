/**
 * Authentification : mots de passe hachés avec scrypt (sel aléatoire),
 * sessions par jeton aléatoire stocké haché en base, cookie HttpOnly + SameSite.
 */
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { getDb, nowIso } from './db.js';
import { config } from './config.js';
import { parseCookies, setCookie, HttpError } from './http/util.js';

const scrypt = promisify(crypto.scrypt);
const SESSION_DAYS = 30;
export const COOKIE = 'mi_session';

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [, saltB64, keyB64] = String(stored).split('$');
  if (!saltB64 || !keyB64) return false;
  const key = await scrypt(password, Buffer.from(saltB64, 'base64'), 64);
  const expected = Buffer.from(keyB64, 'base64');
  return expected.length === key.length && crypto.timingSafeEqual(expected, key);
}

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

export function createSession(res, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 86400e3).toISOString();
  getDb().prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(sha256(token), userId, nowIso(), expires);
  setCookie(res, COOKIE, token, { maxAge: SESSION_DAYS * 86400, secure: config.isProduction });
}

export function endSession(req, res) {
  const token = parseCookies(req)[COOKIE];
  if (token) getDb().prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  setCookie(res, COOKIE, '', { maxAge: 0, secure: config.isProduction });
}

/** Utilisateur connecté (ou null). */
export function currentUser(req) {
  const token = parseCookies(req)[COOKIE];
  if (!token) return null;
  return getDb()
    .prepare(`SELECT u.id, u.email, u.display_name, u.home_label, u.home_lat, u.home_lon, u.created_at
              FROM sessions s JOIN users u ON u.id = s.user_id
              WHERE s.token_hash = ? AND s.expires_at > ?`)
    .get(sha256(token), nowIso()) || null;
}

export function requireUser(req) {
  const user = currentUser(req);
  if (!user) throw new HttpError(401, 'Connexion requise.');
  return user;
}

export function validateCredentials(email, password) {
  const e = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) || e.length > 200) throw new HttpError(400, 'Adresse e-mail invalide.');
  if (typeof password !== 'string' || password.length < 10 || password.length > 200) throw new HttpError(400, 'Le mot de passe doit contenir au moins 10 caractères.');
  return e;
}
