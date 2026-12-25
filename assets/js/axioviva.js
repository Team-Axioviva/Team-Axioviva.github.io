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
      var kids = el.querySelectorAll('.stat, .feature, .person, .thanks-row');
      Array.prototype.forEach.call(kids, function (kid, i) {
        kid.style.setProperty('--d', (i * 140) + 'ms');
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
     Mission type-out: three cursors write the section at once.
     Each stream lays its copy out as single characters (the line breaks are
     fixed from the first frame, so nothing reflows while it types), reveals
     them one at a time under a blinking caret, and — when it finishes — lets
     its own caret drop out and its copy fall back to plain text, on its own
     clock, so the three cursors disappear one at a time.
     --------------------------------------------------------------------- */
  function typing() {
    var targets = document.querySelectorAll('[data-type]');
    if (!targets.length) return;

    /* Per stream (title, lead, statement): ms per character, and the lag
       before that stream starts typing once it is on screen. */
    var RATE = [64, 15, 12.5];
    var LAG = [0, 60, 130];
    /* How long each caret rests at its end position before it fades. The
       streams finish at different moments and the rests differ too, so the
       three cursors leave one by one instead of blinking out together. */
    var REST = [660, 560, 480];
    /* …and never two at once: a caret's fade is pushed back until at least
       this long after the previous caret's fade, however close the two
       streams happened to finish. */
    var FADE_GAP = 560;
    var nextFade = 0;

    var streams = [];
    Array.prototype.forEach.call(targets, function (el, index) {
      streams.push({
        el: el,
        raw: el.textContent,
        text: '',
        chars: [],
        caret: null,
        i: 0,
        rate: RATE[index % RATE.length],
        lag: LAG[index % LAG.length],
        rest: REST[index % REST.length],
        started: false,
        done: false
      });
    });

    if (reduce || !('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(streams, function (s) {
        s.el.classList.add('is-done');
      });
      return;
    }

    /* Line boxes of the untouched copy, as characters per line. Balance can
       distribute a paragraph a character differently once every glyph is its
       own inline box (seen on CJK at phone width), so the split is checked
       against this skeleton and forced onto it when it drifts — the copy must
       not re-wrap when the plain text is put back. */
    function plainLines(el) {
      var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      var node = walker.nextNode();
      var lines = [];
      if (!node) return lines;
      var range = document.createRange();
      var top = null;
      for (var i = 0; i < node.length; i++) {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        var r = range.getBoundingClientRect();
        if (!r.height) continue;
        var t = Math.round(r.top);
        if (top === null || Math.abs(t - top) > 1) { lines.push(0); top = t; }
        lines[lines.length - 1] += 1;
      }
      return lines;
    }

    function armedLines(s) {
      var lines = [];
      var top = null;
      for (var i = 0; i < s.chars.length; i++) {
        var t = Math.round(s.chars[i].getBoundingClientRect().top);
        if (top === null || Math.abs(t - top) > 1) { lines.push(0); top = t; }
        lines[lines.length - 1] += 1;
      }
      return lines;
    }

    function build(s, breaks) {
      s.chars.length = 0;
      var frag = document.createDocumentFragment();
      var line = 0;
      var inLine = 0;
      for (var i = 0; i < s.text.length; i++) {
        var span = document.createElement('span');
        span.className = 'typing-char';
        span.appendChild(document.createTextNode(s.text.charAt(i)));
        frag.appendChild(span);
        s.chars.push(span);
        inLine += 1;
        if (breaks && line < breaks.length - 1 && inLine === breaks[line]) {
          frag.appendChild(document.createElement('br'));
          line += 1;
          inLine = 0;
        }
      }
      s.el.textContent = '';
      s.el.appendChild(frag);
      if (!s.caret) {
        var caret = document.createElement('i');
        caret.className = 'type-caret';
        caret.setAttribute('aria-hidden', 'true');
        s.caret = caret;
      }
      s.el.appendChild(s.caret);
      s.el.classList.add('is-armed');
    }

    function arm(s) {
      s.text = s.raw.replace(/\s+/g, ' ').trim();
      if (!s.text) { s.done = true; return false; }
      if (s.text !== s.raw) s.el.textContent = s.text;
      var skeleton = plainLines(s.el);
      var covered = 0;
      for (var k = 0; k < skeleton.length; k++) covered += skeleton[k];
      build(s, null);
      var drift = armedLines(s);
      /* Only trust the skeleton when it accounts for every character. */
      if (covered === s.text.length && JSON.stringify(drift) !== JSON.stringify(skeleton)) build(s, skeleton);
      return true;
    }

    /* The caret rides the insertion point: the left edge of the next
       character, or the right edge of the last one once the stream ends. */
    function placeCaret(s) {
      if (!s.caret) return;
      var ref = s.chars[Math.min(s.i, s.chars.length - 1)];
      var at = ref.getBoundingClientRect();
      var box = s.el.getBoundingClientRect();
      var x = (s.i >= s.chars.length ? at.right : at.left) - box.left;
      var y = at.top - box.top;
      s.caret.style.transform = 'translate(' + x.toFixed(1) + 'px, ' + y.toFixed(1) + 'px)';
      s.caret.style.height = at.height.toFixed(1) + 'px';
    }

    function restore(s) {
      s.el.textContent = s.raw;
      s.el.classList.remove('is-armed');
      s.el.classList.add('is-done');
      s.caret = null;
      s.chars.length = 0;
    }

    /* Each caret leaves on its own clock: a rest at the stream's end
       position, the .36 s fade, then that stream's copy goes back to plain
       text. Fades are spaced FADE_GAP apart so two cursors never go out
       together. */
    function retire(s) {
      var now = performance.now();
      var at = Math.max(now + s.rest + Math.random() * 90, nextFade + FADE_GAP);
      nextFade = at;
      s.timer = setTimeout(function () {
        if (!s.caret) return;
        s.caret.classList.add('is-out');
        s.timer = setTimeout(function () {
          if (s.caret) restore(s);
        }, 420);
      }, at - now);
    }

    function streamDone(s) {
      s.done = true;
      retire(s);
    }
    function typeNext(s) {
      if (s.i >= s.chars.length) { streamDone(s); return; }
      var ch = s.text.charAt(s.i);
      s.chars[s.i].classList.add('is-on');
      s.i += 1;
      placeCaret(s);
      var wait = s.rate * (0.55 + Math.random() * 0.95);
      if ('。．！？!?.'.indexOf(ch) > -1) wait += 170;
      else if ('，、；：,;:'.indexOf(ch) > -1) wait += 70;
      else if (ch === '\u2014' || ch === '\u2013') wait += 110;
      s.timer = setTimeout(function () { typeNext(s); }, wait);
    }

    function start(s) {
      if (s.started) return;
      s.started = true;
      if (!arm(s)) return;
      placeCaret(s);
      setTimeout(function () { typeNext(s); }, s.lag);
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        for (var i = 0; i < streams.length; i++) {
          if (streams[i].el === entry.target) { start(streams[i]); break; }
        }
        io.unobserve(entry.target);
      });
    }, { threshold: 0.35, rootMargin: '0px 0px -6% 0px' });

    Array.prototype.forEach.call(streams, function (s) { io.observe(s.el); });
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

    // Listen on the hero, not the canvas: the text layer sits above the
    // canvas, so a canvas-bound listener would stop tracking the moment
    // the pointer crossed any hero copy. Moves over children bubble here.
    hero.addEventListener('pointermove', function (e) {
      var rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.on = true;
      if (reduce) draw(0, true);
    });
    hero.addEventListener('pointerleave', function () {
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
     Gallery stage: Thurston's corrugation, looping; clicking toggles it.
     --------------------------------------------------------------------- */
  function galleryVideo() {
    var video = document.getElementById('rtm-video');
    if (!video) return;

    function play() {
      var attempt = video.play();
      if (attempt && typeof attempt.catch === 'function') attempt.catch(function () {});
    }
    // Autoplay only where it is welcome: a wide viewport without reduced motion.
    var wantPlaying = !reduce && window.matchMedia('(min-width: 700px)').matches;

    function flip() {
      wantPlaying = video.paused;
      if (wantPlaying) play(); else video.pause();
    }

    video.addEventListener('click', flip);

    if (wantPlaying) play();

    // The stage sits below the fold: start when it scrolls in, stop when it
    // leaves, and never override a pause the visitor asked for.
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            if (wantPlaying && video.paused) play();
          } else if (!video.paused) {
            video.pause();
          }
        });
      }, { threshold: 0.15 }).observe(video);
    }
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
      empty: 'No stories yet.',
      missing: 'This story could not be loaded.',
      loading: 'Loading story…'
    },
    zh: {
      empty: '暂无报道。',
      missing: '正文加载失败。',
      loading: '正在加载…'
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

  // Auto-fresh: re-read the manifest on a ten-minute timer and when the tab
  // comes back, so a page left open picks up new posts without a reload.
  function newsAutoRefresh(load) {
    var last = Date.now();
    function tick() {
      if (document.visibilityState !== 'visible') return;
      last = Date.now();
      load();
    }
    setInterval(tick, 10 * 60 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && Date.now() - last > 60 * 1000) tick();
    });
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
    var groups = [];
    Array.prototype.forEach.call(host.querySelectorAll('[data-news-section]'), function (section) {
      groups.push({
        el: section,
        category: section.getAttribute('data-news-section'),
        list: section.querySelector('[data-news-list]'),
        count: section.querySelector('[data-news-count]')
      });
    });
    var emptyEl = host.querySelector('[data-news-empty]');
    var articleBody = host.querySelector('[data-article-body]');
    var articleTitle = host.querySelector('[data-article-title]');
    var articleKicker = host.querySelector('[data-article-kicker]');
    var articleMeta = host.querySelector('[data-article-meta]');
    var cache = {};
    var posts = [];
    var current = null;

    function bySlug(slug) {
      for (var i = 0; i < posts.length; i++) if (posts[i].slug === slug) return posts[i];
      return null;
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
            '<img src="' + base + 'assets/images/axioviva-mark-white.png" alt="">' +
          '</div>' +
          '<div class="featured-copy">' +
            '<p class="kicker">' + featuredLabel + ' · ' + newsDate(featured.date, lang) + '</p>' +
            '<h2 class="featured-title">' + mdEscape(featured.title) + '</h2>' +
            '<p class="featured-excerpt">' + mdEscape(featured.excerpt) + '</p>' +
            '<p class="byline">' + mdEscape(featuredAuthor) + '</p>' +
          '</div>' +
        '</a>';
      featuredSlot.querySelector('a').addEventListener('click', function (event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
        event.preventDefault();
        openPost(featured.slug, true);
      });
    }

    function rowsFor(items) {
      var html = '';
      items.forEach(function (post) {
        html += '<li class="index-row" data-post="' + post.slug + '">' +
          '<time class="index-date" datetime="' + post.date + '">' + newsShortDate(post.date, lang) + '</time>' +
          '<div class="index-body">' +
            '<h3 class="index-headline"><a href="?post=' + encodeURIComponent(post.slug) + '">' + mdEscape(post.title) + '</a></h3>' +
            '<p class="index-excerpt">' + mdEscape(post.excerpt) + '</p>' +
          '</div>' +
        '</li>';
      });
      return html;
    }

    // One list per GitHub category. A group with no post yet hides itself, so
    // the page shows only the parts that actually have stories.
    function renderList() {
      var any = false;
      groups.forEach(function (group) {
        var items = posts.filter(function (post) { return post.category === group.category; });
        if (group.count) group.count.textContent = items.length;
        if (group.el) group.el.hidden = items.length === 0;
        if (!group.list) return;
        group.list.innerHTML = rowsFor(items);
        if (items.length) any = true;
        Array.prototype.forEach.call(group.list.querySelectorAll('.index-row'), function (row) {
          row.addEventListener('click', function (event) {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
            event.preventDefault();
            openPost(row.getAttribute('data-post'), true);
          });
        });
      });
      if (emptyEl) emptyEl.hidden = any;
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
      if (articleMeta) articleMeta.textContent = post.author || 'Team Axioviva';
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

    var firstLoad = true;

    function load() {
      fetch(base + 'news/manifest.json?t=' + Math.round(Date.now() / 60000), { cache: 'no-cache' })
        .then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        })
        .then(function (manifest) {
          posts = (manifest.posts || []).filter(function (post) {
            return newsMatch(post, lang);
          }).sort(function (a, b) { return a.date === b.date ? 0 : (a.date < b.date ? 1 : -1); });
          renderFeatured();
          renderList();
          if (firstLoad) {
            var requested = new URLSearchParams(location.search).get('post');
            if (requested) openPost(requested, false);
            firstLoad = false;
          }
        })
        .catch(function () {
          if (!firstLoad || posts.length) return; // keep whatever is on screen
          if (emptyEl) {
            emptyEl.hidden = false;
            emptyEl.textContent = text.empty;
          }
        });
    }

    load();
    newsAutoRefresh(load);
  }

  /* ---------------------------------------------------------------------
     Home news band: the same manifest as the newsroom, split into the two
     GitHub Discussions categories with the distribution above them. The
     section head and the All-news link are static; the body stays hidden
     until the manifest answers.
     --------------------------------------------------------------------- */
  function homeNews() {
    var host = document.querySelector('[data-home-news]');
    if (!host) return;

    var lang = (document.documentElement.lang || 'en').toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
    var base = host.getAttribute('data-base') || '../../';
    var body = host.querySelector('[data-home-news-body]');
    var dist = host.querySelector('[data-home-news-dist]');
    var bar = host.querySelector('[data-home-news-dist-bar]');
    var legend = host.querySelector('[data-home-news-dist-legend]');
    var KNOWN = ['announcements', 'show-and-tell'];
    var LIMIT = 3;
    var groups = [];

    Array.prototype.forEach.call(host.querySelectorAll('[data-home-news-group]'), function (section) {
      groups.push({
        id: section.getAttribute('data-home-news-group'),
        list: section.querySelector('[data-home-news-list]'),
        count: section.querySelector('[data-home-news-count]'),
        empty: section.querySelector('[data-home-news-empty]')
      });
    });

    function labelOf(post) {
      if (lang === 'zh' && post.categoryLabelZh) return post.categoryLabelZh;
      return post.categoryLabel || post.category;
    }

    function rowFor(post) {
      return '<li class="index-row home-news-row">' +
        '<time class="index-date" datetime="' + post.date + '">' + newsShortDate(post.date, lang) + '</time>' +
        '<div class="index-body"><h4 class="index-headline"><a href="news.html?post=' + encodeURIComponent(post.slug) + '">' + mdEscape(post.title) + '</a></h4></div>' +
      '</li>';
    }

    var rendered = false;

    function load() {
      fetch(base + 'news/manifest.json?t=' + Math.round(Date.now() / 60000), { cache: 'no-cache' })
        .then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        })
        .then(function (manifest) {
          var posts = (manifest.posts || []).filter(function (post) { return newsMatch(post, lang); })
            .sort(function (a, b) { return a.date === b.date ? 0 : (a.date < b.date ? 1 : -1); });
          if (!posts.length) throw new Error('empty manifest');

          var counts = {};
          var labels = {};
          posts.forEach(function (post) {
            var id = post.category || 'other';
            counts[id] = (counts[id] || 0) + 1;
            labels[id] = labelOf(post);
          });
          var ids = Object.keys(counts);
          var ordered = KNOWN.filter(function (id) { return counts[id]; })
            .concat(ids.filter(function (id) { return KNOWN.indexOf(id) < 0; }));

          if (dist && bar && legend) {
            var total = posts.length;
            bar.innerHTML = '';
            legend.innerHTML = '';
            bar.setAttribute('aria-label', ordered.map(function (id) {
              return labels[id] + ' ' + counts[id];
            }).join(', '));
            ordered.forEach(function (id, index) {
              var tone = index % 2;
              bar.innerHTML += '<span class="home-news-dist-seg home-news-fill-' + tone + '" style="width:' +
                (counts[id] / total * 100) + '%" title="' + mdEscape(labels[id]) + ' · ' + counts[id] + '"></span>';
              legend.innerHTML += '<span class="home-news-dist-key"><i class="home-news-fill-' + tone + '"></i>' +
                mdEscape(labels[id]) + ' <b>' + counts[id] + '</b></span>';
            });
            dist.hidden = false;
          }

          groups.forEach(function (group) {
            var items = posts.filter(function (post) { return post.category === group.id; });
            if (group.count) group.count.textContent = items.length;
            if (group.list) group.list.innerHTML = items.slice(0, LIMIT).map(rowFor).join('');
            if (group.empty) group.empty.hidden = items.length > 0;
          });
          if (body) body.hidden = false;
          rendered = true;
        })
        .catch(function () {
          if (!rendered && body) body.hidden = true;
        });
    }

    load();
    newsAutoRefresh(load);
  }

  /* --------------------------------------------------------------------- */

  function boot() {
    opening();
    taskbar();
    progress();
    reveal();
    typing();
    counters();
    heroField();
    galleryVideo();
    rowSpotlight();
    newsroom();
    homeNews();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
