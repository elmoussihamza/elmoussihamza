/**
 * Carte interactive (Leaflet + fonds OpenStreetMap).
 * Si la bibliothèque n'a pas pu être chargée (hors ligne, bloqueur), un message
 * remplace la carte et le reste de l'application fonctionne normalement.
 */
import { esc } from './ui.js';

const FRANCE = { center: [46.6, 2.4], zoom: 6 };

export const leafletReady = () => typeof window.L !== 'undefined';

function pinIcon(cls) {
  return window.L.divIcon({ className: '', html: `<div class="pin ${cls}"></div>`, iconSize: [16, 16], iconAnchor: [8, 8] });
}

export function createMap(el, { onSelect } = {}) {
  if (!leafletReady()) {
    el.innerHTML = '<div class="map-fallback">La carte n’a pas pu être chargée (connexion ou bloqueur de contenu). La liste des résultats reste disponible.</div>';
    return { update() {}, focus() {}, destroy() {} };
  }
  const L = window.L;
  const map = L.map(el, { scrollWheelZoom: true, zoomControl: true }).setView(FRANCE.center, FRANCE.zoom);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
  }).addTo(map);

  const cluster = L.markerClusterGroup ? L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 45 }) : L.layerGroup();
  map.addLayer(cluster);
  let circle = null;
  let me = null;
  const markers = new Map();

  return {
    /** @param {{points: Array, center?: {lat,lon,label}, radius?: number}} data */
    update({ points = [], center = null, radius = null }) {
      cluster.clearLayers();
      markers.clear();
      if (circle) { map.removeLayer(circle); circle = null; }
      if (me) { map.removeLayer(me); me = null; }
      for (const p of points) {
        const m = L.marker([p.lat, p.lon], { icon: pinIcon(`pin-${p.category}`), title: p.title });
        const dist = p.distance_km !== null && p.distance_km !== undefined ? `<br><span>${Math.round(p.distance_km)} km</span>` : '';
        m.bindPopup(`<a href="#/offre/${p.id}">${esc(p.title)}</a>${dist}`);
        m.on('click', () => onSelect?.(p.id));
        cluster.addLayer(m);
        markers.set(p.id, m);
      }
      if (center) {
        me = L.marker([center.lat, center.lon], { icon: pinIcon('pin-me'), title: 'Votre lieu', zIndexOffset: 1000 }).bindPopup(esc(center.label || 'Votre lieu')).addTo(map);
        if (radius) {
          circle = L.circle([center.lat, center.lon], { radius: radius * 1000, color: '#0f766e', weight: 1.5, fillOpacity: 0.06 }).addTo(map);
          map.fitBounds(circle.getBounds(), { padding: [20, 20] });
        } else map.setView([center.lat, center.lon], 11);
      } else if (points.length) {
        map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lon])), { padding: [30, 30], maxZoom: 12 });
      } else map.setView(FRANCE.center, FRANCE.zoom);
      setTimeout(() => map.invalidateSize(), 50);
    },
    focus(id) {
      const m = markers.get(id);
      if (!m) return;
      if (cluster.zoomToShowLayer) cluster.zoomToShowLayer(m, () => m.openPopup());
      else m.openPopup();
    },
    invalidate() { map.invalidateSize(); },
    destroy() { map.remove(); },
  };
}

/** Petite carte statique pour la page de détail. */
export function miniMap(el, { lat, lon, approx, center }) {
  if (!leafletReady()) {
    el.innerHTML = '<div class="map-fallback small">Carte indisponible.</div>';
    return;
  }
  const L = window.L;
  const map = L.map(el, { scrollWheelZoom: false, attributionControl: true }).setView([lat, lon], approx ? 8 : 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap' }).addTo(map);
  if (approx) L.circle([lat, lon], { radius: 30000, color: '#f59e0b', weight: 1, fillOpacity: 0.1 }).addTo(map);
  else L.marker([lat, lon], { icon: pinIcon('pin-compatible') }).addTo(map);
  if (center) {
    L.marker([center.lat, center.lon], { icon: pinIcon('pin-me') }).addTo(map);
    map.fitBounds(L.latLngBounds([[lat, lon], [center.lat, center.lon]]), { padding: [24, 24], maxZoom: 12 });
  }
}
