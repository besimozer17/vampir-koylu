/* Vampir Köylü – saf oyun motoru.
   DOM yok, ağ yok. Zaman ve rastgelelik dışarıdan gelir: ctx = { simdi: ms, rastgele: () => [0,1) }.
   Durum (d) düz JSON'dur; hostta tutulur. Oyunculara yalnız gorunum(d, id) çıktısı gönderilir. */
(function (kok, fabrika) {
  if (typeof module === 'object' && module.exports) module.exports = fabrika();
  else kok.Motor = fabrika();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var EN_AZ = 5, EN_COK = 12, KISI_SINIRI = 24, AD_SINIRI = 14;
  var OYLAMA_BEKLE = 5000, GECE_BEKLE = 3000, HAZIR_SURE = 10000;

  var KOY_KAZANMA = 'Bütün vampirler ölünce köy kazanır.';
  var ROLLER = {
    vampir: { ad: 'Vampir', takim: 'vampir', aciklama: 'Her gece öteki vampirlerle birlikte bir kurban seçersin. Gündüz köylü gibi davran.', kazanma: 'Yaşayan vampir sayısı, yaşayan diğerlerinin sayısına ulaşınca kazanırsın.' },
    usak: { ad: 'Uşak', takim: 'vampir', aciklama: 'Vampirlerin kim olduğunu bilirsin, onlar seni bilmez. Gece hamlen yok; gözcüye "vampir değil" görünürsün. Vampirleri gündüz konuşarak koru.', kazanma: 'Vampirler kazanınca sen de kazanırsın (ölmüş olsan bile).' },
    koylu: { ad: 'Köylü', takim: 'koy', aciklama: 'Gece hamlen yok. Gündüz konuşarak ve oy vererek vampirleri bulursun.', kazanma: KOY_KAZANMA },
    gozcu: { ad: 'Gözcü', takim: 'koy', aciklama: 'Her gece bir kişiye bakar, vampir olup olmadığını öğrenirsin. Sonuçları yalnız sen görürsün.', kazanma: KOY_KAZANMA },
    doktor: { ad: 'Doktor', takim: 'koy', aciklama: 'Her gece bir kişiyi (istersen kendini) vampirlerden korursun. Aynı kişiyi üst üste iki gece koruyamazsın.', kazanma: KOY_KAZANMA },
    avci: { ad: 'Avcı', takim: 'koy', aciklama: 'Öldüğünde, gece ya da oylamada, kısa süre içinde bir kişiyi vurabilirsin.', kazanma: KOY_KAZANMA },
    izsurucu: { ad: 'İz Sürücü', takim: 'koy', aciklama: 'Her gece bir kişinin ayak izlerini sürersin. Sabah, o gece kimin evine gittiğini ya da evinden çıkmadığını öğrenirsin. O gece ölürsen sonuç alamazsın.', kazanma: KOY_KAZANMA },
    buyucu: { ad: 'Büyücü', takim: 'koy', aciklama: 'Oyun boyunca bir şifa ve bir zehir iksirin var. Gece kurbanı görür, şifayla kurtarabilir ya da zehirle birini öldürebilirsin.', kazanma: KOY_KAZANMA },
    soytari: { ad: 'Soytarı', takim: 'tek', aciklama: 'Tek başınasın. Kendini gündüz oylamasında astırmaya çalış. Gözcüye "vampir değil" görünürsün.', kazanma: 'Oylamayla asılırsan tek başına kazanırsın. Gece ölürsen kazanamazsın.' }
  };
  var OZEL = ['usak', 'gozcu', 'doktor', 'avci', 'izsurucu', 'buyucu', 'soytari'];

  // [varsayılan sn, en az, en çok]
  var SURELER = {
    rol: [15, 5, 60], gece: [40, 15, 180], geceMin: [15, 5, 60], buyucu: [20, 10, 90], sabah: [8, 4, 30],
    avci: [20, 10, 60], tartismaKisi: [30, 10, 120], tartismaMin: [120, 30, 600], tartismaMax: [300, 60, 900],
    oylama: [45, 15, 180], savunma: [30, 10, 120], oylama2: [30, 15, 120], infaz: [6, 4, 30]
  };
  var ATIS_SONUC_SN = 6;

  function kopya(x) { return JSON.parse(JSON.stringify(x)); }
  function bul(d, id) {
    if (typeof id !== 'string') return null;
    for (var i = 0; i < d.oyuncular.length; i++) if (d.oyuncular[i].id === id) return d.oyuncular[i];
    return null;
  }
  function kadro(d) { return d.oyuncular.filter(function (o) { return !o.izleyici && !o.cikarildi; }); }
  function canlilar(d) { return kadro(d).filter(function (o) { return o.canli; }); }
  function canliMi(d, id) { var o = bul(d, id); return !!o && o.canli && !o.izleyici && !o.cikarildi; }
  function adi(d, id) { var o = bul(d, id); return o ? o.ad : '?'; }
  function onalti(ctx, n) { var s = ''; while (s.length < n) s += Math.floor(ctx.rastgele() * 16).toString(16); return s; }
  function secRastgele(dizi, ctx) { return dizi[Math.floor(ctx.rastgele() * dizi.length)]; }

  function varsayilanDagilim(n) {
    var r = { usak: n === 6, gozcu: true, doktor: true, avci: n >= 7, izsurucu: n >= 7, buyucu: n >= 9, soytari: false };
    return { vampir: n <= 6 ? 1 : n <= 9 ? 2 : 3, roller: r };
  }
  function varsayilanAyar() {
    var s = {}, k;
    for (k in SURELER) s[k] = SURELER[k][0];
    var v = varsayilanDagilim(EN_AZ);
    return { otomatik: true, vampir: v.vampir, roller: v.roller, sureler: s, rolAciklansin: true, olulerGorsun: true };
  }
  function otoAyar(d) {
    if (!d.ayar.otomatik) return;
    var v = varsayilanDagilim(Math.min(EN_COK, Math.max(EN_AZ, kadro(d).length)));
    d.ayar.vampir = v.vampir; d.ayar.roller = v.roller;
  }
  function yerlestir(d) { d.oyuncular.forEach(function (o, i) { o.izleyici = i >= EN_COK; }); otoAyar(d); }

  function temizAd(ad) {
    // Denetim ve görünmez yön karakterleri ad taklidi için kullanılamasın.
    var s = String(ad == null ? '' : ad).replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim();
    return Array.from(s).slice(0, AD_SINIRI).join('').trim();
  }
  function tekilAd(d, ad) {
    function kucuk(s) { return s.toLocaleLowerCase('tr'); }
    function dolu(a) { return d.oyuncular.some(function (o) { return !o.cikarildi && kucuk(o.ad) === kucuk(a); }); }
    if (!dolu(ad)) return ad;
    for (var i = 2; ; i++) {
      var ek = ' ' + i, aday = Array.from(ad).slice(0, AD_SINIRI - ek.length).join('').trim() + ek;
      if (!dolu(aday)) return aday;
    }
  }

  function oyuncuYap(d, ad, jeton, ctx) {
    var id; do { id = 'o' + onalti(ctx, 8); } while (bul(d, id));
    return { id: id, ad: tekilAd(d, ad), jeton: jeton, bagli: true, canli: false, izleyici: false, cikarildi: false, hazir: false, rol: null };
  }

  function yeniOda(p, ctx) {
    var d = {
      sema: 1, kod: p.kod, oyunKimligi: onalti(ctx, 12), surum: 1, fazNo: 1, faz: 'LOBI', basladi: ctx.simdi, bitis: null,
      tur: 0, hostId: null, ayar: varsayilanAyar(), oyuncular: [], gece: null, oylar: {}, adaylar: null, sonDegisim: 0,
      sabah: null, infaz: null, atis: null, avci: null, donus: null, soytariAsildi: null,
      gozcuGecmis: [], izGecmis: [], doktorSon: null, iksir: { sifa: true, zehir: true }, gunluk: [], kazanan: null, kazananlar: []
    };
    var h = oyuncuYap(d, temizAd(p.ad) || 'Oyuncu', p.jeton, ctx);
    d.oyuncular.push(h); d.hostId = h.id;
    return d;
  }

  function jetonGecerli(j) { return typeof j === 'string' && j.length >= 16 && j.length <= 128; }

  /** Yeni kişi. Aynı jeton yeniden gelirse aynı oyuncu döner (tekrarlanan KATIL zararsız). */
  function katil(d, p, ctx) {
    if (!p || !jetonGecerli(p.jeton)) return { tamam: false, neden: 'gecersiz' };
    var eski = d.oyuncular.filter(function (o) { return o.jeton === p.jeton && !o.cikarildi; })[0];
    if (eski) { baglanti(d, eski.id, true); return { tamam: true, id: eski.id }; }
    var ad = temizAd(p.ad);
    if (!ad) return { tamam: false, neden: 'ad_bos' };
    if (d.oyuncular.filter(function (o) { return !o.cikarildi; }).length >= KISI_SINIRI) return { tamam: false, neden: 'oda_dolu' };
    var o = oyuncuYap(d, ad, p.jeton, ctx);
    o.izleyici = d.faz !== 'LOBI' || kadro(d).length >= EN_COK;
    d.oyuncular.push(o);
    if (d.faz === 'LOBI') otoAyar(d);
    d.surum++;
    return { tamam: true, id: o.id };
  }
  function yenidenBaglan(d, id, jeton) {
    var o = bul(d, id);
    if (!o || o.cikarildi || !jetonGecerli(jeton) || o.jeton !== jeton) return { tamam: false, neden: 'taninmadi' };
    baglanti(d, id, true);
    return { tamam: true, id: id };
  }
  function baglanti(d, id, bagli) {
    var o = bul(d, id);
    if (!o || o.bagli === bagli) return false;
    o.bagli = bagli; d.surum++;
    return true;
  }

  /** null = başlatılabilir, yoksa kullanıcıya gösterilecek neden. */
  function baslatEngeli(d) {
    var k = kadro(d), n = k.length, a = d.ayar;
    if (n < EN_AZ) return 'En az ' + EN_AZ + ' oyuncu gerekli (şu an ' + n + ').';
    if (n > EN_COK) return 'En çok ' + EN_COK + ' oyuncu olabilir.';
    var ozel = OZEL.filter(function (r) { return a.roller[r]; }).length;
    if (a.vampir + ozel > n) return 'Roller oyuncu sayısını aşıyor: ' + (a.vampir + ozel) + ' rol, ' + n + ' oyuncu.';
    if (a.vampir >= n - a.vampir) return n + ' kişide ' + a.vampir + ' vampir çok fazla.';
    var kopuk = k.filter(function (o) { return !o.bagli; });
    if (kopuk.length) return 'Bağlı değil: ' + kopuk.map(function (o) { return o.ad; }).join(', ') + '. Bekle ya da çıkar.';
    return null;
  }

  function yaz(d, an, gizli, metin) { d.gunluk.push({ tur: d.tur, an: an, gizli: gizli, metin: metin }); }

  function fazaGec(d, ctx, faz, sureMs) {
    d.faz = faz; d.fazNo++; d.basladi = ctx.simdi;
    d.bitis = sureMs == null ? null : ctx.simdi + sureMs;
    d.oyuncular.forEach(function (o) { o.hazir = false; });
  }
  function sn(d, ad) { return d.ayar.sureler[ad] * 1000; }

  function temizle(d, ctx) {
    d.oyunKimligi = onalti(ctx, 12); d.tur = 0; d.gece = null; d.oylar = {}; d.adaylar = null;
    d.sabah = d.infaz = d.atis = d.avci = d.donus = d.soytariAsildi = d.doktorSon = d.kazanan = null;
    d.gozcuGecmis = []; d.izGecmis = []; d.iksir = { sifa: true, zehir: true }; d.gunluk = []; d.kazananlar = [];
    d.oyuncular.forEach(function (o) { o.canli = false; o.rol = null; });
  }
  function baslat(d, ctx) {
    var k = kadro(d), torba = [], i, j, t;
    temizle(d, ctx);
    for (i = 0; i < d.ayar.vampir; i++) torba.push('vampir');
    OZEL.forEach(function (r) { if (d.ayar.roller[r]) torba.push(r); });
    while (torba.length < k.length) torba.push('koylu');
    for (i = torba.length - 1; i > 0; i--) { j = Math.floor(ctx.rastgele() * (i + 1)); t = torba[i]; torba[i] = torba[j]; torba[j] = t; }
    k.forEach(function (o, s) { o.rol = torba[s]; o.canli = true; });
    fazaGec(d, ctx, 'ROL', sn(d, 'rol'));
  }
  function lobiyeDon(d, ctx) {
    d.oyuncular = d.oyuncular.filter(function (o) { return !o.cikarildi; });
    temizle(d, ctx);
    yerlestir(d);
    fazaGec(d, ctx, 'LOBI', null);
  }

  function geceBasla(d, ctx) {
    d.tur++; d.sabah = d.infaz = d.atis = null; d.oylar = {}; d.adaylar = null;
    d.gece = { adim: 1, hamle: {}, sonDegisim: ctx.simdi, kurban: null, korunan: null, buyucu: null, enErken: 0 };
    fazaGec(d, ctx, 'GECE', sn(d, 'gece'));
  }
  /** Hamle yapabilecek büyücü (yaşıyor ve iksiri var) ya da null. */
  function etkinBuyucu(d) {
    if (!d.iksir.sifa && !d.iksir.zehir) return null;
    return canlilar(d).filter(function (o) { return o.rol === 'buyucu'; })[0] || null;
  }
  function buyucuAdimi(d, ctx) {
    var g = d.gece, sayim = {}, enCok = 0;
    canlilar(d).forEach(function (o) {
      var h = g.hamle[o.id]; if (!h || !h.hedef) return;
      if (o.rol === 'vampir') {
        sayim[h.hedef] = (sayim[h.hedef] || 0) + 1; enCok = Math.max(enCok, sayim[h.hedef]);
        yaz(d, 'gece', true, 'Vampir ' + o.ad + ' seçti: ' + adi(d, h.hedef));
      }
      if (o.rol === 'gozcu') {
        var v = bul(d, h.hedef).rol === 'vampir';
        d.gozcuGecmis.push({ tur: d.tur, id: h.hedef, vampir: v });
        yaz(d, 'gece', true, 'Gözcü ' + o.ad + ' baktı: ' + adi(d, h.hedef) + ' (' + (v ? 'vampir' : 'vampir değil') + ')');
      }
      if (o.rol === 'doktor') { g.korunan = h.hedef; yaz(d, 'gece', true, 'Doktor ' + o.ad + ' korudu: ' + adi(d, h.hedef)); }
    });
    d.doktorSon = g.korunan;
    var esit = Object.keys(sayim).filter(function (id) { return sayim[id] === enCok; });
    g.kurban = esit.length ? secRastgele(esit, ctx) : null;
    yaz(d, 'gece', true, g.kurban ? 'Vampirlerin kurbanı: ' + adi(d, g.kurban) : 'Vampirler kimseye saldırmadı.');
    g.adim = 2;
    var bekle = 6000 + Math.floor(ctx.rastgele() * 4001);
    g.enErken = ctx.simdi + bekle;
    fazaGec(d, ctx, 'GECE', etkinBuyucu(d) ? Math.max(sn(d, 'buyucu'), bekle) : bekle);
  }

  function oldur(d, id, an, sebep) {
    var o = bul(d, id);
    if (!o || !o.canli) return false;
    o.canli = false;
    yaz(d, an, false, o.ad + ' ' + sebep + (d.ayar.rolAciklansin ? ' (' + ROLLER[o.rol].ad + ')' : '') + '.');
    if (o.rol === 'avci') d.avci = { id: id };
    return true;
  }
  /** Bu gece kimin evine gitti? null = evinden çıkmadı. Rolsüzlerin "şüpheli" işareti ziyaret sayılmaz.
      iksirli: büyücünün gerçekten iksir verdiği kişi. */
  function ziyaret(d, id, iksirli) {
    var o = bul(d, id), h = d.gece.hamle[id], nere = null;
    if (o.rol === 'buyucu') nere = iksirli;
    else if (['vampir', 'gozcu', 'doktor', 'izsurucu'].indexOf(o.rol) >= 0) nere = h && h.hedef;
    return nere && nere !== id ? nere : null;
  }
  function geceCoz(d, ctx) {
    var g = d.gece, b = etkinBuyucu(d), h = b && g.buyucu, olen = [], sifa = false, iksirli = null;
    var iz = canlilar(d).filter(function (o) { return o.rol === 'izsurucu'; })[0], izlenen = iz && g.hamle[iz.id] && g.hamle[iz.id].hedef;
    if (h && h.sifa && d.iksir.sifa && g.kurban) {
      sifa = true; iksirli = g.kurban; d.iksir.sifa = false; yaz(d, 'gece', true, 'Büyücü ' + b.ad + ' şifa verdi: ' + adi(d, g.kurban));
    }
    if (g.kurban && canliMi(d, g.kurban) && !sifa) {
      if (g.korunan === g.kurban) yaz(d, 'gece', true, 'Doktor saldırıyı durdurdu: ' + adi(d, g.kurban));
      else olen.push(g.kurban);
    }
    if (h && h.zehir && d.iksir.zehir) {
      d.iksir.zehir = false; iksirli = h.zehir; yaz(d, 'gece', true, 'Büyücü ' + b.ad + ' zehirledi: ' + adi(d, h.zehir));
      if (olen.indexOf(h.zehir) < 0 && canliMi(d, h.zehir)) olen.push(h.zehir);
    }
    olen.sort(); // duyuru sırası ölüm nedenini ele vermesin
    olen.forEach(function (id) { oldur(d, id, 'gece', 'gece öldü'); });
    if (izlenen && iz.canli) {
      var nereye = ziyaret(d, izlenen, iksirli);
      d.izGecmis.push({ tur: d.tur, id: izlenen, nereye: nereye });
      yaz(d, 'gece', true, 'İz sürücü ' + iz.ad + ' izledi: ' + adi(d, izlenen) + ' (' + (nereye ? 'gittiği ev: ' + adi(d, nereye) : 'evinden çıkmadı') + ')');
    }
    if (!olen.length) yaz(d, 'gece', false, 'Bu gece kimse ölmedi.');
    d.sabah = { olenler: olen }; d.donus = 'TARTISMA';
    fazaGec(d, ctx, 'SABAH', sn(d, 'sabah'));
  }

  function kazanma(d) {
    var c = canlilar(d), v = c.filter(function (o) { return o.rol === 'vampir'; }).length;
    if (v === 0) return 'koy';
    if (v >= c.length - v) return 'vampir';
    return null;
  }
  function bitir(d, ctx, kazanan) {
    d.kazanan = kazanan;
    d.kazananlar = d.oyuncular.filter(function (o) {
      if (o.izleyici || o.cikarildi || !o.rol) return false;
      return kazanan === 'soytari' ? o.id === d.soytariAsildi : ROLLER[o.rol].takim === kazanan;
    }).map(function (o) { return o.id; });
    d.avci = null;
    fazaGec(d, ctx, 'BITTI', null);
  }
  /** Ölüm duyurusu bitti: önce soytarı, sonra avcı atışı, sonra kazanma denetimi, sonra sıradaki faz.
      Avcının atışı dengeyi değiştirebilir; o yüzden vampir üstünlüğü atıştan sonra sayılır.
      Hiç vampir kalmadıysa atış sonucu değiştiremez, oyun hemen biter. */
  function sonrasi(d, ctx) {
    if (d.soytariAsildi) return bitir(d, ctx, 'soytari');
    var k = kazanma(d);
    if (d.avci && k !== 'koy') return fazaGec(d, ctx, 'AVCI', sn(d, 'avci'));
    if (k) return bitir(d, ctx, k);
    if (d.donus === 'GECE') return geceBasla(d, ctx);
    d.sabah = d.atis = null;
    var s = d.ayar.sureler;
    fazaGec(d, ctx, 'TARTISMA', Math.min(s.tartismaMax, Math.max(s.tartismaMin, canlilar(d).length * s.tartismaKisi)) * 1000);
  }
  function avciAtisi(d, ctx, hedef) {
    var avci = d.avci.id, an = d.donus === 'GECE' ? 'gunduz' : 'gece';
    d.avci = null;
    d.atis = { avci: avci, hedef: hedef };
    if (hedef) oldur(d, hedef, an, 'avcı ' + adi(d, avci) + ' tarafından vuruldu');
    else yaz(d, an, false, 'Avcı ' + adi(d, avci) + ' kimseyi vurmadı.');
    fazaGec(d, ctx, 'ATIS_SONUC', ATIS_SONUC_SN * 1000);
  }

  function oylamaBasla(d, ctx, ikinci) {
    if (!ikinci) d.adaylar = null;
    d.oylar = {}; d.sonDegisim = ctx.simdi;
    fazaGec(d, ctx, ikinci ? 'OYLAMA2' : 'OYLAMA', sn(d, ikinci ? 'oylama2' : 'oylama'));
  }
  function oySay(d, ctx) {
    var sayim = {}, cekimser = 0, enCok = 0, dokum = [];
    canlilar(d).forEach(function (o) {
      var h = d.oylar[o.id]; if (!h) return;
      dokum.push(o.ad + ' → ' + (h === 'cekimser' ? 'çekimser' : adi(d, h)));
      if (h === 'cekimser') { cekimser++; return; }
      sayim[h] = (sayim[h] || 0) + 1; enCok = Math.max(enCok, sayim[h]);
    });
    yaz(d, 'gunduz', false, (d.faz === 'OYLAMA2' ? 'İkinci oylama: ' : 'Oylama: ') + (dokum.join(', ') || 'kimse oy vermedi') + '.');
    var esit = Object.keys(sayim).filter(function (id) { return sayim[id] === enCok; });
    if (!enCok && !cekimser) return infaz(d, ctx, null, 'oy_yok');
    if (cekimser >= enCok) return infaz(d, ctx, null, 'cekimser');
    if (esit.length === 1) return infaz(d, ctx, esit[0], 'oy');
    if (d.faz === 'OYLAMA') { d.adaylar = esit; return fazaGec(d, ctx, 'SAVUNMA', sn(d, 'savunma')); }
    infaz(d, ctx, null, 'esit');
  }
  function infaz(d, ctx, id, neden) {
    d.infaz = { id: id, neden: neden }; d.donus = 'GECE'; d.adaylar = null;
    if (id) { oldur(d, id, 'gunduz', 'asıldı'); if (bul(d, id).rol === 'soytari') d.soytariAsildi = id; }
    else yaz(d, 'gunduz', false, 'Kimse asılmadı.');
    fazaGec(d, ctx, 'INFAZ', sn(d, 'infaz'));
  }

  /** Tek geçiş dener; bir şey değiştiyse true. */
  function adim(d, ctx) {
    var t = ctx.simdi, doldu = d.bitis != null && t >= d.bitis, c, g = d.gece;
    switch (d.faz) {
      case 'ROL':
        if (doldu || canlilar(d).every(function (o) { return o.hazir; })) { geceBasla(d, ctx); return true; }
        return false;
      case 'GECE':
        if (g.adim === 1) {
          c = canlilar(d).every(function (o) { return !!g.hamle[o.id]; });
          if (doldu || (c && t >= d.basladi + sn(d, 'geceMin') && t >= g.sonDegisim + GECE_BEKLE)) { buyucuAdimi(d, ctx); return true; }
          return false;
        }
        if (doldu || (t >= g.enErken && (g.buyucu || !etkinBuyucu(d)))) { geceCoz(d, ctx); return true; }
        return false;
      case 'SABAH': case 'INFAZ': case 'ATIS_SONUC':
        if (doldu) { sonrasi(d, ctx); return true; }
        return false;
      case 'AVCI':
        if (doldu) { avciAtisi(d, ctx, null); return true; }
        return false;
      case 'TARTISMA':
        if (doldu) { oylamaBasla(d, ctx, false); return true; }
        c = canlilar(d);
        if (d.bitis > t + HAZIR_SURE && c.filter(function (o) { return o.hazir; }).length * 2 > c.length) { d.bitis = t + HAZIR_SURE; return true; }
        return false;
      case 'SAVUNMA':
        if (doldu) { oylamaBasla(d, ctx, true); return true; }
        return false;
      case 'OYLAMA': case 'OYLAMA2':
        if (doldu || (t >= d.sonDegisim + OYLAMA_BEKLE && canlilar(d).every(function (o) { return !!d.oylar[o.id]; }))) { oySay(d, ctx); return true; }
        return false;
    }
    return false;
  }
  /** Zamanı ilerletir. Süre çoktan geçmişse (host yenilendi) hemen bir sonraki faza geçer. */
  function tik(d, ctx) {
    var degisti = false;
    for (var i = 0; i < 20 && adim(d, ctx); i++) degisti = true;
    if (degisti) d.surum++;
    return degisti;
  }

  function cikar(d, id, ctx) {
    var o = bul(d, id);
    if (!o || o.cikarildi) return 'gecersiz_hedef';
    if (id === d.hostId) return 'yetkisiz';
    if (d.faz === 'LOBI' || o.izleyici) {
      d.oyuncular = d.oyuncular.filter(function (x) { return x !== o; });
      if (d.faz === 'LOBI') yerlestir(d);
      return null;
    }
    var canliydi = o.canli, k;
    o.cikarildi = true; o.canli = false; o.bagli = false; o.jeton = null;
    if (d.faz === 'BITTI') return null;
    yaz(d, d.faz === 'GECE' || d.faz === 'ROL' ? 'gece' : 'gunduz', false, o.ad + ' oyundan çıkarıldı' + (canliydi && d.ayar.rolAciklansin ? ' (' + ROLLER[o.rol].ad + ')' : '') + '.');
    if (d.avci && d.avci.id === id) { d.avci = null; if (d.faz === 'AVCI') { sonrasi(d, ctx); return null; } }
    if (!canliydi) return null;
    if (d.faz === 'GECE') {
      var g = d.gece;
      delete g.hamle[id];
      for (k in g.hamle) if (g.hamle[k].hedef === id) delete g.hamle[k];
      if (g.buyucu && g.buyucu.zehir === id) g.buyucu = null;
      if (g.kurban === id) { g.kurban = null; if (g.buyucu) g.buyucu.sifa = false; }
    }
    delete d.oylar[id];
    for (k in d.oylar) if (d.oylar[k] === id) delete d.oylar[k];
    if (d.adaylar) d.adaylar = d.adaylar.filter(function (x) { return x !== id; });
    d.sonDegisim = ctx.simdi;
    // Duyuru fazlarında ve avcı atışında denetim fazın sonunda yapılır.
    if (['SABAH', 'INFAZ', 'ATIS_SONUC', 'AVCI'].indexOf(d.faz) < 0 && (k = kazanma(d))) bitir(d, ctx, k);
    return null;
  }

  function ayarla(d, a) {
    var y = d.ayar, k, s, dagilim = false;
    if (!a || typeof a !== 'object') return 'gecersiz';
    if (typeof a.vampir === 'number' && isFinite(a.vampir)) { y.vampir = Math.min(3, Math.max(1, Math.round(a.vampir))); dagilim = true; }
    if (a.roller && typeof a.roller === 'object') OZEL.forEach(function (r) { if (typeof a.roller[r] === 'boolean') { y.roller[r] = a.roller[r]; dagilim = true; } });
    if (dagilim) y.otomatik = false;
    if (a.otomatik === true) y.otomatik = true;
    if (a.sureler && typeof a.sureler === 'object') for (k in SURELER) {
      s = a.sureler[k];
      if (typeof s === 'number' && isFinite(s)) y.sureler[k] = Math.min(SURELER[k][2], Math.max(SURELER[k][1], Math.round(s)));
    }
    y.sureler.geceMin = Math.min(y.sureler.geceMin, y.sureler.gece);
    y.sureler.tartismaMax = Math.max(y.sureler.tartismaMax, y.sureler.tartismaMin);
    if (typeof a.rolAciklansin === 'boolean') y.rolAciklansin = a.rolAciklansin;
    if (typeof a.olulerGorsun === 'boolean') y.olulerGorsun = a.olulerGorsun;
    otoAyar(d);
    return null;
  }

  function geceHamle(d, o, m, ctx) {
    var g = d.gece, h = m.hedef == null ? null : m.hedef, eski;
    if (d.faz !== 'GECE') return 'yanlis_faz';
    if (g.adim === 2) {
      var b = etkinBuyucu(d);
      if (!b || b.id !== o.id) return 'sira_degil';
      var sifa = m.sifa === true, zehir = m.zehir == null ? null : m.zehir;
      if (sifa && !d.iksir.sifa) return 'iksir_yok';
      if (sifa && !g.kurban) return 'kurban_yok';
      if (zehir !== null && !d.iksir.zehir) return 'iksir_yok';
      if (zehir !== null && (!canliMi(d, zehir) || zehir === o.id)) return 'gecersiz_hedef';
      if (g.buyucu && g.buyucu.sifa === sifa && g.buyucu.zehir === zehir) return 'ayni';
      g.buyucu = { sifa: sifa, zehir: zehir };
      return null;
    }
    if (h !== null && !canliMi(d, h)) return 'gecersiz_hedef';
    if (o.rol === 'vampir') {
      if (h === null) return 'hedef_gerekli';
      if (bul(d, h).rol === 'vampir') return 'takim_arkadasi';
    } else if (o.rol === 'doktor') {
      if (h !== null && h === d.doktorSon) return 'ust_uste_koruma';
    } else if (h === o.id) return 'kendin_olmaz';
    eski = g.hamle[o.id];
    if (eski && eski.hedef === h) return 'ayni';
    g.hamle[o.id] = { hedef: h }; g.sonDegisim = ctx.simdi;
    return null;
  }
  function oyVer(d, o, m, ctx) {
    if (d.faz !== 'OYLAMA' && d.faz !== 'OYLAMA2') return 'yanlis_faz';
    var h = m.hedef;
    if (h !== 'cekimser') {
      if (!canliMi(d, h)) return 'gecersiz_hedef';
      if (h === o.id) return 'kendin_olmaz';
      if (d.faz === 'OYLAMA2' && d.adaylar.indexOf(h) < 0) return 'aday_degil';
    }
    if (d.oylar[o.id] === h) return 'ayni';
    d.oylar[o.id] = h; d.sonDegisim = ctx.simdi;
    return null;
  }

  var HOST_ISI = ['AYAR', 'BASLAT', 'CIKAR', 'YENIDEN', 'LOBIYE_DON'];
  /** Oyuncu niyeti. id bağlantıdan gelir, mesajdan ASLA okunmaz.
      Dönen: { tamam, degisti, neden }. Aynı hamlenin tekrarı tamam=true sayılır ama durumu değiştirmez. */
  function uygula(d, id, m, ctx) {
    var degisti = tik(d, ctx), neden = isle(d, id, m, ctx);
    if (!neden) { d.surum++; tik(d, ctx); degisti = true; }
    if (neden === 'ayni') neden = null;
    return { tamam: !neden, degisti: degisti, neden: neden || null };
  }
  function isle(d, id, m, ctx) {
    var o = bul(d, id), e;
    if (!o || o.cikarildi) return 'yetkisiz';
    if (!m || typeof m !== 'object' || typeof m.tip !== 'string') return 'gecersiz';
    if (HOST_ISI.indexOf(m.tip) >= 0) {
      if (id !== d.hostId) return 'yetkisiz';
      if (m.tip === 'CIKAR') return cikar(d, m.hedef, ctx);
      if (m.tip === 'AYAR') return d.faz === 'LOBI' ? ayarla(d, m.ayar) : 'yanlis_faz';
      if (m.tip === 'BASLAT') {
        if (d.faz !== 'LOBI') return 'yanlis_faz';
        if (baslatEngeli(d)) return 'baslatilamaz';
        baslat(d, ctx); return null;
      }
      if (d.faz !== 'BITTI') return 'yanlis_faz';
      lobiyeDon(d, ctx);
      // Kadro değiştiyse ve ayar uymuyorsa lobide kalınır; neden orada yazar.
      if (m.tip === 'YENIDEN' && !baslatEngeli(d)) baslat(d, ctx);
      return null;
    }
    if (m.tip === 'AYRIL') {
      if (id === d.hostId) return 'yetkisiz';
      if (d.faz === 'LOBI' || d.faz === 'BITTI' || o.izleyici) return cikar(d, id, ctx);
      return baglanti(d, id, false) ? null : 'ayni';
    }
    if (m.oyun !== d.oyunKimligi) return 'eski_oyun';
    if (m.fazNo !== d.fazNo) return 'eski_faz';
    if (o.izleyici) return 'izleyici';
    if (m.tip === 'AVCI_ATIS') {
      if (d.faz !== 'AVCI') return 'yanlis_faz';
      if (!d.avci || d.avci.id !== id) return 'yetkisiz';
      e = m.hedef == null ? null : m.hedef;
      if (e !== null && !canliMi(d, e)) return 'gecersiz_hedef';
      avciAtisi(d, ctx, e); return null;
    }
    if (!o.canli) return 'olu';
    if (m.tip === 'HAZIR') {
      if (d.faz !== 'ROL' && d.faz !== 'TARTISMA') return 'yanlis_faz';
      e = m.deger !== false;
      if (o.hazir === e) return 'ayni';
      o.hazir = e; return null;
    }
    if (m.tip === 'GECE_HAMLE') return geceHamle(d, o, m, ctx);
    if (m.tip === 'OY') return oyVer(d, o, m, ctx);
    return 'gecersiz';
  }

  /* ---------- Karakter konumları ----------
     Oyun durumunun parçası değildir: kaydedilmez, sürümü artırmaz, gorunum'a girmez. */
  var ALAN = { x0: 16, x1: 784, y0: 270, y1: 486 };
  function konumTemizle(p) {
    if (!p || typeof p.x !== 'number' || typeof p.y !== 'number' || !isFinite(p.x) || !isFinite(p.y)) return null;
    return { x: Math.round(Math.min(ALAN.x1, Math.max(ALAN.x0, p.x))), y: Math.round(Math.min(ALAN.y1, Math.max(ALAN.y0, p.y))) };
  }
  /** Bu oyuncunun konumunu görebilecekler. Gece yalnız canlı vampirler birbirini görür. */
  function konumAlicilari(d, id) {
    var o = bul(d, id);
    if (!o || o.izleyici || o.cikarildi || (d.faz !== 'LOBI' && !o.canli)) return [];
    var alan = d.oyuncular.filter(function (x) { return x.id !== id && !x.cikarildi; });
    if (d.faz === 'GECE') alan = o.rol === 'vampir' ? alan.filter(function (x) { return x.canli && x.rol === 'vampir'; }) : [];
    return alan.map(function (x) { return x.id; });
  }

  /** Bir oyuncunun görmeye hakkı olan her şey; ağa çıkan tek durum budur. */
  function gorunum(d, id) {
    var ben = bul(d, id), oyunda = d.faz !== 'LOBI', bitti = d.faz === 'BITTI', oy = {}, k;
    if (!ben) return null;
    // Atış bekleyen avcı ölü sayılmaz: rolleri görüp öyle vuramasın.
    var atisBekliyor = !!(d.avci && d.avci.id === id);
    var hepsi = bitti || (oyunda && !!ben.rol && !ben.canli && !ben.cikarildi && !atisBekliyor && d.ayar.olulerGorsun);
    for (k in d.oylar) if (d.oylar[k] !== 'cekimser') oy[d.oylar[k]] = (oy[d.oylar[k]] || 0) + 1;

    var g = {
      kod: d.kod, oyunKimligi: d.oyunKimligi, surum: d.surum, fazNo: d.fazNo, faz: d.faz, tur: d.tur, hostId: d.hostId,
      bitis: d.bitis, ayar: kopya(d.ayar),
      oyuncular: d.oyuncular.map(function (o) {
        var c = { id: o.id, ad: o.ad, bagli: o.bagli, canli: o.canli, izleyici: o.izleyici, cikarildi: o.cikarildi, hazir: o.hazir };
        if (oy[o.id]) c.oy = oy[o.id];
        if (d.oylar[o.id]) c.oyu = d.oylar[o.id];
        if (o.rol && (hepsi || (oyunda && !o.canli && d.ayar.rolAciklansin))) c.rol = o.rol;
        return c;
      }),
      gunluk: d.gunluk.filter(function (x) { return bitti || !x.gizli; }).map(function (x) { return { tur: x.tur, an: x.an, metin: x.metin }; }),
      ben: { id: ben.id, ad: ben.ad, canli: ben.canli, izleyici: ben.izleyici, hazir: ben.hazir }
    };
    if (d.faz === 'LOBI') g.engel = baslatEngeli(d);
    if (d.faz === 'SABAH') g.sabah = kopya(d.sabah);
    if (d.faz === 'INFAZ') g.infaz = kopya(d.infaz);
    if (d.faz === 'AVCI') g.avci = d.avci.id;
    if (d.faz === 'ATIS_SONUC') g.atis = kopya(d.atis);
    if (d.adaylar) g.adaylar = d.adaylar.slice();
    if (bitti) { g.kazanan = d.kazanan; g.kazananlar = d.kazananlar.slice(); }
    if (d.faz === 'GECE') {
      g.adim = d.gece.adim;
      // İkinci adımın süresi büyücünün yaşadığını belli eder: yalnız büyücüye gönderilir.
      if (g.adim === 2) g.bitis = null;
      else {
        g.hamleToplam = canlilar(d).length;
        g.hamleYapan = canlilar(d).filter(function (o) { return !!d.gece.hamle[o.id]; }).length;
      }
    }
    if (!ben.rol || !oyunda) return g;

    var b = g.ben; b.rol = ben.rol;
    if (ben.rol === 'vampir' || ben.rol === 'usak') b.vampirler = d.oyuncular.filter(function (o) { return o.rol === 'vampir'; }).map(function (o) { return o.id; });
    if (ben.rol === 'gozcu') b.gozcu = kopya(d.gozcuGecmis);
    if (ben.rol === 'izsurucu') b.iz = kopya(d.izGecmis);
    if (ben.rol === 'doktor') b.doktorSon = d.doktorSon;
    if (ben.rol === 'buyucu') b.iksir = kopya(d.iksir);
    if (d.faz !== 'GECE' || !ben.canli) return g;
    if (g.adim === 1) b.hamle = d.gece.hamle[id] || null;
    if (ben.rol === 'vampir') {
      b.takimSecim = {};
      b.vampirler.forEach(function (v) { if (d.gece.hamle[v]) b.takimSecim[v] = d.gece.hamle[v].hedef; });
      if (g.adim === 2) b.kurban = d.gece.kurban;
    }
    if (ben.rol === 'buyucu' && g.adim === 2) {
      b.kurban = d.gece.kurban; b.hamle = d.gece.buyucu; b.sira = !!etkinBuyucu(d);
      if (b.sira) g.bitis = d.bitis;
    }
    return kopya(g);
  }

  return {
    EN_AZ: EN_AZ, EN_COK: EN_COK, AD_SINIRI: AD_SINIRI, ROLLER: ROLLER, OZEL: OZEL, SURELER: SURELER,
    varsayilanDagilim: varsayilanDagilim, temizAd: temizAd, yeniOda: yeniOda, katil: katil, yenidenBaglan: yenidenBaglan,
    baglanti: baglanti, baslatEngeli: baslatEngeli, uygula: uygula, tik: tik, gorunum: gorunum, konumTemizle: konumTemizle, konumAlicilari: konumAlicilari, bul: bul, canlilar: canlilar
  };
});
