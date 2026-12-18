/* El Machete concept site: shared behavior */
(function () {
  // Fill these in once the owners confirm them.
  var PHONE = '';            // e.g. '(865) 555-0123'
  var TOAST_MS = 3200;

  // ---- toast ----
  var toast = document.getElementById('toast');
  var toastTimer;
  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, TOAST_MS);
  }

  // ---- call buttons ----
  document.querySelectorAll('[data-call]').forEach(function (a) {
    if (PHONE) {
      a.href = 'tel:' + PHONE.replace(/[^\d+]/g, '');
      a.querySelectorAll('.ph-phone').forEach(function (s) { s.textContent = PHONE; s.className = ''; });
    } else {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        showToast('Concept preview: the phone number goes here once the restaurant confirms it.');
      });
    }
  });

  // ---- burger drawer ----
  var drawer = document.getElementById('drawer');
  var opener = null;
  function openDrawer(btn) {
    opener = btn;
    drawer.hidden = false;
    document.body.classList.add('locked');
    document.querySelectorAll('[data-open-drawer]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    var first = drawer.querySelector('[data-close-drawer].ibtn') || drawer.querySelector('a');
    if (first) first.focus();
  }
  function closeDrawer() {
    if (!drawer || drawer.hidden) return;
    drawer.hidden = true;
    document.body.classList.remove('locked');
    document.querySelectorAll('[data-open-drawer]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    if (opener) opener.focus();
  }
  if (drawer) {
    document.querySelectorAll('[data-open-drawer]').forEach(function (b) {
      b.addEventListener('click', function () { openDrawer(b); });
    });
    drawer.querySelectorAll('[data-close-drawer]').forEach(function (b) { b.addEventListener('click', closeDrawer); });
    drawer.querySelectorAll('nav a').forEach(function (a) { a.addEventListener('click', closeDrawer); });
    document.addEventListener('keydown', function (e) {
      if (drawer.hidden) return;
      if (e.key === 'Escape') { closeDrawer(); return; }
      if (e.key === 'Tab') { // keep focus inside the drawer
        var f = drawer.querySelectorAll('a,button');
        var firstEl = f[1] || f[0], lastEl = f[f.length - 1]; // f[0] is the backdrop
        if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
        else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
      }
    });
  }

  // ---- hours: underline today's row ----
  var day = new Date().getDay(); // 0 Sun .. 6 Sat
  document.querySelectorAll('[data-days]').forEach(function (dt) {
    if (dt.getAttribute('data-days').split(',').indexOf(String(day)) >= 0) {
      dt.classList.add('today');
      if (dt.nextElementSibling) dt.nextElementSibling.classList.add('today');
    }
  });

  window.ElMachete = { toast: showToast };
  // ---- margarita video: play only while on screen; reduced motion keeps the still poster ----
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var vids = document.querySelectorAll('video[data-inview]');
  if (vids.length && !reduce && 'IntersectionObserver' in window) {
    var vio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { v.preload = 'auto'; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
        else v.pause();
      });
    }, { threshold: 0.25 });
    vids.forEach(function (v) { vio.observe(v); });
  }
})();
