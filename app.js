(function () {
  // v2 (07.12.2026): один цвет, все варианты A..F, «Посуда» может быть новой.
  var $ = function (s) { return document.querySelector(s); };
  var LET = { old: 'o', empty: 'e', 'new': 'n' }, UNLET = { o: 'old', e: 'empty', n: 'new' };
  var D, state = { view: 'pano', slots: null };

  fetch('data.json?v=5').then(function (r) { return r.json(); }).then(function (d) { D = d; init(); });

  function V(id) { return D.views.filter(function (v) { return v.id === (id || state.view); })[0]; }
  function P(id) { return D.presets.filter(function (p) { return p.id === id; })[0]; }
  function same(a, b) { return D.slots.every(function (s) { return a[s.id] === b[s.id]; }); }
  function curPreset() { return D.presets.filter(function (p) { return same(p.slots, state.slots); })[0] || null; }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function m2(x) { return x.toFixed(1).replace('.', ','); }

  // слой для места: нет слоя = на фото и так то, что нужно
  function layerFor(v, sid, st) {
    var L = v.slots[sid]; if (!L) return null;
    return L[st] || null;
  }
  function pct(x, W) { return (x / W * 100) + '%'; }

  function buildStage(el, viewId, slots) {
    var v = V(viewId);
    el.innerHTML = '';
    el.parentNode.style.setProperty('--ar', v.W + ' / ' + v.H);
    var b = document.createElement('img'); b.className = 'base'; b.src = v.base; b.alt = v.label; el.appendChild(b);
    D.slots.forEach(function (s) {
      var L = layerFor(v, s.id, slots[s.id]); if (!L) return;
      var im = document.createElement('img'); im.src = L.src; im.alt = '';
      im.style.left = pct(L.x, v.W); im.style.top = pct(L.y, v.H); im.style.width = pct(L.w, v.W); im.style.height = pct(L.h, v.H);
      el.appendChild(im);
    });
    var o = document.createElement('img'); o.src = v.occ.src; o.alt = '';
    o.style.left = pct(v.occ.x, v.W); o.style.top = pct(v.occ.y, v.H); o.style.width = pct(v.occ.w, v.W); o.style.height = pct(v.occ.h, v.H);
    el.appendChild(o);
  }

  // что печатаем / снимаем / оставляем
  function describe(slots, viewId) {
    var pr = [], rem = [], keep = [], hid = [], area = 0, approx = false, v = V(viewId);
    D.slots.forEach(function (s) {
      var st = slots[s.id];
      if (st === 'new') { pr.push(s.newName + ' ' + s.newSize); area += s.area; if (s.id === 'santeh') approx = true; }
      else if (st === 'empty') rem.push(s.old);
      else keep.push(s.old);
      if (st === 'new' && !v.slots[s.id]) hid.push(s.old);
    });
    return {
      n: pr.length,
      print: pr.length ? 'Печатаем ' + pr.length + ': ' + pr.join('; ') + '. Всего ' + (approx ? 'около ' : '') + m2(area) + ' м².' : 'Новых баннеров нет.',
      rem: rem.length ? 'Снимаем: ' + rem.join(', ') + '.' : 'Ничего не снимаем.',
      keep: keep.length ? 'Остаются старые: ' + keep.join(', ') + '.' : 'Старых не остаётся.',
      hid: hid.length ? 'В этом ракурсе не видно места: ' + hid.join(', ') + '.' : ''
    };
  }

  function btns(box, items, cur, onpick) {
    box.innerHTML = '';
    items.forEach(function (it) {
      var b = document.createElement('button'); b.innerHTML = it.html || it.label;
      var cls = []; if (it.id === cur) cls.push('on'); if (it.cls) cls.push(it.cls); b.className = cls.join(' ');
      if (it.disabled) b.disabled = true;
      b.onclick = function () { onpick(it.id); }; box.appendChild(b);
    });
  }
  function viewItems() { return D.views.map(function (v) { return { id: v.id, label: v.label }; }); }
  function setView(id) { state.view = id; render(); }

  function render() {
    var v = V(), cp = curPreset();
    buildStage($('#stage'), state.view, state.slots);
    btns($('#c-view'), viewItems(), state.view, setView);
    btns($('#g-view'), viewItems(), state.view, setView);
    btns($('#c-preset'), D.presets.map(function (p) { return { id: p.id, label: p.key === '0' ? 'Как сейчас' : p.key }; }), cp ? cp.id : null,
      function (id) { state.slots = copy(P(id).slots); render(); });
    var box = $('#c-slots'); box.innerHTML = '';
    D.slots.forEach(function (s) {
      var r = document.createElement('div'); r.className = 'row';
      var lab = document.createElement('div'); lab.className = 'lab'; lab.textContent = s.row + ' (' + s.size + ')'; r.appendChild(lab);
      var o = document.createElement('div'); o.className = 'opts'; r.appendChild(o);
      var items = s.canNew ? [{ id: 'old', label: 'Старый' }, { id: 'new', label: 'Новый жёлтый', cls: 'newb' }, { id: 'empty', label: 'Снять' }]
                           : [{ id: 'old', label: 'Оставить' }, { id: 'empty', label: 'Снять' }];
      btns(o, items, state.slots[s.id], function (id) { state.slots[s.id] = id; render(); });
      if (!v.slots[s.id]) { var n = document.createElement('span'); n.className = 'mut'; n.textContent = ' в этом ракурсе не видно'; o.appendChild(n); }
      box.appendChild(r);
    });
    var d = describe(state.slots, state.view);
    $('#summary').innerHTML = '<div><b>' + (cp ? (cp.key === '0' ? '' : 'Вариант ' + cp.key + '. ') + cp.title : 'Свой вариант') + '</b></div>' +
      '<div>' + d.print + '</div><div>' + d.rem + ' ' + d.keep + '</div>' + (d.hid ? '<div class="warn">' + d.hid + '</div>' : '');
    $('#viewnote').textContent = v.note;
    renderCards(cp);
    writeHash();
  }

  var GROUPS = [{ n: 1, t: 'Один новый баннер' }, { n: 2, t: 'Два новых баннера' }, { n: 3, t: 'Три новых баннера' }, { n: 0, t: 'Для сравнения' }];
  function renderCards(cp) {
    var root = $('#groups'); root.innerHTML = '';
    GROUPS.forEach(function (g) {
      var ps = D.presets.filter(function (p) { return describe(p.slots, state.view).n === g.n; });
      if (!ps.length) return;
      var h = document.createElement('h3'); h.textContent = g.t; root.appendChild(h);
      var box = document.createElement('div'); box.className = 'cards'; root.appendChild(box);
      ps.forEach(function (p) {
        var d = describe(p.slots, state.view);
        var c = document.createElement('div'); c.className = 'card' + (cp && cp.id === p.id ? ' cur' : '');
        c.innerHTML = '<div class="stagewrap"><div class="stage"></div></div><div class="t"><b>' +
          (p.key !== '0' ? '<span class="badge">' + p.key + '</span>' : '') + p.title + '</b>' +
          '<div>' + d.print + '</div><div class="mut">' + d.rem + ' ' + d.keep + '</div>' + (d.hid ? '<div class="mut warn">' + d.hid + '</div>' : '') + '</div>';
        buildStage(c.querySelector('.stage'), state.view, p.slots);
        c.onclick = function () { state.slots = copy(p.slots); render(); document.getElementById('builder').scrollIntoView({ behavior: 'smooth' }); };
        box.appendChild(c);
      });
    });
  }

  function writeHash() {
    var s = D.slots.map(function (x) { return LET[state.slots[x.id]]; }).join('');
    try { history.replaceState(null, '', '#v=' + state.view + '&s=' + s); } catch (e) {}
  }
  function readHash() {
    var h = decodeURIComponent(location.hash.slice(1)); if (h.indexOf('=') < 0) return;
    var q = {}; h.split('&').forEach(function (kv) { var p = kv.split('='); q[p[0]] = p[1]; });
    if (q.v && V(q.v)) state.view = q.v;
    if (q.p && P('p' + q.p)) state.slots = copy(P('p' + q.p).slots);
    if (q.s && q.s.length === D.slots.length) D.slots.forEach(function (x, i) { var st = UNLET[q.s[i]]; if (st) state.slots[x.id] = st; });
  }

  // ---- крупно / закрыть
  var wrap = $('#mainwrap');
  var bigPushed = false;
  function closeBig(fromPop) {
    if (document.fullscreenElement) document.exitFullscreen();
    wrap.classList.remove('fs');
    if (bigPushed && !fromPop) { bigPushed = false; history.back(); } else bigPushed = false;
  }
  $('#big').onclick = function () {
    try { history.pushState({ big: 1 }, ''); bigPushed = true; } catch (e) {}
    if (wrap.requestFullscreen) wrap.requestFullscreen().catch(function () { wrap.classList.add('fs'); });
    else wrap.classList.add('fs');
  };
  window.addEventListener('popstate', function () { if (bigPushed || wrap.classList.contains('fs') || document.fullscreenElement) { bigPushed = false; closeBig(true); } });
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && bigPushed) { bigPushed = false; history.back(); } });
  $('#fsclose').onclick = function (e) { e.stopPropagation(); closeBig(); };
  wrap.addEventListener('click', function () { if (wrap.classList.contains('fs') || document.fullscreenElement) closeBig(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && wrap.classList.contains('fs')) closeBig(); });
  var ty = null;
  wrap.addEventListener('touchstart', function (e) { ty = e.touches[0].clientY; }, { passive: true });
  wrap.addEventListener('touchend', function (e) { if (ty !== null && wrap.classList.contains('fs') && e.changedTouches[0].clientY - ty > 80) closeBig(); ty = null; });

  // ---- скачать картинку
  $('#dl').onclick = function () {
    var v = V(), cv = document.createElement('canvas'); cv.width = v.W; cv.height = v.H; var ctx = cv.getContext('2d');
    var list = [{ src: v.base, x: 0, y: 0, w: v.W, h: v.H }];
    D.slots.forEach(function (s) { var L = layerFor(v, s.id, state.slots[s.id]); if (L) list.push(L); });
    list.push(v.occ);
    var cp = curPreset(), i = 0;
    (function next() {
      if (i >= list.length) {
        cv.toBlob(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'banner_' + (cp ? cp.key : 'svoy') + '_' + state.view + '.jpg'; document.body.appendChild(a); a.click(); a.remove(); }, 'image/jpeg', 0.9);
        return;
      }
      var L = list[i++], im = new Image(); im.onload = function () { ctx.drawImage(im, L.x, L.y, L.w, L.h); next(); }; im.src = L.src;
    })();
  };
  // ---- ссылка на вид
  $('#link').onclick = function () {
    writeHash(); var t = location.href;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { $('#link').textContent = 'Ссылка скопирована'; },
      function () { prompt('Скопируйте ссылку:', t); });
    setTimeout(function () { $('#link').textContent = 'Ссылка на этот вид'; }, 2500);
  };

  // ---- навигация: подсветка раздела
  var secs = ['variants', 'builder', 'sizes', 'photos'];
  window.addEventListener('scroll', function () {
    var cur = secs[0];
    secs.forEach(function (s) { var el = document.getElementById(s); if (el && el.getBoundingClientRect().top < 120) cur = s; });
    document.querySelectorAll('nav a').forEach(function (a) { a.classList.toggle('on', a.dataset.s === cur); });
  }, { passive: true });
  document.querySelectorAll('nav a').forEach(function (a) {
    a.onclick = function (e) { e.preventDefault(); document.getElementById(a.dataset.s).scrollIntoView({ behavior: 'smooth' }); };
  });

  function staticParts() {
    var fl = $('#flatlist'); fl.innerHTML = '';
    D.flats.forEach(function (f) {
      var e = document.createElement('figure');
      e.innerHTML = '<img loading="lazy" src="' + f.src + '" alt="' + f.cap + '"><figcaption>' + f.cap + '</figcaption>';
      fl.appendChild(e);
    });
    var pl = $('#photolist'); pl.innerHTML = '';
    D.views.forEach(function (v) {
      var f = document.createElement('figure');
      f.innerHTML = '<img loading="lazy" src="' + v.base + '" alt="' + v.label + '"><figcaption><b>' + v.label + '.</b> ' + v.note + '</figcaption>';
      pl.appendChild(f);
    });
    $('#upd').textContent = D.updated || '';
  }

  function init() {
    state.slots = copy(P('pA').slots);
    readHash();
    staticParts();
    render();
    // прогрев всех слоёв, чтобы переключение было мгновенным
    D.views.forEach(function (v) { new Image().src = v.base; Object.keys(v.slots).forEach(function (k) { Object.keys(v.slots[k]).forEach(function (n) { new Image().src = v.slots[k][n].src; }); }); });
  }
})();
