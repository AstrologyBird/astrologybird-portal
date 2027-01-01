/*
 * AstrologyBird cookie choice + Google Tag Manager (GTM-KB6XNBG).
 * GTM is only loaded after the visitor says yes. The choice is stored in the
 * cookie "ab_consent" on .astrologybird.com, so www and app share it.
 * Reopen the choice with any link to ?cookies=open or with window.abCookies().
 * The same code runs on the Framer site (custom code) and on app.astrologybird.com.
 */
(function () {
  if (window.__abConsent) return;
  window.__abConsent = true;

  var GTM_ID = 'GTM-KB6XNBG';
  var COOKIE = 'ab_consent';
  var PRIVACY = location.hostname.indexOf('app.') === 0 ? (location.pathname.indexOf('/nl') === 0 ? '/nl/privacy' : '/privacy') : 'https://www.astrologybird.com/privacy-policy';

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  if (!window.gtag) window.gtag = gtag;

  // Google consent mode: everything off until the visitor agrees.
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
  });

  // Pages that show account data, chat or sign-in never load Google tags.
  function pageAllowed() {
    var cfg = window.AB_CONSENT || {};
    var path = location.pathname.replace(/^\/nl(?=\/|$)/, '') || '/';
    var blocked = cfg.blockedPaths || [];
    for (var i = 0; i < blocked.length; i++) {
      if (path === blocked[i] || path.indexOf(blocked[i] + '/') === 0) return false;
    }
    if (cfg.allowedParams) {
      var keys = new URLSearchParams(location.search);
      var ok = true;
      keys.forEach(function (_v, k) {
        if (!/^(utm_|gclid$|fbclid$)/.test(k) && cfg.allowedParams.indexOf(k) < 0) ok = false;
      });
      if (!ok) return false;
    }
    return true;
  }

  // On pages that never load Google, keep their address (ids, keys) out of the
  // referrer that the next page would otherwise pass on to Google.
  if (!pageAllowed()) {
    var meta = document.createElement('meta');
    meta.name = 'referrer';
    meta.content = 'strict-origin';
    document.head.appendChild(meta);
  }

  function read() {
    var m = document.cookie.match(/(?:^|;\s*)ab_consent=([^;]*)/);
    return m ? m[1] : null;
  }
  function write(v) {
    var domain = /(^|\.)astrologybird\.com$/.test(location.hostname) ? '; domain=.astrologybird.com' : '';
    document.cookie = COOKIE + '=' + v + '; max-age=' + 60 * 60 * 24 * 365 + '; path=/; SameSite=Lax; Secure' + domain;
  }

  var loaded = false;
  function loadGtm() {
    if (loaded || !pageAllowed()) return;
    loaded = true;
    gtag('consent', 'update', { analytics_storage: 'granted' });
    gtag('js', new Date());
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
    document.head.appendChild(s);
  }

  function clearGoogleCookies() {
    var host = location.hostname;
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (!/^(_ga|_gid|_gat)/.test(name)) return;
      ['', '; domain=' + host, '; domain=.astrologybird.com'].forEach(function (d) {
        document.cookie = name + '=; max-age=0; path=/' + d;
      });
    });
  }

  var css =
    '#ab-cookie{position:fixed;left:16px;bottom:16px;z-index:2147483000;max-width:340px;box-sizing:border-box;' +
    'background:#0E1630;color:#F6F0E4;border:1px solid rgba(240,211,138,.45);border-radius:14px;padding:16px 18px;' +
    'font:400 14px/1.45 Inter,Switzer,system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.45)}' +
    '#ab-cookie p{margin:0 0 12px}#ab-cookie a{color:#F0D38A}' +
    '#ab-cookie .ab-row{display:flex;gap:8px;flex-wrap:wrap}' +
    '#ab-cookie button{font:600 14px/1 Inter,Switzer,system-ui,sans-serif;border-radius:999px;padding:10px 16px;cursor:pointer;border:1px solid #F0D38A}' +
    '#ab-cookie .ab-yes{background:#F0D38A;color:#0E1630}#ab-cookie .ab-no{background:transparent;color:#F0D38A}' +
    '@media (max-width:480px){#ab-cookie{left:10px;right:10px;bottom:10px;max-width:none}}';

  function show() {
    if (document.getElementById('ab-cookie')) return;
    if (!document.getElementById('ab-cookie-css')) {
      var st = document.createElement('style');
      st.id = 'ab-cookie-css';
      st.textContent = css;
      document.head.appendChild(st);
    }
    var box = document.createElement('div');
    box.id = 'ab-cookie';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Cookies');
    var nl = (document.documentElement.lang || '').indexOf('nl') === 0;
    var T = nl
      ? ['Mogen we je bezoek tellen? Google laat ons zien welke pagina\u2019s gelezen worden. Je chart en berichten blijven erbuiten.', 'Meer', 'Prima', 'Liever niet']
      : ['Mind if we count your visit? Google helps us see which pages get read. Your chart and messages stay out of it.', 'More', 'Fine by me', 'No thanks'];
    box.innerHTML =
      '<p>' + T[0] + ' <a href="' + PRIVACY + '">' + T[1] + '</a></p>' +
      '<div class="ab-row"><button type="button" class="ab-yes">' + T[2] + '</button>' +
      '<button type="button" class="ab-no">' + T[3] + '</button></div>';
    document.body.appendChild(box);
    box.querySelector('.ab-yes').onclick = function () {
      write('granted');
      box.remove();
      loadGtm();
    };
    box.querySelector('.ab-no').onclick = function () {
      var was = read();
      write('denied');
      box.remove();
      if (was === 'granted') {
        clearGoogleCookies();
        if (loaded) location.reload();
      }
    };
  }
  window.abCookies = show;

  // Links to ?cookies=open reopen the choice (used on the privacy pages).
  document.addEventListener(
    'click',
    function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href*="cookies=open"]') : null;
      if (!a) return;
      e.preventDefault();
      e.stopPropagation();
      show();
    },
    true
  );

  function start() {
    var choice = read();
    if (choice === 'granted') loadGtm();
    else if (!choice && pageAllowed()) show();
    if (/[?&]cookies=open/.test(location.search)) show();
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
})();
