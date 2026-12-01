/**
 * Source générique : flux RSS / Atom autorisés (variable RSS_FEEDS).
 * Permet d'ajouter facilement des plateformes qui publient un flux public.
 * Vérifiez toujours que les conditions d'utilisation du site autorisent la réutilisation.
 */
import { config } from '../../config.js';
import { httpFetch } from '../../http/fetch.js';
import { htmlToText, detectWorkMode, parseRate, parseDuration, extractSkills, contentHash } from '../normalize.js';

const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, 'i'));
  if (!m) return '';
  return m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1').trim();
};
const attr = (xml, name, attribute) => xml.match(new RegExp(`<${name}[^>]*\\s${attribute}="([^"]+)"`, 'i'))?.[1] || '';

export function parseFeed(xml) {
  const items = [...xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi)].map((m) => m[0]);
  return items.map((it) => ({
    title: htmlToText(tag(it, 'title')),
    link: tag(it, 'link') || attr(it, 'link', 'href'),
    description: htmlToText(tag(it, 'content:encoded') || tag(it, 'description') || tag(it, 'summary') || tag(it, 'content')),
    pubDate: tag(it, 'pubDate') || tag(it, 'published') || tag(it, 'updated') || tag(it, 'dc:date'),
    guid: tag(it, 'guid') || tag(it, 'id'),
    location: tag(it, 'location') || tag(it, 'job:location'),
  }));
}

export default {
  id: 'rss',
  name: 'Flux RSS autorisés',
  homepage: null,
  description: 'Flux RSS/Atom publics ajoutés par l’administrateur (variable RSS_FEEDS).',
  terms: 'Selon chaque site — à vérifier avant ajout.',
  requiresKey: false,
  isConfigured: () => config.rssFeeds.length > 0,

  async fetchOffers({ log = () => {} } = {}) {
    const out = [];
    for (const feedUrl of config.rssFeeds) {
      try {
        const res = await httpFetch(feedUrl, { accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const host = new URL(feedUrl).host;
        for (const it of parseFeed(await res.text())) {
          if (!it.title || !/^https?:\/\//.test(it.link)) continue;
          const text = `${it.title}\n${it.description}`;
          out.push({
            source: 'rss',
            externalId: `${host}:${it.guid || contentHash(it.link)}`,
            url: it.link,
            title: it.title,
            company: host,
            description: it.description,
            contractLabel: null,
            locationLabel: it.location || null,
            city: null, postalCode: null, department: null, region: null, lat: null, lon: null, geoPrecision: null,
            needsGeocoding: Boolean(it.location),
            workMode: detectWorkMode(text),
            remoteScope: null,
            rate: parseRate(text),
            duration: parseDuration(text),
            publishedAt: it.pubDate && !Number.isNaN(Date.parse(it.pubDate)) ? new Date(it.pubDate).toISOString() : null,
            expiresAt: null,
            skills: extractSkills(text),
            romeCode: null,
            sectorHint: '',
            metaSignals: [],
            rawMeta: { feed: host },
          });
        }
        log(`  • ${host} : OK`);
      } catch (err) {
        log(`  ⚠ ${feedUrl} : ${err.message}`);
      }
    }
    return out;
  },
};
