/* Vampir Köylü – ekranlar. Kullanıcı metni yalnız textContent ile yazılır. */
(function () {
  'use strict';
  var R = Motor.ROLLER, CEKIMSER = 'cekimser';
  var parametre = new URLSearchParams(location.search), YEREL = parametre.get('yerel') === '1';
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- Küçük yardımcılar ---------- */
  function el(ad, oz) {
    var n = document.createElement(ad), k, i;
    for (k in oz || {}) {
      var v = oz[k]; if (v == null || v === false) continue;
      if (k === 'on') n.addEventListener('click', v);
      else if (k === 'degisince') n.addEventListener('change', v);
      else if (k === 'sinif') n.className = v;
      else if (k === 'checked' || k === 'disabled' || k === 'open' || k === 'value' || k === 'htmlFor') n[k] = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (i = 2; i < arguments.length; i++) ekle(n, arguments[i]);
    return n;
  }
  function ekle(n, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { ekle(n, x); });
    else n.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
  function depoYap(al) {
    return {
      oku: function (k) { try { return JSON.parse(al().getItem(k)); } catch (e) { return null; } },
      yaz: function (k, v) { try { al().setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
      sil: function (k) { try { al().removeItem(k); } catch (e) { /* depo kapalı */ } }
    };
  }
  var kalici = depoYap(function () { return localStorage; }), sekme = depoYap(function () { return sessionStorage; });
  // Yerel denemede her sekme ayrı oyuncudur; kimlik sekmeye özel tutulur.
  var kimlikDepo = YEREL ? sekme : kalici;
  function eskileriSil() {
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (!/^vk-(host|kimlik)-/.test(k)) return;
        var v = kalici.oku(k); if (!v || !(Date.now() - v.zaman < 86400000)) localStorage.removeItem(k);
      });
    } catch (e) { /* depo kapalı */ }
  }

  var bildirimSaati;
  function bildir(metin) {
    var b = $('bildirim'); b.textContent = metin; b.classList.add('acik');
    clearTimeout(bildirimSaati); bildirimSaati = setTimeout(function () { b.classList.remove('acik'); }, 3500);
  }
  function titret(d) { try { if (navigator.vibrate) navigator.vibrate(d); } catch (e) { /* desteklenmiyor */ } }

  var NEDEN = {
    eski_faz: null, eski_oyun: null, // geç kalan hamle: ekran zaten yeni fazda
    yetkisiz: 'Bunu yapma yetkin yok.', olu: 'Ölüler hamle yapamaz.', izleyici: 'İzleyiciler hamle yapamaz.',
    gecersiz_hedef: 'Bu kişi seçilemez.', takim_arkadasi: 'O da vampir; başka birini seç.', kendin_olmaz: 'Kendini seçemezsin.',
    ust_uste_koruma: 'Aynı kişiyi üst üste iki gece koruyamazsın.', aday_degil: 'Yalnız eşit kalanlara oy verilebilir.',
    hedef_gerekli: 'Bir kurban seçmelisin.', iksir_yok: 'Bu iksiri kullandın.', kurban_yok: 'Bu gece kurtarılacak kimse yok.',
    baslatilamaz: 'Oyun şu an başlatılamaz.', bagli_degil: 'Bağlantı yok; hamle gönderilemedi.', bekle: 'Oda henüz açılmadı, biraz bekle.'
  };
  var BITIS = {
    'cikarildi': 'Oda sahibi seni çıkardı.', 'baska-sekme': 'Bu oyuncu başka bir sekmede ya da cihazda açıldı.',
    'oda_dolu': 'Oda dolu.', 'ad_bos': 'Önce adını yaz.', 'gecersiz': 'Odaya katılınamadı.',
    'kutuphane': 'Bağlantı kütüphanesi yüklenemedi. İnternetini ya da reklam engelleyicini denetleyip sayfayı yenile.',
    'tarayici': 'Bu tarayıcı WebRTC desteklemiyor. Güncel Chrome, Edge, Firefox ya da Safari kullan.'
  };
  var ONERI = "Wi-Fi'ye geç ya da odayı başka biri kursun.";
  var HATA = {
    'oda-yok': 'Oda bulunamadı. Kod yanlış olabilir ya da odayı kuran şu an bağlı değil.',
    'baglanamadi': 'Odayı kuranla doğrudan bağlantı kurulamadı. ' + ONERI,
    'sinyal': 'Buluşma sunucusuna ulaşılamıyor. İnternetini denetle.',
    'kimlik-bekleniyor': 'Odanın eski bağlantısı kapanıyor; birazdan geri gelecek. Oda başka bir sekmede açıksa onu kapat.',
    'kutuphane': BITIS.kutuphane, 'tarayici': BITIS.tarayici
  };

  /* ---------- Durum ---------- */
  var oturum = null, v = null, bag = { hal: 'baglaniyor' }, yer = {}, fazAnahtari = '';
  var secim = { avci: null, sifa: false, zehir: null }, rolAcik = false, rolGoruldu = false, cikarModu = false, bekleyenAd = '', konumlar = {}, konumFazi = '';

  function yolla(m) { if (!oturum || !v) return; m.oyun = v.oyunKimligi; m.fazNo = v.fazNo; oturum.gonder(m); }
  function kisi(id) { return v.oyuncular.filter(function (o) { return o.id === id; })[0]; }
  function adi(id) { var o = kisi(id); return o ? o.ad : '?'; }
  function yasiyor(o) { return !!o && o.canli && !o.izleyici && !o.cikarildi; }
  function oyuncular() { return v.oyuncular.filter(function (o) { return !o.izleyici; }); }
  function benHost() { return v.hostId === v.ben.id; }

  var olay = {
    durum: function (g) { v = g; fazDegisti(); ciz(); },
    baglanti: function (b) { bag = b; ciz(); },
    // Konumlar yalnız karakterleri oynatır; ekran yeniden çizilmez.
    konumlar: function (k) {
      Object.keys(k).forEach(function (id) { konumlar[id] = k[id]; });
      if (iskelet && window.Sahne && window.Sahne.konumGuncelle) window.Sahne.konumGuncelle(iskelet.sahne, k);
    },
    red: function (n) { var m = n in NEDEN ? NEDEN[n] : 'Hamle kabul edilmedi.'; if (m) bildir(m); },
    uyari: function () { bildir('Bu tarayıcı oyunu kaydedemiyor (gizli sekme olabilir). Sayfayı yenilersen oda kaybolur.'); },
    kimlik: function (k) { kimlikDepo.yaz('vk-kimlik-' + oturumKodu, { id: k.id, jeton: k.jeton, ad: k.ad, zaman: Date.now() }); },
    bitti: function (neden) { if (neden === 'cikarildi') kimlikDepo.sil('vk-kimlik-' + oturumKodu); giriseDon(BITIS[neden] || 'Bağlantı sonlandı.'); },
    kodDolu: function () { if (++kodDenemesi < 5) odaKur(bekleyenAd); else giriseDon('Oda açılamadı, yeniden dene.'); }
  };
  var oturumKodu = '', kodDenemesi = 0;

  function odayaGir(kod, host, o) {
    oturum = o; oturumKodu = kod;
    sekme.yaz('vk-aktif', { kod: kod, host: host }); kimlikDepo.yaz('vk-son', { kod: kod, host: host });
    var u = '?oda=' + kod + (YEREL ? '&yerel=1' : '');
    try { history.replaceState(null, '', u); } catch (e) { /* file:// izin vermeyebilir */ }
    uyanikTut();
  }
  function sifirla() { v = null; bag = { hal: 'baglaniyor' }; fazAnahtari = ''; rolAcik = false; cikarModu = false; iskelet = null; }
  function odaKur(ad) {
    sifirla(); bekleyenAd = ad; oturum = null;
    var kod = Ag.kodUret(); oturumKodu = kod;
    odaCiz();
    odayaGir(kod, true, Ag.hostOturumu({ kod: kod, ad: ad, yerel: YEREL, depo: kalici, geriYukle: false, olay: olay }));
  }
  function hostGeriDon(kod) {
    sifirla(); oturumKodu = kod;
    var o = Ag.hostOturumu({ kod: kod, yerel: YEREL, depo: kalici, geriYukle: true, olay: olay });
    if (!o) { giriseDon('Bu odanın kaydı bulunamadı.'); return; }
    odayaGir(kod, true, o); odaCiz();
  }
  function katil(kod, ad) {
    sifirla(); oturumKodu = kod;
    var k = kimlikDepo.oku('vk-kimlik-' + kod) || {};
    var o = Ag.istemciOturumu({ kod: kod, yerel: YEREL, kimlik: { id: k.id || null, jeton: k.jeton || null, ad: ad || k.ad || 'Oyuncu' }, olay: olay });
    odayaGir(kod, false, o); odaCiz();
  }
  function ayril() {
    var host = oturum && oturum.host;
    if (oturum) oturum.kapat(true);
    // Oyun sürerken ayrılan geri dönebilsin; lobide ya da oyun bitince kimlik silinir.
    if (!host && v && (v.faz === 'LOBI' || v.faz === 'BITTI')) kimlikDepo.sil('vk-kimlik-' + oturumKodu);
    if (host || !v || v.faz === 'LOBI' || v.faz === 'BITTI') kimlikDepo.sil('vk-son');
    oturum = null; giriseDon(host ? 'Oda kapatıldı.' : null);
  }
  function giriseDon(mesaj) {
    if (oturum) oturum.kapat(false);
    oturum = null; sifirla(); sekme.sil('vk-aktif');
    girisCiz(oturumKodu); if (mesaj) bildir(mesaj);
  }

  /** Faz değişince eski yerel seçimler silinir. */
  function fazDegisti() {
    var kf = v.oyunKimligi + v.tur + v.faz; if (kf !== konumFazi) { konumFazi = kf; konumlar = {}; }
    var a = v.oyunKimligi + ':' + v.fazNo; if (a === fazAnahtari) return;
    var ilk = !fazAnahtari; fazAnahtari = a;
    var h = v.ben.hamle || {};
    secim = { avci: null, sifa: !!h.sifa, zehir: h.zehir || null };
    if (v.faz === 'ROL') { rolGoruldu = false; rolAcik = false; }
    if (!ilk && v.ben.canli && ['ROL', 'GECE', 'OYLAMA', 'OYLAMA2'].indexOf(v.faz) >= 0 && !(v.faz === 'GECE' && v.adim === 2)) titret(120);
    if (v.faz === 'AVCI' && v.avci === v.ben.id) titret([200, 100, 200]);
    if (!ilk && iskelet) iskelet.fazBolum.scrollIntoView({ block: 'nearest' });
  }

  /* ---------- Giriş ekranı ---------- */
  function girisCiz(kod) {
    document.body.dataset.faz = 'lobi';
    var son = kimlikDepo.oku('vk-son');
    var ad = el('input', { type: 'text', id: 'ad', maxlength: Motor.AD_SINIRI, autocomplete: 'nickname', placeholder: 'Oyunda görünecek ad', value: kimlikDepo.oku('vk-ad') || '' });
    var kodG = el('input', { type: 'text', sinif: 'kod', maxlength: 12, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'ABCDE', value: Ag.kodTemizle(kod) });
    function adAl() { var a = Motor.temizAd(ad.value); if (!a) { bildir('Önce adını yaz.'); ad.focus(); return null; } kimlikDepo.yaz('vk-ad', a); return a; }
    var form = el('form', { sinif: 'katil' },
      el('label', null, 'Oda kodu', kodG),
      el('button', { type: 'submit', sinif: kod ? 'ana' : '' }, 'Odaya katıl'));
    form.addEventListener('submit', function (e) {
      e.preventDefault(); var a = adAl(); if (!a) return;
      var k = Ag.kodTemizle(kodG.value); if (!Ag.kodTam(k)) { bildir('Oda kodu ' + Ag.KOD_BOYU + ' harfli.'); kodG.focus(); return; }
      katil(k, a);
    });
    $('uygulama').replaceChildren(el('div', { sinif: 'giris' },
      el('div', { sinif: 'yigin' }, el('h1', null, 'Vampir Köylü'),
        el('p', { sinif: 'soluk' }, '5-12 kişilik gizli rol oyunu. Konuşmayı Discord ya da WhatsApp araması üzerinden yapın.')),
      son && el('button', { type: 'button', sinif: 'ana', on: function () { if (son.host) hostGeriDon(son.kod); else katil(son.kod); } }, 'Odaya geri dön: ' + son.kod),
      el('label', { for: 'ad' }, 'Adın', ad),
      el('button', { type: 'button', sinif: kod || son ? '' : 'ana', on: function () { var a = adAl(); if (a) { kodDenemesi = 0; odaKur(a); } } }, 'Yeni oda kur'),
      form,
      el('p', { sinif: 'soluk kucuk' }, 'Odayı kuranın sayfası oyun boyunca açık ve önde kalmalı; mümkünse odayı bilgisayardan kurun.'),
      el('button', { type: 'button', sinif: 'sade', on: kurallariAc }, 'Kurallar ve roller')));
  }

  /* ---------- Oda ekranı: sabit iskelet, değişen bölüm yeniden çizilir ---------- */
  var iskelet = null, basili = 0, bekliyor = false;
  function odaCiz() {
    var i = iskelet = {
      kod: el('span', { sinif: 'kod' }), bag: el('span', { sinif: 'bag', role: 'status' }), uyari: el('p', { sinif: 'uyari' }),
      sahne: el('div', { sinif: 'sahne' }), faz: el('div', { sinif: 'yigin' }), sayac: el('span', { sinif: 'sayac', role: 'timer' }), baslik: el('h2', { 'aria-live': 'polite' }),
      rolDugme: el('button', { type: 'button', 'aria-expanded': 'false' }), rolIcerik: el('div', { sinif: 'icerik' }),
      liste: el('div', { sinif: 'yigin' }), ayar: el('div'), gunluk: el('div'), alt: el('div', { sinif: 'sira' }), onceki: {}
    };
    i.fazBolum = el('section', { sinif: 'faz' }, el('div', { sinif: 'baslik' }, i.baslik, i.sayac), i.faz);
    i.rol = el('section', { sinif: 'panel rol' }, i.rolDugme, i.rolIcerik);
    rolDinle(i.rolDugme);
    $('uygulama').replaceChildren(
      el('header', { sinif: 'ust' }, i.kod, i.bag, el('button', { type: 'button', on: kurallariAc }, 'Kurallar')), i.uyari,
      el('div', { sinif: 'oda' }, el('div', { sinif: 'yigin' }, i.sahne, i.fazBolum, i.rol), el('div', { sinif: 'yigin' }, i.liste, i.ayar, i.gunluk, i.alt)));
    ciz();
  }
  /** Girdisi değişmeyen bölüme dokunulmaz; odak ve yarım yazılmış sayı korunur. */
  function bolum(ad, girdi, uret) {
    var iz = JSON.stringify(girdi), n = iskelet[ad];
    if (iskelet.onceki[ad] === iz) return;
    iskelet.onceki[ad] = iz;
    var a = document.activeElement, k = a && n.contains(a) ? a.getAttribute('data-k') : null, deger = k && a.type === 'number' ? a.value : null;
    n.replaceChildren(); ekle(n, uret());
    if (k) { var y = n.querySelector('[data-k="' + k + '"]'); if (y) { if (deger !== null) y.value = deger; y.focus({ preventScroll: true }); } }
  }
  // Parmak düğmedeyken yeniden çizilirse dokunuş kaybolur: bırakılana dek beklet.
  addEventListener('pointerdown', function () { basili = Date.now(); }, true);
  ['pointerup', 'pointercancel'].forEach(function (t) { addEventListener(t, function () { basili = 0; if (bekliyor) setTimeout(ciz, 30); }, true); });

  function ciz() {
    var i = iskelet; if (!i) return;
    if (basili && Date.now() - basili < 1500) { bekliyor = true; return; }
    bekliyor = false;
    i.kod.textContent = oturumKodu;
    i.bag.dataset.hal = bag.hal === 'sinyal-yok' ? 'baglaniyor' : bag.hal;
    i.bag.textContent = { baglaniyor: 'Bağlanıyor…', bagli: 'Bağlı', koptu: 'Koptu, yeniden deniyor' + (bag.deneme > 1 ? ' (' + bag.deneme + ')' : ''), 'sinyal-yok': 'Oyun sürüyor, yeni katılım bekliyor' }[bag.hal];
    var u = bag.hal === 'bagli' || !bag.hata && !(bag.deneme >= 3) ? '' : (HATA[bag.hata] || 'Bağlantı kurulamıyor. ' + ONERI);
    if (u && bag.deneme >= 3 && u.indexOf(ONERI) < 0 && bag.hata !== 'oda-yok') u += ' ' + ONERI;
    i.uyari.textContent = u; i.uyari.hidden = !u;
    [i.fazBolum, i.sahne, i.liste].forEach(function (n) { n.hidden = !v; });
    i.rol.hidden = !(v && v.ben.rol);
    bolum('alt', [!!v, v && v.faz === 'LOBI', !!(oturum && oturum.host)], altDugmeler);
    if (!v) return;
    var et = etkilesim();
    document.body.dataset.faz = sahneFazi();
    sahneCiz(et);
    var f = fazMetni(); i.baslik.textContent = f.baslik;
    bolum('faz', [v.faz, v.fazNo, v.adim, v.ben, v.engel, v.bitis === null, v.hamleYapan, v.sabah, v.infaz, v.atis, v.adaylar, v.kazananlar, secim, rolGoruldu, v.oyuncular.map(function (o) { return [o.ad, o.canli, o.hazir, o.oyu, o.rol, o.bagli]; })], function () { return [f.duyuru && el('p', { sinif: 'duyuru' }, f.duyuru), f.metin && el('p', { sinif: 'soluk' }, f.metin), eylemler()]; });
    bolum('liste', [v.faz, v.adim, v.oyuncular, v.ben, v.adaylar, secim, cikarModu, v.avci], function () { return listeUret(et); });
    bolum('ayar', v.faz === 'LOBI' ? [v.ayar, benHost(), oyuncular().length] : 0, function () { return v.faz === 'LOBI' ? ayarUret() : null; });
    bolum('gunluk', [v.gunluk, v.faz === 'BITTI'], gunlukUret);
    if (v.ben.rol) rolCiz();
    sayacCiz();
  }
  function altDugmeler() {
    var host = oturum && oturum.host;
    return [onayli(host ? 'Odayı kapat' : 'Odadan ayrıl', 'Emin misin? Yeniden dokun', 'sade', ayril)];
  }
  function onayli(metin, onay, sinif, fn) {
    var d = el('button', { type: 'button', sinif: sinif }, metin), saat = null;
    d.addEventListener('click', function () {
      if (saat) { clearTimeout(saat); saat = null; fn(); return; }
      d.textContent = onay; d.classList.add('tehlike');
      saat = setTimeout(function () { saat = null; d.textContent = metin; d.classList.remove('tehlike'); }, 3000);
    });
    return d;
  }

  function sahneFazi() { return { LOBI: 'lobi', ROL: 'gece', GECE: 'gece', OYLAMA: 'oylama', OYLAMA2: 'oylama', BITTI: 'bitti' }[v.faz] || 'gunduz'; }
  function isaretle(o) {
    if (o.id === v.ben.id) return undefined;
    if (o.rol) return R[o.rol].ad.toLocaleLowerCase('tr');
    return v.ben.vampirler && v.ben.vampirler.indexOf(o.id) >= 0 ? 'vampir' : undefined;
  }
  // Atış yapan avcı kendi sahnesinde canlı görünür ki kapılardan girip hedef seçebilsin.
  var YURUNUR = ['LOBI', 'GECE', 'TARTISMA', 'SAVUNMA', 'OYLAMA', 'OYLAMA2', 'AVCI', 'BITTI'];
  function sahneCiz(et) {
    if (!window.Sahne || typeof window.Sahne.ciz !== 'function') { iskelet.sahne.hidden = true; return; }
    var girdi = { faz: sahneFazi(), tiklanabilir: !!et, yuruyebilir: YURUNUR.indexOf(v.faz) >= 0 && !v.ben.izleyici, oyuncular: oyuncular().map(function (o) {
      return { id: o.id, ad: o.ad, canli: v.faz === 'LOBI' || o.canli || (v.faz === 'AVCI' && v.avci === o.id && o.id === v.ben.id), ben: o.id === v.ben.id, bagli: o.bagli || o.cikarildi, secili: !!et && et.secili === o.id, oy: o.oy || 0, isaret: isaretle(o) };
    }) };
    var ayak = sonIz(); if (ayak && ayak.nereye) girdi.izler = [{ kimden: ayak.id, kime: ayak.nereye }];
    var iz = JSON.stringify(girdi); if (iskelet.onceki.sahne === iz) return;
    iskelet.onceki.sahne = iz; girdi.tikla = function (id) { sec(id, true); };
    girdi.konumlar = konumlar; girdi.konumBildir = function (x, y) { yolla({ tip: 'KONUM', x: x, y: y }); };
    try { window.Sahne.ciz(iskelet.sahne, girdi); } catch (e) { iskelet.sahne.hidden = true; console.error(e); }
  }

  /* ---------- Seçim (ev ya da liste) ---------- */
  /** Bu fazda kişi seçiliyorsa { secili, uygun(o) -> neden|null, sec(id) }. */
  function etkilesim() {
    var b = v.ben;
    if (v.faz === 'AVCI' && v.avci === b.id) return { secili: secim.avci, uygun: function () { return null; }, sec: function (id) { secim.avci = id; ciz(); } };
    if (!b.canli) return null;
    if (v.faz === 'GECE' && v.adim === 1) return {
      secili: b.hamle ? b.hamle.hedef : null,
      uygun: function (o) {
        if (b.rol === 'vampir') return b.vampirler.indexOf(o.id) >= 0 ? 'takim_arkadasi' : null;
        if (b.rol === 'doktor') return o.id === b.doktorSon ? 'ust_uste_koruma' : null;
        return o.id === b.id ? 'kendin_olmaz' : null;
      },
      sec: function (id) { yolla({ tip: 'GECE_HAMLE', hedef: id }); }
    };
    if (v.faz === 'GECE' && b.sira && b.iksir.zehir) return {
      secili: secim.zehir, uygun: function (o) { return o.id === b.id ? 'kendin_olmaz' : null; },
      sec: function (id, sahneden) { secim.zehir = !sahneden && secim.zehir === id ? null : id; ciz(); }
    };
    if (v.faz === 'OYLAMA' || v.faz === 'OYLAMA2') {
      var ben = kisi(b.id);
      return {
        secili: ben.oyu, uygun: function (o) { return o.id === b.id ? 'kendin_olmaz' : v.faz === 'OYLAMA2' && v.adaylar.indexOf(o.id) < 0 ? 'aday_degil' : null; },
        sec: function (id) { yolla({ tip: 'OY', hedef: id }); }
      };
    }
    return null;
  }
  function sec(id, sahneden) {
    var et = v && etkilesim(), o = v && kisi(id); if (!et || !o) return;
    var n = yasiyor(o) ? et.uygun(o) : 'gecersiz_hedef';
    if (n && sahneden && id === v.ben.id) return; // kendi evine girmek hata değil
    if (n) bildir(NEDEN[n]); else et.sec(id, sahneden);
  }

  /* ---------- Faz başlığı, açıklama, eylem ---------- */
  /** İz sürücünün son gece sonucu; yalnız sabah ve toplantıda gösterilir. */
  function sonIz() {
    if (v.faz !== 'SABAH' && v.faz !== 'TARTISMA') return null;
    return (v.ben.iz || []).filter(function (x) { return x.tur === v.tur; })[0] || null;
  }
  function izMetni(x) { return adi(x.id) + (x.nereye ? ', gittiği ev: ' + adi(x.nereye) + '.' : ' evinden çıkmadı.'); }
  function rolEki(id) { var o = kisi(id); return o && o.rol ? ' Rolü: ' + R[o.rol].ad + '.' : ''; }
  function fazMetni() {
    var b = v.ben, f = { baslik: '', metin: null, duyuru: null };
    switch (v.faz) {
      case 'LOBI':
        f.baslik = 'Köy toplanıyor';
        f.metin = benHost() ? 'Kodu ya da linki arkadaşlarına gönder. Herkes gelince oyunu başlat.' : 'Oda sahibinin oyunu başlatmasını bekle.'; break;
      case 'ROL': f.baslik = 'Rolünü öğren'; f.metin = b.rol ? 'Aşağıdan rolünü aç. Ekranını kimseye gösterme.' : null; break;
      case 'GECE':
        f.baslik = v.tur + '. gece';
        if (!b.canli) f.metin = 'Köy uyuyor.';
        else if (v.adim === 1) f.metin = { vampir: 'Kurbanını seç. Öteki vampirlerin seçimi listede görünür; en çok seçilen ölür.', gozcu: 'Kime bakacaksın? Sonucu gece ilerleyince öğrenirsin.', doktor: 'Bu gece kimi koruyacaksın?', izsurucu: 'Kimin izini süreceksin? Sabah, gece kimin evine gittiğini öğrenirsin.' }[b.rol] || 'Şüphelendiğin kişiyi işaretle. Oyuna etkisi yok; kimin hamle yaptığı belli olmasın diye herkes bir seçim yapar.';
        else if (b.sira) { f.duyuru = b.kurban ? 'Vampirler ' + (b.kurban === b.id ? 'sana saldırdı.' : 'şu kişiye saldırdı: ' + adi(b.kurban)) : 'Bu gece saldırı yok.'; f.metin = b.iksir.zehir ? 'Zehirlemek istediğin kişiyi listeden seçebilirsin. Seçmezsen zehir sende kalır.' : 'Zehrini daha önce kullandın.'; }
        else f.metin = 'Gece ilerliyor. Sabahı bekle.';
        break;
      case 'SABAH':
        f.baslik = v.tur + '. sabah';
        f.duyuru = v.sabah.olenler.length ? v.sabah.olenler.map(function (id) { return adi(id) + ' bu gece öldü.' + rolEki(id); }).join(' ') : 'Bu gece kimse ölmedi.'; break;
      case 'AVCI':
        f.baslik = 'Avcının son atışı';
        f.duyuru = v.avci === b.id ? 'Öldün, ama tüfeğin hâlâ dolu. Birini seç ya da pas geç.' : adi(v.avci) + ' avcıydı. Son atışını yapıyor.'; break;
      case 'ATIS_SONUC':
        f.baslik = 'Avcının son atışı';
        f.duyuru = v.atis.hedef ? adi(v.atis.avci) + ' vurdu: ' + adi(v.atis.hedef) + '.' + rolEki(v.atis.hedef) : adi(v.atis.avci) + ' kimseyi vurmadı.'; break;
      case 'TARTISMA': f.baslik = 'Köy toplantısı'; f.metin = b.canli ? 'Kim yalan söylüyor? Konuşun. Yarıdan fazlası hazır olunca oylamaya 10 saniye kalır.' : 'Yaşayanlar tartışıyor.'; break;
      case 'OYLAMA': f.baslik = 'Oylama'; f.metin = 'Oylar açık. Süre bitene dek değiştirebilirsin.'; break;
      case 'SAVUNMA': f.baslik = 'Savunma'; f.duyuru = 'Oylar eşit: ' + v.adaylar.map(adi).join(', '); f.metin = 'Şimdi onlar konuşsun. Ardından yalnız onlar arasında yeniden oylanacak.'; break;
      case 'OYLAMA2': f.baslik = 'İkinci oylama'; f.metin = 'Yalnız şu kişiler arasında: ' + v.adaylar.map(adi).join(', ') + '. Yine eşit çıkarsa kimse asılmaz.'; break;
      case 'INFAZ':
        f.baslik = 'Köyün kararı';
        f.duyuru = v.infaz.id ? adi(v.infaz.id) + ' asıldı.' + rolEki(v.infaz.id) : { esit: 'Oylar yine eşit. Kimse asılmadı.', cekimser: 'Köy karar veremedi. Kimse asılmadı.', oy_yok: 'Kimse oy vermedi. Kimse asılmadı.' }[v.infaz.neden]; break;
      case 'BITTI':
        f.baslik = { koy: 'Köy kazandı', vampir: 'Vampirler kazandı', soytari: 'Soytarı kazandı' }[v.kazanan];
        f.duyuru = 'Kazananlar: ' + (v.kazananlar.map(adi).join(', ') || 'yok');
        f.metin = b.rol ? (v.kazananlar.indexOf(b.id) >= 0 ? 'Kazandın.' : 'Kaybettin.') : null; break;
    }
    if (v.faz !== 'LOBI' && v.faz !== 'BITTI') {
      var iz = b.canli && sonIz();
      if (iz) f.metin = 'Ayak izleri (yalnız sen görüyorsun): ' + izMetni(iz) + (f.metin ? ' ' + f.metin : '');
      if (b.izleyici) f.metin = 'İzliyorsun. Bir sonraki ele katılacaksın.';
      else if (!b.canli && !(v.faz === 'AVCI' && v.avci === b.id)) f.metin = 'Öldün; artık izleyicisin. Yaşayanlara ipucu verme.';
    }
    return f;
  }
  function ana(metin, fn, kapali, k) { return el('button', { type: 'button', sinif: 'ana', on: fn, disabled: !!kapali, 'data-k': k || 'ana' }, metin); }
  function eylemler() {
    var b = v.ben, canli = oyuncular().filter(yasiyor), hazir = canli.filter(function (o) { return o.hazir; }).length;
    if (v.faz === 'LOBI') return [davetUret(), benHost() ? [ana('Oyunu başlat', function () { yolla({ tip: 'BASLAT' }); }, !!v.engel), v.engel && el('p', { sinif: 'soluk kucuk' }, v.engel)] : null];
    if (v.faz === 'BITTI') return benHost() ? [ana('Aynı kişilerle yeniden oyna', function () { yolla({ tip: 'YENIDEN' }); }), el('button', { type: 'button', on: function () { yolla({ tip: 'LOBIYE_DON' }); } }, 'Lobiye dön (ayarları değiştir)')] : el('p', { sinif: 'soluk' }, 'Oda sahibi yeni eli başlatabilir.');
    if (v.faz === 'AVCI' && v.avci === b.id) return [
      ana(secim.avci ? 'Vur: ' + adi(secim.avci) : 'Hedef seç', function () { yolla({ tip: 'AVCI_ATIS', hedef: secim.avci }); }, !secim.avci),
      el('button', { type: 'button', on: function () { yolla({ tip: 'AVCI_ATIS', hedef: null }); } }, 'Pas geç')];
    if (!b.canli) return null;
    if (v.faz === 'ROL') return ana(b.hazir ? 'Bekleniyor: ' + hazir + '/' + canli.length : rolGoruldu ? 'Gördüm, hazırım' : 'Önce rolünü aç', function () { yolla({ tip: 'HAZIR', deger: true }); }, b.hazir || !rolGoruldu);
    if (v.faz === 'TARTISMA') return ana((b.hazir ? 'Hazırsın, geri al' : 'Oylamaya hazırım') + ' (' + hazir + '/' + canli.length + ')', function () { yolla({ tip: 'HAZIR', deger: !b.hazir }); });
    if (v.faz === 'GECE' && v.adim === 1) {
      var h = b.hamle, durum = el('p', { sinif: 'kucuk soluk' }, 'Seçimini yapan: ' + v.hamleYapan + '/' + v.hamleToplam + '. Süre bitene dek değiştirebilirsin.');
      return [el('p', { sinif: 'duyuru' }, h ? (h.hedef ? 'Seçimin: ' + adi(h.hedef) : 'Bu gece kimseyi seçmedin.') : 'Seçtiğin kişinin evine kapısından gir ya da listeden adına dokun.'),
        b.rol !== 'vampir' && el('button', { type: 'button', 'data-k': 'pas', sinif: h && !h.hedef ? 'secik' : '', on: function () { yolla({ tip: 'GECE_HAMLE', hedef: null }); } }, 'Bu gece kimseyi seçme'), durum];
    }
    if (v.faz === 'GECE' && b.sira) {
      var ayni = b.hamle && b.hamle.sifa === secim.sifa && b.hamle.zehir === secim.zehir;
      var ne = [secim.sifa && 'şifa', secim.zehir && 'zehir (' + adi(secim.zehir) + ')'].filter(Boolean).join(' + ');
      return [b.iksir.sifa ? b.kurban && el('button', { type: 'button', 'data-k': 'sifa', 'aria-pressed': String(secim.sifa), sinif: secim.sifa ? 'secik' : '', on: function () { secim.sifa = !secim.sifa; ciz(); } }, secim.sifa ? 'Şifa verilecek (vazgeç)' : 'Şifa iksiriyle kurtar') : el('p', { sinif: 'soluk kucuk' }, 'Şifanı daha önce kullandın.'),
        ana(ayni ? 'Kararın alındı' : ne ? 'Onayla: ' + ne : 'İksir kullanmadan geç', function () { yolla({ tip: 'GECE_HAMLE', sifa: secim.sifa, zehir: secim.zehir }); }, ayni)];
    }
    if (v.faz === 'OYLAMA' || v.faz === 'OYLAMA2') {
      var oyum = kisi(b.id).oyu;
      return [el('p', { sinif: 'duyuru' }, oyum ? (oyum === CEKIMSER ? 'Çekimser kaldın.' : 'Oyun: ' + adi(oyum)) : 'Asılmasını istediğin kişiyi seç.'),
        el('button', { type: 'button', 'data-k': 'cekimser', sinif: oyum === CEKIMSER ? 'secik' : '', 'aria-pressed': String(oyum === CEKIMSER), on: function () { yolla({ tip: 'OY', hedef: CEKIMSER }); } }, 'Çekimser (' + canli.filter(function (o) { return o.oyu === CEKIMSER; }).length + ')')];
    }
    return null;
  }
  function davetUret() {
    if (location.protocol === 'file:') return el('p', { sinif: 'soluk kucuk' }, 'Arkadaşların oyunu açıp şu kodu girsin: ' + oturumKodu);
    var link = location.origin + location.pathname + '?oda=' + oturumKodu + (YEREL ? '&yerel=1' : '');
    var g = el('input', { type: 'text', readonly: true, value: link, 'aria-label': 'Davet linki' });
    g.addEventListener('focus', function () { g.select(); });
    return [g, el('div', { sinif: 'sira' },
      el('button', { type: 'button', on: function () {
        var elle = function () { g.focus(); g.select(); var t = false; try { t = document.execCommand('copy'); } catch (e) { /* desteklenmiyor */ } bildir(t ? 'Link kopyalandı.' : 'Linki seçip elle kopyala.'); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(function () { bildir('Link kopyalandı.'); }, elle); else elle();
      } }, 'Linki kopyala'),
      navigator.share && el('button', { type: 'button', on: function () { navigator.share({ title: 'Vampir Köylü', text: 'Oda kodu: ' + oturumKodu, url: link }).catch(function () { /* vazgeçti */ }); } }, 'Paylaş'))];
  }

  /* ---------- Rol kartı: basılı tutunca ya da dokununca açılır ---------- */
  var rolSaati, acilis = 0;
  function rolDinle(d) {
    d.addEventListener('pointerdown', function () { if (!rolAcik) { acilis = Date.now(); rolAyarla(true); } });
    addEventListener('pointerup', function () { if (acilis && Date.now() - acilis > 500) { acilis = -1; rolAyarla(false); } });
    d.addEventListener('click', function () { if (acilis) { acilis = 0; return; } rolAyarla(!rolAcik); });
  }
  function rolAyarla(acik) {
    rolAcik = acik; clearTimeout(rolSaati);
    if (acik) { rolGoruldu = true; rolSaati = setTimeout(function () { rolAyarla(false); }, 15000); }
    if (v && v.ben.rol) rolCiz();
    if (!acik || !basili) ciz(); else bekliyor = true;
  }
  function rolCiz() {
    var i = iskelet, b = v.ben, r = R[b.rol]; if (!i) return;
    i.rolDugme.textContent = rolAcik ? 'Rolümü gizle' : 'Rolümü göster'; i.rolDugme.setAttribute('aria-expanded', String(rolAcik));
    i.rolIcerik.hidden = !rolAcik;
    bolum('rolIcerik', rolAcik ? [b, v.oyuncular.map(function (o) { return o.ad; })] : 0, function () {
      if (!rolAcik) return null;
      var es = (b.vampirler || []).filter(function (id) { return id !== b.id; }).map(adi);
      return [el('h3', { sinif: r.takim === 'vampir' ? 'kotu' : '' }, r.ad), el('p', null, r.aciklama), el('p', { sinif: 'soluk' }, r.kazanma),
        b.vampirler && el('p', null, es.length ? (b.rol === 'vampir' ? 'Öteki vampirler: ' : 'Vampirler: ') + es.join(', ') : 'Tek vampir sensin.'),
        b.gozcu && b.gozcu.length ? el('ul', null, b.gozcu.map(function (x) { return el('li', null, x.tur + '. gece: ' + adi(x.id) + ' ' + (x.vampir ? 'vampir' : 'vampir değil')); })) : null,
        b.iz && b.iz.length ? el('ul', null, b.iz.map(function (x) { return el('li', null, x.tur + '. gece: ' + izMetni(x)); })) : null,
        b.doktorSon && el('p', null, 'Son koruduğun: ' + adi(b.doktorSon)),
        b.iksir && el('p', null, 'Şifa: ' + (b.iksir.sifa ? 'duruyor' : 'kullanıldı') + '. Zehir: ' + (b.iksir.zehir ? 'duruyor' : 'kullanıldı') + '.')];
    });
  }

  /* ---------- Oyuncu listesi ---------- */
  function listeUret(et) {
    var izleyenler = v.oyuncular.filter(function (o) { return o.izleyici && !o.cikarildi; }), b = v.ben, takim = b.takimSecim || {};
    function satir(o) {
      var not = [], olu = v.faz !== 'LOBI' && !o.izleyici && !o.canli, bakis = (b.gozcu || []).filter(function (x) { return x.id === o.id; })[0];
      if (o.id === b.id) not.push('sen'); if (o.id === v.hostId) not.push('oda sahibi');
      if (o.cikarildi) not.push('çıkarıldı'); else if (olu) not.push('öldü');
      if (o.rol) not.push(R[o.rol].ad); else if (o.id !== b.id && isaretle(o)) not.push(isaretle(o));
      if (bakis && !o.rol) not.push(bakis.vampir ? 'baktın: vampir' : 'baktın: vampir değil');
      if ((v.faz === 'TARTISMA' || v.faz === 'ROL') && o.hazir) not.push('hazır');
      if (o.oyu) not.push(o.oyu === CEKIMSER ? 'çekimser' : 'oyu: ' + adi(o.oyu));
      Object.keys(takim).forEach(function (t) { if (takim[t] === o.id && t !== b.id) not.push(adi(t) + ' bunu seçti'); });
      if (v.faz === 'BITTI' && v.kazananlar.indexOf(o.id) >= 0) not.push('kazandı');
      var secilir = et && yasiyor(o), secili = secilir && et.secili === o.id, engel = secilir && et.uygun(o);
      var icerik = [el('span', { sinif: 'orta' }, el('span', { sinif: 'ad' }, o.ad), not.length ? el('span', { sinif: 'not' }, not.join(', ')) : null, !o.bagli && !o.cikarildi && el('span', { sinif: 'not kopuk' }, 'bağlantı koptu')), o.oy ? el('span', { sinif: 'oy', 'aria-label': o.oy + ' oy' }, o.oy) : null];
      var sinif = 'kisi' + (olu ? ' olu' : '') + (secili ? ' secili' : '');
      return el('li', null,
        secilir ? el('button', { type: 'button', sinif: sinif, 'data-k': o.id, 'aria-pressed': String(!!secili), 'aria-disabled': engel ? 'true' : null, on: function () { sec(o.id); } }, icerik) : el('div', { sinif: sinif }, icerik),
        cikarModu && benHost() && o.id !== b.id && !o.cikarildi && cikarDugmesi(o.id));
    }
    return [el('h3', null, v.faz === 'LOBI' ? 'Oyuncular (' + oyuncular().length + ')' : 'Köylüler (' + oyuncular().filter(yasiyor).length + ' yaşıyor)'),
      el('ul', { sinif: 'liste' }, oyuncular().map(satir)),
      izleyenler.length ? [el('h3', null, 'İzleyenler'), el('ul', { sinif: 'liste' }, izleyenler.map(satir))] : null,
      benHost() && v.oyuncular.length > 1 && el('button', { type: 'button', sinif: 'sade', 'data-k': 'cikarmodu', on: function () { cikarModu = !cikarModu; ciz(); } }, cikarModu ? 'Çıkarmayı bitir' : 'Oyuncu çıkar')];
  }
  function cikarDugmesi(id) { return onayli('Çıkar', 'Emin misin?', 'cikar', function () { yolla({ tip: 'CIKAR', hedef: id }); }); }

  /* ---------- Lobi ayarları ---------- */
  var SURE_ADI = {
    rol: 'Rolü görme', gece: 'Gece', geceMin: 'Gece en az', buyucu: 'Büyücü', sabah: 'Sabah duyurusu', avci: 'Avcı atışı', tartismaKisi: 'Toplantı, kişi başı',
    tartismaMin: 'Toplantı en az', tartismaMax: 'Toplantı en çok', oylama: 'Oylama', savunma: 'Savunma', oylama2: 'İkinci oylama', infaz: 'İnfaz duyurusu'
  };
  function dagilimMetni() {
    var a = v.ayar, n = Math.max(oyuncular().length, Motor.EN_AZ), ozel = Motor.OZEL.filter(function (r) { return a.roller[r]; });
    var koylu = n - a.vampir - ozel.length;
    return n + ' kişi: ' + ['Vampir x' + a.vampir].concat(ozel.map(function (r) { return R[r].ad; }), koylu > 0 ? ['Köylü x' + koylu] : []).join(', ');
  }
  function ayarUret() {
    var a = v.ayar, acik = iskelet.sureAcik;
    if (!benHost()) return el('section', { sinif: 'panel yigin' }, el('h3', null, 'Bu elin rolleri'), el('p', null, dagilimMetni()));
    function gonder(x) { yolla({ tip: 'AYAR', ayar: x }); }
    function kutu(k, metin, deger, fn) { return el('label', { sinif: 'satir' }, metin, el('input', { type: 'checkbox', 'data-k': k, checked: deger, degisince: function (e) { fn(e.target.checked); } })); }
    var d = el('details', { open: !!acik }, el('summary', null, 'Süreler (saniye)'), Object.keys(SURE_ADI).map(function (k) {
      var s = Motor.SURELER[k];
      return el('label', { sinif: 'satir' }, SURE_ADI[k], el('input', { type: 'number', inputmode: 'numeric', 'data-k': 's-' + k, min: s[1], max: s[2], value: a.sureler[k], degisince: function (e) {
        var x = {}, n = parseInt(e.target.value, 10); x[k] = isNaN(n) ? s[0] : n; e.target.value = Math.min(s[2], Math.max(s[1], x[k])); gonder({ sureler: x });
      } }));
    }));
    d.addEventListener('toggle', function () { if (iskelet) iskelet.sureAcik = d.open; });
    return el('section', { sinif: 'panel ayar' }, el('h3', null, 'Oyun ayarları'), el('p', { sinif: 'soluk' }, dagilimMetni()),
      el('div', { sinif: 'satir' }, 'Vampir sayısı', el('span', { sinif: 'adim' },
        el('button', { type: 'button', 'data-k': 'v-', 'aria-label': 'Vampir azalt', disabled: a.vampir <= 1, on: function () { gonder({ vampir: a.vampir - 1 }); } }, '−'), el('b', null, a.vampir),
        el('button', { type: 'button', 'data-k': 'v+', 'aria-label': 'Vampir artır', disabled: a.vampir >= 3, on: function () { gonder({ vampir: a.vampir + 1 }); } }, '+'))),
      Motor.OZEL.map(function (r) { return kutu('r-' + r, R[r].ad, a.roller[r], function (c) { var x = {}; x[r] = c; gonder({ roller: x }); }); }),
      !a.otomatik && el('button', { type: 'button', 'data-k': 'oto', on: function () { gonder({ otomatik: true }); } }, 'Önerilen dağılıma dön'),
      kutu('rolAc', 'Ölünce rol açıklansın', a.rolAciklansin, function (c) { gonder({ rolAciklansin: c }); }),
      kutu('oluGor', 'Ölüler rolleri görsün', a.olulerGorsun, function (c) { gonder({ olulerGorsun: c }); }), d);
  }

  /* ---------- Olay günlüğü ---------- */
  function gunlukUret() {
    if (!v.gunluk.length) return null;
    var parca = [], son = '', ul;
    v.gunluk.forEach(function (x) {
      var b = x.tur ? x.tur + (x.an === 'gece' ? '. gece' : '. gündüz') : 'Başlangıç';
      if (b !== son) { son = b; ul = el('ul'); parca.push(el('h3', null, b), ul); }
      ul.appendChild(el('li', null, x.metin));
    });
    var d = el('details', { sinif: 'panel gunluk', open: v.faz === 'BITTI' || !!iskelet.gunlukAcik }, el('summary', null, v.faz === 'BITTI' ? 'Gece gece ne oldu' : 'Olanlar'), parca);
    d.addEventListener('toggle', function () { if (iskelet && v && v.faz !== 'BITTI') iskelet.gunlukAcik = d.open; });
    return d;
  }

  /* ---------- Geri sayım: her seferinde zaman damgasından ---------- */
  function sayacCiz() {
    if (!iskelet || !v || !oturum) return;
    var s = iskelet.sayac;
    if (v.bitis == null) { s.textContent = ''; return; }
    var k = Math.max(0, Math.ceil((v.bitis - oturum.simdi()) / 1000));
    var m = Math.floor(k / 60) + ':' + ('0' + k % 60).slice(-2);
    if (s.textContent !== m) s.textContent = m;
    s.classList.toggle('az', k <= 10);
  }
  setInterval(sayacCiz, 250);

  /* ---------- Kurallar ---------- */
  function kurallariAc() {
    var d = $('kurallar'), s = v ? v.ayar.sureler : null;
    function sn(k) { return (s ? s[k] : Motor.SURELER[k][0]) + ' sn'; }
    d.replaceChildren(el('h2', { id: 'kurallar-baslik' }, 'Kurallar'),
      el('p', null, 'Köyün içine vampirler sızdı. Köylüler onları gündüz konuşup oylayarak bulmaya, vampirler ise geceleri köyü eksiltmeye çalışır.'),
      el('h3', null, 'Akış'),
      el('ol', null, [
        'Rol: Herkes rolünü gizlice görür (' + sn('rol') + ').',
        'Gece: Rolü olanlar hamle yapar (' + sn('gece') + '). Rolü olmayanlar da belli olmasın diye bir şüpheli işaretler. Sonra büyücünün sırası gelir (' + sn('buyucu') + ').',
        'Sabah: Gece ölenler duyurulur (' + sn('sabah') + '). Avcı öldüyse atışını yapar (' + sn('avci') + ').',
        'Köy toplantısı: Kişi başı ' + sn('tartismaKisi') + '; en az ' + sn('tartismaMin') + ', en çok ' + sn('tartismaMax') + '. Yarıdan fazlası hazırsa 10 saniyeye iner.',
        'Oylama: Açık oy (' + sn('oylama') + '). En çok oyu alan asılır. Çekimser oylar en çok oya eşit ya da fazlaysa kimse asılmaz.',
        'Eşitlik: Eşit kalanlar savunma yapar (' + sn('savunma') + '), sonra yalnız aralarında oylanır (' + sn('oylama2') + '). Yine eşitse kimse asılmaz.'
      ].map(function (t) { return el('li', null, t); })),
      el('h3', null, 'Yürüme ve seçim'),
      el('p', null, 'Karakterini ok tuşlarıyla ya da WASD ile, telefonda gitmek istediğin yere dokunarak yürüt. Bir evin kapısından girince o kişiyi seçersin; acelen varsa alttaki listeden seç. Gece kimse senin yürüdüğünü görmez, yalnız vampirler birbirini görür.'),
      el('h3', null, 'Kim kazanır'),
      el('p', null, 'Yaşayan vampir kalmazsa köy, vampir sayısı diğer yaşayanlara ulaşırsa vampirler kazanır. Soytarı oylamayla asılırsa tek başına kazanır.'),
      el('h3', null, 'Roller'),
      el('dl', null, Object.keys(R).map(function (r) { return [el('dt', null, R[r].ad), el('dd', null, R[r].aciklama + ' ' + R[r].kazanma)]; })),
      el('h3', null, 'İz sürücü neyi görür'),
      el('p', null, 'Ziyaret sayılanlar: vampirin seçtiği kurban, gözcünün baktığı kişi, doktorun koruduğu kişi, büyücünün iksir verdiği kişi (iki iksir birden kullandıysa zehirlediği). Köylü, uşak, avcı ve soytarı evinden çıkmaz; onların gece işareti ziyaret sayılmaz. Kendini koruyan doktor da evinden çıkmamış görünür.'),
      el('h3', null, 'Bağlantı'),
      el('p', null, 'Oyun, odayı kuranın cihazında çalışır; o sayfa açık kalmalı. Kopan oyuncu aynı linkle geri döner ve kaldığı yerden sürdürür. Süresi içinde dönmezse hamlesiz sayılır. Bağlanamıyorsan: ' + ONERI),
      el('button', { type: 'button', sinif: 'ana', on: function () { if (d.close) d.close(); else d.removeAttribute('open'); } }, 'Kapat'));
    if (d.open) return;
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    d.scrollTop = 0;
  }

  /* ---------- Sayfa yaşam döngüsü ---------- */
  var kilit = null;
  function uyanikTut() { // ekran kapanınca telefon bağlantıyı koparır
    if (!oturum || !navigator.wakeLock || document.visibilityState !== 'visible' || kilit) return;
    navigator.wakeLock.request('screen').then(function (k) { kilit = k; k.addEventListener('release', function () { kilit = null; }); }, function () { /* izin yok */ });
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && oturum) { oturum.uyan(); uyanikTut(); sayacCiz(); } });
  addEventListener('online', function () { if (oturum) oturum.uyan(); });
  addEventListener('pagehide', function () { if (oturum) oturum.kapat(false); }); // oda kimliği hemen boşalsın, yenileyince geri alınsın
  addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });

  eskileriSil();
  var linkKod = Ag.kodTemizle(parametre.get('oda')), aktif = sekme.oku('vk-aktif'), sonOda = kimlikDepo.oku('vk-son');
  if (!Ag.kodTam(linkKod)) linkKod = '';
  if (aktif && (!linkKod || linkKod === aktif.kod)) { if (aktif.host) hostGeriDon(aktif.kod); else katil(aktif.kod); }
  else if (linkKod && sonOda && sonOda.kod === linkKod && sonOda.host && kalici.oku(Ag.hostAnahtari(linkKod))) hostGeriDon(linkKod);
  else if (linkKod && kimlikDepo.oku('vk-kimlik-' + linkKod)) katil(linkKod);
  else girisCiz(linkKod);
})();
