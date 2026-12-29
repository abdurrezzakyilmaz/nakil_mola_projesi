// NakilMola sefer planlayıcı
// Yasal kurallar: aralıksız en fazla 4,5 saat sürüş -> 45 dk mola (15 + 30 olarak bölünebilir),
// günlük en fazla 9 saat sürüş (haftada 2 kez 10 saat) -> en az 11 saat (kısaltılmış 9 saat) dinlenme.
// Planlama üç adımda yapılır:
//   rota(noktalar)                      -> güzergâh noktaları ve kilometreler
//   otoMola(rota, baslangic, ayar, ts)  -> kurala uygun molalar (otomatik)
//   zamanla(rota, molalar, baslangic, ayar) -> saatler, özet ve kural uyarıları
// Kullanıcı molaları elle değiştirebilir; zamanla() her seferinde kuralları yeniden kontrol eder.
(function () {
  const IL = window.NM_IL, ILCE = window.NM_ILCE;
  const F = 1.3, R = 6371, rad = Math.PI / 180;
  const VARSAYILAN = { hiz: 65, gunluk: 540, aralik: 270, geceYok: false, ogle: 12 * 60, aksam: 19 * 60 };
  // Yer: [etiket, enlem, boylam, il, kısa ad]
  const YER = [...IL.map(x => [x[0], x[1], x[2], x[0], x[0]]), ...ILCE.map(x => [`${x[0]}, ${x[1]}`, x[2], x[3], x[1], x[0]])]
    .sort((a, b) => a[0].localeCompare(b[0], 'tr'));
  const lc = v => (v || '').trim().toLocaleLowerCase('tr');
  const bul = v => { const k = lc(v); return YER.find(y => lc(y[0]) === k) || YER.find(y => lc(y[4]) === k) || null; };
  const hav = (a, b) => { const dl = (b[1] - a[1]) * rad, dn = (b[2] - a[2]) * rad; const h = Math.sin(dl / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const xy = (p, lat0) => [p[2] * 111.32 * Math.cos(lat0 * rad), -p[1] * 110.57];
  const back = w => { const v = (w.toLocaleLowerCase('tr').match(/[aıoueiöü]/g) || ['a']).pop(); return 'aıou'.includes(v); };
  const sert = w => 'çfhkpsşt'.includes(w.slice(-1).toLocaleLowerCase('tr'));
  const den = w => w + "'" + (sert(w) ? 't' : 'd') + (back(w) ? 'an' : 'en');
  const ye = w => w + "'" + ('aıoueiöü'.includes(w.slice(-1).toLocaleLowerCase('tr')) ? 'y' : '') + (back(w) ? 'a' : 'e');
  const saat = m => { m = Math.round(m); return String(Math.floor(((m % 1440) + 1440) % 1440 / 60)).padStart(2, '0') + ':' + String(((m % 60) + 60) % 60).padStart(2, '0'); };
  const gun = m => Math.floor(Math.round(m) / 1440);
  const sure = m => { m = Math.round(m); return Math.floor(m / 60) + ' sa ' + (m % 60) + ' dk'; };
  const molaTipi = dk => dk >= 540 ? 'Gece konaklama' : dk >= 45 ? 'Zorunlu mola' : dk >= 30 ? 'Zorunlu mola' : 'Kısa mola';

  // ---------- 1) Rota ----------
  // noktalar: [YER, YER, ...] (kalkış, ara duraklar, varış)
  function bacak(A, B) {
    const lat0 = (A[1] + B[1]) / 2, a = xy(A, lat0), b = xy(B, lat0), dx = b[0] - a[0], dy = b[1] - a[1], LL = Math.hypot(dx, dy) || 1;
    let wp = IL.filter(c => c[0] !== A[3] && c[0] !== B[3]).map(c => {
      const p = xy(c, lat0); const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / LL / LL;
      const d = Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / LL; return { c: [c[0], c[1], c[2], c[0], 0, null], t, d };
    }).filter(o => o.t > 0.04 && o.t < 0.96 && o.d < Math.max(35, LL * 0.09) && hav(o.c, A) > 25 && hav(o.c, B) > 25);
    return wp.sort((x, y) => x.d - y.d).slice(0, 9).sort((x, y) => x.t - y.t).map(o => o.c);
  }
  function rota(noktalar) {
    const U = noktalar.map(y => [y[4], y[1], y[2], y[3], 0, y[4] !== y[3] ? y[4] : null, true, y[0]]);
    let pts = [U[0]];
    for (let i = 1; i < U.length; i++) pts.push(...bacak(U[i - 1], U[i]), U[i]);
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i], n = Math.ceil(hav(p, q) * F / 110);
      for (let j = 1; j < n; j++) {
        const f = j / n, la = p[1] + (q[1] - p[1]) * f, lo = p[2] + (q[2] - p[2]) * f;
        let yk = null, yd = 1e9; for (const z of ILCE) { const dd = (z[2] - la) ** 2 + ((z[3] - lo) * .78) ** 2; if (dd < yd) { yd = dd; yk = z; } }
        const yakin = Math.sqrt(yd) * 111 < 30;
        out.push([yakin ? `${yk[0]} (${yk[1]})` : `${p[0]}–${q[0]} arası`, la, lo, yakin ? yk[1] : (f < .5 ? p : q)[3], 1, yakin ? yk[0] : null]);
      }
      out.push(q);
    }
    const KM = [0]; for (let i = 1; i < out.length; i++) KM.push(KM[i - 1] + hav(out[i - 1], out[i]) * F);
    return { pts: out, KM, A: U[0], B: U[U.length - 1], vias: U.slice(1, -1), etiketA: noktalar[0][0], etiketB: noktalar[noktalar.length - 1][0] };
  }

  // ---------- 2) Tesis seçimi ----------
  function uygunTesisler(tesisler, nokta) {
    const il = nokta[3], ilce = nokta[5];
    return tesisler.filter(t => t.il === il && t.agir).sort((a, b) =>
      ((b.ilce === ilce) - (a.ilce === ilce)) || ((b.bos > 0) - (a.bos > 0)) || b.puan - a.puan);
  }
  function tesisSec(tesisler, nokta, pref) {
    const L = uygunTesisler(tesisler, nokta).filter(t => t.bos > 0);
    const ilce = nokta[5];
    const gruplar = ilce ? [L.filter(t => t.ilce === ilce), L] : [L.filter(t => !t.ilce), L];
    for (const G of gruplar) for (const p of pref) { const c = G.find(t => t.alt === p); if (c) return c; }
    return null;
  }

  // ---------- 3) Otomatik molalar ----------
  function otoMola(r, baslangic, ayar, tesisler) {
    ayar = { ...VARSAYILAN, ...ayar };
    const { pts, KM } = r, V = ayar.hiz, M = [];
    let t = baslangic, per = 0, day = 0, split = false;
    for (let i = 0; i < pts.length - 1; i++) {
      const m = (KM[i + 1] - KM[i]) / V * 60;
      if (i > 0) {
        const tod = ((t % 1440) + 1440) % 1440, bitis = tod + m;
        const geceGirer = ayar.geceYok && (tod >= 22 * 60 || tod < 6 * 60 || bitis > 22 * 60);
        const yemekVakti = [ayar.ogle, ayar.aksam].some(y => tod >= y - 45 && tod <= y + 120);
        let mola = null;
        const kalan = (KM[KM.length - 1] - KM[i]) / V * 60;
        const uzatilir = ayar.uzat !== false && day + kalan <= 600;
        if ((day + m > ayar.gunluk && !uzatilir) || geceGirer) {
          let dk = 660; const b2 = (t + 660) % 1440;
          if (ayar.geceYok || b2 >= 22 * 60 || b2 < 5 * 60) { const sabah = ((6 * 60 - ((t % 1440) + 1440) % 1440) + 1440) % 1440; dk = Math.max(660, sabah); }
          dk = Math.ceil(dk);
          mola = { c: i, dk, tip: 'Gece konaklama', tesis: tesisSec(tesisler, pts[i], ['Konaklama']) };
          per = 0; day = 0; split = false;
        } else if (per + m > ayar.aralik) {
          const dk = split ? 30 : 45;
          mola = { c: i, dk: yemekVakti ? Math.max(dk, 45) : dk, tip: yemekVakti ? 'Yemek molası' : 'Zorunlu mola',
            tesis: tesisSec(tesisler, pts[i], yemekVakti ? ['Lokanta', 'Pide & Kebap', 'Dinlenme Tesisi'] : ['Otopark', 'Dinlenme Tesisi']) };
          per = 0; split = false;
        } else if (!split && per >= ayar.aralik * 0.55) {
          mola = { c: i, dk: 15, tip: 'Kısa mola', tesis: tesisSec(tesisler, pts[i], ['Kafe & Çay Ocağı', 'Dinlenme Tesisi']) };
          split = true;
        }
        if (mola) { M.push(mola); t += mola.dk; }
      }
      t += m; per += m; day += m;
    }
    return M;
  }

  // ---------- 4) Zamanlama + kural kontrolü ----------
  function molaAdi(m, nokta) { return m.tesis ? m.tesis.ad : (nokta[4] ? `${nokta[0]} dinlenme alanı` : `${nokta[0]} dinlenme alanı`); }
  function molaUcreti(m) { if (!m.tesis) return 0; if (m.tip === 'Kısa mola') return Math.min(m.tesis.fiyat, 120); if (m.tip === 'Zorunlu mola' && m.tesis.tur === 'Otopark') return Math.min(m.tesis.fiyat, 250); return m.tesis.fiyat; }
  function zamanla(r, molalar, baslangic, ayar) {
    ayar = { ...VARSAYILAN, ...ayar };
    const { pts, KM } = r, V = ayar.hiz, byC = new Map(molalar.map(m => [m.c, m]));
    const S = [], uyarilar = [];
    let t = baslangic, cont = 0, day = 0, split = false, gunNo = 1, contBas = 0, dayBas = 0; const uzatildi = new Set();
    const ekle = o => { o.t0 = t; o.dur = o.dk || 0; t += o.dur; o.t1 = t; o.km = Math.round(KM[o.c]); S.push(o); };
    ekle({ k: 'start', c: 0, ad: `${den(r.A[0])} hareket`, d: "Yük kontrolü yapıldı, sefer başladı.", dk: 0 });
    for (let i = 0; i < pts.length - 1; i++) {
      if (i > 0) {
        const m = byC.get(i), p = pts[i];
        if (m) {
          const tip = m.tip || molaTipi(m.dk);
          const o = { k: 'mola', c: i, dk: m.dk, tip, tesis: m.tesis || null, elle: !!m.elle, gece: m.dk >= 540, ad: molaAdi(m, p), tur: m.tesis ? m.tesis.alt : 'Yol kenarı', tl: molaUcreti({ ...m, tip }) };
          // kural etkisi
          if (m.dk >= 540) { o.d = `Gece dinlenmesi (${sure(m.dk)}). Günlük ve aralıksız sürüş sıfırlandı. O güne kadar sürüş: ${sure(day)}.`; if (m.dk < 660) o.d += ' Kısaltılmış dinlenme (9–11 saat).'; cont = 0; day = 0; split = false; contBas = KM[i]; dayBas = KM[i]; gunNo++; }
          else if (m.dk >= 45) { o.d = `45 dakikalık mola şartı karşılandı (son moladan beri ${sure(cont)} sürüş).`; cont = 0; split = false; contBas = KM[i]; }
          else if (m.dk >= 30 && split) { o.d = `Bölünmüş molanın ikinci kısmı (30 dk): mola şartı tamamlandı (${sure(cont)} sürüş).`; cont = 0; split = false; contBas = KM[i]; }
          else if (m.dk >= 15 && !split) { o.d = 'Bölünmüş molanın ilk kısmı (15 dk). Sonra en az 30 dk daha mola gerekir.'; split = true; }
          else { o.d = 'Kısa duraklama; yasal mola sayılmaz.'; }
          if (tip === 'Yemek molası') o.d = 'Yemek molası. ' + o.d;
          ekle(o);
        } else ekle({ k: 'gec', c: i, ad: p[4] ? p[0] : `${p[0]} geçişi`, sanal: !!p[4], ara: !!p[6], d: p[6] ? 'Ara durak.' : 'Mola gerekmiyor, sürüş devam ediyor.', dk: 0 });
      }
      const m = (KM[i + 1] - KM[i]) / V * 60;
      const y = { k: 'yol', a: i, b: i + 1, t0: t, dur: m }; t += m; y.t1 = t; S.push(y);
      cont += m; day += m;
      if (cont > ayar.aralik + 1 && !y.ihlal) { y.ihlal = 1; uyarilar.push({ c: i + 1, tur: 'aralik', metin: `km ${Math.round(contBas)}–${Math.round(KM[i + 1])}: aralıksız ${sure(cont)} sürüş. 4,5 saati geçmeden en az 45 dk (veya 15 + 30 dk) mola verin.` }); cont = 0; split = false; contBas = KM[i + 1]; }
      if (day > 600 + 1) { uyarilar.push({ c: i + 1, tur: 'gunluk', metin: `${gunNo}. gün: toplam sürüş ${sure(day)} oldu; günlük sürüş en fazla 10 saat olabilir. Bu noktadan önce gece dinlenmesi ekleyin.` }); day = -1e9; }
      else if (day > ayar.gunluk + 1 && !uzatildi.has(gunNo)) { uzatildi.add(gunNo); uyarilar.push({ c: i + 1, tur: 'bilgi', metin: `${gunNo}. gün sürüş ${sure(ayar.gunluk)} sınırını aşıyor; 10 saate uzatma kullanılıyor (haftada en fazla iki kez izinli).` }); }
    }
    ekle({ k: 'end', c: pts.length - 1, ad: `${ye(r.B[0])} varış`, d: 'Teslimat noktası.', dk: 0 });
    // aynı uyarıyı tekrarlama
    const tek = []; const g = new Set(); for (const u of uyarilar) { const k = u.tur + u.c; if (!g.has(k)) { g.add(k); tek.push(u); } }
    const surus = S.filter(s => s.k === 'yol').reduce((x, s) => x + s.dur, 0);
    const mol = S.filter(s => s.k === 'mola');
    return { ...r, S, T0: baslangic, T1: t, surus, molalar: mol, uyarilar: tek, mesafe: Math.round(KM[KM.length - 1]),
      baslik: `${den(r.A[0])} ${ye(r.B[0])} bir sefer`, harcama: mol.reduce((x, s) => x + (s.tl || 0), 0), gunSayisi: gunNo, ayar };
  }

  // Teslim saatine göre: varış en geç 'teslim' (dakika) olacak şekilde hareket saatini bulur
  function teslimeGore(r, teslim, ayar, tesisler) {
    let bas = teslim - 600;
    for (let k = 0; k < 6; k++) { const z = zamanla(r, otoMola(r, bas, ayar, tesisler), bas, ayar); const fark = teslim - z.T1; if (Math.abs(fark) < 1) break; bas += fark; }
    bas = Math.floor(bas / 5) * 5;
    return bas;
  }

  // Eski kullanım (mobil uygulama): iki nokta arası otomatik plan
  function planla(A, B, hareket, tesisler, ayar) { const r = rota([A, B]); return zamanla(r, otoMola(r, hareket, ayar, tesisler), hareket, ayar); }

  // Planı API'nin beklediği biçime çevirir (tarih: 'YYYY-MM-DD' kalkış günü)
  function kayitBicimi(p, tarih, sofor_id, arac_id, ek) {
    const dt = m => { const d = new Date(tarih + 'T00:00:00'); d.setMinutes(Math.round(m)); const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; };
    return Object.assign({ sofor_id, arac_id, kalkis: p.etiketA, varis: p.etiketB, mesafe_km: p.mesafe, cikis: dt(p.T0), varis_zaman: dt(p.T1),
      ara_duraklar: (p.vias || []).map(v => v[7]),
      molalar: p.molalar.map(s => ({ yer: s.ad, tesis_id: s.tesis && s.tesis.id ? s.tesis.id : null, km: s.km, baslangic: dt(s.t0), bitis: dt(s.t1), tur: s.tip === 'Gece konaklama' || s.tip === 'Yemek molası' || s.tip === 'Kısa mola' ? s.tip : 'Zorunlu mola' })) }, ek || {});
  }

  // İl + ilçe açılır listeleri: ilEl'de 81 il, ilceEl'de seçilen ilin ilçeleri (boşsa il merkezi)
  function yerSecici(ilEl, ilceEl, degisti) {
    const tr = (a, b) => a.localeCompare(b, 'tr');
    ilEl.innerHTML = '<option value="">İl seçin</option>' + IL.map(x => x[0]).sort(tr).map(i => `<option>${i}</option>`).join('');
    function ilceler() {
      const il = ilEl.value, L = ILCE.filter(z => z[1] === il).map(z => z[0]).sort(tr);
      ilceEl.innerHTML = `<option value="">${il ? il + ' (merkez)' : 'Önce il seçin'}</option>` + L.map(i => `<option>${i}</option>`).join('');
      ilceEl.disabled = !il;
    }
    ilceler();
    ilEl.addEventListener('change', () => { ilceler(); if (degisti) degisti(); });
    ilceEl.addEventListener('change', () => { if (degisti) degisti(); });
    return {
      al() { const il = ilEl.value; if (!il) return null; const c = ilceEl.value; return bul(c ? `${c}, ${il}` : il); },
      ver(etiket) { const y = bul(etiket); if (!y) return; ilEl.value = y[3]; ilceler(); ilceEl.value = y[4] !== y[3] ? y[4] : ''; },
    };
  }

  window.NM = Object.assign(window.NM || {}, { YER, bul, rota, otoMola, zamanla, teslimeGore, planla, uygunTesisler, molaTipi, yerSecici, kayitBicimi, saat, gun, sure, den, ye, hav, VARSAYILAN });
})();
