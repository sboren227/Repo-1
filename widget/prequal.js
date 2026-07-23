/**
 * PreQual — Equipment Finance Pre-Qualification Widget
 * Embed this script on any page to add a floating pre-qualification button.
 *
 * Usage:
 *   <script src="https://your-domain.com/widget/prequal.js"
 *           data-tenant-slug="acme-equipment"></script>
 */
(function () {
  'use strict';

  // ---- Configuration ----
  // These are set from the script tag's data attributes or auto-detected.
  var scriptEl = document.currentScript;
  var TENANT_SLUG = '';
  var API_BASE = '';

  if (scriptEl) {
    TENANT_SLUG = scriptEl.getAttribute('data-tenant-slug') || '';
    // Derive API_BASE from the script src: https://host/widget/prequal.js -> https://host
    var src = scriptEl.src;
    if (src) {
      var m = src.match(/^(.+)\/widget\/prequal\.js/);
      if (m) API_BASE = m[1];
    }
  }

  if (!TENANT_SLUG) return;

  // ---- CSS ----
  var css = [
    '#prequal-fab {',
    '  position:fixed; bottom:24px; right:24px; z-index:2147483646;',
    '  padding:14px 24px; border:none; border-radius:28px;',
    '  font-size:15px; font-weight:600; cursor:pointer;',
    '  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;',
    '  color:#fff; background:#2563eb;',
    '  box-shadow:0 4px 14px rgba(37,99,235,0.4);',
    '  transition:transform 0.15s,box-shadow 0.15s;',
    '  white-space:nowrap; user-select:none;',
    '}',
    '#prequal-fab:hover { transform:translateY(-2px); box-shadow:0 6px 20px rgba(37,99,235,0.5); }',
    '#prequal-fab.prequal-fab-full { left:12px; right:12px; bottom:16px; width:auto; border-radius:16px; text-align:center; }',
    '#prequal-overlay {',
    '  position:fixed; top:0; left:0; right:0; bottom:0;',
    '  background:rgba(0,0,0,0.5); z-index:2147483647;',
    '  display:none; align-items:center; justify-content:center;',
    '}',
    '#prequal-iframe {',
    '  width:480px; max-width:95vw; height:640px; max-height:90vh;',
    '  border:none; border-radius:12px; background:#fff;',
    '  box-shadow:0 20px 60px rgba(0,0,0,0.3);',
    '  transition:height 0.2s;',
    '}',
    '@media (max-width:500px) {',
    '  #prequal-fab { left:12px; right:12px; bottom:16px; width:auto; border-radius:16px; text-align:center; }',
    '  #prequal-overlay { align-items:flex-end; }',
    '  #prequal-iframe { width:100%; max-width:100%; height:100vh; max-height:100vh; border-radius:12px 12px 0 0; }',
    '}',
  ].join('');

  var style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  // ---- Fetch tenant config for branding ----
  function fetchConfig(cb) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', API_BASE + '/api/widget/config/' + encodeURIComponent(TENANT_SLUG));
    xhr.timeout = 5000;
    xhr.onload = function () {
      if (xhr.status === 200) {
        try {
          var d = JSON.parse(xhr.responseText);
          if (d.success && d.data) { cb(d.data); return; }
        } catch (_) {}
      }
      cb(null);
    };
    xhr.onerror = function () { cb(null); };
    xhr.ontimeout = function () { cb(null); };
    xhr.send();
  }

  // ---- Build UI ----
  function build(config) {
    var primaryColor = (config && config.primaryColor) ? config.primaryColor : '#2563eb';
    var tenantName = (config && config.tenantName) ? config.tenantName : '';

    // FAB
    var fab = document.createElement('button');
    fab.id = 'prequal-fab';
    fab.textContent = 'Check Financing';
    if (primaryColor) fab.style.background = primaryColor;
    document.body.appendChild(fab);

    // Overlay + iframe
    var overlay = document.createElement('div');
    overlay.id = 'prequal-overlay';

    var iframe = document.createElement('iframe');
    iframe.id = 'prequal-iframe';
    iframe.src = API_BASE + '/widget/prequal.html?tenantSlug=' + encodeURIComponent(TENANT_SLUG) +
      '&primaryColor=' + encodeURIComponent(primaryColor) +
      '&tenantName=' + encodeURIComponent(tenantName);
    iframe.allowTransparency = 'true';
    overlay.appendChild(iframe);
    document.body.appendChild(overlay);

    // Events
    fab.addEventListener('click', function () {
      overlay.style.display = 'flex';
    });

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) overlay.style.display = 'none';
    });

    // Listen for postMessage from iframe
    window.addEventListener('message', function (event) {
      // Accept messages from our API origin
      if (event.origin !== new URL(API_BASE).origin) {
        // Also accept '*' origin messages (cross-origin iframe)
        if (event.origin === window.location.origin) return;
      }

      var data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'prequal:close') {
        overlay.style.display = 'none';
      } else if (data.type === 'prequal:resize' && data.height) {
        iframe.style.height = data.height + 'px';
      } else if (data.type === 'prequal:complete' && data.result) {
        // Fire a custom DOM event on the host page
        var customEvent = new CustomEvent('prequal:complete', {
          detail: data.result,
          bubbles: true,
        });
        document.dispatchEvent(customEvent);
      }
    });
  }

  // ---- Init ----
  fetchConfig(build);
})();
