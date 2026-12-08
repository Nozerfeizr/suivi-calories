/* ui.js — briques d'interface et graphiques.
   Les noms d'aliments viennent d'une base collaborative : ils sont toujours
   insérés avec textContent, jamais via innerHTML.                          */
(function (global) {
  'use strict';

  /* --------------------------------------------------------- Fabrique DOM */
  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) {
        var v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') n.className = v;
        else if (k === 'text') n.textContent = v;
        else if (k === 'style') n.setAttribute('style', v);
        else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'dataset') { for (var d in v) n.dataset[d] = v[d]; }
        else n.setAttribute(k, v === true ? '' : v);
      }
    }
    (children || []).forEach(function (c) {
      if (c == null || c === false) return;
      n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return n;
  }
  function svgEl(tag, attrs) {
    var n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (var k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    return n;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  /* ------------------------------------------------------------ Formats */
  function fmt(v, digits) {
    if (v == null || !isFinite(v)) return '—';
    var d = digits == null ? (Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 1) : digits;
    return v.toFixed(d).replace('.', ',').replace(/,0$/, '');
  }
  function fmtInt(v) {
    if (v == null || !isFinite(v)) return '—';
    return Math.round(v).toLocaleString('fr-FR');
  }
  function fmtSigned(v) { return (v > 0 ? '+' : '') + fmtInt(v); }

  var MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

  function fmtDateLong(isoStr) {
    var d = global.Store.parseISO(isoStr);
    return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  function fmtDateShort(isoStr) {
    var d = global.Store.parseISO(isoStr);
    return d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  function relativeDay(isoStr) {
    var today = global.Store.iso();
    if (isoStr === today) return "Aujourd'hui";
    if (isoStr === global.Store.shiftDate(today, -1)) return 'Hier';
    if (isoStr === global.Store.shiftDate(today, 1)) return 'Demain';
    return null;
  }

  /* --------------------------------------------------------------- Jauge
     Une jauge = un rapport, une limite. Le remplissage prend la couleur de
     sa série ; la piste est la même teinte très atténuée.                 */
  function meter(pct, fillVar, over) {
    var p = Math.max(0, Math.min(100, pct));
    var track = el('div', { class: 'meter-track' });
    var fill = el('div', { class: 'meter-fill' + (p >= 99.5 ? ' full' : '') });
    fill.style.width = p + '%';
    track.appendChild(fill);
    if (over) {
      /* Repère visible de l'objectif quand la valeur le dépasse. */
      var g = el('div', { class: 'meter-goal' });
      g.style.left = Math.max(0, Math.min(100, 100 / over)) + '%';
      track.appendChild(g);
    }
    var wrap = el('div', { class: 'meter' }, [track]);
    wrap.style.setProperty('--fill', fillVar);
    return wrap;
  }

  /**
   * Ligne de liste de jauges : nom, barre, chiffre.
   * @param o {name, value, target, unit, fill, kind:'target'|'limit'|'info',
   *           digits, swatch:bool, note}
   */
  function meterRow(o) {
    var has = o.target != null && o.target > 0;
    var ratio = has ? o.value / o.target : 0;
    var pct = has ? Math.min(100, ratio * 100) : 0;
    var fill = o.fill || 'var(--accent)';
    var noteText = o.note || null, noteClass = 'note';

    if (o.kind === 'limit' && has && ratio > 1) {
      fill = ratio > 1.25 ? 'var(--critical)' : 'var(--warning)';
      noteText = noteText || ('⚠︎ Limite dépassée de ' + fmt(o.value - o.target, o.digits) + ' ' + o.unit);
      noteClass = ratio > 1.25 ? 'note alert' : 'note warn';
    } else if (o.kind === 'target' && has && ratio > 1.8) {
      noteText = noteText || ('Apport élevé : ' + Math.round(ratio * 100) + ' % de la référence');
    }

    /* Au-delà du millier, le séparateur de milliers rend le chiffre lisible. */
    function num(v) { return Math.abs(v) >= 1000 ? fmtInt(v) : fmt(v, o.digits); }
    var figure = o.unavailable
      ? el('span', { class: 'figure', text: 'donnée indisponible' })
      : has
      ? el('span', { class: 'figure' }, [
          el('b', { text: num(o.value) }),
          ' / ' + num(o.target) + ' ' + o.unit
        ])
      : el('span', { class: 'figure' }, [el('b', { text: num(o.value) }), ' ' + o.unit]);

    var nameNode = el('div', { class: 'name' }, [
      o.swatch ? (function () { var s = el('span', { class: 'swatch' }); s.style.background = fill; return s; })() : null,
      document.createTextNode(o.name)
    ]);

    return el('div', { class: 'meter-row' }, [
      nameNode, figure,
      (has && !o.unavailable) ? meter(pct, fill, ratio > 1 ? ratio : null) : el('div'),
      noteText ? el('div', { class: noteClass, text: noteText }) : null
    ]);
  }

  /** Barre segmentée fine : la répartition, les chiffres étant donnés à côté. */
  function segBar(parts) {
    var total = parts.reduce(function (a, b) { return a + Math.max(0, b.value); }, 0);
    /* Rien de consommé : ne rien dessiner plutôt qu'une barre vide, qui se
       lirait comme une donnée. */
    if (total <= 0) return el('div', { style: 'height:6px' });
    var bar = el('div', { class: 'segbar' });
    parts.forEach(function (p) {
      if (p.value <= 0) return;
      var s = el('span');
      s.style.flex = '0 0 ' + (p.value / total * 100) + '%';
      s.style.background = p.fill;
      s.setAttribute('title', p.name);
      bar.appendChild(s);
    });
    return bar;
  }

  function legendItem(label, color, shape) {
    var key = el('span', { class: shape === 'dot' ? 'key-dot' : 'key-line' });
    key.style.background = color;
    return el('span', { class: 'item' }, [key, label]);
  }

  /* ------------------------------------------------- Graphique de poids
     Forme « emphase » : les pesées brutes en gris de fond, la moyenne
     glissante sur 7 jours en couleur — c'est elle qui porte l'information. */

  function niceTicks(min, max, count) {
    var span = max - min;
    if (span <= 0) { min -= 1; max += 1; span = 2; }
    var raw = span / (count || 4);
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var norm = raw / mag;
    var step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
    var start = Math.floor(min / step) * step;
    var out = [];
    for (var v = start; v <= max + step * 0.001; v += step) out.push(Math.round(v * 1000) / 1000);
    return out;
  }

  /**
   * @param host     conteneur
   * @param series   {raw:[{x,date,kg}], avg:[{x,date,kg}]}
   * @param opts     {targetWeight, height}
   */
  function weightChart(host, series, opts) {
    opts = opts || {};
    clear(host);
    var raw = series.raw || [], avg = series.avg || [];
    if (raw.length === 0) {
      host.appendChild(el('div', { class: 'empty-hint', text: 'Aucune pesée enregistrée pour l’instant.' }));
      return;
    }
    if (raw.length === 1) {
      host.appendChild(el('div', { class: 'empty-hint',
        text: 'Une seule pesée enregistrée (' + fmt(raw[0].kg, 1) + ' kg). La courbe apparaîtra à la deuxième.' }));
      return;
    }

    var W = Math.max(260, host.clientWidth || 320);
    var H = opts.height || 190;
    var ml = 38, mr = 14, mt = 14, mb = 24;
    var iw = W - ml - mr, ih = H - mt - mb;

    var xs = raw.map(function (p) { return p.x; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    if (x1 === x0) { x0 -= 1; x1 += 1; }

    var vals = raw.map(function (p) { return p.kg; }).concat(avg.map(function (p) { return p.kg; }));
    if (opts.targetWeight) vals.push(opts.targetWeight);
    var vmin = Math.min.apply(null, vals), vmax = Math.max.apply(null, vals);
    var pad = Math.max(0.4, (vmax - vmin) * 0.18);
    var ticks = niceTicks(vmin - pad, vmax + pad, 4);
    var y0 = ticks[0], y1 = ticks[ticks.length - 1];

    function X(x) { return ml + (x - x0) / (x1 - x0) * iw; }
    function Y(v) { return mt + ih - (v - y0) / (y1 - y0) * ih; }

    var svg = svgEl('svg', { class: 'chart', width: W, height: H, viewBox: '0 0 ' + W + ' ' + H,
                             role: 'img', 'aria-label': 'Évolution du poids' });

    ticks.forEach(function (t) {
      svg.appendChild(svgEl('line', { class: 'gridline', x1: ml, x2: W - mr, y1: Y(t), y2: Y(t) }));
      var lab = svgEl('text', { class: 'tick', x: ml - 7, y: Y(t) + 3.5, 'text-anchor': 'end' });
      lab.textContent = fmt(t, 1);
      svg.appendChild(lab);
    });

    /* Repère du poids visé, lu comme une référence et non comme une série. */
    if (opts.targetWeight && opts.targetWeight >= y0 && opts.targetWeight <= y1) {
      svg.appendChild(svgEl('line', { class: 'axisline', x1: ml, x2: W - mr,
                                      y1: Y(opts.targetWeight), y2: Y(opts.targetWeight) }));
      var tl = svgEl('text', { class: 'tick', x: W - mr, y: Y(opts.targetWeight) - 5, 'text-anchor': 'end' });
      tl.textContent = 'objectif ' + fmt(opts.targetWeight, 1) + ' kg';
      svg.appendChild(tl);
    }

    /* Axe des dates : début, milieu, fin. */
    [0, Math.floor((raw.length - 1) / 2), raw.length - 1].filter(function (v, i, a) { return a.indexOf(v) === i; })
      .forEach(function (i) {
        var p = raw[i];
        var t = svgEl('text', { class: 'tick', x: X(p.x), y: H - 7,
          'text-anchor': i === 0 ? 'start' : (i === raw.length - 1 ? 'end' : 'middle') });
        t.textContent = fmtDateShort(p.date);
        svg.appendChild(t);
      });

    /* Pesées brutes : points discrets, en gris, contexte de la tendance. */
    raw.forEach(function (p) {
      svg.appendChild(svgEl('circle', { cx: X(p.x), cy: Y(p.kg), r: 2.6,
        fill: 'var(--axis)' }));
    });

    if (avg.length > 1) {
      var d = avg.map(function (p, i) { return (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.kg).toFixed(1); }).join(' ');
      svg.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'var(--s1)', 'stroke-width': 2,
                                      'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      var last = avg[avg.length - 1];
      svg.appendChild(svgEl('circle', { cx: X(last.x), cy: Y(last.kg), r: 4.5,
        fill: 'var(--s1)', stroke: 'var(--surface)', 'stroke-width': 2 }));
      /* Une seule étiquette directe : la valeur actuelle. */
      var lb = svgEl('text', { class: 'tick', x: X(last.x) - 8, y: Y(last.kg) - 9, 'text-anchor': 'end',
                               fill: 'var(--ink)', 'font-weight': '650' });
      lb.textContent = fmt(last.kg, 1) + ' kg';
      svg.appendChild(lb);
    }

    var cross = svgEl('line', { class: 'crosshair', y1: mt, y2: mt + ih, x1: -10, x2: -10, opacity: 0 });
    svg.appendChild(cross);
    var hoverDot = svgEl('circle', { r: 4.5, fill: 'var(--s1)', stroke: 'var(--surface)', 'stroke-width': 2, opacity: 0 });
    svg.appendChild(hoverDot);

    host.appendChild(svg);

    var tip = el('div', { class: 'chart-tip' });
    host.appendChild(tip);

    function nearest(px) {
      var best = null, bd = Infinity;
      raw.forEach(function (p) {
        var d = Math.abs(X(p.x) - px);
        if (d < bd) { bd = d; best = p; }
      });
      return best;
    }
    function avgAt(date) {
      for (var i = 0; i < avg.length; i++) if (avg[i].date === date) return avg[i].kg;
      return null;
    }
    function show(ev) {
      var r = svg.getBoundingClientRect();
      var px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left;
      var p = nearest(px);
      if (!p) return;
      cross.setAttribute('x1', X(p.x)); cross.setAttribute('x2', X(p.x)); cross.setAttribute('opacity', 1);
      hoverDot.setAttribute('cx', X(p.x)); hoverDot.setAttribute('cy', Y(p.kg)); hoverDot.setAttribute('opacity', 1);
      clear(tip);
      tip.appendChild(el('div', { class: 'd', text: fmtDateLong(p.date) }));
      var k1 = el('span', { class: 'k' }); k1.style.background = 'var(--axis)';
      tip.appendChild(el('div', { class: 'r' }, [k1, el('span', { class: 'v', text: fmt(p.kg, 1) + ' kg' }),
                                                 el('span', { class: 'n', text: 'pesée' })]));
      var a = avgAt(p.date);
      if (a != null) {
        var k2 = el('span', { class: 'k' }); k2.style.background = 'var(--s1)';
        tip.appendChild(el('div', { class: 'r' }, [k2, el('span', { class: 'v', text: fmt(a, 1) + ' kg' }),
                                                   el('span', { class: 'n', text: 'moy. 7 j' })]));
      }
      tip.style.left = Math.max(60, Math.min(W - 60, X(p.x))) + 'px';
      tip.style.top = Y(p.kg) + 'px';
      tip.classList.add('on');
    }
    function hide() {
      cross.setAttribute('opacity', 0); hoverDot.setAttribute('opacity', 0); tip.classList.remove('on');
    }
    svg.addEventListener('pointermove', show);
    svg.addEventListener('pointerdown', show);
    svg.addEventListener('pointerleave', hide);
    svg.addEventListener('pointercancel', hide);

    host.appendChild(el('div', { class: 'legend' }, [
      legendItem('Moyenne 7 jours', 'var(--s1)', 'line'),
      legendItem('Pesées', 'var(--axis)', 'dot')
    ]));
  }

  /** Tableau de secours : toute valeur d'un graphique reste lisible sans survol. */
  function weightTable(series) {
    var raw = (series.raw || []).slice().reverse();
    var avgBy = {};
    (series.avg || []).forEach(function (p) { avgBy[p.date] = p.kg; });
    var t = el('table', { class: 'table-view' }, [
      el('thead', {}, [el('tr', {}, [
        el('th', { text: 'Date' }), el('th', { text: 'Pesée' }), el('th', { text: 'Moy. 7 j' })
      ])])
    ]);
    var tb = el('tbody');
    raw.slice(0, 60).forEach(function (p) {
      tb.appendChild(el('tr', {}, [
        el('td', { text: fmtDateShort(p.date) }),
        el('td', { text: fmt(p.kg, 1) + ' kg' }),
        el('td', { text: avgBy[p.date] != null ? fmt(avgBy[p.date], 1) + ' kg' : '—' })
      ]));
    });
    t.appendChild(tb);
    return t;
  }

  /* ------------------------------------------------------------- Feuilles */
  var sheetStack = [];

  function openSheet(opts) {
    var backdrop = el('div', { class: 'sheet-backdrop' });
    var body = el('div', { class: 'sheet-body' });
    var head = el('div', { class: 'sheet-head' }, [
      el('h3', { text: opts.title || '' }),
      el('button', { class: 'icon-btn', 'aria-label': 'Fermer', text: '✕', onclick: function () { close(); } })
    ]);
    var sheet = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' }, [
      el('div', { class: 'grabber' }), head, body
    ]);
    var foot = null;
    if (opts.footer) { foot = el('div', { class: 'sheet-foot' }); sheet.appendChild(foot); }

    document.body.appendChild(backdrop);
    document.body.appendChild(sheet);
    requestAnimationFrame(function () { backdrop.classList.add('on'); sheet.classList.add('on'); });

    function close() {
      backdrop.classList.remove('on'); sheet.classList.remove('on');
      setTimeout(function () {
        backdrop.remove(); sheet.remove();
        sheetStack = sheetStack.filter(function (s) { return s.close !== close; });
        if (opts.onClose) opts.onClose();
      }, 260);
    }
    backdrop.addEventListener('click', close);
    var handle = { body: body, footer: foot, head: head, close: close,
                   setTitle: function (t) { head.querySelector('h3').textContent = t; } };
    sheetStack.push(handle);
    if (opts.build) opts.build(handle);
    return handle;
  }

  function closeAllSheets() { sheetStack.slice().forEach(function (s) { s.close(); }); }

  /* --------------------------------------------------------------- Toast */
  var toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) { toastEl = el('div', { class: 'toast' }); document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, 2300);
  }

  function haptic(ms) {
    try {
      if (global.Store && global.Store.state.settings.hapticsOn && navigator.vibrate) navigator.vibrate(ms || 18);
    } catch (e) {}
  }

  global.UI = {
    el: el, svgEl: svgEl, clear: clear,
    fmt: fmt, fmtInt: fmtInt, fmtSigned: fmtSigned,
    fmtDateLong: fmtDateLong, fmtDateShort: fmtDateShort, relativeDay: relativeDay,
    meter: meter, meterRow: meterRow, segBar: segBar, legendItem: legendItem,
    weightChart: weightChart, weightTable: weightTable,
    openSheet: openSheet, closeAllSheets: closeAllSheets,
    toast: toast, haptic: haptic
  };
})(window);
