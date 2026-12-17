/* Menu page: sticky chips that follow the scroll, and live search */
(function () {
  var chipsBar = document.querySelector('.m-chips');
  var chips = Array.prototype.slice.call(document.querySelectorAll('.m-chip'));
  var sections = Array.prototype.slice.call(document.querySelectorAll('.m-sec'));
  var input = document.getElementById('menu-search');
  var clear = document.querySelector('.m-clear');
  var empty = document.querySelector('.m-empty');
  var status = document.getElementById('search-status');
  var searching = false;

  // ---- scroll spy: highlight the chip for the section in view ----
  function setActive(id) {
    chips.forEach(function (c) {
      var on = c.getAttribute('href') === '#' + id;
      c.classList.toggle('on', on);
      if (on) {
        c.setAttribute('aria-current', 'true');
        // keep the active chip visible in the horizontal bar (phone)
        if (chipsBar.scrollWidth > chipsBar.clientWidth) {
          var left = c.offsetLeft - 20;
          chipsBar.scrollTo({ left: left, behavior: 'smooth' });
        }
      } else {
        c.removeAttribute('aria-current');
      }
    });
  }
  var lastId = null;
  function spy() {
    if (searching) return;
    var line = Math.min(160, window.innerHeight * 0.3);
    var cur = sections[0];
    sections.forEach(function (s) {
      if (!s.hidden && s.getBoundingClientRect().top <= line) cur = s;
    });
    // at the very bottom, the last section wins
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      cur = sections[sections.length - 1];
    }
    if (cur && cur.id !== lastId) { lastId = cur.id; setActive(cur.id); }
    // shadow under the chip bar once it sticks
    if (chipsBar) chipsBar.classList.toggle('stuck', chipsBar.getBoundingClientRect().top <= 0.5);
  }
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; spy(); }); }
  }, { passive: true });
  window.addEventListener('resize', spy);
  spy();

  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      if (searching) resetSearch();
      lastId = c.getAttribute('href').slice(1);
      setActive(lastId);
    });
  });

  // ---- search ----
  var items = Array.prototype.slice.call(document.querySelectorAll('[data-item]'));
  function norm(s) {
    return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  items.forEach(function (el) {
    el._text = norm(el.textContent + ' ' + (el.getAttribute('data-keywords') || ''));
    el._targets = Array.prototype.slice.call(el.querySelectorAll('h3,p > span:first-child'));
    el._targets.forEach(function (t) { t._html = t.innerHTML; });
  });

  function highlight(el, q) {
    el._targets.forEach(function (t) {
      t.innerHTML = t._html;
      if (!q) return;
      // walk text nodes and wrap matches
      var walker = document.createTreeWalker(t, NodeFilter.SHOW_TEXT, null);
      var nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach(function (n) {
        var txt = n.nodeValue, low = norm(txt), i = low.indexOf(q);
        if (i < 0) return;
        var frag = document.createDocumentFragment(), pos = 0;
        while (i >= 0) {
          frag.appendChild(document.createTextNode(txt.slice(pos, i)));
          var m = document.createElement('mark');
          m.textContent = txt.slice(i, i + q.length);
          frag.appendChild(m);
          pos = i + q.length;
          i = low.indexOf(q, pos);
        }
        frag.appendChild(document.createTextNode(txt.slice(pos)));
        n.parentNode.replaceChild(frag, n);
      });
    });
  }

  function run() {
    var raw = input.value.trim();
    var q = norm(raw);
    searching = q.length > 0;
    clear.hidden = !searching;
    var shown = 0;
    items.forEach(function (el) {
      var words = q.split(/\s+/).filter(Boolean);
      var hit = !q || words.every(function (w) { return el._text.indexOf(w) >= 0; });
      el.hidden = !hit;
      if (hit) shown++;
      highlight(el, words.length === 1 ? words[0] : '');
    });
    sections.forEach(function (s) {
      s.hidden = searching && !s.querySelector('[data-item]:not([hidden])');
      // hide empty grids/row blocks so spacing stays tight
      s.querySelectorAll('.d-grid,.m-rows').forEach(function (g) {
        g.hidden = searching && !g.querySelector('[data-item]:not([hidden])');
      });
    });
    empty.hidden = !(searching && shown === 0);
    if (searching) {
      empty.querySelector('q').textContent = raw;
      status.textContent = shown === 1 ? '1 dish matches' : shown + ' dishes match';
      chips.forEach(function (c) {
        var sec = document.getElementById(c.getAttribute('href').slice(1));
        c.style.opacity = sec.hidden ? '.35' : '';
        c.classList.remove('on');
      });
    } else {
      status.textContent = '';
      chips.forEach(function (c) { c.style.opacity = ''; });
      lastId = null; spy();
    }
  }
  function resetSearch() { input.value = ''; run(); }

  input.addEventListener('input', run);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { resetSearch(); }
    if (e.key === 'Enter') {
      e.preventDefault();
      input.blur(); // closes the phone keyboard so results are visible
      var first = document.querySelector('.m-sec:not([hidden])');
      if (first) first.scrollIntoView({ block: 'start' });
    }
  });
  clear.addEventListener('click', function () { resetSearch(); input.focus(); });
  document.querySelectorAll('[data-search]').forEach(function (b) {
    b.addEventListener('click', function () { input.value = b.getAttribute('data-search'); run(); });
  });
})();
