/*
 * تنقل بالريموت فقط (D-pad) + إدارة وترتيب البطولات المفضلة + تثبيت التصفية (مباشر) لموقع jdwal.co
 */
(function (root) {
  'use strict';

  var SELECTOR =
    'a[href],button,input:not([type=hidden]),select,textarea,summary,' +
    '[role="button"],[role="link"],[role="tab"],[role="menuitem"],[role="option"],' +
    '[tabindex]:not([tabindex="-1"]),[onclick]';

  var TOP_GAP = 85;
  var BOTTOM_GAP = 85;
  var STORAGE_KEY = 'jdwal_tv_fav_leagues_v2';

  var INITIAL_LEAGUES = [
    { name: 'الدوري المغربي', enabled: true },
    { name: 'كأس العرش المغربي', enabled: true },
    { name: 'دوري أبطال أوروبا', enabled: true },
    { name: 'دوري أبطال أفريقيا', enabled: true },
    { name: 'كأس الكونفدرالية الإفريقية', enabled: true }
  ];

  var filterPauseUntil = 0;

  function loadFavLeagues() {
    try {
      var raw = root.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) {}
    return INITIAL_LEAGUES.map(function (x) {
      return { name: x.name, enabled: x.enabled };
    });
  }

  function saveFavLeagues(list) {
    try {
      root.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  function normalizeArabic(str) {
    return (str || '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function pickBest(cur, items, dir) {
    var cx = cur.left + cur.width / 2;
    var cy = cur.top + cur.height / 2;
    var best = null;
    var bestScore = Infinity;

    for (var i = 0; i < items.length; i++) {
      var r = items[i].rect;
      var rx = r.left + r.width / 2;
      var ry = r.top + r.height / 2;
      var primary, secondary, overlap;

      if (dir === 'left' || dir === 'right') {
        if (dir === 'right' ? rx <= cx + 1 : rx >= cx - 1) continue;
        primary = dir === 'right' ? r.left - cur.right : cur.left - r.right;
        overlap = Math.min(cur.bottom, r.bottom) - Math.max(cur.top, r.top) > 0;
        secondary = Math.abs(ry - cy);
      } else {
        if (dir === 'down' ? ry <= cy + 1 : ry >= cy - 1) continue;
        primary = dir === 'down' ? r.top - cur.bottom : cur.top - r.bottom;
        overlap = Math.min(cur.right, r.right) - Math.max(cur.left, r.left) > 0;
        secondary = Math.abs(rx - cx);
      }

      if (primary < 0) primary = 0;
      var score = primary + secondary * (overlap ? 0.5 : 3);
      if (score < bestScore) {
        bestScore = score;
        best = items[i];
      }
    }
    return best;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { pickBest: pickBest };
    return;
  }

  if (root.__tvNavInstalled) return;
  root.__tvNavInstalled = true;

  var doc = root.document;

  var css =
    ':root{color-scheme:dark}' +
    'html{font-size:128%!important;background:#0d0d0d!important}' +
    'body{padding-bottom:20px!important;background:#0d0d0d!important}' +
    'aside[role="dialog"][aria-labelledby="app-popup-title"],' +
    'a[href*="play.google.com"],' +
    'nav.fixed.bottom-0,' +
    'div.fixed.bottom-0,' +
    '[class*="bottom-nav"]{display:none!important}' +
    '*:focus{outline:4px solid #facc15!important;outline-offset:3px!important;' +
    'box-shadow:0 0 0 8px rgba(250,204,21,.25)!important;border-radius:8px}' +
    '::-webkit-scrollbar{display:none}' +
    '#tv-fav-fab{position:fixed;top:14px;left:18px;z-index:99990;background:#18181b;color:#facc15;' +
    'border:2px solid #facc15;border-radius:10px;padding:7px 14px;font-size:15px;font-weight:800;cursor:pointer}' +
    '#tv-fav-modal{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.88);display:none;' +
    'align-items:center;justify-content:center;padding:24px;direction:rtl}' +
    '#tv-fav-box{background:#141417;border:2px solid #2e2e36;border-radius:16px;width:min(780px,95vw);' +
    'max-height:88vh;display:flex;flex-direction:column;overflow:hidden;color:#fff;font-family:sans-serif}' +
    '#tv-fav-head{padding:16px 20px;border-bottom:1px solid #27272a;display:flex;justify-content:space-between;align-items:center;gap:12px}' +
    '#tv-fav-add{padding:12px 20px;border-bottom:1px solid #27272a;display:flex;gap:10px;align-items:center;background:#18181c}' +
    '#tv-fav-input{flex:1;background:#0d0d0d;color:#fff;border:1px solid #3f3f46;border-radius:8px;padding:8px 12px;font-size:16px}' +
    '#tv-fav-list{padding:14px 20px;overflow-y:auto;display:flex;flex-direction:column;gap:10px}' +
    '.tv-fav-row{display:flex;align-items:center;justify-content:space-between;gap:10px;background:#1f1f24;' +
    'padding:10px 14px;border-radius:10px;border:1px solid #2e2e36}' +
    '.tv-fav-name{flex:1;font-size:17px;font-weight:700}' +
    '.tv-fav-actions{display:flex;gap:8px}' +
    '.tv-fav-btn{background:#27272a;color:#fff;border:1px solid #3f3f46;border-radius:8px;padding:6px 12px;' +
    'font-size:15px;font-weight:700;cursor:pointer}' +
    '.tv-fav-btn.on{background:#166534;border-color:#22c55e;color:#dcfce7}' +
    '.tv-fav-btn.close{background:#facc15;color:#0d0d0d;border-color:#facc15}';

  try {
    var sheet = new root.CSSStyleSheet();
    sheet.replaceSync(css);
    doc.adoptedStyleSheets = doc.adoptedStyleSheets.concat([sheet]);
  } catch (err) {
    var style = doc.createElement('style');
    style.textContent = css;
    (doc.head || doc.documentElement).appendChild(style);
  }

  /* ---------- التقاط وإعادة ترتيب البطولات في أعلى الصفحة حسب المفضلة ---------- */
  var reorderTimer = null;

  function looksLikeLeagueName(txt) {
    if (!txt) return false;
    var t = txt.trim();
    if (t.length < 4 || t.length > 60) return false;
    if (/^\d{1,2}:\d{2}$/.test(t)) return false;
    if (/مباشر|الأهم|الكل|أمس|اليوم|غدا|جدول الترتيب/.test(t)) return false;
    return true;
  }

  function discoverLeaguesFromPage(list) {
    var changed = false;
    var existing = list.map(function (x) {
      return normalizeArabic(x.name);
    });

    var candidates = doc.querySelectorAll(
      'main h1, main h2, main h3, main h4, main a[href*="/league"], main a[href*="/tournament"], main a[href*="/championship"], main [class*="league"], main [class*="tournament"]'
    );

    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      if (el.closest('#tv-fav-modal, #tv-fav-fab')) continue;
      if (el.querySelector('a[href*="/match/"]')) continue;
      var txt = (el.textContent || '').trim();
      if (!looksLikeLeagueName(txt)) continue;
      var norm = normalizeArabic(txt);
      if (existing.indexOf(norm) === -1) {
        list.push({ name: txt, enabled: false });
        existing.push(norm);
        changed = true;
      }
    }

    if (changed) saveFavLeagues(list);
  }

  function addCustomLeague(name) {
    var clean = (name || '').trim();
    if (!clean) return;
    var list = loadFavLeagues();
    var norm = normalizeArabic(clean);
    var idx = list.findIndex(function (x) {
      return normalizeArabic(x.name) === norm;
    });
    if (idx !== -1) {
      list[idx].enabled = true;
      var item = list.splice(idx, 1)[0];
      list.unshift(item);
    } else {
      list.unshift({ name: clean, enabled: true });
    }
    saveFavLeagues(list);
    renderFavModal();
    applyLeagueOrder();
  }

  function applyLeagueOrder() {
    if (Date.now() < filterPauseUntil) return;

    var main = doc.querySelector('main');
    if (!main) return;

    var list = loadFavLeagues();
    discoverLeaguesFromPage(list);

    var active = list.filter(function (x) {
      return x.enabled;
    });
    if (!active.length) return;

    var sections = Array.from(main.querySelectorAll('section, div')).filter(function (el) {
      if (el.closest('#tv-fav-modal, #tv-fav-fab')) return false;
      var links = el.querySelectorAll('a[href*="/match/"]');
      return links.length >= 1 && links.length <= 30 && el.parentElement && el.parentElement.children.length >= 2;
    });

    if (!sections.length) return;

    var parentCount = new Map();
    sections.forEach(function (sec) {
      var p = sec.parentElement;
      parentCount.set(p, (parentCount.get(p) || 0) + 1);
    });

    var container = null;
    var maxChildren = 1;
    parentCount.forEach(function (count, p) {
      if (count > maxChildren) {
        maxChildren = count;
        container = p;
      }
    });

    if (!container) return;

    var children = Array.from(container.children);
    var scored = children.map(function (child, idx) {
      var text = normalizeArabic(child.textContent || '');
      var rank = 9999;
      for (var i = 0; i < active.length; i++) {
        var target = normalizeArabic(active[i].name);
        if (target && text.indexOf(target) !== -1) {
          rank = i;
          break;
        }
      }
      return { el: child, rank: rank, idx: idx };
    });

    var hasAnyMatch = scored.some(function (s) {
      return s.rank < 9999;
    });
    if (!hasAnyMatch) return;

    scored.sort(function (a, b) {
      if (a.rank !== b.rank) return a.rank - b.rank;
      return a.idx - b.idx;
    });

    for (var j = 0; j < scored.length; j++) {
      if (container.children[j] !== scored[j].el) {
        container.appendChild(scored[j].el);
      }
    }
  }

  function scheduleReorder() {
    if (Date.now() < filterPauseUntil) return;
    if (reorderTimer) root.clearTimeout(reorderTimer);
    reorderTimer = root.setTimeout(applyLeagueOrder, 450);
  }

  doc.addEventListener(
    'click',
    function (e) {
      var target = e.target && e.target.closest ? e.target.closest('button,a,[role="button"],[role="tab"]') : null;
      if (!target) return;
      var txt = (target.textContent || '').trim();
      if (/مباشر|الأهم|الكل|أمس|اليوم|غدا/.test(txt)) {
        filterPauseUntil = Date.now() + 1500;
        if (reorderTimer) root.clearTimeout(reorderTimer);
      }
    },
    true
  );

  /* ---------- واجهة إدارة وترتيب المفضلة بالريموت ---------- */
  function isModalOpen() {
    var modal = doc.getElementById('tv-fav-modal');
    return modal && modal.style.display === 'flex';
  }

  function renderFavModal() {
    var listEl = doc.getElementById('tv-fav-list');
    if (!listEl) return;
    var list = loadFavLeagues();
    listEl.innerHTML = '';

    list.forEach(function (item, idx) {
      var row = doc.createElement('div');
      row.className = 'tv-fav-row';

      var title = doc.createElement('div');
      title.className = 'tv-fav-name';
      title.textContent = (item.enabled ? '★ ' : '☆ ') + item.name;

      var actions = doc.createElement('div');
      actions.className = 'tv-fav-actions';

      var toggleBtn = doc.createElement('button');
      toggleBtn.className = 'tv-fav-btn' + (item.enabled ? ' on' : '');
      toggleBtn.textContent = item.enabled ? 'مفعّلة' : 'تفعيل';
      toggleBtn.onclick = function () {
        list[idx].enabled = !list[idx].enabled;
        saveFavLeagues(list);
        renderFavModal();
        applyLeagueOrder();
        var rows = listEl.querySelectorAll('.tv-fav-row');
        if (rows[idx] && rows[idx].querySelectorAll('button')[0]) {
          rows[idx].querySelectorAll('button')[0].focus();
        }
      };

      var upBtn = doc.createElement('button');
      upBtn.className = 'tv-fav-btn';
      upBtn.textContent = '▲';
      upBtn.onclick = function () {
        if (idx === 0) return;
        var tmp = list[idx - 1];
        list[idx - 1] = list[idx];
        list[idx] = tmp;
        saveFavLeagues(list);
        renderFavModal();
        applyLeagueOrder();
        var rows = listEl.querySelectorAll('.tv-fav-row');
        if (rows[idx - 1] && rows[idx - 1].querySelectorAll('button')[1]) {
          rows[idx - 1].querySelectorAll('button')[1].focus();
        }
      };

      var downBtn = doc.createElement('button');
      downBtn.className = 'tv-fav-btn';
      downBtn.textContent = '▼';
      downBtn.onclick = function () {
        if (idx >= list.length - 1) return;
        var tmp = list[idx + 1];
        list[idx + 1] = list[idx];
        list[idx] = tmp;
        saveFavLeagues(list);
        renderFavModal();
        applyLeagueOrder();
        var rows = listEl.querySelectorAll('.tv-fav-row');
        if (rows[idx + 1] && rows[idx + 1].querySelectorAll('button')[2]) {
          rows[idx + 1].querySelectorAll('button')[2].focus();
        }
      };

      actions.appendChild(toggleBtn);
      actions.appendChild(upBtn);
      actions.appendChild(downBtn);
      row.appendChild(title);
      row.appendChild(actions);
      listEl.appendChild(row);
    });
  }

  function openFavModal() {
    var modal = doc.getElementById('tv-fav-modal');
    if (!modal) return;
    discoverLeaguesFromPage(loadFavLeagues());
    renderFavModal();
    modal.style.display = 'flex';
    var addBtn = doc.getElementById('tv-fav-add-btn');
    if (addBtn) addBtn.focus();
  }

  function closeFavModal() {
    var modal = doc.getElementById('tv-fav-modal');
    if (!modal) return;
    modal.style.display = 'none';
    focusFirst();
  }

  function installFavUI() {
    if (!doc.body || doc.getElementById('tv-fav-fab')) return;

    var fab = doc.createElement('button');
    fab.id = 'tv-fav-fab';
    fab.type = 'button';
    fab.textContent = '★ ترتيب المفضلة';
    fab.onclick = openFavModal;
    doc.body.appendChild(fab);

    var modal = doc.createElement('div');
    modal.id = 'tv-fav-modal';
    modal.innerHTML =
      '<div id="tv-fav-box">' +
      '  <div id="tv-fav-head">' +
      '    <div><strong style="font-size:19px;color:#facc15">★ ترتيب البطولات المفضلة</strong>' +
      '    <div style="font-size:13px;color:#a1a1aa;margin-top:2px">تُلتقط البطولات تلقائياً من الصفحة ويمكنك إضافة بطولة أو ترتيبها بأسهم ▲ ▼</div></div>' +
      '    <button type="button" id="tv-fav-close" class="tv-fav-btn close">حفظ وإغلاق</button>' +
      '  </div>' +
      '  <div id="tv-fav-add">' +
      '    <input type="text" id="tv-fav-input" placeholder="اكتب اسم بطولة لإضافتها وتفعيلها..." />' +
      '    <button type="button" id="tv-fav-add-btn" class="tv-fav-btn on">+ إضافة بطولة</button>' +
      '  </div>' +
      '  <div id="tv-fav-list"></div>' +
      '</div>';
    doc.body.appendChild(modal);

    doc.getElementById('tv-fav-close').onclick = closeFavModal;
    doc.getElementById('tv-fav-add-btn').onclick = function () {
      var inp = doc.getElementById('tv-fav-input');
      if (inp && inp.value.trim()) {
        addCustomLeague(inp.value);
        inp.value = '';
      }
    };
  }

  /* ---------- إدارة التركيز بالريموت (D-Pad) ---------- */
  var lastPos = null;

  function isShown(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 6 || r.height < 6) return false;
    var cs = root.getComputedStyle(el);
    return !(
      cs.visibility === 'hidden' ||
      cs.display === 'none' ||
      cs.pointerEvents === 'none' ||
      cs.opacity === '0'
    );
  }

  function collect(cur, near) {
    var vh = root.innerHeight;
    var scope = isModalOpen() ? doc.getElementById('tv-fav-modal') : doc;
    var nodes = scope.querySelectorAll(SELECTOR);
    var items = [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!isModalOpen() && el.closest('#tv-fav-modal')) continue;
      if (cur && (el === cur || el.contains(cur))) continue;
      if (el.disabled) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 6 || r.height < 6) continue;
      if (!isModalOpen() && near && (r.bottom < -vh || r.top > vh * 2)) continue;
      var cs = root.getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || cs.pointerEvents === 'none' || cs.opacity === '0') continue;
      items.push({ el: el, rect: r });
    }
    return items;
  }

  function setFocus(el) {
    if (!el.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(el.tagName)) {
      el.setAttribute('tabindex', '-1');
    }
    try {
      el.focus({ preventScroll: true });
    } catch (e) {
      el.focus();
    }
    var r = el.getBoundingClientRect();
    if (isModalOpen()) {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else if (r.top < TOP_GAP || r.bottom > root.innerHeight - BOTTOM_GAP || r.left < 0 || r.right > root.innerWidth) {
      el.scrollIntoView({ block: 'center', inline: 'nearest' });
      r = el.getBoundingClientRect();
    }
    lastPos = { x: r.left + r.width / 2 + root.scrollX, y: r.top + r.height / 2 + root.scrollY };
  }

  function inViewport(r) {
    return r.top >= TOP_GAP - 10 && r.bottom <= root.innerHeight - BOTTOM_GAP + 10;
  }

  function focusFirst() {
    var items = collect(null, true);
    if (!items.length) return;
    var pool = items.filter(function (it) {
      return it.el.closest('main') && inViewport(it.rect);
    });
    if (!pool.length) pool = items.filter(function (it) { return inViewport(it.rect); });
    if (!pool.length) pool = items;
    setFocus(pool[0].el);
  }

  function restoreFocus() {
    if (!lastPos) return focusFirst();
    var items = collect(null, true);
    if (!items.length) return;
    var best = null;
    var bd = Infinity;
    for (var i = 0; i < items.length; i++) {
      var r = items[i].rect;
      var dx = r.left + r.width / 2 + root.scrollX - lastPos.x;
      var dy = r.top + r.height / 2 + root.scrollY - lastPos.y;
      var d = dx * dx + dy * dy;
      if (d < bd) {
        bd = d;
        best = items[i];
      }
    }
    setFocus(best.el);
  }

  function hasFocus() {
    var a = doc.activeElement;
    return a && a !== doc.body && a !== doc.documentElement && doc.contains(a) && isShown(a);
  }

  function move(dir) {
    if (!hasFocus()) {
      restoreFocus();
      return;
    }
    var cur = doc.activeElement;
    var rect = cur.getBoundingClientRect();
    var best = pickBest(rect, collect(cur, true), dir);
    if (!best) best = pickBest(rect, collect(cur, false), dir);
    if (best) {
      setFocus(best.el);
      return;
    }
    if (!isModalOpen()) {
      if (dir === 'down') root.scrollBy(0, root.innerHeight * 0.65);
      else if (dir === 'up') root.scrollBy(0, -root.innerHeight * 0.65);
    }
  }

  function jump(sign) {
    if (isModalOpen()) return;
    root.scrollBy(0, sign * root.innerHeight * 0.8);
    root.setTimeout(function () {
      var items = collect(null, true).filter(function (it) { return inViewport(it.rect); });
      if (!items.length) return;
      var cx = root.innerWidth / 2;
      var cy = root.innerHeight / 2;
      var best = null;
      var bd = Infinity;
      for (var i = 0; i < items.length; i++) {
        var r = items[i].rect;
        var dx = r.left + r.width / 2 - cx;
        var dy = r.top + r.height / 2 - cy;
        var d = dx * dx + dy * dy;
        if (d < bd) {
          bd = d;
          best = items[i];
        }
      }
      if (best) setFocus(best.el);
    }, 120);
  }

  var KEYS = { 37: 'left', 38: 'up', 39: 'right', 40: 'down' };
  var NAMES = { ArrowLeft: 'left', ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down' };

  function isTyping(a) {
    if (!a) return false;
    if (a.isContentEditable) return true;
    if (a.tagName === 'TEXTAREA') return true;
    return a.tagName === 'INPUT' && !/^(button|submit|checkbox|radio|reset|image|range)$/i.test(a.type || '');
  }

  doc.addEventListener(
    'keydown',
    function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      var a = doc.activeElement;
      var dir = NAMES[e.key] || KEYS[e.keyCode];

      if (e.key === '0' || e.key === 'ContextMenu') {
        e.preventDefault();
        if (isModalOpen()) closeFavModal();
        else openFavModal();
        return;
      }

      if (dir) {
        if (isTyping(a) && (dir === 'left' || dir === 'right')) return;
        e.preventDefault();
        move(dir);
        return;
      }

      if (e.key === 'PageDown' || e.key === 'ChannelDown') {
        e.preventDefault();
        jump(1);
        return;
      }
      if (e.key === 'PageUp' || e.key === 'ChannelUp') {
        e.preventDefault();
        jump(-1);
        return;
      }

      if ((e.key === 'Enter' || e.keyCode === 13) && a && a !== doc.body && !isTyping(a) && a.tagName !== 'SELECT') {
        e.preventDefault();
        if (!e.repeat) a.click();
      }
    },
    true
  );

  if (typeof MutationObserver !== 'undefined') {
    var obs = new MutationObserver(function () {
      scheduleReorder();
    });
    if (doc.documentElement) {
      obs.observe(doc.documentElement, { childList: true, subtree: true });
    }
  }

  [500, 1400, 2800].forEach(function (ms) {
    root.setTimeout(function () {
      installFavUI();
      applyLeagueOrder();
      if (!hasFocus() && !isModalOpen()) focusFirst();
    }, ms);
  });

  root.__tvNav = {
    focusFirst: focusFirst,
    move: move,
    openFavModal: openFavModal,
    closeFavModal: closeFavModal,
    isModalOpen: isModalOpen
  };
})(typeof window !== 'undefined' ? window : this);
