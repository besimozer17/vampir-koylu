/* Vampir Köylü – ağ katmanı.
   1) Taşıma: PeerJS (WebRTC) ya da BroadcastChannel (?yerel=1). İkisi aynı arayüzü verir:
        hostAc(kod, yeniOda, olay)   olay: acik(), hata(tur), baglandi(bag)
            bag: { gonder(nesne), kapat(), mesaj, kapandi }   (mesaj/kapandi dinleyicilerini oturum atar)
        baglan(kod, olay)            olay: acik(), mesaj(nesne), kapandi(), hata(tur)
        ikisi de { gonder?, kapat } döner. hata türleri: kod-dolu, oda-yok, baglanamadi, sinyal, kutuphane, tarayici
   2) Oturumlar: hostOturumu (yetkili sunucu + kendi oyuncusu) ve istemciOturumu (yeniden bağlanan istemci). */
(function (kok, fabrika) {
  if (typeof module === 'object' && module.exports) module.exports = fabrika(globalThis, require('./motor.js'));
  else kok.Ag = fabrika(kok, kok.Motor);
})(typeof self !== 'undefined' ? self : this, function (kok, Motor) {
  'use strict';

  var ONEK = 'vk-oda-', HARFLER = 'ABCDEFGHJKLMNPQRSTUVWXYZ', KOD_BOYU = 5; // I, O, 0, 1 yok
  var MESAJ_SINIRI = 4000;        // istemciden gelen en uzun mesaj (karakter)
  var PING_MS = 3000, KONUM_MS = 180, KONUM_SINIRI = 10, HOST_SESSIZ_MS = 20000, ISTEMCI_SESSIZ_MS = 12000, ELSIKISMA_MS = 20000;

  function rastgele() { var a = new Uint32Array(1); kok.crypto.getRandomValues(a); return a[0] / 4294967296; }
  function jetonUret() {
    var a = new Uint8Array(24); kok.crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function kodUret() { var s = ''; while (s.length < KOD_BOYU) s += HARFLER[Math.floor(rastgele() * HARFLER.length)]; return s; }
  function kodTemizle(s) {
    return String(s || '').toUpperCase().split('').filter(function (c) { return HARFLER.indexOf(c) >= 0; }).slice(0, KOD_BOYU).join('');
  }
  function kodTam(s) { return s.length === KOD_BOYU; }
  function coz(ham) { try { var m = typeof ham === 'string' ? JSON.parse(ham) : null; return m && typeof m === 'object' ? m : null; } catch (e) { return null; } }
  function sessiz(f) { try { return f(); } catch (e) { return undefined; } }
  function bekleme(deneme) { return Math.min(15000, 1000 * Math.pow(2, Math.min(deneme, 4))) * (0.8 + rastgele() * 0.4); }

  /* ---------- Taşıma: PeerJS ----------
     Yapılandırma verilmez: PeerJS 1.5.4 kendi genel sinyal sunucusunu (0.peerjs.com), Google STUN'unu
     ve kendi ücretsiz TURN sunucularını kullanır. İleride başka TURN eklenecekse new Peer(id, { config: { iceServers: [...] } }). */
  var peerTasima = {
    hostAc: function (kod, yeniOda, olay) {
      var peer = null, bitti = false, acildi = false, deneme = 0, saat = null;
      function planla() {
        if (bitti || saat) return;
        saat = setTimeout(function () { saat = null; onar(); }, bekleme(deneme++));
      }
      // Sinyal bağlantısı koparsa var olan oyuncu bağlantıları yaşar; yalnız sinyali geri getir.
      function onar() {
        if (bitti || (peer && peer.open)) return;
        if (!peer || peer.destroyed) return kur();
        if (peer.disconnected) sessiz(function () { peer.reconnect(); });
        planla();
      }
      function kur() {
        if (!kok.Peer) { olay.hata('kutuphane'); return; }
        var p = peer = new kok.Peer(ONEK + kod, { debug: 0 });
        p.on('open', function () { if (bitti || p !== peer) return; acildi = true; deneme = 0; olay.acik(); });
        p.on('connection', function (c) { if (bitti || p !== peer) sessiz(function () { c.close(); }); else sar(c); });
        p.on('disconnected', function () { if (p === peer) planla(); });
        p.on('close', function () { if (p === peer) planla(); });
        p.on('error', function (h) {
          if (bitti || p !== peer) return;
          var tur = h && h.type;
          if (tur === 'browser-incompatible') { olay.hata('tarayici'); return; }
          if (tur === 'unavailable-id') {
            // Yeni odada kod başkasınındır. Geri dönen hostta ise eski kimlik henüz bırakılmamıştır: bekle, yeniden dene.
            if (yeniOda && !acildi) { bitti = true; sessiz(function () { p.destroy(); }); olay.hata('kod-dolu'); return; }
            olay.hata('kimlik-bekleniyor');
          } else if (['network', 'server-error', 'socket-error', 'socket-closed', 'ssl-unavailable'].indexOf(tur) >= 0) olay.hata('sinyal');
          else return; // tek bir oyuncunun WebRTC hatası odayı etkilemez
          planla();
        });
      }
      function sar(c) {
        var bag = { mesaj: null, kapandi: null, gonder: function (m) { if (c.open) sessiz(function () { c.send(JSON.stringify(m)); }); }, kapat: function () { sessiz(function () { c.close(); }); } };
        var bildirildi = false;
        function kapandi() { if (!bildirildi) { bildirildi = true; if (bag.kapandi) bag.kapandi(); } }
        c.on('open', function () { olay.baglandi(bag); });
        c.on('data', function (ham) { var m = typeof ham === 'string' && ham.length <= MESAJ_SINIRI ? coz(ham) : null; if (m && bag.mesaj) bag.mesaj(m); });
        c.on('close', kapandi); c.on('error', kapandi);
      }
      kur();
      return { kapat: function () { bitti = true; clearTimeout(saat); if (peer) sessiz(function () { peer.destroy(); }); } };
    },

    baglan: function (kod, olay) {
      var bitti = false, peer, c = null, sure;
      function son(ad, tur) {
        if (bitti) return;
        bitti = true; clearTimeout(sure); if (peer) sessiz(function () { peer.destroy(); });
        olay[ad](tur);
      }
      if (!kok.Peer) { setTimeout(function () { son('hata', 'kutuphane'); }, 0); return { gonder: function () {}, kapat: function () { bitti = true; } }; }
      sure = setTimeout(function () { son('hata', c ? 'baglanamadi' : 'sinyal'); }, 15000);
      peer = new kok.Peer({ debug: 0 });
      peer.on('open', function () {
        if (bitti || c) return;
        c = peer.connect(ONEK + kod, { reliable: true });
        c.on('open', function () { if (bitti) return; clearTimeout(sure); olay.acik(); });
        c.on('data', function (ham) { var m = bitti ? null : coz(ham); if (m) olay.mesaj(m); });
        c.on('close', function () { son('kapandi'); });
        c.on('error', function () { son(c.open ? 'kapandi' : 'hata', 'baglanamadi'); });
      });
      peer.on('error', function (h) {
        if (c && c.open) return; // sinyal koptu ama veri kanalı sağlam
        var tur = h && h.type;
        son('hata', tur === 'peer-unavailable' ? 'oda-yok' : tur === 'browser-incompatible' ? 'tarayici' : tur === 'webrtc' ? 'baglanamadi' : 'sinyal');
      });
      return {
        gonder: function (m) { if (!bitti && c && c.open) sessiz(function () { c.send(JSON.stringify(m)); }); },
        kapat: function () { bitti = true; clearTimeout(sure); sessiz(function () { peer.destroy(); }); }
      };
    }
  };

  /* ---------- Taşıma: BroadcastChannel (aynı tarayıcıda sekmeler) ---------- */
  var yerelTasima = {
    hostAc: function (kod, yeniOda, olay) {
      var k = new kok.BroadcastChannel(ONEK + kod), baglar = {}, acik = false, bitti = false;
      k.onmessage = function (o) {
        var m = o.data || {};
        if (m.t === 'yokla' && acik) { k.postMessage({ t: 'dolu' }); return; }
        if (m.t === 'dolu' && !acik && !bitti) {
          if (yeniOda) { bitti = true; clearTimeout(saat); k.close(); olay.hata('kod-dolu'); } else { olay.hata('kimlik-bekleniyor'); clearTimeout(saat); saat = setTimeout(yokla, 2000); }
          return;
        }
        if (!acik || m.kime !== 'host') return;
        var b = baglar[m.kimden];
        if (m.t === 'baglan' && !b) {
          b = baglar[m.kimden] = { mesaj: null, kapandi: null, gonder: function (x) { if (!bitti) k.postMessage({ t: 'veri', kime: m.kimden, v: JSON.stringify(x) }); }, kapat: function () { delete baglar[m.kimden]; if (!bitti) k.postMessage({ t: 'kapat', kime: m.kimden }); } };
          olay.baglandi(b); k.postMessage({ t: 'kabul', kime: m.kimden });
        } else if (m.t === 'veri') {
          if (!b) { k.postMessage({ t: 'kapat', kime: m.kimden }); return; }
          var n = String(m.v).length <= MESAJ_SINIRI ? coz(m.v) : null; if (n && b.mesaj) b.mesaj(n);
        } else if (m.t === 'kapat' && b) { delete baglar[m.kimden]; if (b.kapandi) b.kapandi(); }
      };
      var saat;
      function yokla() { k.postMessage({ t: 'yokla' }); saat = setTimeout(function () { acik = true; olay.acik(); }, 400); }
      yokla();
      return { kapat: function () { if (bitti) return; clearTimeout(saat); Object.keys(baglar).forEach(function (x) { k.postMessage({ t: 'kapat', kime: x }); }); bitti = true; k.close(); } };
    },
    baglan: function (kod, olay) {
      var k = new kok.BroadcastChannel(ONEK + kod), ben = jetonUret(), acik = false, bitti = false, sure;
      function son(ad, tur) { if (bitti) return; bitti = true; clearTimeout(sure); k.close(); olay[ad](tur); }
      k.onmessage = function (o) {
        var m = o.data || {}; if (bitti || m.kime !== ben) return;
        if (m.t === 'kabul') { acik = true; clearTimeout(sure); olay.acik(); }
        else if (m.t === 'veri') { var n = coz(m.v); if (n) olay.mesaj(n); }
        else if (m.t === 'kapat') son('kapandi');
      };
      sure = setTimeout(function () { son('hata', 'oda-yok'); }, 2000);
      k.postMessage({ t: 'baglan', kime: 'host', kimden: ben });
      return {
        gonder: function (m) { if (!bitti && acik) k.postMessage({ t: 'veri', kime: 'host', kimden: ben, v: JSON.stringify(m) }); },
        kapat: function () { if (bitti) return; k.postMessage({ t: 'kapat', kime: 'host', kimden: ben }); bitti = true; clearTimeout(sure); k.close(); }
      };
    }
  };

  /* ---------- Zamanlayıcı: arka plan sekmesinde de atsın ----------
     setInterval + Worker birlikte; fn yalnız saate baktığı için fazladan çağrı zararsız. */
  function nabiz(fn, ms) {
    var i = setInterval(fn, ms), w = null;
    sessiz(function () {
      if (!kok.Worker || !kok.Blob || !kok.URL || !kok.document) return;
      var u = kok.URL.createObjectURL(new kok.Blob(['setInterval(function(){postMessage(0)},' + ms + ')'], { type: 'text/javascript' }));
      w = new kok.Worker(u); w.onmessage = fn; w.onerror = function (e) { if (e && e.preventDefault) e.preventDefault(); w = null; };
    });
    return function () { clearInterval(i); if (w) w.terminate(); };
  }

  /* ---------- Host oturumu ----------
     p: { kod, ad, yerel, depo, geriYukle, olay }
     depo: { oku(anahtar), yaz(anahtar, nesne) -> bool, sil(anahtar) }
     olay: durum(gorunum), konumlar({id:{x,y}}), baglanti({hal, hata}), red(neden), kodDolu(), uyari(tur) */
  function hostAnahtari(kod) { return 'vk-host-' + kod; }
  function hostOturumu(p) {
    var olay = p.olay, d = null, acik = false, kapali = false, tumBaglar = [], oyuncuBagi = {}, sonGiden = {}, yazilamadi = false;
    function ctx() { return { simdi: Date.now(), rastgele: rastgele }; }

    if (p.geriYukle) {
      var k = p.depo.oku(hostAnahtari(p.kod));
      if (!k || k.sema !== 1 || !k.durum || k.durum.kod !== p.kod) return null;
      d = k.durum;
      d.oyuncular.forEach(function (o) { o.bagli = o.id === d.hostId; });
      d.surum++;
    } else d = Motor.yeniOda({ kod: p.kod, ad: p.ad, jeton: jetonUret() }, ctx());

    function kaydet() {
      var tamam = p.depo.yaz(hostAnahtari(p.kod), { sema: 1, zaman: Date.now(), durum: d });
      if (!tamam && !yazilamadi) { yazilamadi = true; olay.uyari('kayit'); }
    }
    function durumGonder(bag) {
      var g = Motor.gorunum(d, bag.oyuncu), iz, surum = g.surum;
      // Görünümü değişmeyene mesaj gitmez: "biri hamle yaptı" bilgisi trafiğe de sızmasın.
      delete g.surum; iz = JSON.stringify(g);
      if (sonGiden[bag.oyuncu] === iz) return;
      sonGiden[bag.oyuncu] = iz; g.surum = surum;
      bag.gonder({ tip: 'DURUM', saat: Date.now(), durum: g });
    }
    function yayinla() {
      if (kapali) return;
      if (acik) kaydet(); // önce kayıt, sonra yayın
      Object.keys(oyuncuBagi).forEach(function (id) {
        var bag = oyuncuBagi[id], o = Motor.bul(d, id);
        if (!o || o.cikarildi) { delete oyuncuBagi[id]; delete sonGiden[id]; bag.oyuncu = null; bag.gonder({ tip: 'CIKARILDI' }); setTimeout(bag.kapat, 500); return; }
        durumGonder(bag);
      });
      olay.durum(Motor.gorunum(d, d.hostId));
    }
    // Karakter konumları yalnız bellekte durur; faz değişince silinir (gece konumu gündüze taşınmasın).
    var konumlar = {}, konumNo = 0, konumFazi = '', konumGiden = {}, konumHizi = {};
    function konumFazDenet() {
      var f = d.oyunKimligi + d.tur + d.faz;
      if (f !== konumFazi) { konumFazi = f; konumlar = {}; }
    }
    function konumAl(id, m) {
      konumFazDenet();
      var p = Motor.konumTemizle(m), t = Date.now(), h = konumHizi[id];
      if (!p || m.oyun !== d.oyunKimligi || m.fazNo !== d.fazNo) return;
      if (!h || t - h.t >= 1000) h = konumHizi[id] = { t: t, n: 0 };
      if (++h.n > KONUM_SINIRI) return;
      konumlar[id] = { p: p, no: ++konumNo };
    }
    function konumDagit() {
      if (kapali || !acik) return;
      konumFazDenet();
      var giden = {};
      Object.keys(konumlar).forEach(function (id) {
        Motor.konumAlicilari(d, id).forEach(function (kime) {
          if (konumlar[id].no > (konumGiden[kime] || 0)) (giden[kime] = giden[kime] || {})[id] = konumlar[id].p;
        });
      });
      Object.keys(giden).forEach(function (kime) {
        if (kime === d.hostId) olay.konumlar(giden[kime]);
        else if (oyuncuBagi[kime]) oyuncuBagi[kime].gonder({ tip: 'KONUMLAR', k: giden[kime] });
        else return;
        konumGiden[kime] = konumNo;
      });
    }
    function ata(bag, id) {
      delete konumGiden[id]; // yeni bağlanana bilinen bütün konumlar gider
      var eski = oyuncuBagi[id];
      if (eski && eski !== bag) { eski.oyuncu = null; eski.gonder({ tip: 'YERINE_GECILDI' }); setTimeout(eski.kapat, 300); }
      bag.oyuncu = id; oyuncuBagi[id] = bag; delete sonGiden[id];
      bag.gonder({ tip: 'HOSGELDIN', id: id, saat: Date.now() });
      yayinla();
    }
    function mesaj(bag, m) {
      if (kapali) return;
      bag.son = Date.now();
      if (m.tip === 'PING') { bag.gonder({ tip: 'PONG', t: m.t, saat: Date.now() }); if (bag.oyuncu && Motor.baglanti(d, bag.oyuncu, true)) yayinla(); return; }
      var r;
      if (m.tip === 'KATIL' || m.tip === 'YENIDEN_BAGLAN') {
        if (bag.oyuncu) return; // kimlik bağlantıya bir kez bağlanır
        r = m.tip === 'KATIL' ? Motor.katil(d, { ad: m.ad, jeton: m.jeton }, ctx()) : Motor.yenidenBaglan(d, m.id, m.jeton);
        if (r.tamam) ata(bag, r.id); else bag.gonder({ tip: 'KABUL_YOK', neden: r.neden });
        return;
      }
      if (!bag.oyuncu || oyuncuBagi[bag.oyuncu] !== bag) return;
      if (m.tip === 'KONUM') { konumAl(bag.oyuncu, m); return; }
      r = Motor.uygula(d, bag.oyuncu, m, ctx());
      if (r.degisti) yayinla();
      if (!r.tamam) bag.gonder({ tip: 'RED', neden: r.neden });
    }

    olay.baglanti({ hal: 'baglaniyor' });
    var tasima = (p.yerel ? yerelTasima : peerTasima).hostAc(p.kod, !p.geriYukle, {
      acik: function () { if (kapali) return; acik = true; olay.baglanti({ hal: 'bagli' }); yayinla(); },
      hata: function (tur) {
        if (kapali) return;
        if (tur === 'kod-dolu') { kapali = true; dur(); olay.kodDolu(); return; }
        olay.baglanti({ hal: acik ? 'sinyal-yok' : 'koptu', hata: tur });
      },
      baglandi: function (bag) {
        bag.oyuncu = null; bag.son = Date.now(); tumBaglar.push(bag);
        bag.mesaj = function (m) { mesaj(bag, m); };
        bag.kapandi = function () {
          tumBaglar = tumBaglar.filter(function (b) { return b !== bag; });
          var id = bag.oyuncu; bag.oyuncu = null;
          if (id && oyuncuBagi[id] === bag) { delete oyuncuBagi[id]; delete sonGiden[id]; if (Motor.baglanti(d, id, false)) yayinla(); }
        };
      }
    });
    var konumSaati = setInterval(konumDagit, KONUM_MS);
    var nabizDur = nabiz(function () {
      // Kanal hiç açılmadan saat işlemez: aynı odayı açan ikinci sekme kaydı bozmasın.
      if (kapali || !acik) return;
      var t = Date.now(), degisti = Motor.tik(d, ctx());
      tumBaglar.slice().forEach(function (b) {
        if (t - b.son < HOST_SESSIZ_MS) return;
        if (!b.oyuncu) { tumBaglar = tumBaglar.filter(function (x) { return x !== b; }); b.kapat(); }
        else if (Motor.baglanti(d, b.oyuncu, false)) degisti = true; // yeniden ses verirse PING'de düzelir
      });
      if (degisti) yayinla();
    }, 250);

    function dur() { nabizDur(); clearInterval(konumSaati); }
    setTimeout(function () { if (!kapali) olay.durum(Motor.gorunum(d, d.hostId)); }, 0);
    return {
      host: true, kod: p.kod,
      simdi: function () { return Date.now(); },
      gonder: function (m) {
        if (m.tip === 'KONUM') { if (acik) konumAl(d.hostId, m); return; }
        if (!acik) { olay.red('bekle'); return; }
        var r = Motor.uygula(d, d.hostId, m, ctx());
        if (r.degisti) yayinla();
        if (!r.tamam) olay.red(r.neden);
      },
      uyan: function () {},
      kapat: function (kalici) { if (kapali) return; kapali = true; dur(); tasima.kapat(); if (kalici) p.depo.sil(hostAnahtari(p.kod)); }
    };
  }

  /* ---------- İstemci oturumu ----------
     p: { kod, yerel, kimlik: {id, jeton, ad}, olay }
     olay: durum(g), konumlar({id:{x,y}}), baglanti({hal, hata, deneme}), kimlik(k), red(neden), bitti(neden) */
  function istemciOturumu(p) {
    var olay = p.olay, kimlik = p.kimlik, nesil = 0, tasima = null, bagli = false, kapali = false, deneme = 0;
    var yenidenSaat = null, elSaat = null, ilkPing = 0, ornekler = [], fark = 0, sonSurum = 0;
    if (!kimlik.jeton) kimlik.jeton = jetonUret();
    olay.kimlik(kimlik);

    function baglan() {
      if (kapali) return;
      clearTimeout(yenidenSaat); yenidenSaat = null;
      var n = ++nesil;
      if (tasima) tasima.kapat();
      bagli = false; ilkPing = 0; ornekler = []; sonSurum = 0;
      olay.baglanti({ hal: deneme ? 'koptu' : 'baglaniyor', deneme: deneme, hata: sonHata });
      clearTimeout(elSaat); elSaat = setTimeout(function () { if (n === nesil) kop('baglanamadi'); }, ELSIKISMA_MS);
      tasima = (p.yerel ? yerelTasima : peerTasima).baglan(p.kod, {
        acik: function () { if (n === nesil) tanit(); },
        mesaj: function (m) { if (n === nesil) mesaj(m); },
        kapandi: function () { if (n === nesil) kop(null); },
        hata: function (tur) { if (n === nesil) kop(tur); }
      });
    }
    var sonHata = null;
    function tanit() { tasima.gonder(kimlik.id ? { tip: 'YENIDEN_BAGLAN', id: kimlik.id, jeton: kimlik.jeton } : { tip: 'KATIL', ad: kimlik.ad, jeton: kimlik.jeton }); }
    function kop(tur) {
      if (kapali) return;
      nesil++; clearTimeout(elSaat); if (tasima) tasima.kapat(); tasima = null; bagli = false; sonHata = tur;
      if (tur === 'kutuphane' || tur === 'tarayici') { son(tur); return; }
      var b = bekleme(deneme++);
      olay.baglanti({ hal: 'koptu', deneme: deneme, hata: tur });
      clearTimeout(yenidenSaat); yenidenSaat = setTimeout(baglan, b);
    }
    function son(neden) { if (kapali) return; kapat(); olay.bitti(neden); }
    function kapat() { kapali = true; nesil++; clearTimeout(yenidenSaat); clearTimeout(elSaat); clearInterval(pingSaat); if (tasima) tasima.kapat(); }
    function ping() {
      if (!bagli) return;
      if (ilkPing && Date.now() - ilkPing > ISTEMCI_SESSIZ_MS) { kop(null); return; }
      if (!ilkPing) ilkPing = Date.now();
      tasima.gonder({ tip: 'PING', t: Date.now() });
    }
    function mesaj(m) {
      var t = Date.now();
      if (m.tip === 'PONG') {
        ilkPing = 0;
        if (typeof m.t !== 'number' || typeof m.saat !== 'number' || t < m.t) return;
        // En kısa gidiş-dönüşlü örnek en doğru saat farkını verir.
        ornekler.push({ rtt: t - m.t, fark: m.saat - (t + m.t) / 2 }); if (ornekler.length > 8) ornekler.shift();
        fark = ornekler.reduce(function (a, b) { return b.rtt < a.rtt ? b : a; }).fark;
      } else if (m.tip === 'HOSGELDIN') {
        clearTimeout(elSaat); kimlik.id = m.id; olay.kimlik(kimlik); if (!ornekler.length) fark = m.saat - t;
        bagli = true; deneme = 0; sonHata = null; olay.baglanti({ hal: 'bagli' }); ping();
      } else if (m.tip === 'DURUM') {
        if (!m.durum || m.durum.surum < sonSurum) return;
        sonSurum = m.durum.surum; olay.durum(m.durum);
      } else if (m.tip === 'KONUMLAR') { if (m.k && typeof m.k === 'object') olay.konumlar(m.k); }
      else if (m.tip === 'RED') olay.red(m.neden);
      else if (m.tip === 'CIKARILDI') son('cikarildi');
      else if (m.tip === 'YERINE_GECILDI') son('baska-sekme');
      else if (m.tip === 'KABUL_YOK') {
        // Host bizi tanımıyorsa (kaydı silinmiş ya da çıkarılmışız) yeni kişi olarak gir.
        if (m.neden === 'taninmadi' && kimlik.id) { kimlik.id = null; kimlik.jeton = jetonUret(); olay.kimlik(kimlik); tanit(); } else son(m.neden);
      }
    }
    var pingSaat = setInterval(ping, PING_MS);
    setTimeout(baglan, 0);
    return {
      host: false, kod: p.kod,
      simdi: function () { return Date.now() + fark; },
      gonder: function (m) { if (bagli) tasima.gonder(m); else if (m.tip !== 'KONUM') olay.red('bagli_degil'); },
      /** Sekme öne gelince ya da ağ dönünce beklemeden dene. */
      uyan: function () { if (kapali) return; if (bagli) { ilkPing = 0; ping(); } else if (yenidenSaat) baglan(); },
      kapat: function (kalici) { if (kapali) return; if (kalici && bagli) { tasima.gonder({ tip: 'AYRIL' }); var t = tasima; tasima = null; setTimeout(t.kapat, 300); } kapat(); }
    };
  }

  return { kodUret: kodUret, kodTemizle: kodTemizle, kodTam: kodTam, KOD_BOYU: KOD_BOYU, hostAnahtari: hostAnahtari, hostOturumu: hostOturumu, istemciOturumu: istemciOturumu };
});
