/*
 * تنقل بالريموت فقط (D-pad) لموقع jdwal.co
 *  - الأسهم: ينتقل التركيز للعنصر الأقرب فـ نفس الاتجاه
 *  - OK/Enter: ضغطة
 *  - PageUp/PageDown (وأزرار القنوات إلا كانت كتوصل): قفزة كبيرة فـ اللائحة
 *  - إلا ما بقى حتى عنصر فـ الاتجاه (فوق/تحت) كيدير scroll
 */
(function (root) {
  'use strict';

  var SELECTOR =
    'a[href],button,input:not([type=hidden]),select,textarea,summary,' +
    '[role="button"],[role="link"],[role="tab"],[role="menuitem"],[role="option"],' +
    '[tabindex]:not([tabindex="-1"]),[onclick]';

  // الموقع عندو header ثابت فوق (sticky) وشريط تنقل ثابت تحت (fixed)
  var TOP_GAP = 90;
  var BOTTOM_GAP = 120;

  /* ---------- دالة صافية: اختيار أحسن عنصر فـ الاتجاه ---------- */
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

  /* ---------- من هنا كيخدم غير داخل WebView ---------- */
  if (root.__tvNavInstalled) return;
  root.__tvNavInstalled = true;

  var doc = root.document;

  var css =
    ':root{color-scheme:dark}' +
    // تكبير كلشي شوية باش يتقرا من بعيد (الموقع كيستعمل rem)
    'html{font-size:120%!important}' +
    // نافذة "حمّل تطبيق Fotgol" وروابط Google Play ما كتنفع فـ التلفزة
    'aside[role="dialog"][aria-labelledby="app-popup-title"],a[href*="play.google.com"]{display:none!important}' +
    '*:focus{outline:4px solid #facc15!important;outline-offset:3px!important;' +
    'box-shadow:0 0 0 8px rgba(250,204,21,.25)!important;border-radius:6px}' +
    '::-webkit-scrollbar{display:none}';
  try {
    var sheet = new root.CSSStyleSheet();
    sheet.replaceSync(css);
    doc.adoptedStyleSheets = doc.adoptedStyleSheets.concat([sheet]);
  } catch (err) {
    var style = doc.createElement('style');
    style.textContent = css;
    (doc.head || doc.documentElement).appendChild(style);
  }

  var lastPos = null; // آخر موضع تركيز (إحداثيات الصفحة)، باش نرجعو ليه إلا تعاود رسم العنصر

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

  // near = true: غير العناصر القريبة من الشاشة (الصفحة فيها 600+ رابط، وباش التلفزة ما تتقلش)
  function collect(cur, near) {
    var vh = root.innerHeight;
    var nodes = doc.querySelectorAll(SELECTOR);
    var items = [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (cur && (el === cur || el.contains(cur))) continue;
      if (el.disabled) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 6 || r.height < 6) continue;
      if (near && (r.bottom < -vh || r.top > vh * 2)) continue;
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
    if (r.top < TOP_GAP || r.bottom > root.innerHeight - BOTTOM_GAP || r.left < 0 || r.right > root.innerWidth) {
      el.scrollIntoView({ block: 'center', inline: 'nearest' });
      r = el.getBoundingClientRect();
    }
    lastPos = { x: r.left + r.width / 2 + root.scrollX, y: r.top + r.height / 2 + root.scrollY };
  }

  function inViewport(r) {
    return r.top >= TOP_GAP - 10 && r.bottom <= root.innerHeight - BOTTOM_GAP + 10;
  }

  // أول عنصر فـ المحتوى الرئيسي (main) باش ما نبدأوش من الـ header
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

  // إلا تعاود رسم العنصر (Next.js) كنرجعو للعنصر الأقرب لآخر موضع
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
    if (dir === 'down') root.scrollBy(0, root.innerHeight * 0.6);
    else if (dir === 'up') root.scrollBy(0, -root.innerHeight * 0.6);
  }

  // قفزة كبيرة: كنسكرولو وكنركزو على العنصر الأقرب لوسط الشاشة
  function jump(sign) {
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

  // تركيز أولي بعد ما يتحمل الموقع (كيتحمل بـ JS فـ مراحل)
  [600, 1800, 3500].forEach(function (ms) {
    root.setTimeout(function () {
      if (!hasFocus()) focusFirst();
    }, ms);
  });

  root.__tvNav = { focusFirst: focusFirst, move: move };
})(typeof window !== 'undefined' ? window : this);
