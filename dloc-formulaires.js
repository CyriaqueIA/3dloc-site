/* 3dloc.fr, copie statique (Emergent coupé) : rallume les formulaires sans toucher au JS d'Emergent.
 * Le JS en ligne appelle "https://3dloc.fr/api/devis" et "https://3dloc.fr/api/newsletter" :
 * ce script intercepte ces 2 appels (et /api/reviews) et les envoie aux fonctions Supabase
 * dloc-form et dloc-reviews. Tout le reste part tel quel (fichiers statiques).
 *
 * À placer dans <head>, AVANT le <script defer src="/static/js/main….js"> :
 *   <script src="/dloc-formulaires.js"
 *           data-url="https://dynwzgahlqtyjsqyvhje.supabase.co"
 *           data-key="sb_publishable_…"></script>
 * (data-key = clé PUBLIABLE, la même que dans les pages de barnum-evenement.fr ; jamais la clé secrète.)
 */
(function () {
  var me = document.currentScript;
  var SB = me && me.getAttribute('data-url');
  var KEY = me && me.getAttribute('data-key');
  if (!SB || !KEY || !window.fetch || window.__dlocOriginalFetch) return;
  var original = window.fetch.bind(window);
  window.__dlocOriginalFetch = original;
  var SITE_ORIGINS = ['https://3dloc.fr', 'https://www.3dloc.fr', window.location.origin];

  function reply(text, status) {
    return new Response(text, { status: status, headers: { 'Content-Type': 'application/json' } });
  }
  function call(name, method, body) {
    var init = { method: method, headers: { apikey: KEY } };
    if (body) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body); }
    return original(SB + '/functions/v1/' + name, init).then(function (r) {
      return r.text().then(function (t) { return reply(t, r.status); });
    });
  }

  window.fetch = function (input, init) {
    init = init || {};
    var href = typeof input === 'string' ? input : (input && input.url) || '';
    var url;
    try { url = new URL(href, window.location.href); } catch (e) { return original(input, init); }
    if (SITE_ORIGINS.indexOf(url.origin) === -1 || url.pathname.indexOf('/api/') !== 0) return original(input, init);
    var method = String(init.method || (typeof input !== 'string' && input && input.method) || 'GET').toUpperCase();
    var path = url.pathname.replace(/\/+$/, '');
    if (method === 'POST' && (path === '/api/devis' || path === '/api/newsletter')) {
      var data;
      try { data = typeof init.body === 'string' ? JSON.parse(init.body) : {}; } catch (e) { return Promise.resolve(reply('{"detail":"JSON invalide"}', 422)); }
      return call('dloc-form', 'POST', { type: path === '/api/devis' ? 'devis' : 'newsletter', data: data })
        .catch(function () { return reply('{"detail":"Service indisponible"}', 503); });
    }
    // Lectures (produits, liens des catalogues…) : fichiers statiques du même site.
    if (method === 'GET') return original(window.location.origin + url.pathname + url.search, init);
    return Promise.resolve(reply('{"detail":"Indisponible sur la version statique"}', 503));
  };
})();
