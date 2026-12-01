/* ===========================================================================
   Team Axioviva — one classic script for all three pages.
   Every feature guards on its own element, so the same file serves the home
   page, the links directory and the news page. No modules, no dependencies.
   =========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduce = reduceQuery.matches;

  reduceQuery.addEventListener('change', function (e) { reduce = e.matches; });

  function frame(fn) {
    return window.requestAnimationFrame(fn);
  }

  /* ---------------------------------------------------------------------
     Opening: let the masks rise once the first frame is painted.
     --------------------------------------------------------------------- */
  function opening() {
    if (reduce) { root.classList.add('is-ready'); return; }
    frame(function () {
      frame(function () { root.classList.add('is-ready'); });
    });
  }

  /* ---------------------------------------------------------------------
     Taskbar: settle into a solid bar after the first scroll.
     --------------------------------------------------------------------- */
  function taskbar() {
    var bar = document.querySelector('[data-taskbar]');
    if (!bar) return;
    var ticking = false;
    function update() {
      ticking = false;
      bar.classList.toggle('is-scrolled', window.scrollY > 8);
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; frame(update); }
    }, { passive: true });
    update();
  }

  /* ---------------------------------------------------------------------
     Reading progress hairline.
     --------------------------------------------------------------------- */
  function progress() {
    var bar = document.querySelector('.progress i');
    if (!bar) return;
    var ticking = false;
    function update() {
      ticking = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; frame(update); }
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ---------------------------------------------------------------------
     Reveal: one observer, children of a group staggered by --d.
     --------------------------------------------------------------------- */
  function reveal() {
    var targets = document.querySelectorAll('[data-reveal]');
    if (!targets.length) return;

    Array.prototype.forEach.call(targets, function (el) {
      var kids = el.querySelectorAll('.stat, .feature, .news-list > li');
      Array.prototype.forEach.call(kids, function (kid, i) {
        kid.style.setProperty('--d', (i * 90) + 'ms');
      });
    });

    if (!('IntersectionObserver' in window) || reduce) {
      Array.prototype.forEach.call(targets, function (el) { el.classList.add('is-in'); });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -8% 0px' });

    Array.prototype.forEach.call(targets, function (el) { io.observe(el); });
  }

  /* ---------------------------------------------------------------------
     Stat counters: read the target from the DOM, ease toward it.
     --------------------------------------------------------------------- */
  function counters() {
    var nums = document.querySelectorAll('.stat-num');
    if (!nums.length) return;
    var values = [];
    Array.prototype.forEach.call(nums, function (el) {
      values.push(parseFloat(el.textContent.replace(/[^0-9.]/g, '')) || 0);
      if (!reduce) el.textContent = '0';
    });
    if (reduce) return;

    function play() {
      var start = performance.now();
      var duration = 1400;
      function tick(now) {
        var t = Math.min(1, (now - start) / duration);
        var e = 1 - Math.pow(1 - t, 3);
        Array.prototype.forEach.call(nums, function (el, i) {
          el.textContent = Math.round(values[i] * e).toString();
        });
        if (t < 1) frame(tick);
      }
      frame(tick);
    }

    var stats = document.querySelector('.stats');
    if (!stats) { play(); return; }
    if (!('IntersectionObserver' in window)) { play(); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        play();
        io.disconnect();
      });
    }, { threshold: 0.35 });
    io.observe(stats);
  }

  /* ---------------------------------------------------------------------
     Hero field: a quiet lattice that leans away from the pointer.
     --------------------------------------------------------------------- */
  function heroField() {
    var canvas = document.getElementById('hero-field');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var hero = canvas.parentElement;
    var dots = [];
    var w = 0, h = 0, dpr = 1;
    var pointer = { x: -9999, y: -9999, on: false };
    var start = performance.now();
    var raf = 0;
    var visible = true;

    function build() {
      var rect = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var gap = Math.max(30, Math.min(62, w / 30));
      dots.length = 0;
      for (var y = gap * 0.5; y < h; y += gap) {
        for (var x = gap * 0.5; x < w; x += gap) {
          dots.push({
            hx: x,
            hy: y,
            phase: Math.random() * Math.PI * 2,
            speed: 0.15 + Math.random() * 0.4
          });
        }
      }
      if (reduce) draw(0, true);
    }

    function draw(t, still) {
      ctx.clearRect(0, 0, w, h);
      var radius = Math.min(190, Math.max(120, w * 0.12));
      for (var i = 0; i < dots.length; i++) {
        var d = dots[i];
        var x = d.hx, y = d.hy;
        if (!still) {
          x += Math.cos(t * 0.00022 * d.speed + d.phase) * 3.2;
          y += Math.sin(t * 0.00018 * d.speed + d.phase) * 2.6;
        }
        var alpha = 0.26;
        if (pointer.on) {
          var dx = x - pointer.x;
          var dy = y - pointer.y;
          var dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < radius) {
            var f = 1 - dist / radius;
            f = f * f;
            alpha += f * 0.5;
            var push = f * 16;
            if (dist > 0.001) {
              x += (dx / dist) * push;
              y += (dy / dist) * push;
            }
          }
        }
        ctx.beginPath();
        ctx.arc(x, y, alpha > 0.36 ? 1.7 : 1.25, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(13,13,14,' + alpha.toFixed(3) + ')';
        ctx.fill();
      }
    }

    function loop(now) {
      if (!visible) { raf = 0; return; }
      draw(now - start, false);
      raf = frame(loop);
    }

    function startLoop() {
      if (raf || reduce) return;
      raf = frame(loop);
    }

    function stopLoop() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    canvas.addEventListener('pointermove', function (e) {
      var rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.on = true;
      if (reduce) draw(0, true);
    });
    canvas.addEventListener('pointerleave', function () {
      pointer.on = false;
      if (reduce) draw(0, true);
    });

    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(build, 150);
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          visible = entry.isIntersecting;
          if (visible) startLoop(); else stopLoop();
        });
      }, { threshold: 0 }).observe(hero);
    }

    build();
    startLoop();
  }

  /* ---------------------------------------------------------------------
     Real-time-manim stage: a wireframe solid, drawn live.
     --------------------------------------------------------------------- */
  function rtmStage() {
    var canvas = document.getElementById('rtm-demo');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var stage = canvas.parentElement;
    var w = 0, h = 0, dpr = 1;
    var raf = 0, visible = true;
    var fpsEl = document.getElementById('rtm-fps');
    var frames = 0, lastFps = performance.now();

    var phi = (1 + Math.sqrt(5)) / 2;
    var verts = [
      [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
      [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
      [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]
    ];
    var edges = [];
    (function () {
      var min = Infinity;
      for (var i = 0; i < verts.length; i++) {
        for (var j = i + 1; j < verts.length; j++) {
          var d = Math.hypot(
            verts[i][0] - verts[j][0],
            verts[i][1] - verts[j][1],
            verts[i][2] - verts[j][2]
          );
          if (d < min) min = d;
        }
      }
      for (var a = 0; a < verts.length; a++) {
        for (var b = a + 1; b < verts.length; b++) {
          var dist = Math.hypot(
            verts[a][0] - verts[b][0],
            verts[a][1] - verts[b][1],
            verts[a][2] - verts[b][2]
          );
          if (dist < min * 1.02) edges.push([a, b]);
        }
      }
    })();

    function build() {
      var rect = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduce) draw(0, true);
    }

    function project(v, ax, ay, scale) {
      var x = v[0], y = v[1], z = v[2];
      var cy = Math.cos(ay), sy = Math.sin(ay);
      var x1 = x * cy - z * sy;
      var z1 = x * sy + z * cy;
      var cx = Math.cos(ax), sx = Math.sin(ax);
      var y1 = y * cx - z1 * sx;
      var z2 = y * sx + z1 * cx;
      var persp = 3.4 / (3.4 + z2 * 0.55);
      return {
        x: w / 2 + x1 * scale * persp,
        y: h / 2 + y1 * scale * persp,
        z: z2,
        s: persp
      };
    }

    function draw(t, still) {
      ctx.clearRect(0, 0, w, h);
      var scale = Math.min(w, h) * 0.27;
      var ax = 0.42 + (still ? 0 : t * 0.00022);
      var ay = 0.3 + (still ? 0 : t * 0.00034);

      var pts = verts.map(function (v) { return project(v, ax, ay, scale); });

      // orbit ring, behind the solid
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, scale * 1.85, scale * 0.62, still ? 0.18 : Math.sin(t * 0.0004) * 0.24, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(243,243,244,0.18)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 6]);
      ctx.stroke();
      ctx.restore();

      edges.forEach(function (e) {
        var a = pts[e[0]], b = pts[e[1]];
        var depth = (a.z + b.z) / 2;
        var alpha = 0.85 - Math.min(0.55, Math.max(0, depth * 0.28));
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = 'rgba(243,243,244,' + alpha.toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      pts.forEach(function (p) {
        var alpha = 0.9 - Math.min(0.6, Math.max(0, p.z * 0.3));
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.6 * p.s, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(243,243,244,' + alpha.toFixed(3) + ')';
        ctx.fill();
      });

      // a fine tick on the axis, so the frame looks instrumented
      ctx.strokeStyle = 'rgba(243,243,244,0.22)';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.5 - scale * 1.28);
      ctx.lineTo(w * 0.5, h * 0.5 - scale * 1.34);
      ctx.stroke();
    }

    function loop(now) {
      if (!visible) { raf = 0; return; }
      draw(now - start, false);
      frames++;
      if (now - lastFps > 500) {
        var fps = Math.round((frames * 1000) / (now - lastFps));
        if (fpsEl) fpsEl.textContent = String(Math.min(fps, 60));
        frames = 0;
        lastFps = now;
      }
      raf = frame(loop);
    }

    var start = performance.now();
    function startLoop() {
      if (raf || reduce) return;
      lastFps = performance.now();
      frames = 0;
      raf = frame(loop);
    }
    function stopLoop() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { build(); if (reduce) draw(0, true); }, 150);
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          visible = entry.isIntersecting;
          if (visible) startLoop(); else stopLoop();
        });
      }, { threshold: 0 }).observe(stage);
    }

    build();
    startLoop();
  }

  /* ---------------------------------------------------------------------
     Manteraction stage: a field that answers the pointer.
     --------------------------------------------------------------------- */
  function manteractionStage() {
    var canvas = document.getElementById('manteraction-demo');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var host = canvas.parentElement;
    var w = 0, h = 0, dpr = 1;
    var nodes = [];
    var pointer = { x: -9999, y: -9999, on: false };
    var raf = 0, visible = true, start = performance.now();

    function build() {
      var rect = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var gap = Math.max(22, Math.min(46, w / 22));
      nodes.length = 0;
      for (var y = gap * 0.7; y < h; y += gap) {
        for (var x = gap * 0.7; x < w; x += gap) {
          nodes.push({ hx: x, hy: y, x: x, y: y, vx: 0, vy: 0, phase: Math.random() * Math.PI * 2 });
        }
      }
      if (reduce) draw();
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        var dx = n.x - n.hx;
        var dy = n.y - n.hy;
        var lift = Math.min(1, Math.hypot(dx, dy) / 22);
        ctx.beginPath();
        ctx.arc(n.x, n.y, 1.15 + lift * 0.95, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(13,13,14,' + (0.30 + lift * 0.45).toFixed(3) + ')';
        ctx.fill();
      }
    }

    function step(t, still) {
      var radius = Math.min(150, Math.max(90, w * 0.13));
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        var tx = n.hx, ty = n.hy;
        if (!still) {
          tx += Math.cos(t * 0.0005 + n.phase) * 2.2;
          ty += Math.sin(t * 0.0006 + n.phase) * 2.2;
        }
        if (pointer.on) {
          var dx = n.hx - pointer.x;
          var dy = n.hy - pointer.y;
          var dist = Math.hypot(dx, dy);
          if (dist < radius && dist > 0.001) {
            var f = 1 - dist / radius;
            var push = f * f * 34;
            tx += (dx / dist) * push;
            ty += (dy / dist) * push;
          }
        }
        n.vx = (n.vx + (tx - n.x) * 0.09) * 0.82;
        n.vy = (n.vy + (ty - n.y) * 0.09) * 0.82;
        n.x += n.vx;
        n.y += n.vy;
      }
      draw();
    }

    function loop(now) {
      if (!visible) { raf = 0; return; }
      step(now - start, false);
      raf = frame(loop);
    }

    function startLoop() {
      if (raf || reduce) return;
      raf = frame(loop);
    }
    function stopLoop() {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    canvas.addEventListener('pointermove', function (e) {
      var rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.on = true;
      if (reduce) { step(0, true); }
    });
    canvas.addEventListener('pointerleave', function () {
      pointer.on = false;
      if (reduce) step(0, true);
    });
    canvas.addEventListener('pointerdown', function () {
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        var dx = n.x - pointer.x;
        var dy = n.y - pointer.y;
        var dist = Math.hypot(dx, dy) || 1;
        var push = Math.max(0, 70 - dist) * 0.9;
        n.vx += (dx / dist) * push;
        n.vy += (dy / dist) * push;
      }
    });

    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(build, 150);
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          visible = entry.isIntersecting;
          if (visible) startLoop(); else stopLoop();
        });
      }, { threshold: 0 }).observe(host);
    }

    build();
    startLoop();
  }

  /* ---------------------------------------------------------------------
     Link rows: a soft light that follows the pointer.
     --------------------------------------------------------------------- */
  function rowSpotlight() {
    var rows = document.querySelectorAll('.link-row');
    if (!rows.length) return;
    Array.prototype.forEach.call(rows, function (row) {
      row.addEventListener('pointermove', function (e) {
        var rect = row.getBoundingClientRect();
        row.style.setProperty('--mx', (e.clientX - rect.left) + 'px');
        row.style.setProperty('--my', (e.clientY - rect.top) + 'px');
      });
    });
  }

  /* ---------------------------------------------------------------------
     Markdown: the subset the newsroom files use. Escapes first, then marks
     up, so a story can never inject HTML into the page.
     --------------------------------------------------------------------- */
  function mdEscape(text) {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function mdInline(text) {
    var codes = [];
    var s = mdEscape(text);
    s = s.replace(/`([^`]+)`/g, function (m, code) {
      codes.push(code);
      return '\u0000' + (codes.length - 1) + '\u0000';
    });
    s = s.replace(/!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\s*\)/g, function (m, alt, src, title) {
      return '<img src="' + src + '" alt="' + alt + '"' + (title ? ' title="' + title + '"' : '') + ' loading="lazy">';
    });
    s = s.replace(/\[([^\]]+)\]\(\s*([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\s*\)/g, function (m, label, href, title) {
      var external = /^https?:/i.test(href);
      return '<a href="' + href + '"' + (external ? ' target="_blank" rel="noopener"' : '') +
        (title ? ' title="' + title + '"' : '') + '>' + label + '</a>';
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    s = s.replace(/(^|[\s(])_([^_\n]+)_/g, '$1<em>$2</em>');
    s = s.replace(/\u0000(\d+)\u0000/g, function (m, i) { return '<code>' + codes[+i] + '</code>'; });
    return s;
  }

  function mdSplitRow(line) {
    return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (cell) {
      return cell.trim();
    });
  }

  function mdToHtml(source) {
    var lines = String(source).replace(/\r\n?/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '').split('\n');
    var out = [];
    var i = 0;

    function blank(line) { return !line || !line.trim(); }
    function startsBlock(line) {
      return /^(#{1,4}\s|```|>\s?)/.test(line) ||
        /^\s*([-*+]|\d+\.)\s+/.test(line) ||
        /^\s*([-*_])\1{2,}\s*$/.test(line) ||
        /^\s*\|/.test(line);
    }

    while (i < lines.length) {
      var line = lines[i];

      if (blank(line)) { i++; continue; }

      var fence = line.match(/^```\s*([\w+-]*)\s*$/);
      if (fence) {
        var buf = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) { buf.push(lines[i]); i++; }
        i++;
        out.push('<pre><code' + (fence[1] ? ' class="language-' + fence[1] + '"' : '') + '>' +
          mdEscape(buf.join('\n')) + '</code></pre>');
        continue;
      }

      var heading = line.match(/^(#{1,4})\s+(.*)$/);
      if (heading) {
        var level = heading[1].length;
        out.push('<h' + level + '>' + mdInline(heading[2].trim()) + '</h' + level + '>');
        i++;
        continue;
      }

      if (/^\s*([-*_])\1{2,}\s*$/.test(line)) { out.push('<hr>'); i++; continue; }

      if (/^>\s?/.test(line)) {
        var quote = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          quote.push(lines[i].replace(/^>\s?/, ''));
          i++;
        }
        out.push('<blockquote>' + mdToHtml(quote.join('\n')) + '</blockquote>');
        continue;
      }

      if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1])) {
        var head = mdSplitRow(line);
        var rows = [];
        i += 2;
        while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(mdSplitRow(lines[i])); i++; }
        out.push('<table><thead><tr>' + head.map(function (cell) {
          return '<th>' + mdInline(cell) + '</th>';
        }).join('') + '</tr></thead><tbody>' + rows.map(function (row) {
          return '<tr>' + row.map(function (cell) { return '<td>' + mdInline(cell) + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table>');
        continue;
      }

      var item = line.match(/^\s*([-*+]|\d+\.)\s+/);
      if (item) {
        var ordered = /\d/.test(item[1]);
        var items = [];
        while (i < lines.length) {
          var next = lines[i].match(/^\s*([-*+]|\d+\.)\s+(.*)$/);
          if (!next) {
            if (!blank(lines[i]) && items.length) { items[items.length - 1] += ' ' + lines[i].trim(); i++; continue; }
            break;
          }
          items.push(next[2]);
          i++;
        }
        var tag = ordered ? 'ol' : 'ul';
        out.push('<' + tag + '>' + items.map(function (text) {
          return '<li>' + mdInline(text) + '</li>';
        }).join('') + '</' + tag + '>');
        continue;
      }

      var para = [];
      while (i < lines.length && !blank(lines[i]) && !startsBlock(lines[i])) {
        para.push(lines[i].trim());
        i++;
      }
      out.push('<p>' + mdInline(para.join(' ')) + '</p>');
    }

    return out.join('\n');
  }

  /* ---------------------------------------------------------------------
     Newsroom: news/manifest.json drives the index, the featured slot and the
     reader. Files themselves are plain Markdown in news/<lang>/.
     --------------------------------------------------------------------- */
  var NEWS_TEXT = {
    en: {
      all: 'All',
      count: function (shown, total) { return shown + ' of ' + total + ' entries'; },
      empty: 'No stories yet.',
      missing: 'This story could not be loaded.',
      loading: 'Loading story…',
      featured: 'Featured'
    },
    zh: {
      all: '全部',
      count: function (shown, total) { return shown + ' / ' + total + ' 篇报道'; },
      empty: '暂无报道。',
      missing: '正文加载失败。',
      loading: '正在加载…',
      featured: '精选'
    }
  };

  function newsLang(host) {
    var raw = (host.getAttribute('data-lang') || 'en').toLowerCase();
    return raw.indexOf('zh') === 0 ? 'zh' : 'en';
  }

  function newsDate(iso, lang) {
    var parts = iso.split('-');
    if (lang === 'zh') return parts[0] + '.' + parts[1] + '.' + parts[2];
    var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
      'August', 'September', 'October', 'November', 'December'];
    return months[(+parts[1]) - 1] + ' ' + (+parts[2]) + ', ' + parts[0];
  }

  function newsShortDate(iso, lang) {
    var parts = iso.split('-');
    if (lang === 'zh') return parts[0] + '.' + parts[1] + '.' + parts[2];
    return parts[1] + '.' + parts[2] + '.' + parts[0];
  }

  // Entries tagged "all" (the mirrored GitHub announcements) show in both
  // editions; everything else belongs to one language only.
  function newsMatch(post, lang) {
    var code = (post.lang || 'all').toLowerCase();
    return code === 'all' || code === '' || code.indexOf(lang) === 0;
  }

  function postLabel(post, key, lang) {
    if (lang === 'zh' && post[key + 'Zh']) return post[key + 'Zh'];
    return post[key] || '';
  }

  function newsroom() {
    var host = document.querySelector('[data-newsroom]');
    if (!host) return;

    var lang = newsLang(host);
    var base = host.getAttribute('data-base') || '';
    var text = NEWS_TEXT[lang];
    var indexView = host.querySelector('[data-news-index]');
    var articleView = host.querySelector('[data-article-view]');
    var featuredSlot = host.querySelector('[data-featured]');
    var listEl = host.querySelector('[data-news-list]');
    var filtersEl = host.querySelector('[data-filters]');
    var countEl = host.querySelector('[data-count]');
    var emptyEl = host.querySelector('[data-news-empty]');
    var articleBody = host.querySelector('[data-article-body]');
    var articleTitle = host.querySelector('[data-article-title]');
    var articleKicker = host.querySelector('[data-article-kicker]');
    var articleMeta = host.querySelector('[data-article-meta]');
    var cache = {};
    var posts = [];
    var filter = 'all';
    var current = null;

    function bySlug(slug) {
      for (var i = 0; i < posts.length; i++) if (posts[i].slug === slug) return posts[i];
      return null;
    }

    function renderFilters() {
      if (!filtersEl) return;
      var seen = {};
      var cats = [];
      posts.forEach(function (post) {
        if (seen[post.category]) return;
        seen[post.category] = true;
        cats.push({ id: post.category, label: postLabel(post, 'categoryLabel', lang) });
      });
      var html = '<button class="chip" type="button" data-filter="all" aria-pressed="true">' + text.all + '</button>';
      cats.forEach(function (cat) {
        html += '<button class="chip" type="button" data-filter="' + cat.id + '" aria-pressed="false">' + cat.label + '</button>';
      });
      filtersEl.innerHTML = html;
      Array.prototype.forEach.call(filtersEl.querySelectorAll('[data-filter]'), function (button) {
        button.addEventListener('click', function () {
          filter = button.getAttribute('data-filter');
          Array.prototype.forEach.call(filtersEl.querySelectorAll('[data-filter]'), function (other) {
            other.setAttribute('aria-pressed', other === button ? 'true' : 'false');
          });
          renderList();
        });
      });
    }

    function renderFeatured() {
      if (!featuredSlot) return;
      var featured = null;
      posts.forEach(function (post) { if (!featured && post.featured) featured = post; });
      if (!featured) featured = posts[0];
      if (!featured) { featuredSlot.innerHTML = ''; return; }
      var featuredLabel = postLabel(featured, 'categoryLabel', lang);
      var featuredAuthor = featured.author || 'Team Axioviva';
      featuredSlot.innerHTML =
        '<a class="featured" href="?post=' + encodeURIComponent(featured.slug) + '" data-post="' + featured.slug + '">' +
          '<div class="featured-art" aria-hidden="true">' +
            '<span class="featured-tag">' + text.featured + ' · ' + featuredLabel + '</span>' +
            '<img src="' + base + 'assets/images/axioviva-mark-white.png" alt="">' +
          '</div>' +
          '<div class="featured-copy">' +
            '<p class="kicker">' + featuredLabel + ' · ' + newsDate(featured.date, lang) + '</p>' +
            '<h2 class="featured-title">' + mdEscape(featured.title) + '</h2>' +
            '<p class="featured-excerpt">' + mdEscape(featured.excerpt) + '</p>' +
            '<p class="byline">' + mdEscape(featuredAuthor) + ' · ' + postLabel(featured, 'reading', lang) + '</p>' +
          '</div>' +
        '</a>';
      featuredSlot.querySelector('a').addEventListener('click', function (event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
        event.preventDefault();
        openPost(featured.slug, true);
      });
    }

    function renderList() {
      if (!listEl) return;
      var shown = 0;
      var html = '';
      posts.forEach(function (post) {
        var match = filter === 'all' || post.category === filter;
        if (match) shown++;
        html += '<li class="index-row" data-cat="' + post.category + '" data-post="' + post.slug + '"' +
          (match ? '' : ' hidden') + '>' +
          '<time class="index-date" datetime="' + post.date + '">' + newsShortDate(post.date, lang) + '</time>' +
          '<span class="index-cat">' + postLabel(post, 'categoryLabel', lang) + '</span>' +
          '<div class="index-body">' +
            '<h3 class="index-headline"><a href="?post=' + encodeURIComponent(post.slug) + '">' + mdEscape(post.title) + '</a></h3>' +
            '<p class="index-excerpt">' + mdEscape(post.excerpt) + '</p>' +
          '</div>' +
        '</li>';
      });
      listEl.innerHTML = html;
      if (countEl) countEl.textContent = text.count(shown, posts.length);
      if (emptyEl) emptyEl.hidden = posts.length > 0;

      Array.prototype.forEach.call(listEl.querySelectorAll('.index-row'), function (row) {
        row.addEventListener('click', function (event) {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
          event.preventDefault();
          openPost(row.getAttribute('data-post'), true);
        });
      });
    }

    function showIndex() {
      current = null;
      if (indexView) indexView.hidden = false;
      if (articleView) articleView.hidden = true;
      document.body.classList.remove('is-reading');
      document.title = host.getAttribute('data-title-index') || document.title;
    }

    function openPost(slug, push) {
      var post = bySlug(slug);
      if (!post || !articleView || !articleBody) return;
      current = slug;

      if (indexView) indexView.hidden = true;
      articleView.hidden = false;
      document.body.classList.add('is-reading');
      if (articleKicker) articleKicker.textContent = postLabel(post, 'categoryLabel', lang) + ' · ' + newsDate(post.date, lang);
      if (articleTitle) articleTitle.textContent = post.title;
      if (articleMeta) articleMeta.textContent = (post.author || 'Team Axioviva') + ' · ' + postLabel(post, 'reading', lang);
      var sourceEl = host.querySelector('[data-article-source]');
      var sourceLink = host.querySelector('[data-article-link]');
      if (sourceEl && sourceLink) {
        if (post.url) {
          sourceEl.hidden = false;
          sourceLink.href = post.url;
          sourceLink.textContent = lang === 'zh' ? '在 GitHub 上查看讨论 →' : 'Read the discussion on GitHub →';
        } else {
          sourceEl.hidden = true;
        }
      }
      if (articleBody) articleBody.innerHTML = '<p class="news-loading">' + text.loading + '</p>';
      document.title = post.title + ' — ' + (host.getAttribute('data-title-brand') || 'Team Axioviva');
      window.scrollTo(0, 0);
      if (push) {
        try { history.pushState({ post: slug }, '', '?post=' + encodeURIComponent(slug)); } catch (e) { /* file:// */ }
      }

      function paint(markdown) {
        if (current !== slug) return;
        var html = mdToHtml(markdown);
        var probe = document.createElement('div');
        probe.innerHTML = html;
        var firstHeading = probe.firstElementChild;
        if (firstHeading && firstHeading.tagName === 'H1') probe.removeChild(firstHeading);
        articleBody.innerHTML = probe.innerHTML;
        if (articleTitle) { articleTitle.setAttribute('tabindex', '-1'); articleTitle.focus({ preventScroll: true }); }
      }

      if (cache[post.file]) { paint(cache[post.file]); return; }
      fetch(base + 'news/' + post.file, { cache: 'no-cache' })
        .then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.text();
        })
        .then(function (markdown) { cache[post.file] = markdown; paint(markdown); })
        .catch(function () {
          if (current === slug && articleBody) articleBody.innerHTML = '<p class="news-loading">' + text.missing + '</p>';
        });
    }

    function closePost(push) {
      showIndex();
      if (push) {
        try { history.pushState({}, '', location.pathname); } catch (e) { /* ignore */ }
      }
      window.scrollTo(0, 0);
    }

    Array.prototype.forEach.call(host.querySelectorAll('[data-news-back]'), function (link) {
      link.addEventListener('click', function (event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
        event.preventDefault();
        closePost(true);
      });
    });

    window.addEventListener('popstate', function () {
      var slug = new URLSearchParams(location.search).get('post');
      if (slug) openPost(slug, false); else closePost(false);
    });

    fetch(base + 'news/manifest.json', { cache: 'no-cache' })
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      })
      .then(function (manifest) {
        posts = (manifest.posts || []).filter(function (post) {
          return newsMatch(post, lang);
        }).sort(function (a, b) { return a.date === b.date ? 0 : (a.date < b.date ? 1 : -1); });
        renderFeatured();
        renderFilters();
        renderList();
        var requested = new URLSearchParams(location.search).get('post');
        if (requested) openPost(requested, false);
      })
      .catch(function () {
        if (emptyEl) {
          emptyEl.hidden = false;
          emptyEl.textContent = text.empty;
        }
      });
  }

  function newsTeaser() {
    var list = document.querySelector('[data-news-teaser]');
    if (!list) return;
    var lang = newsLang(list);
    var base = list.getAttribute('data-base') || '';
    fetch(base + 'news/manifest.json', { cache: 'no-cache' })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (manifest) {
        if (!manifest) return;
        var posts = (manifest.posts || []).filter(function (post) {
          return newsMatch(post, lang);
        }).sort(function (a, b) { return a.date === b.date ? 0 : (a.date < b.date ? 1 : -1); }).slice(0, 3);
        if (!posts.length) return;
        list.innerHTML = posts.map(function (post) {
          return '<li><a class="news-row" href="news.html?post=' + encodeURIComponent(post.slug) + '">' +
            '<time class="news-date" datetime="' + post.date + '">' + newsShortDate(post.date, lang) + '</time>' +
            '<span class="news-cat">' + postLabel(post, 'categoryLabel', lang) + '</span>' +
            '<span class="news-title">' + mdEscape(post.title) + '</span>' +
            '<span class="news-arrow" aria-hidden="true">&rarr;</span>' +
          '</a></li>';
        }).join('');
      })
      .catch(function () { /* keep the static rows */ });
  }

  /* --------------------------------------------------------------------- */

  function boot() {
    opening();
    taskbar();
    progress();
    reveal();
    counters();
    heroField();
    rtmStage();
    manteractionStage();
    rowSpotlight();
    newsroom();
    newsTeaser();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
