/**
 * Sélecteur de lieu : ville ou code postal (autocomplétion via l'API Adresse de l'État),
 * géolocalisation FACULTATIVE du navigateur, et choix du rayon de recherche.
 *
 * Vie privée : la position reste dans le navigateur (sessionStorage, effacée à la
 * fermeture de l'onglet). Elle n'est envoyée au serveur que comme paramètre de
 * recherche, jamais enregistrée — sauf si l'utilisateur la sauvegarde lui-même
 * dans son profil.
 */
import { api, qs } from './api.js';
import { esc, debounce, toast } from './ui.js';

const KEY = 'mi_location';

export function loadSavedLocation() {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    return v && Number.isFinite(v.lat) && Number.isFinite(v.lon) ? v : null;
  } catch {
    return null;
  }
}

export function saveLocation(loc) {
  try {
    if (loc) sessionStorage.setItem(KEY, JSON.stringify(loc));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* stockage indisponible : sans conséquence */
  }
}

/** Demande la position au navigateur (uniquement sur action explicite de l'utilisateur). */
export function geolocate() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('La géolocalisation n’est pas disponible sur cet appareil.'));
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Math.round(pos.coords.latitude * 1000) / 1000; // ~100 m : précision suffisante, plus discret
        const lon = Math.round(pos.coords.longitude * 1000) / 1000;
        try {
          const place = await api.get(`/api/geo/reverse${qs({ lat, lon })}`);
          resolve({ label: place?.label || 'Ma position', lat, lon });
        } catch {
          resolve({ label: 'Ma position', lat, lon });
        }
      },
      (err) => reject(new Error(err.code === 1 ? 'Localisation refusée. Vous pouvez saisir une ville à la place.' : 'Position introuvable. Saisissez une ville ou un code postal.')),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  });
}

/**
 * @param {HTMLElement} root
 * @param {{value: {label,lat,lon}|null, radius?: number, radii?: number[], showRadius?: boolean, onChange: Function, id?: string}} opts
 */
export function mountLocationPicker(root, { value, radius = 25, radii = [5, 10, 25, 50, 100], showRadius = true, onChange, id = 'loc' }) {
  let current = value;
  let currentRadius = radius;
  let items = [];
  let active = -1;

  root.innerHTML = `
    <div class="loc-picker">
      <label for="${id}-input" class="sr-only">Ville ou code postal</label>
      <div class="loc-row">
        <input id="${id}-input" class="input" type="text" autocomplete="off" placeholder="Ville ou code postal (ex : Lyon, 33000)"
               role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-list" value="${esc(current?.label || '')}">
        <button type="button" class="btn btn-icon" data-geo title="Me géolocaliser (facultatif)" aria-label="Me géolocaliser (facultatif)">
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm8.94 3A9 9 0 0 0 13 3.06V1h-2v2.06A9 9 0 0 0 3.06 11H1v2h2.06A9 9 0 0 0 11 20.94V23h2v-2.06A9 9 0 0 0 20.94 13H23v-2h-2.06ZM12 19a7 7 0 1 1 0-14 7 7 0 0 1 0 14Z"/></svg>
        </button>
        <button type="button" class="btn btn-icon" data-clear title="Effacer le lieu" aria-label="Effacer le lieu" ${current ? '' : 'hidden'}>✕</button>
      </div>
      <ul id="${id}-list" class="suggestions" role="listbox" hidden></ul>
      ${showRadius ? `<div class="radius-group" role="group" aria-label="Rayon de recherche" style="margin-top:8px">
        ${radii.map((r) => `<button type="button" data-radius="${r}" aria-pressed="${r === currentRadius}">${r} km</button>`).join('')}
      </div>` : ''}
    </div>`;

  const input = root.querySelector('input');
  const list = root.querySelector('.suggestions');
  const clearBtn = root.querySelector('[data-clear]');

  const emit = () => onChange?.({ location: current, radius: currentRadius });
  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    active = -1;
  };
  const choose = (item) => {
    current = { label: item.label, lat: item.lat, lon: item.lon };
    input.value = item.label;
    clearBtn.hidden = false;
    saveLocation(current);
    close();
    emit();
  };
  const render = () => {
    if (!items.length) return close();
    list.innerHTML = items.map((it, i) => `<li role="option" id="${id}-opt-${i}" aria-selected="${i === active}" data-i="${i}"><span>${esc(it.label)}</span><span class="muted small">${esc(it.region || '')}</span></li>`).join('');
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };

  const search = debounce(async (q) => {
    if (q.trim().length < 2) {
      items = [];
      return close();
    }
    try {
      items = await api.get(`/api/geo/communes${qs({ q })}`);
    } catch {
      items = [];
    }
    active = -1;
    render();
  }, 250);

  input.addEventListener('input', () => search(input.value));
  input.addEventListener('keydown', (e) => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown') { active = Math.min(items.length - 1, active + 1); render(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { active = Math.max(0, active - 1); render(); e.preventDefault(); }
    else if (e.key === 'Enter' && items[Math.max(active, 0)]) { choose(items[Math.max(active, 0)]); e.preventDefault(); }
    else if (e.key === 'Escape') close();
  });
  input.addEventListener('blur', () => setTimeout(close, 150));
  list.addEventListener('mousedown', (e) => {
    const li = e.target.closest('li[data-i]');
    if (li) choose(items[Number(li.dataset.i)]);
  });
  clearBtn.addEventListener('click', () => {
    current = null;
    input.value = '';
    clearBtn.hidden = true;
    saveLocation(null);
    emit();
  });
  root.querySelector('[data-geo]').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      choose(await geolocate());
      toast('Position utilisée pour cette recherche uniquement.');
    } catch (err) {
      toast(err.message);
    } finally {
      btn.disabled = false;
    }
  });
  root.querySelectorAll('[data-radius]').forEach((b) =>
    b.addEventListener('click', () => {
      currentRadius = Number(b.dataset.radius);
      root.querySelectorAll('[data-radius]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      emit();
    }),
  );

  return {
    get value() { return current; },
    get radius() { return currentRadius; },
  };
}
