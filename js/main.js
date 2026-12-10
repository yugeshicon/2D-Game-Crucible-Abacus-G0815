/* ==========================================================================
   G0815: Crucible Abacus — Application Bootstrapper
   ========================================================================== */
(function (global) {
  'use strict';

  function boot() {
    if (global.CrucibleAbacus && global.CrucibleAbacus.UI) {
      global.CrucibleAbacus.UI.init();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
