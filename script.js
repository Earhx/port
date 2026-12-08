(function () {
  'use strict';

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- мобильное меню ---------- */
  var toggle = document.getElementById('navToggle');
  var menu = document.getElementById('navMenu');
  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      var open = menu.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    menu.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        menu.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------- nav становится плотным после hero ---------- */
  var nav = document.getElementById('nav');
  var hero = document.getElementById('hero');
  if (nav && hero) {
    var navTick = function () {
      nav.toggleAttribute('data-solid', hero.getBoundingClientRect().bottom < 72);
    };
    var navRaf = 0;
    window.addEventListener('scroll', function () {
      if (!navRaf) navRaf = requestAnimationFrame(function () { navTick(); navRaf = 0; });
    }, { passive: true });
    navTick();
  }

  /* ---------- живое поле глифов (canvas) ---------- */
  function glyphPath(kind, x, y, s) {
    var h = s * 0.31;
    if (kind === 'plus') {
      return 'M' + (x - h) + ' ' + y + 'H' + (x + h) + 'M' + x + ' ' + (y - h) + 'V' + (y + h);
    }
    if (kind === 'ring') {
      var r = h * 0.78;
      return 'M' + (x - r) + ' ' + y +
        'a' + r + ' ' + r + ' 0 1 0 ' + (2 * r) + ' 0' +
        'a' + r + ' ' + r + ' 0 1 0 ' + (-2 * r) + ' 0';
    }
    // arrow
    return 'M' + (x - h) + ' ' + (y + h) +
      'L' + (x + h) + ' ' + (y - h) +
      'M' + (x - h * 0.15) + ' ' + (y - h) + 'H' + (x + h) + 'V' + (y + h * 0.15);
  }

  function GlyphField(canvas, opts) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var cell = opts.cell || 14;
    var color = opts.color;
    var spread = opts.spread || [0, 1]; // диапазон плотности по вертикали
    var W = 0, H = 0, dpr = 1;
    var glyphs = []; // {x,y,a0,grain}
    var ptr = { x: 0, y: 0, on: false };
    var ripples = [];
    var raf = 0;
    var visible = true;

    function layout() {
      var r = canvas.getBoundingClientRect();
      W = Math.max(1, r.width);
      H = Math.max(1, r.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      glyphs = [];
      var cols = Math.ceil(W / cell) + 1;
      var rows = Math.ceil(H / cell) + 1;
      var ox = (W - (cols - 1) * cell) / 2;
      var oy = (H - (rows - 1) * cell) / 2;
      for (var j = 0; j < rows; j++) {
        for (var i = 0; i < cols; i++) {
          var x = ox + i * cell;
          var y = oy + j * cell;
          var v = y / H;
          // плотность: пик к центру, растёт по spread
          var t = Math.max(0, 1 - Math.abs(v - (spread[0] + spread[1]) / 2) * 2);
          var a0 = 0.06 + 0.4 * t;
          if (a0 < 0.03) continue;
          glyphs.push({
            x: x, y: y, a0: a0,
            grain: 0.5 + 0.5 * Math.random(),
            rot: 0, scl: 1
          });
        }
      }
    }

    function draw(t) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var R = 150, R2 = R * R;
      for (var q = ripples.length - 1; q >= 0; q--) {
        if (t - ripples[q].t0 > 1900) ripples.splice(q, 1);
      }
      var half = cell / 2;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = Math.max(1.05, cell * 0.105);
      ctx.lineCap = 'square';

      for (var i = 0; i < glyphs.length; i++) {
        var g = glyphs[i];
        var tA = 0, tS = 1, boost = 0;
        if (!reduced) {
          if (ptr.on) {
            var dx = g.x - ptr.x, dy = g.y - ptr.y;
            var d2 = dx * dx + dy * dy;
            if (d2 < R2) {
              var w = 1 - Math.sqrt(d2) / R;
              w = w * w * (3 - 2 * w);
              tA = Math.atan2(dy, dx) * w;
              tS = 1 + 0.75 * w;
              boost = 0.5 * w;
            }
          }
          for (var q2 = 0; q2 < ripples.length; q2++) {
            var rp = ripples[q2];
            var age = t - rp.t0;
            var rdx = g.x - rp.x, rdy = g.y - rp.y;
            var dd = Math.abs(Math.sqrt(rdx * rdx + rdy * rdy) - age * 0.62);
            if (dd < 56) {
              var k = (1 - dd / 56) * (1 - age / 1900);
              tS += 0.9 * k;
              boost += 0.6 * k;
              tA += Math.atan2(rdy, rdx) * k * 0.6;
            }
          }
          g.rot += (tA - g.rot) * 0.12;
          g.scl += (tS - g.scl) * 0.16;
        }
        var shimmer = reduced ? 1 : 0.8 + 0.2 * Math.sin((g.x + g.y * 0.8) * 0.011 - t * 0.0012);
        var a = Math.min(1, g.a0 * g.grain * shimmer + boost);
        if (a < 0.02) continue;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(dpr * g.x, dpr * g.y);
        if (!reduced) ctx.rotate(g.rot), ctx.scale(g.scl, g.scl);
        var p = new Path2D(glyphPath('arrow', 0, 0, cell));
        ctx.stroke(p);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      return !reduced && (ripples.length > 0 || ptr.on || true);
    }

    function loop(t) {
      raf = 0;
      var busy = draw(t);
      if (busy && visible) raf = requestAnimationFrame(loop);
    }
    function start() {
      if (!raf && visible && !reduced) raf = requestAnimationFrame(loop);
    }

    layout();
    draw(performance.now());

    if (typeof ResizeObserver !== 'undefined') {
      var ro = new ResizeObserver(function () { layout(); draw(performance.now()); });
      ro.observe(canvas);
    }
    if (typeof IntersectionObserver !== 'undefined') {
      var io = new IntersectionObserver(function (es) {
        visible = es.some(function (e) { return e.isIntersecting; });
        if (visible) start();
        else if (raf) { cancelAnimationFrame(raf); raf = 0; }
      });
      io.observe(canvas);
    }

    var host = canvas.parentElement || canvas;
    host.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var r = canvas.getBoundingClientRect();
      ptr.x = e.clientX - r.left;
      ptr.y = e.clientY - r.top;
      ptr.on = true;
      start();
    });
    host.addEventListener('pointerleave', function () { ptr.on = false; });
    host.addEventListener('pointerdown', function (e) {
      if (reduced) return;
      if ((e.target.closest && e.target.closest('a,button,input,select,textarea'))) return;
      var r = canvas.getBoundingClientRect();
      ripples.push({ x: e.clientX - r.left, y: e.clientY - r.top, t0: performance.now() });
      if (ripples.length > 4) ripples.shift();
      start();
    });
    setTimeout(function () {
      ripples.push({ x: W / 2, y: H * 0.47, t0: performance.now() });
      start();
    }, 400);
  }

  var heroField = document.getElementById('glyphField');
  if (heroField) {
    GlyphField(heroField, { cell: 14, color: '#FFE2D3', spread: [0.05, 0.75] });
  }
  var bandField = document.getElementById('bandField');
  if (bandField) {
    GlyphField(bandField, { cell: 16, color: 'rgba(255,226,211,0.55)', spread: [0, 1] });
  }

  /* ---------- проекты: раскрытие строк ---------- */
  document.querySelectorAll('.row').forEach(function (row) {
    var btn = row.querySelector('.row__btn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var open = row.toggleAttribute('data-open');
      btn.setAttribute('aria-expanded', String(open));
      row.querySelector('.row__more').style.overflow = open ? 'visible' : '';
      var inner = row.querySelector('.row__inner');
      inner.style.minHeight = open ? inner.scrollHeight + 'px' : '0';
      setTimeout(function () { inner.style.minHeight = open ? 'auto' : '0'; }, 460);
    });
  });

  /* ---------- появление секций при прокрутке ---------- */
  var risers = Array.prototype.slice.call(document.querySelectorAll('.rise'));
  if (reduced || typeof IntersectionObserver === 'undefined') {
    risers.forEach(function (el) { el.classList.remove('pre'); });
  } else {
    var vh = window.innerHeight || 800;
    var below = risers.filter(function (el) { return el.getBoundingClientRect().top > vh; });
    below.forEach(function (el) { el.classList.add('pre'); });
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (x) {
        if (x.isIntersecting) {
          x.target.classList.remove('pre');
          io2.unobserve(x.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    below.forEach(function (el) { io2.observe(el); });
  }
})();
