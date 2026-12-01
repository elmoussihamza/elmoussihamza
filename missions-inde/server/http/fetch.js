/**
 * Client HTTP sortant : délai maximal, réessais avec attente progressive,
 * User-Agent identifiable (bonne pratique vis-à-vis des sources).
 */
import { config } from '../config.js';

export async function httpFetch(url, { method = 'GET', headers = {}, body, timeoutMs = 20000, retries = 2, accept = 'application/json' } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method,
        body,
        signal: ctrl.signal,
        redirect: 'follow',
        headers: { 'User-Agent': config.userAgent, Accept: accept, ...headers },
      });
      clearTimeout(timer);
      // 429 / 5xx : on réessaie après une pause (sauf au dernier essai).
      if ((res.status === 429 || res.status >= 500) && attempt < retries) {
        await sleep(1000 * 2 ** attempt);
        continue;
      }
      return res;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (attempt < retries) await sleep(800 * 2 ** attempt);
    }
  }
  throw new Error(`Requête impossible vers ${new URL(url).host} : ${lastError?.cause?.code || lastError?.message}`);
}

export async function fetchJson(url, opts) {
  const res = await httpFetch(url, opts);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const err = new Error(`HTTP ${res.status} sur ${new URL(url).host}${text ? ` : ${text.slice(0, 200)}` : ''}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
