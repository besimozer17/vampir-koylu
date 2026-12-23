/* Köy sahnesi: tek SVG, dış dosya yok. window.Sahne.ciz(kapsayici, durum) her çağrıda baştan çizer. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var sayac = 0;

  function e(ad, oz, cocuklar) {
    var n = document.createElementNS(NS, ad), k, i;
    if (oz) for (k in oz) if (oz[k] !== null && oz[k] !== undefined) n.setAttribute(k, oz[k]);
    if (cocuklar) for (i = 0; i < cocuklar.length; i++) if (cocuklar[i]) n.appendChild(cocuklar[i]);
    return n;
  }
  function yazi(metin, oz) { var t = e('text', oz); t.textContent = metin; return t; }
  function rasgele(tohum) {
    return function () { tohum = (tohum * 1664525 + 1013904223) >>> 0; return tohum / 4294967296; };
  }

  var TEMA = {
    gece:   { ust: '#060a1c', alt: '#262d63', dag: '#131939', orman: '#0a1024', cim1: '#14283a', cim2: '#0d1b2a', meydan: '#343a52', tas: '#454c68', karart: 0.62, golge: '#070b22' },
    gunduz: { ust: '#4fa9e2', alt: '#d6eef6', dag: '#7f9bb5', orman: '#3f6b4a', cim1: '#7fbf63', cim2: '#4f9a4a', meydan: '#cdbb98', tas: '#b3a07c', karart: 0,    golge: '#000000' },
    oylama: { ust: '#33265c', alt: '#f08f4e', dag: '#4a2f55', orman: '#2a1f3a', cim1: '#5a5a3f', cim2: '#35402f', meydan: '#8c6f5a', tas: '#74594a', karart: 0.34, golge: '#2a1030' },
    lobi:   { ust: '#39477a', alt: '#f5bd90', dag: '#5a5f86', orman: '#33475a', cim1: '#6c9a62', cim2: '#44744a', meydan: '#b9a488', tas: '#a08c72', karart: 0.16, golge: '#1a1840' }
  };
  TEMA.bitti = TEMA.oylama;

  var DUVAR = ['#ead9b5', '#dcc6a2', '#f0e3c8', '#d2bd97', '#e6cfae'];
  var CATI = ['#a8432f', '#7a4a2b', '#5c6b3a', '#8a3550', '#3f5f7a', '#9a6a2a', '#6a4a7a'];

  var STIL =
    '.shn-yildiz{animation:shn-pir 3.2s ease-in-out infinite}' +
    '@keyframes shn-pir{0%,100%{opacity:.25}50%{opacity:1}}' +
    '.shn-yarasa{animation:shn-uc 16s linear infinite}' +
    '@keyframes shn-uc{0%{transform:translate(-60px,0)}50%{transform:translate(430px,-26px)}100%{transform:translate(900px,8px)}}' +
    '.shn-bulut{animation:shn-suz 70s linear infinite}' +
    '@keyframes shn-suz{0%{transform:translateX(-220px)}100%{transform:translateX(900px)}}' +
    '.shn-duman{animation:shn-tut 4s ease-out infinite}' +
    '@keyframes shn-tut{0%{opacity:.55;transform:translate(0,0) scale(.6)}100%{opacity:0;transform:translate(7px,-26px) scale(1.5)}}' +
    '.shn-alev{animation:shn-yan .5s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:50% 100%}' +
    '@keyframes shn-yan{0%{transform:scale(1,1)}100%{transform:scale(.86,1.18)}}' +
    '.shn-halka{animation:shn-nabiz 1.1s ease-in-out infinite}' +
    '@keyframes shn-nabiz{0%,100%{opacity:.45}50%{opacity:1}}' +
    '.shn-can{animation:shn-sal 1.3s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 0}' +
    '@keyframes shn-sal{0%,100%{transform:rotate(-13deg)}50%{transform:rotate(13deg)}}' +
    '.shn-tik{cursor:pointer;outline:none}' +
    '.shn-iz{animation:shn-sil 6s linear forwards}' +
    '@keyframes shn-sil{0%{opacity:.6}100%{opacity:0}}' +
    '.shn-yuru .shn-b1{animation:shn-adim .28s linear infinite alternate}' +
    '.shn-yuru .shn-b2{animation:shn-adim .28s linear infinite alternate-reverse}' +
    '@keyframes shn-adim{0%{transform:translateY(0)}100%{transform:translateY(-3.5px)}}' +
    '.shn-hayalet{animation:shn-suzul 2.2s ease-in-out infinite alternate}' +
    '@keyframes shn-suzul{0%{transform:translateY(0)}100%{transform:translateY(-6px)}}' +
    '.shn-tik:hover .shn-govde,.shn-tik:focus .shn-govde{filter:brightness(1.18)}' +
    '.shn-tik:focus .shn-tabela{stroke:#fff;stroke-width:2}' +
    '.shn-ad{font:600 14px system-ui,Segoe UI,Roboto,sans-serif}' +
    '@media (prefers-reduced-motion:reduce){.shn-yildiz,.shn-yarasa,.shn-bulut,.shn-duman,.shn-alev,.shn-halka,.shn-can{animation:none}}';

  function gok(svg, t, faz, kim) {
    var r = rasgele(7), i;
    svg.appendChild(e('defs', null, [
      e('linearGradient', { id: kim + 'g', x1: 0, y1: 0, x2: 0, y2: 1 }, [e('stop', { offset: 0, 'stop-color': t.ust }), e('stop', { offset: 1, 'stop-color': t.alt })]),
      e('linearGradient', { id: kim + 'c', x1: 0, y1: 0, x2: 0, y2: 1 }, [e('stop', { offset: 0, 'stop-color': t.cim1 }), e('stop', { offset: 1, 'stop-color': t.cim2 })]),
      e('radialGradient', { id: kim + 'p' }, [e('stop', { offset: 0, 'stop-color': '#ffd36b', 'stop-opacity': 0.75 }), e('stop', { offset: 1, 'stop-color': '#ffd36b', 'stop-opacity': 0 })]),
      e('radialGradient', { id: kim + 'a' }, [e('stop', { offset: 0, 'stop-color': '#fff6d8', 'stop-opacity': 0.55 }), e('stop', { offset: 1, 'stop-color': '#fff6d8', 'stop-opacity': 0 })])
    ]));
    svg.appendChild(e('rect', { x: 0, y: 0, width: 800, height: 300, fill: 'url(#' + kim + 'g)' }));
    if (faz === 'gece' || faz === 'oylama' || faz === 'bitti') {
      var adet = faz === 'gece' ? 70 : 18;
      for (i = 0; i < adet; i++) {
        svg.appendChild(e('circle', { cx: (r() * 800).toFixed(1), cy: (r() * (faz === 'gece' ? 215 : 110)).toFixed(1), r: (0.6 + r() * 1.3).toFixed(2), fill: '#fff', 'class': 'shn-yildiz', style: 'animation-delay:' + (r() * 3).toFixed(2) + 's' }));
      }
    }
    if (faz === 'gece') {
      svg.appendChild(e('circle', { cx: 150, cy: 88, r: 78, fill: 'url(#' + kim + 'a)' }));
      svg.appendChild(e('circle', { cx: 150, cy: 88, r: 33, fill: '#f3eed6' }));
      svg.appendChild(e('circle', { cx: 139, cy: 79, r: 6, fill: '#ddd6b8' }));
      svg.appendChild(e('circle', { cx: 160, cy: 97, r: 8, fill: '#ddd6b8' }));
      svg.appendChild(e('circle', { cx: 163, cy: 74, r: 3.5, fill: '#ddd6b8' }));
    } else if (faz === 'gunduz') {
      svg.appendChild(e('circle', { cx: 150, cy: 84, r: 74, fill: 'url(#' + kim + 'a)' }));
      svg.appendChild(e('circle', { cx: 150, cy: 84, r: 30, fill: '#ffe48f' }));
    } else if (faz === 'lobi') {
      svg.appendChild(e('circle', { cx: 300, cy: 226, r: 96, fill: 'url(#' + kim + 'a)' }));
      svg.appendChild(e('circle', { cx: 300, cy: 226, r: 36, fill: '#ffd9a0' }));
    } else {
      svg.appendChild(e('circle', { cx: 300, cy: 222, r: 110, fill: 'url(#' + kim + 'a)' }));
      svg.appendChild(e('circle', { cx: 300, cy: 222, r: 42, fill: '#ffb066' }));
    }
    if (faz === 'gunduz' || faz === 'lobi') {
      [[60, 70, 0], [330, 44, -28], [560, 104, -52]].forEach(function (b) {
        svg.appendChild(e('g', { 'class': 'shn-bulut', style: 'animation-delay:' + b[2] + 's', opacity: 0.88 }, [
          e('ellipse', { cx: b[0], cy: b[1], rx: 44, ry: 15, fill: '#fff' }),
          e('ellipse', { cx: b[0] + 26, cy: b[1] - 11, rx: 27, ry: 15, fill: '#fff' }),
          e('ellipse', { cx: b[0] - 22, cy: b[1] - 7, rx: 21, ry: 12, fill: '#fff' })
        ]));
      });
    }
    /* dağlar ve uzaktaki şato */
    var sato = e('g', { fill: t.orman, transform: 'translate(0,18)' }, [
      e('rect', { x: 606, y: 96, width: 44, height: 40 }),
      e('rect', { x: 598, y: 80, width: 14, height: 56 }),
      e('rect', { x: 644, y: 72, width: 14, height: 64 }),
      e('path', { d: 'M596,80 L605,58 L614,80Z' }),
      e('path', { d: 'M642,72 L651,48 L660,72Z' }),
      e('path', { d: 'M620,96 L628,80 L636,96Z' })
    ]);
    svg.appendChild(sato);
    svg.appendChild(e('path', { d: 'M0,246 L80,158 L160,218 L250,136 L350,228 L440,166 L530,222 L628,128 L720,212 L800,172 L800,300 L0,300Z', fill: t.dag }));
    if (faz !== 'gunduz') {
      svg.appendChild(e('rect', { x: 648, y: 100, width: 5, height: 8, fill: faz === 'gece' ? '#e5484d' : '#ffb35a' }));
      svg.appendChild(e('rect', { x: 603, y: 106, width: 5, height: 8, fill: faz === 'gece' ? '#e5484d' : '#ffb35a' }));
    }
    /* orman şeridi */
    var d = '', x = -10, h;
    while (x < 810) { h = 22 + r() * 26; d += 'M' + x.toFixed(0) + ',262 L' + (x + 11).toFixed(0) + ',' + (262 - h).toFixed(0) + ' L' + (x + 22).toFixed(0) + ',262Z'; x += 13 + r() * 9; }
    svg.appendChild(e('path', { d: d, fill: t.orman }));
    /* zemin ve meydan */
    svg.appendChild(e('path', { d: 'M0,258 Q400,226 800,258 L800,500 L0,500Z', fill: 'url(#' + kim + 'c)' }));
    svg.appendChild(e('ellipse', { cx: 400, cy: 342, rx: 168, ry: 54, fill: t.meydan }));
    for (i = 0; i < 26; i++) {
      var a = r() * 6.283, m = Math.sqrt(r());
      svg.appendChild(e('ellipse', { cx: (400 + Math.cos(a) * 150 * m).toFixed(1), cy: (342 + Math.sin(a) * 46 * m).toFixed(1), rx: 9, ry: 3.4, fill: t.tas, opacity: 0.75 }));
    }
    if (faz === 'gece') {
      [[120, 60, 0], [420, 120, -6], [250, 170, -11]].forEach(function (y) {
        svg.appendChild(e('g', { 'class': 'shn-yarasa', style: 'animation-delay:' + y[2] + 's' }, [
          e('path', { transform: 'translate(' + y[0] + ',' + y[1] + ')', d: 'M0,0 q5,-8 10,-1 q2,-3 4,0 q5,-7 10,1 q-5,-1 -7,4 q-2,-3 -5,0 q-3,-3 -5,0 q-2,-5 -7,-4z', fill: '#05070f' })
        ]));
      });
      svg.appendChild(e('ellipse', { cx: 400, cy: 300, rx: 520, ry: 38, fill: '#cfd8ff', opacity: 0.06 }));
    }
  }

  function can(t, faz) {
    var g = e('g', { transform: 'translate(400,341) scale(0.8)' });
    g.appendChild(e('ellipse', { cx: 0, cy: 2, rx: 34, ry: 9, fill: '#000', opacity: 0.25 }));
    g.appendChild(e('rect', { x: -26, y: -8, width: 52, height: 10, rx: 3, fill: '#8d8a84' }));
    g.appendChild(e('rect', { x: -20, y: -62, width: 5, height: 56, fill: '#5b3d24' }));
    g.appendChild(e('rect', { x: 15, y: -62, width: 5, height: 56, fill: '#5b3d24' }));
    g.appendChild(e('path', { d: 'M-30,-60 L0,-80 L30,-60Z', fill: '#7a3a2a' }));
    var c = e('g', { 'class': (faz === 'gunduz' || faz === 'oylama') ? 'shn-can' : '' }, [
      e('rect', { x: -1, y: -60, width: 2, height: 8, fill: '#2b2b2b' }),
      e('path', { d: 'M-10,-36 Q-10,-54 0,-54 Q10,-54 10,-36 L13,-32 L-13,-32Z', fill: '#d9a531' }),
      e('circle', { cx: 0, cy: -30, r: 3, fill: '#8a6412' })
    ]);
    g.appendChild(c);
    if (t.karart) g.appendChild(e('path', { d: 'M-30,-60 L0,-80 L30,-60 L20,-60 L20,2 L-20,2 L-20,-60Z', fill: t.golge, opacity: t.karart * 0.8 }));
    return g;
  }

  function mesale(x, y) {
    return e('g', { transform: 'translate(' + x + ',' + y + ')' }, [
      e('rect', { x: -1.5, y: -20, width: 3, height: 20, fill: '#4a2f1a' }),
      e('circle', { cx: 0, cy: -24, r: 16, fill: '#ffb347', opacity: 0.18 }),
      e('path', { 'class': 'shn-alev', d: 'M-5,-20 Q-6,-30 0,-36 Q6,-30 5,-20Z', fill: '#ff9a2e' }),
      e('path', { 'class': 'shn-alev', d: 'M-2.5,-20 Q-3,-26 0,-30 Q3,-26 2.5,-20Z', fill: '#ffe08a' })
    ]);
  }

  function ev(o, i, t, faz, kim, durum) {
    var canli = o.canli !== false, bagli = o.bagli !== false;
    var isikli = canli && faz !== 'gunduz';
    var duvar = canli ? DUVAR[i % DUVAR.length] : '#77767c';
    var cati = canli ? CATI[i % CATI.length] : '#3d3d44';
    var g = e('g', { opacity: bagli ? 1 : 0.5 });
    var govde = e('g', { 'class': 'shn-govde' });
    if (o.secili) g.appendChild(e('ellipse', { 'class': 'shn-halka', cx: 0, cy: 0, rx: 48, ry: 13, fill: 'none', stroke: faz === 'gece' ? '#ff4d57' : '#ffd23f', 'stroke-width': 4 }));
    govde.appendChild(e('ellipse', { cx: 2, cy: 1, rx: 40, ry: 8, fill: '#000', opacity: 0.22 }));
    if (canli && (faz === 'gunduz' || faz === 'lobi')) {
      govde.appendChild(e('circle', { 'class': 'shn-duman', cx: 19, cy: -76, r: 5, fill: '#fff' }));
      govde.appendChild(e('circle', { 'class': 'shn-duman', cx: 19, cy: -76, r: 5, fill: '#fff', style: 'animation-delay:2s' }));
    }
    govde.appendChild(e('rect', { x: 14, y: -72, width: 10, height: 22, fill: canli ? '#8c5a44' : '#4a4a50' }));
    govde.appendChild(e('rect', { x: -30, y: -44, width: 60, height: 44, fill: duvar }));
    govde.appendChild(e('rect', { x: -30, y: -6, width: 60, height: 6, fill: '#000', opacity: 0.12 }));
    govde.appendChild(e('path', { d: 'M-38,-42 L0,-76 L38,-42Z', fill: cati }));
    govde.appendChild(e('path', { d: 'M-38,-42 L0,-76 L0,-42Z', fill: '#000', opacity: 0.1 }));
    govde.appendChild(e('rect', { x: -21, y: -24, width: 15, height: 24, rx: 2, fill: canli ? '#6b4326' : '#3a3a3f' }));
    govde.appendChild(e('circle', { cx: -9, cy: -12, r: 1.4, fill: '#d9b46a' }));
    govde.appendChild(e('rect', { x: 5, y: -35, width: 16, height: 16, rx: 1.5, fill: canli ? (faz === 'gunduz' ? '#9cc8dc' : '#3b3524') : '#26262a', stroke: canli ? '#6b4326' : '#333', 'stroke-width': 1.5 }));
    if (t.karart) govde.appendChild(e('path', { d: 'M-38,-42 L0,-76 L14,-63 L14,-72 L24,-72 L24,-54 L38,-42 L30,-42 L30,0 L-30,0 L-30,-42Z', fill: t.golge, opacity: canli ? t.karart : t.karart * 0.6 }));
    if (isikli) {
      govde.appendChild(e('circle', { cx: 13, cy: -27, r: 22, fill: 'url(#' + kim + 'p)' }));
      govde.appendChild(e('rect', { x: 6, y: -34, width: 14, height: 14, fill: '#ffd36b' }));
      govde.appendChild(e('path', { d: 'M13,-34 V-20 M6,-27 H20', stroke: '#6b4326', 'stroke-width': 1.3 }));
    } else if (canli) {
      govde.appendChild(e('path', { d: 'M13,-34 V-20 M6,-27 H20', stroke: '#6b4326', 'stroke-width': 1.3 }));
    } else {
      govde.appendChild(e('path', { d: 'M4,-36 L22,-18 M22,-36 L4,-18 M-23,-20 L-4,-12 M-23,-8 L-4,-16', stroke: '#8a6a45', 'stroke-width': 3, 'stroke-linecap': 'round' }));
      govde.appendChild(e('path', { d: 'M40,0 L40,-20 Q40,-30 49,-30 Q58,-30 58,-20 L58,0Z', fill: '#a9a9ad', stroke: '#6d6d72', 'stroke-width': 1 }));
      govde.appendChild(e('path', { d: 'M49,-24 V-9 M44,-19 H54', stroke: '#55555a', 'stroke-width': 2 }));
      if (t.karart) govde.appendChild(e('path', { d: 'M40,0 L40,-20 Q40,-30 49,-30 Q58,-30 58,-20 L58,0Z', fill: t.golge, opacity: t.karart * 0.5 }));
    }
    if (o.ben) {
      govde.appendChild(e('path', { d: 'M0,-76 V-96', stroke: '#3a2a1a', 'stroke-width': 2 }));
      govde.appendChild(e('path', { d: 'M1,-96 L17,-91 L1,-86Z', fill: '#f2c14e' }));
    }
    g.appendChild(govde);
    var ad = String(o.ad === undefined || o.ad === null ? '' : o.ad) + (bagli ? '' : ' …');
    var gen = Math.max(54, ad.length * 8.5 + 18);
    g.appendChild(e('rect', { 'class': 'shn-tabela', x: -gen / 2, y: 6, width: gen, height: 23, rx: 7, fill: '#17120e', opacity: 0.9, stroke: o.ben ? '#f2c14e' : '#ffffff', 'stroke-opacity': o.ben ? 1 : 0.22, 'stroke-width': o.ben ? 1.6 : 1 }));
    g.appendChild(yazi(ad, { 'class': 'shn-ad', x: 0, y: 22.5, 'text-anchor': 'middle', fill: canli ? '#f6eeda' : '#9c968a', 'text-decoration': canli ? null : 'line-through' }));
    if (o.isaret) {
      var ig = Math.max(34, String(o.isaret).length * 6.4 + 12);
      g.appendChild(e('rect', { x: -ig / 2, y: -113, width: ig, height: 16, rx: 8, fill: '#7a1220' }));
      g.appendChild(yazi(String(o.isaret), { x: 0, y: -101.5, 'text-anchor': 'middle', fill: '#ffd9dc', style: 'font:700 10.5px system-ui,Segoe UI,sans-serif' }));
    }
    if (o.oy > 0) {
      g.appendChild(e('circle', { cx: -34, cy: -62, r: 13, fill: '#c0392b', stroke: '#fff', 'stroke-width': 2 }));
      g.appendChild(yazi(String(o.oy), { x: -34, y: -57, 'text-anchor': 'middle', fill: '#fff', style: 'font:700 14px system-ui,Segoe UI,sans-serif' }));
    }
    if (durum.tiklanabilir && canli && typeof durum.tikla === 'function') {
      g.setAttribute('class', 'shn-tik');
      g.setAttribute('role', 'button');
      g.setAttribute('tabindex', '0');
      g.setAttribute('aria-label', ad);
      g.appendChild(e('rect', { x: -44, y: -98, width: 88, height: 130, fill: '#000', 'fill-opacity': 0 }));
      g.addEventListener('click', function () { durum.__sec(o.id); });
      g.addEventListener('keydown', function (olay) {
        if (olay.key === 'Enter' || olay.key === ' ') { olay.preventDefault(); durum.__sec(o.id); }
      });
    }
    return g;
  }

  /* ---------- karakterler: yürüme, kapıdan girme, konum eşleme ---------- */
  var DEPO = typeof WeakMap === 'function' ? new WeakMap() : null;
  var TUS = { sol: false, sag: false, yukari: false, asagi: false };
  var TUSAD = { ArrowLeft: 'sol', ArrowRight: 'sag', ArrowUp: 'yukari', ArrowDown: 'asagi', a: 'sol', d: 'sag', w: 'yukari', s: 'asagi', A: 'sol', D: 'sag', W: 'yukari', S: 'asagi' };
  var AKTIF = null, tusKuruldu = false;

  function sinir(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function olcekY(y) { return sinir(0.76 + 0.36 * (y - 256) / 184, 0.7, 1.25); }
  function kapi(ev) { return { x: ev.x - 13.5 * ev.olcek, y: ev.y + 6 * ev.olcek }; }
  function simdi() { return (window.performance && performance.now) ? performance.now() : Date.now(); }

  function tusKur() {
    if (tusKuruldu) return;
    tusKuruldu = true;
    function yazimda(h) { var n = h && h.tagName; return n === 'INPUT' || n === 'TEXTAREA' || n === 'SELECT' || !!(h && h.isContentEditable); }
    window.addEventListener('keydown', function (o) {
      var t = TUSAD[o.key];
      if (!t || !AKTIF || yazimda(o.target) || o.ctrlKey || o.altKey || o.metaKey) return;
      TUS[t] = true;
      if (o.key.indexOf('Arrow') === 0) o.preventDefault();
    });
    window.addEventListener('keyup', function (o) { var t = TUSAD[o.key]; if (t) TUS[t] = false; });
    window.addEventListener('blur', function () { TUS.sol = TUS.sag = TUS.yukari = TUS.asagi = false; });
  }

  function kisi(o, i, faz, hayalet, kim) {
    if (hayalet) {
      return e('g', { 'class': 'shn-hayalet' }, [
        e('path', { d: 'M-8,-2 Q-9,-28 0,-30 Q9,-28 8,-2 L4,-6 L0,-2 L-4,-6Z', fill: '#fff', opacity: 0.5 }),
        e('circle', { cx: -2.6, cy: -20, r: 1.3, fill: '#1b1b2a', opacity: 0.7 }),
        e('circle', { cx: 2.8, cy: -20, r: 1.3, fill: '#1b1b2a', opacity: 0.7 })
      ]);
    }
    var g = e('g', null, [
      e('ellipse', { cx: 0, cy: 0, rx: 7.5, ry: 2.4, fill: '#000', opacity: 0.28 }),
      e('rect', { 'class': 'shn-b1', x: -4.6, y: -7, width: 3.7, height: 7, rx: 1, fill: '#3a2a22' }),
      e('rect', { 'class': 'shn-b2', x: 0.9, y: -7, width: 3.7, height: 7, rx: 1, fill: '#3a2a22' }),
      e('path', { d: 'M-7.5,-5 Q-9,-22 0,-24 Q9,-22 7.5,-5Z', fill: CATI[i % CATI.length] }),
      e('path', { d: 'M-7.8,-9 H7.8', stroke: '#000', 'stroke-opacity': 0.25, 'stroke-width': 1.6 }),
      e('circle', { cx: 0, cy: -29, r: 6.5, fill: '#f0c9a0' }),
      e('path', { d: 'M-6.6,-29.5 Q-6.5,-37 0,-36.6 Q6.5,-37 6.6,-29.5 Q1,-33.5 -6.6,-29.5Z', fill: ['#4a3222', '#2a2220', '#7a5230', '#b8873a'][i % 4] }),
      e('circle', { cx: 2.8, cy: -28.5, r: 0.95, fill: '#2a1c14' })
    ]);
    if (o.ben && faz === 'gece') {
      g.appendChild(e('circle', { cx: 10, cy: -13, r: 15, fill: 'url(#' + kim + 'p)' }));
      g.appendChild(e('rect', { x: 8.2, y: -16, width: 3.6, height: 5.5, rx: 1, fill: '#ffd36b', stroke: '#5b3d24', 'stroke-width': 0.8 }));
    }
    return g;
  }

  function elOlustur(K, id) {
    var kayit = K.oy[id];
    if (!kayit || K.els[id]) return;
    var o = kayit.o, hayalet = o.canli === false;
    var ic = kisi(o, kayit.i, K.faz, hayalet, K.kim);
    var dis = e('g', { 'pointer-events': 'none' }, [ic]);
    if (o.ben) dis.appendChild(e('path', { d: 'M-4.5,-47 L4.5,-47 L0,-40Z', fill: '#f2c14e', stroke: '#17120e', 'stroke-width': 0.8 }));
    else if (!hayalet) dis.appendChild(yazi(String(o.ad === undefined || o.ad === null ? '' : o.ad), { x: 0, y: -41, 'text-anchor': 'middle', fill: '#fff', stroke: '#17120e', 'stroke-width': 2.6, 'paint-order': 'stroke', style: 'font:600 9.5px system-ui,Segoe UI,sans-serif' }));
    K.els[id] = { dis: dis, ic: ic };
    K.kat.appendChild(dis);
  }

  function yerles(K, el, y) {
    el.__y = y;
    var c = K.kat.firstChild, hedef = null;
    while (c) { if (c !== el && c.__y > y) { hedef = c; break; } c = c.nextSibling; }
    if (el.parentNode !== K.kat || el.nextSibling !== hedef) K.kat.insertBefore(el, hedef);
  }

  function koy(K, id, x, y, yon, yuruyor, gizli) {
    var el = K.els[id];
    if (!el) return;
    el.dis.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ') scale(' + olcekY(y).toFixed(3) + ')');
    var cevir = yon < 0 ? -1 : 1;
    if (el.yon !== cevir) { el.ic.setAttribute('transform', 'scale(' + cevir + ',1)'); el.yon = cevir; }
    var sinif = yuruyor ? 'shn-yuru' : '';
    if (el.sinif !== sinif) { el.dis.setAttribute('class', sinif); el.sinif = sinif; }
    var op = gizli ? '0' : '1';
    if (el.op !== op) { el.dis.setAttribute('opacity', op); el.op = op; }
    yerles(K, el.dis, y + 0.5);
  }

  function izKoy(K, iz) {
    var yas = simdi() - iz.t, g = K.kat && K.kat.__izG;
    if (!g || yas >= 6000) return;
    var el = e('ellipse', { 'class': 'shn-iz', cx: iz.x.toFixed(1), cy: iz.y.toFixed(1), rx: (3 * iz.o).toFixed(2), ry: (1.6 * iz.o).toFixed(2), fill: K.kat.__izRenk, style: 'animation-delay:-' + Math.round(yas) + 'ms' });
    g.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 6000 - yas);
  }

  function kapiDenet(K, z) {
    var d = K.durum, b = K.ben, id, ev, p, uz, r;
    if (!b.canli || !d.tiklanabilir || typeof d.tikla !== 'function') return;
    var yalniz = b.hedef && b.hedef.gir;
    for (id in K.evler) {
      ev = K.evler[id];
      if (!ev.canli || (yalniz && id !== yalniz)) continue;
      p = kapi(ev);
      uz = Math.sqrt((b.x - p.x) * (b.x - p.x) + (b.y - p.y) * (b.y - p.y));
      r = 11 * ev.olcek + 3;
      if (!yalniz && b.sonGir === id) { if (uz > r * 2.2) b.sonGir = null; continue; }
      if (uz < r) {
        b.icerde = id; b.sonGir = id; b.x = p.x; b.y = p.y + 4; b.hedef = null; b.kilit = z + 450;
        d.tikla(id);
        return;
      }
    }
  }

  function kare(K, z) {
    if (!K.svg || !K.svg.isConnected) { K.raf = 0; if (AKTIF === K) AKTIF = null; return; }
    var dt = Math.min(0.05, Math.max(0, (z - K.son) / 1000));
    K.son = z;
    var d = K.durum, b = K.ben, id, g, dx, dy, m, adim, yur;
    if (b) {
      var vx = 0, vy = 0, hedefli = false;
      yur = false;
      if (d.yuruyebilir && z >= b.kilit) {
        if (AKTIF === K) { vx = (TUS.sag ? 1 : 0) - (TUS.sol ? 1 : 0); vy = (TUS.asagi ? 1 : 0) - (TUS.yukari ? 1 : 0); }
        if (vx || vy) b.hedef = null;
        else if (b.hedef) {
          dx = b.hedef.x - b.x; dy = b.hedef.y - b.y; m = Math.sqrt(dx * dx + dy * dy);
          if (m < 1.5) b.hedef = null; else { vx = dx; vy = dy; hedefli = true; }
        }
        if (vx || vy) {
          m = Math.sqrt(vx * vx + vy * vy);
          adim = 130 * olcekY(b.y) * dt;
          if (hedefli) adim = Math.min(adim, m);
          b.icerde = null;
          b.x = sinir(b.x + vx / m * adim, 16, 784);
          b.y = sinir(b.y + vy / m * adim * (hedefli ? 1 : 0.8), 270, 486);
          if (Math.abs(vx) > 0.01) b.yon = vx < 0 ? -1 : 1;
          yur = true;
          K.izYol = (K.izYol || 0) + adim;
          if (K.izYol > 11 && b.canli && K.kat.__izG && K.izListe) {
            K.izYol = 0; K.izAyak = !K.izAyak;
            var yeniIz = { x: b.x + (K.izAyak ? 2.6 : -2.6), y: b.y + 1, o: olcekY(b.y), t: simdi() };
            K.izListe.push(yeniIz);
            izKoy(K, yeniIz);
          }
          kapiDenet(K, z);
        }
      }
      koy(K, b.id, b.x, b.y, b.yon, yur, !!b.icerde);
      if (b.canli && typeof d.konumBildir === 'function' && z - K.sonBildir > 200) {
        var fark = Math.abs(b.x - K.bx) + Math.abs(b.y - K.by);
        if (fark > 3 || (fark > 0.5 && !yur)) { K.bx = b.x; K.by = b.y; K.sonBildir = z; d.konumBildir(Math.round(b.x), Math.round(b.y)); }
      }
    }
    for (id in K.diger) {
      g = K.diger[id]; yur = false;
      if (!g.sabit) {
        dx = g.tx - g.x; dy = g.ty - g.y; m = Math.sqrt(dx * dx + dy * dy);
        if (m > 1.5) {
          adim = Math.min(m, 150 * dt);
          g.x += dx / m * adim; g.y += dy / m * adim;
          if (Math.abs(dx) > 1) g.yon = dx < 0 ? -1 : 1;
          yur = true;
        }
      }
      koy(K, id, g.x, g.y, g.yon || 1, yur, false);
    }
    K.raf = requestAnimationFrame(function (zz) { kare(K, zz); });
  }

  function konumIsle(K, konumlar) {
    var id, p, g, kayit;
    if (!konumlar) return;
    for (id in konumlar) {
      if (K.ben && id === K.ben.id) continue;
      kayit = K.oy[id]; p = konumlar[id];
      if (!kayit || kayit.o.canli === false || !p || !isFinite(p.x) || !isFinite(p.y)) continue;
      var x = sinir(+p.x, 16, 784), y = sinir(+p.y, 270, 486);
      g = K.diger[id];
      if (!g || g.sabit) g = K.diger[id] = { x: x, y: y, tx: x, ty: y, yon: 1 };
      g.tx = x; g.ty = y;
      if (Math.abs(g.x - x) + Math.abs(g.y - y) > 320) { g.x = x; g.y = y; }
      elOlustur(K, id);
    }
  }

  function kur(kap, svg, kat, durum, faz, evler, kim) {
    if (!DEPO) return;
    var K = DEPO.get(kap);
    if (!K) { K = { ben: null, diger: {}, faz: null, raf: 0, son: 0, sonBildir: 0, bx: -99, by: -99 }; DEPO.set(kap, K); }
    var fazDegisti = K.faz !== faz;
    K.svg = svg; K.kat = kat; K.durum = durum; K.evler = evler; K.kim = kim; K.els = {}; K.oy = {}; K.faz = faz;
    var oyuncular = durum.oyuncular || [], i, o, benO = null, ev, p, g;
    for (i = 0; i < oyuncular.length; i++) { o = oyuncular[i]; K.oy[o.id] = { o: o, i: i }; if (o.ben) benO = o; }
    if (fazDegisti || !K.izListe) K.izListe = [];
    K.izListe = K.izListe.filter(function (iz) { return simdi() - iz.t < 6000; });
    K.izListe.forEach(function (iz) { izKoy(K, iz); });
    if (fazDegisti) K.diger = {};

    if (benO && evler[benO.id]) {
      if (!K.ben || K.ben.id !== benO.id || fazDegisti) {
        p = kapi(evler[benO.id]);
        K.ben = { id: benO.id, x: p.x, y: p.y + 4, yon: 1, icerde: null, hedef: null, sonGir: benO.id, kilit: 0 };
      }
      K.ben.canli = benO.canli !== false;
      elOlustur(K, benO.id);
    } else K.ben = null;

    for (i = 0; i < oyuncular.length; i++) {
      o = oyuncular[i]; ev = evler[o.id];
      if (o.ben || !ev) continue;
      if (o.canli === false) {
        delete K.diger[o.id];
        if (faz !== 'gece') { K.diger[o.id] = { x: ev.x + 66 * ev.olcek, y: ev.y - 6, tx: 0, ty: 0, yon: 1, sabit: true }; elOlustur(K, o.id); }
        continue;
      }
      g = K.diger[o.id];
      if (g && g.sabit) { delete K.diger[o.id]; g = null; }
      if (!g && faz !== 'gece') { p = kapi(ev); K.diger[o.id] = { x: p.x, y: p.y + 4, tx: p.x, ty: p.y + 4, yon: 1 }; }
      if (K.diger[o.id]) elOlustur(K, o.id);
    }
    konumIsle(K, durum.konumlar);

    durum.__sec = function (id) {
      var b = K.ben, hedefEv = evler[id];
      if (durum.yuruyebilir && b && b.canli && hedefEv) {
        var k = kapi(hedefEv);
        b.hedef = { x: k.x, y: k.y, gir: id }; b.icerde = null; b.kilit = 0;
      } else if (typeof durum.tikla === 'function') durum.tikla(id);
    };
    if (durum.yuruyebilir) {
      tusKur();
      AKTIF = K;
      svg.addEventListener('click', function (olay) {
        var h = olay.target;
        while (h && h !== svg) { if (h.getAttribute && h.getAttribute('class') === 'shn-tik') return; h = h.parentNode; }
        var b = K.ben, mt = svg.getScreenCTM();
        if (!b || !mt) return;
        var n = svg.createSVGPoint(); n.x = olay.clientX; n.y = olay.clientY; n = n.matrixTransform(mt.inverse());
        b.hedef = { x: sinir(n.x, 16, 784), y: sinir(n.y, 270, 486) };
      });
    } else if (AKTIF === K) AKTIF = null;

    if (K.ben) koy(K, K.ben.id, K.ben.x, K.ben.y, K.ben.yon, false, !!K.ben.icerde);
    for (var id in K.diger) koy(K, id, K.diger[id].x, K.diger[id].y, K.diger[id].yon || 1, false, false);
    if (!K.raf && window.requestAnimationFrame) { K.son = simdi(); K.raf = requestAnimationFrame(function (zz) { kare(K, zz); }); }
  }

  function konumGuncelle(kap, konumlar) {
    var K = DEPO && DEPO.get(kap);
    if (K && K.svg) konumIsle(K, konumlar);
  }

  function ciz(kap, durum) {
    if (!kap) return;
    durum = durum || {};
    var faz = TEMA[durum.faz] ? durum.faz : 'lobi';
    var t = TEMA[faz];
    var kim = 'shn' + (++sayac);
    var oyuncular = durum.oyuncular || [];
    var n = oyuncular.length, i;
    var svg = e('svg', { viewBox: '0 0 800 500', width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid meet', role: 'img', 'aria-label': 'Köy' });
    svg.style.display = 'block';
    var st = e('style'); st.textContent = STIL; svg.appendChild(st);
    gok(svg, t, faz, kim);

    var benSira = 0;
    for (i = 0; i < n; i++) if (oyuncular[i].ben) benSira = i;
    var katman = [{ y: 341, d: can(t, faz) }];
    var evler = {};
    if (faz === 'oylama' || faz === 'bitti') {
      [[-118, 4], [118, 4], [-70, 34], [70, 34], [-78, -26], [78, -26]].forEach(function (m) {
        katman.push({ y: 342 + m[1], d: mesale(400 + m[0], 342 + m[1]) });
      });
    }
    for (i = 0; i < n; i++) {
      var aci = Math.PI / 2 + (i - benSira) * 2 * Math.PI / Math.max(n, 1);
      var x = 400 + Math.cos(aci) * (n > 8 ? 322 : 305);
      var y = 348 + Math.sin(aci) * 92;
      var olcek = 0.76 + 0.36 * (y - 256) / 184;
      if (n > 9) olcek *= 0.9;
      var d = ev(oyuncular[i], i, t, faz, kim, durum);
      d.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ') scale(' + olcek.toFixed(3) + ')');
      katman.push({ y: y, d: d });
      evler[oyuncular[i].id] = { x: x, y: y, olcek: olcek, canli: oyuncular[i].canli !== false };
    }
    katman.sort(function (a, b) { return a.y - b.y; });
    var kat = e('g');
    for (i = 0; i < katman.length; i++) { katman[i].d.__y = katman[i].y; kat.appendChild(katman[i].d); }
    var izG = e('g', { 'pointer-events': 'none' });
    var izler = durum.izler || [], izRenk = faz === 'gunduz' || faz === 'lobi' ? '#3a2a1a' : '#dfe6ff';
    for (i = 0; i < izler.length; i++) {
      var e1 = evler[izler[i].kimden], e2 = evler[izler[i].kime];
      if (!e1 || !e2 || e1 === e2) continue;
      var p1 = kapi(e1), p2 = kapi(e2), ux = p2.x - p1.x, uy = p2.y - p1.y, um = Math.sqrt(ux * ux + uy * uy);
      if (um < 1) continue;
      var derece = Math.atan2(uy, ux) * 180 / Math.PI, adimNo = 0, yol;
      for (yol = 14; yol < um - 8; yol += 12) {
        var yan = (adimNo++ % 2) ? 3.2 : -3.2;
        var ix = p1.x + ux / um * yol - uy / um * yan, iy = p1.y + 4 + uy / um * yol + ux / um * yan;
        izG.appendChild(e('ellipse', { cx: ix.toFixed(1), cy: iy.toFixed(1), rx: 3.6, ry: 1.9, fill: izRenk, opacity: 0.8, transform: 'rotate(' + derece.toFixed(0) + ' ' + ix.toFixed(1) + ' ' + iy.toFixed(1) + ')' }));
      }
    }
    svg.appendChild(izG);
    svg.appendChild(kat);
    kat.__izG = izG; kat.__izRenk = izRenk;
    durum.__sec = function (id) { if (typeof durum.tikla === 'function') durum.tikla(id); };

    while (kap.firstChild) kap.removeChild(kap.firstChild);
    kap.appendChild(svg);
    kur(kap, svg, kat, durum, faz, evler, kim);
  }

  window.Sahne = { ciz: ciz, konumGuncelle: konumGuncelle };
})();
