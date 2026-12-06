(function () {
  var $ = function (s) { return document.querySelector(s); };
  var SW = { W1: ['#fff', '#d11d28'], W3: ['#fff', '#d11d28'], YKt: ['#ffdd00', '#111'], YRt: ['#ffdd00', '#d11d28'], YK: ['#ffdd00', '#111'], Y: ['#ffdd00', '#d11d28'] };
  var LET = { old: 'o', empty: 'e', 'new': 'n' }, UNLET = { o: 'old', e: 'empty', n: 'new' };
  var D, state = { view: 'wide', color: 'YKt', slots: null, preset: 'p1' };

  fetch('data.json?v=3').then(function (r) { return r.json(); }).then(function (d) { D = d; init(); });

  function V(id) { return D.views.filter(function (v) { return v.id === (id || state.view); })[0]; }
  function P(id) { return D.presets.filter(function (p) { return p.id === id; })[0]; }

  // какой слой показать для места при состоянии st
  function layerFor(v, sid, st, color) {
    var L = v.slots[sid]; if (!L) return null;
    if (st === 'new') return L['new_' + color] || null;
    if (st === 'old') return L.old || null;      // нет слоя = старый баннер уже на фото
    if (st === 'empty') return L.empty || null;  // нет слоя = на фото и так голая стена
    return null;
  }
  function pct(x, W) { return (x / W * 100) + '%'; }

  function buildStage(el, viewId, color, slots) {
    var v = V(viewId);
    el.innerHTML = '';
    el.parentNode.style.setProperty('--ar', v.W + ' / ' + v.H);
    var b = document.createElement('img'); b.className = 'base'; b.src = v.base; b.alt = v.label; el.appendChild(b);
    D.slots.forEach(function (s) {
      var L = layerFor(v, s.id, slots[s.id], color); if (!L) return;
      var im = document.createElement('img'); im.src = L.src; im.alt = '';
      im.style.left = pct(L.x, v.W); im.style.top = pct(L.y, v.H); im.style.width = pct(L.w, v.W); im.style.height = pct(L.h, v.H);
      el.appendChild(im);
    });
    var o = document.createElement('img'); o.src = v.occ.src; o.alt = '';
    o.style.left = pct(v.occ.x, v.W); o.style.top = pct(v.occ.y, v.H); o.style.width = pct(v.occ.w, v.W); o.style.height = pct(v.occ.h, v.H);
    el.appendChild(o);
  }

  function btns(box, items, cur, onpick) {
    box.innerHTML = '';
    items.forEach(function (it) {
      var b = document.createElement('button'); b.innerHTML = it.html || it.label;
      if (it.id === cur) b.className = 'on'; if (it.disabled) b.disabled = true;
      b.onclick = function () { onpick(it.id); }; box.appendChild(b);
    });
  }
  function colorItems() { return D.colors.map(function (c) { var s = SW[c.id]; return { id: c.id, html: '<span class="sw" style="background:' + s[0] + ';box-shadow:inset -7px 0 0 ' + s[1] + '"></span>' + c.label }; }); }
  function viewItems() { return D.views.map(function (v) { return { id: v.id, label: v.label }; }); }

  function matchPreset() {
    var m = D.presets.filter(function (p) { return D.slots.every(function (s) { return p.slots[s.id] === state.slots[s.id]; }); })[0];
    state.preset = m ? m.id : null;
  }

  function render() {
    matchPreset();
    buildStage($('#stage'), state.view, state.color, state.slots);
    var v = V();
    btns($('#c-view'), viewItems(), state.view, function (id) { state.view = id; render(); });
    btns($('#g-view'), viewItems(), state.view, function (id) { state.view = id; render(); });
    btns($('#c-color'), colorItems(), state.color, function (id) { state.color = id; render(); });
    btns($('#g-color'), colorItems(), state.color, function (id) { state.color = id; render(); });
    btns($('#c-preset'), D.presets.map(function (p) { return { id: p.id, label: (p.rank ? p.rank + '. ' : '') + p.title }; }), state.preset,
      function (id) { state.slots = JSON.parse(JSON.stringify(P(id).slots)); render(); });
    var box = $('#c-slots'); box.innerHTML = '';
    D.slots.forEach(function (s) {
      var r = document.createElement('div'); r.className = 'row';
      var lab = document.createElement('div'); lab.className = 'lab'; lab.textContent = s.label + ' (' + s.size + ')'; r.appendChild(lab);
      var o = document.createElement('div'); o.className = 'opts'; r.appendChild(o);
      var here = !!v.slots[s.id];
      var items = s.canNew ? [{ id: 'old', label: 'Старый' }, { id: 'new', label: 'Новый' }, { id: 'empty', label: 'Снять' }]
                           : [{ id: 'old', label: 'Оставить' }, { id: 'empty', label: 'Снять' }];
      items.forEach(function (it) { it.disabled = !here; });
      btns(o, items, state.slots[s.id], function (id) { state.slots[s.id] = id; render(); });
      if (!here) { var n = document.createElement('span'); n.className = 'mut'; n.textContent = 'в этом ракурсе не видно'; o.appendChild(n); }
      box.appendChild(r);
    });
    var nNew = 0, nOff = 0;
    D.slots.forEach(function (s) { if (state.slots[s.id] === 'new') nNew++; if (state.slots[s.id] === 'empty') nOff++; });
    $('#summary').innerHTML = 'Новых баннеров: <b>' + nNew + '</b> · снять старых: <b>' + nOff + '</b> · цвет: <b>' +
      D.colors.filter(function (c) { return c.id === state.color; })[0].label + '</b>';
    $('#viewnote').textContent = v.note;
    renderCards();
    writeHash();
  }

  function renderCards() {
    var box = $('#cards'); box.innerHTML = '';
    D.presets.forEach(function (p) {
      var c = document.createElement('div'); c.className = 'card';
      c.innerHTML = '<div class="stagewrap"><div class="stage"></div></div><div class="t"><b>' +
        (p.rank ? '<span class="badge">' + p.rank + '</span>' : '<span class="badge g">сейчас</span>') + p.title + '</b><span class="mut">' + p.text + '</span></div>';
      buildStage(c.querySelector('.stage'), state.view, state.color, p.slots);
      c.onclick = function () { state.slots = JSON.parse(JSON.stringify(p.slots)); render(); location.hash = ''; document.getElementById('builder').scrollIntoView({ behavior: 'smooth' }); setTimeout(writeHash, 50); };
      box.appendChild(c);
    });
  }

  function writeHash() {
    var s = D.slots.map(function (x) { return LET[state.slots[x.id]]; }).join('');
    try { history.replaceState(null, '', '#v=' + state.view + '&c=' + state.color + '&s=' + s); } catch (e) {}
  }
  function readHash() {
    var h = decodeURIComponent(location.hash.slice(1)); if (h.indexOf('v=') < 0) return;
    var q = {}; h.split('&').forEach(function (kv) { var p = kv.split('='); q[p[0]] = p[1]; });
    if (q.v && V(q.v)) state.view = q.v;
    if (q.c && SW[q.c]) state.color = q.c;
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
    D.slots.forEach(function (s) { var L = layerFor(v, s.id, state.slots[s.id], state.color); if (L) list.push(L); });
    list.push(v.occ);
    var i = 0;
    (function next() {
      if (i >= list.length) {
        cv.toBlob(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'banner_' + state.view + '_' + state.color + '.jpg'; document.body.appendChild(a); a.click(); a.remove(); }, 'image/jpeg', 0.9);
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
  var secs = ['variants', 'builder', 'colors', 'photos'];
  window.addEventListener('scroll', function () {
    var cur = secs[0];
    secs.forEach(function (s) { var el = document.getElementById(s); if (el && el.getBoundingClientRect().top < 120) cur = s; });
    document.querySelectorAll('nav a').forEach(function (a) { a.classList.toggle('on', a.dataset.s === cur); });
  }, { passive: true });
  document.querySelectorAll('nav a').forEach(function (a) {
    a.onclick = function (e) { e.preventDefault(); document.getElementById(a.dataset.s).scrollIntoView({ behavior: 'smooth' }); };
  });

  function staticParts() {
    var cl = $('#colorlist'); cl.innerHTML = '';
    D.colors.forEach(function (c) {
      var d = document.createElement('div'); d.className = 'colorblock';
      d.innerHTML = '<h3>' + c.label + '</h3><div class="gal">' +
        '<figure><img loading="lazy" src="img/design_' + c.id + '_10,55x2,46.jpg" alt="' + c.label + ', большой"><figcaption>Большой, 10,55 x 2,46 м</figcaption></figure>' +
        '<figure><img loading="lazy" src="img/design_' + c.id + '_svet_4,40x2,55.jpg" alt="' + c.label + ', малый"><figcaption>Малый на место «Свет», 4,40 x 2,55 м</figcaption></figure>' +
        '<figure><img loading="lazy" src="img/design_' + c.id + '_santeh_4,40x2,55.jpg" alt="' + c.label + ', малый справа"><figcaption>Малый на место «Сантехники», 4,40 x 2,55 м</figcaption></figure></div>';
      cl.appendChild(d);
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
    state.slots = JSON.parse(JSON.stringify(P('p1').slots));
    readHash();
    staticParts();
    render();
    // прогрев всех слоёв, чтобы переключение было мгновенным
    D.views.forEach(function (v) { new Image().src = v.base; Object.keys(v.slots).forEach(function (k) { Object.keys(v.slots[k]).forEach(function (n) { new Image().src = v.slots[k][n].src; }); }); });
  }
})();
