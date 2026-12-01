/** Connexion et création de compte. */
import { api } from '../api.js';
import { toast } from '../ui.js';
import { refreshUser } from '../app.js';

function safeNext(next) {
  // Redirection interne uniquement (évite les redirections ouvertes).
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next.slice(1) : 'tableau-de-bord';
}

export function renderLogin(app, { params }) {
  app.innerHTML = `
  <div class="container"><div class="auth-wrap card">
    <h1 style="font-size:1.5rem">Connexion</h1>
    <form id="login-form" novalidate>
      <div class="field"><label for="email">Adresse e-mail</label><input id="email" class="input" type="email" autocomplete="email" required></div>
      <div class="field"><label for="password">Mot de passe</label><input id="password" class="input" type="password" autocomplete="current-password" required></div>
      <p class="form-error" id="err" role="alert" hidden></p>
      <button class="btn btn-primary" type="submit" style="width:100%">Se connecter</button>
    </form>
    <p class="small muted" style="margin-top:14px">Pas encore de compte ? <a href="#/inscription">Créer un compte gratuit</a></p>
  </div></div>`;
  app.querySelector('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = app.querySelector('#err');
    err.hidden = true;
    try {
      await api.post('/api/auth/login', { email: app.querySelector('#email').value, password: app.querySelector('#password').value });
      await refreshUser();
      toast('Bienvenue !');
      location.hash = `#/${safeNext(params.next)}`;
    } catch (ex) {
      err.textContent = ex.message;
      err.hidden = false;
    }
  });
}

export function renderRegister(app, { params }) {
  app.innerHTML = `
  <div class="container"><div class="auth-wrap card">
    <h1 style="font-size:1.5rem">Créer un compte gratuit</h1>
    <p class="muted small">Pour sauvegarder des missions, créer des alertes et suivre vos candidatures. La recherche reste accessible sans compte.</p>
    <form id="reg-form" novalidate>
      <div class="field"><label for="dn">Prénom ou pseudo (facultatif)</label><input id="dn" class="input" maxlength="60" autocomplete="nickname"></div>
      <div class="field"><label for="email">Adresse e-mail</label><input id="email" class="input" type="email" autocomplete="email" required></div>
      <div class="field"><label for="password">Mot de passe (10 caractères minimum)</label><input id="password" class="input" type="password" minlength="10" autocomplete="new-password" required></div>
      <label class="checkbox"><input type="checkbox" id="consent" required> <span>J'ai lu la <a href="#/confidentialite" target="_blank">politique de confidentialité</a> et j'accepte que mon e-mail soit utilisé uniquement pour mon compte.</span></label>
      <p class="form-error" id="err" role="alert" hidden></p>
      <button class="btn btn-primary" type="submit" style="width:100%;margin-top:8px">Créer mon compte</button>
    </form>
    <p class="small muted" style="margin-top:14px">Déjà inscrit ? <a href="#/connexion">Se connecter</a></p>
  </div></div>`;
  app.querySelector('#reg-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = app.querySelector('#err');
    err.hidden = true;
    try {
      await api.post('/api/auth/register', {
        displayName: app.querySelector('#dn').value,
        email: app.querySelector('#email').value,
        password: app.querySelector('#password').value,
        consent: app.querySelector('#consent').checked,
      });
      await refreshUser();
      toast('Compte créé. Bienvenue !');
      location.hash = `#/${safeNext(params.next)}`;
    } catch (ex) {
      err.textContent = ex.message;
      err.hidden = false;
    }
  });
}

