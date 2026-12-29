// NakilMola şoför mobil uygulaması
(async function () {
  const $ = id => document.getElementById(id);
  const tl = n => Number(n).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' ₺';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sakla = (k, v) => { try { localStorage.setItem('nm_' + k, JSON.stringify(v)); } catch (e) {} };
  const oku = (k, d) => { try { const v = localStorage.getItem('nm_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };

  // ---- veri ----
  // Oturum: sitedekiyle aynı PHP oturumu kullanılır (sitede giriş yapan şoför burada da girişlidir)
  let CANLI = await NMAPI.kontrol(), TESIS, SOF = [], ARAC = [], K = null;
  if (CANLI) {
    try {
      K = (await NMAPI.oturum()).kullanici; TESIS = await NMAPI.tesisler();
      if (K && K.rol === 'sofor') { const r = await NMAPI.soforler(); SOF = r.soforler; ARAC = r.araclar; }
    } catch (e) { CANLI = false; }
  }
  if (!CANLI) {
    TESIS = NM_ORNEK_TESIS.map(t => ({ ...t })); K = oku('oturum', null);
    if (K) { SOF = NM_ORNEK_SOFOR.soforler.filter(s => s.id === K.sofor_id).map(s => ({ ...s })); ARAC = NM_ORNEK_SOFOR.araclar.filter(a => a.firma_id === K.firma_id); }
  }
  $('mod').textContent = CANLI ? '● Canlı veritabanına bağlı' : '● Örnek veri (sunucu kapalı, işlemler kaydedilmez)';
  $('mod').classList.toggle('on', CANLI);
  const DEMO = [{ eposta: 'sofor@nakilmola.com', sifre: 'sofor123', k: { id: 1, ad: 'Ahmet Kaya', rol: 'sofor', sofor_id: 1, firma_id: 1, firma_adi: 'Yıldız Nakliyat', eposta: 'sofor@nakilmola.com' } },
    { eposta: 'hasan@nakilmola.com', sifre: 'sofor123', k: { id: 5, ad: 'Hasan Çelik', rol: 'sofor', sofor_id: 4, firma_id: 2, firma_adi: 'Karadeniz Lojistik', eposta: 'hasan@nakilmola.com' } }];
  let sid = K && K.rol === 'sofor' ? K.sofor_id : null;
  const sofor = () => SOF.find(s => s.id === sid) || null;
  const yerelHarc = oku('yerel_harc', []); // örnek modda yapılan ödemeler

  function ust() {
    const s = sofor(); if (!s) { $('whoad').textContent = 'Giriş yap'; $('lim').textContent = '–'; $('lbar').style.width = '0%'; return; }
    $('whoad').textContent = s.ad;
    $('lim').textContent = tl(s.kalan);
    $('lbar').style.width = (s.limit ? Math.max(0, s.kalan) / s.limit * 100 : 0) + '%';
  }

  // ---- alt sayfa (sheet) ----
  const sheet = $('sheet'), sh = $('sh');
  const ac = html => { sh.innerHTML = html; sheet.hidden = false; };
  const kapat = () => { sheet.hidden = true; sh.innerHTML = ''; };
  sheet.addEventListener('click', e => { if (e.target === sheet || e.target.closest('.x')) kapat(); });

  // ---- giriş / çıkış ----
  function girisEkrani(not) {
    const baska = K && K.rol !== 'sofor';
    ac(`<button class="x" aria-label="Kapat">×</button><h3>Şoför girişi</h3>
      <p class="mt">${baska ? `${esc(K.ad)} olarak girişlisiniz; bu uygulama şoförler içindir.` : esc(not || 'Firmanızın size verdiği e-posta ve şifreyle giriş yapın.')}</p>
      <form id="gform" class="gf"><label>E-posta<input type="email" id="gep" autocomplete="username" required></label><label>Şifre<input type="password" id="gsf" autocomplete="current-password" required></label>
      <button class="btn" type="submit">Giriş yap</button><p class="msg" id="gmsg"></p></form>
      <div class="demo"><span>Deneme hesabı:</span>${DEMO.map((d, i) => `<button type="button" data-d="${i}">${esc(d.k.ad)} · ${esc(d.k.firma_adi)}</button>`).join('')}</div>
      ${baska ? '<button class="btn g" id="gcik" type="button">Çıkış yap</button>' : ''}`);
    const gir = async (e, p) => {
      const m = $('gmsg'); m.textContent = 'Giriş yapılıyor…'; m.className = 'msg';
      try {
        if (CANLI) { const r = await NMAPI.giris(e, p); if (r.kullanici.rol !== 'sofor') { await NMAPI.cikis(); throw new Error('Bu uygulama şoförler içindir. Firma ve tesis hesapları web sitesini kullanır.'); } }
        else { const d = DEMO.find(x => x.eposta === e.trim().toLowerCase() && x.sifre === p); if (!d) throw new Error('Örnek modda yalnızca deneme hesapları çalışır.'); sakla('oturum', d.k); }
        location.reload();
      } catch (err) { m.textContent = err.message; m.className = 'msg red'; }
    };
    $('gform').addEventListener('submit', e => { e.preventDefault(); gir($('gep').value, $('gsf').value); });
    sh.querySelector('.demo').addEventListener('click', e => { const b = e.target.closest('button[data-d]'); if (!b) return; const d = DEMO[+b.dataset.d]; $('gep').value = d.eposta; $('gsf').value = d.sifre; gir(d.eposta, d.sifre); });
    const c = $('gcik'); if (c) c.addEventListener('click', cikis);
  }
  async function cikis() { if (CANLI) { try { await NMAPI.cikis(); } catch (e) { } } else sakla('oturum', null); location.reload(); }
  $('who').addEventListener('click', () => {
    const s = sofor(); if (!s) return girisEkrani();
    ac(`<button class="x" aria-label="Kapat">×</button><h3>${esc(s.ad)}</h3><p class="mt">Şoför · ${esc(s.firma)}${K.eposta ? ' · ' + esc(K.eposta) : ''}</p>
      <div class="kv"><div>Günlük limit<b>${tl(s.limit)}</b></div><div>Kalan<b>${tl(s.kalan)}</b></div><div>Araç<b>${ARAC.filter(a => a.durum === 'Aktif').length}</b></div></div>
      <button class="btn g" id="gcik" type="button">Çıkış yap</button>`);
    $('gcik').addEventListener('click', cikis);
  });

  // ---- sekmeler ----
  let aktifEkran = 'tesis';
  $('tab').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    aktifEkran = b.dataset.e;
    $('tab').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    document.querySelectorAll('.ekran').forEach(s => s.hidden = s.id !== 'e-' + aktifEkran);
    if (aktifEkran === 'harcama') harcamalar();
    if (aktifEkran === 'seferler') seferlerim();
    scrollTo(0, 0);
  });

  // ---- TESİS BUL ----
  const ILLER = [...new Set(TESIS.map(t => t.il))].sort((a, b) => a.localeCompare(b, 'tr'));
  $('il').innerHTML = ILLER.map(i => `<option>${esc(i)}</option>`).join('');
  $('il').value = oku('il', 'Tokat');
  function ilceDoldur() {
    const L = [...new Set(TESIS.filter(t => t.il === $('il').value && t.ilce).map(t => t.ilce))].sort((a, b) => a.localeCompare(b, 'tr'));
    $('ilce').innerHTML = `<option value="">Tümü (${L.length})</option>` + L.map(i => `<option>${esc(i)}</option>`).join('');
  }
  ilceDoldur();
  const TURLER = [['', 'Hepsi'], ['Otopark', 'Tır parkı'], ['Yeme-İçme', 'Yeme-içme'], ['Konaklama', 'Konaklama'], ['Lokanta', 'Lokanta'], ['Pide & Kebap', 'Pide & kebap'], ['Kafe & Çay Ocağı', 'Çay ocağı'], ['Dinlenme Tesisi', 'Dinlenme tesisi']];
  let tur = '', goster = 15;
  $('turler').innerHTML = TURLER.map(([v, a]) => `<button data-v="${esc(v)}" class="${v === '' ? 'on' : ''}">${a}</button>`).join('');
  $('turler').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; tur = b.dataset.v; $('turler').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); goster = 15; liste(); });
  function liste() {
    const il = $('il').value, ilce = $('ilce').value;
    const s = TESIS.filter(t => t.il === il && (!ilce || t.ilce === ilce) && (!tur || t.tur === tur || t.alt === tur) && t.agir)
      .sort((a, b) => (b.bos > 0) - (a.bos > 0) || b.puan - a.puan);
    $('cnt').textContent = `${il}${ilce ? ' / ' + ilce : ''} · ağır vasıtaya uygun ${s.length} tesis`;
    $('liste').innerHTML = s.slice(0, goster).map(t => `<button class="kart ${t.bos ? '' : 'dolu'}" data-id="${t.id}"><h3><span>${esc(t.ad)}</span><em>${tl(t.fiyat)}</em></h3><div class="mt">${esc(t.ilce || t.il + ' merkez')} · ${esc(t.alt)} · ★ ${t.puan.toFixed(1)} · ${t.bos ? t.bos + ' boş yer' : 'dolu'}</div><div class="tg">${t.dus ? '<span class="y">Duş</span>' : ''}${t.imk.filter(x => x !== 'Duş').map(x => `<span>${esc(x)}</span>`).join('')}</div><div class="db"><i style="width:${t.kap ? (t.kap - t.bos) / t.kap * 100 : 0}%"></i></div></button>`).join('')
      + (s.length > goster ? `<button class="btn g more" id="more">Daha fazla (${s.length - goster})</button>` : '') + (s.length ? '' : '<div class="empty">Bu filtrede tesis yok.</div>');
  }
  $('liste').addEventListener('click', e => {
    if (e.target.id === 'more') { goster += 15; liste(); return; }
    const k = e.target.closest('.kart'); if (k) detay(TESIS.find(t => t.id == k.dataset.id));
  });
  $('il').addEventListener('change', () => { sakla('il', $('il').value); ilceDoldur(); goster = 15; liste(); });
  $('ilce').addEventListener('change', () => { goster = 15; liste(); });
  $('konum').addEventListener('click', () => {
    const b = $('konum');
    if (!navigator.geolocation) { b.textContent = 'Bu cihazda konum kullanılamıyor'; return; }
    b.textContent = 'Konum alınıyor…';
    navigator.geolocation.getCurrentPosition(p => {
      const me = ['', p.coords.latitude, p.coords.longitude];
      let en = null, ed = 1e9; for (const y of NM.YER) { const d = NM.hav(me, y); if (d < ed) { ed = d; en = y; } }
      $('il').value = en[3]; sakla('il', en[3]); ilceDoldur(); if (en[4] !== en[3]) $('ilce').value = en[4]; liste();
      b.textContent = `◎ En yakın: ${en[0]} (${Math.round(ed)} km)`;
    }, () => { b.textContent = 'Konum izni verilmedi, ili listeden seçin'; }, { timeout: 8000 });
  });

  function detay(t) {
    const s = sofor();
    ac(`<button class="x" aria-label="Kapat">×</button><h3>${esc(t.ad)}</h3><p class="mt">${esc(t.ilce ? t.ilce + ', ' + t.il : t.il)} · ${esc(t.tur)} / ${esc(t.alt)}</p>
      <div class="kv"><div>Puan<b>★ ${t.puan.toFixed(1)}</b></div><div>Boş yer<b>${t.bos}/${t.kap}</b></div><div>Ort. tutar<b>${tl(t.fiyat)}</b></div></div>
      <p class="mt">${t.imk.map(esc).join(' · ') || '—'}${t.agir ? ' · Ağır vasıtaya uygun' : ''}</p>
      ${!s ? '<button class="btn" id="qgir">Ödemek için giriş yap</button>' : t.bos ? `<button class="btn" id="qrac">QR ile öde · ${tl(t.fiyat)}</button>` : '<button class="btn g" disabled>Tesis dolu</button>'}
      ${s ? `<p class="not">Kalan limitiniz: ${tl(s.kalan)}. Ödeme firmanızın günlük bütçesinden düşülür.</p>` : ''}`);
    sh.insertAdjacentHTML('beforeend', '<h3 style="font-size:17px;margin-top:18px">Şoför yorumları</h3><div id="dyor"><p class="mt">Yükleniyor…</p></div>');
    (async () => {
      const el = $('dyor'); if (!el) return;
      if (!CANLI) { el.innerHTML = '<p class="mt">Yorumlar sunucuya bağlıyken görünür.</p>'; return; }
      try {
        const r = await NMAPI.yorumlar(t.id);
        el.innerHTML = (r.puan ? `<p class="mt"><b style="color:var(--a);font-size:18px">★ ${r.puan.toFixed(1)}</b> · ${r.sayi} değerlendirme</p>` : '') +
          (r.yorumlar.length ? '<ul class="hl">' + r.yorumlar.slice(0, 5).map(y => `<li><div>${'★'.repeat(y.puan)} ${esc(y.sofor)}<span>${esc(y.yorum || 'Yorum yazılmamış')}</span></div><b style="font-size:12px;font-weight:600">${esc(String(y.tarih).slice(0, 10))}</b></li>`).join('') + '</ul>' : '<p class="mt">Henüz yorum yok.</p>');
      } catch (e) { el.innerHTML = `<p class="msg red">${esc(e.message)}</p>`; }
    })();
    const b = $('qrac'); if (b) b.addEventListener('click', () => qr(t));
    const g = $('qgir'); if (g) g.addEventListener('click', () => girisEkrani('QR ile ödemek için giriş yapın.'));
  }
  function qr(t) {
    const s = sofor();
    ac(`<button class="x" aria-label="Kapat">×</button><h3>QR ile öde</h3><p class="mt">${esc(t.ad)} · ${tl(t.fiyat)}</p><div class="qr" id="qrk"></div><p class="mt" style="text-align:center">Kodu tesis görevlisine okutun.</p><button class="btn" id="okut">Okutuldu · ödemeyi gönder</button>`);
    try { const q = qrcode(0, 'M'); q.addData(`NAKILMOLA|tesis=${t.id}|sofor=${s.id}|tutar=${t.fiyat}`); q.make(); $('qrk').innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); } catch (e) { $('qrk').textContent = 'QR oluşturulamadı'; }
    $('okut').addEventListener('click', async () => {
      $('okut').disabled = true; let r;
      try {
        if (CANLI) r = await NMAPI.ode(t.id);
        else { const red = t.bos <= 0 ? 'Tesiste boş yer yok' : t.fiyat > s.kalan ? 'Günlük bütçe limiti yetersiz' : null; r = { durum: red ? 'Reddedildi' : 'Onaylandı', neden: red, tutar: t.fiyat, kalan_limit: red ? s.kalan : s.kalan - t.fiyat, qr_kod: 'NM-ORNEK-' + Math.random().toString(16).slice(2, 8).toUpperCase() }; }
      } catch (e) { r = { durum: 'Hata', neden: e.message }; }
      const ok = r.durum === 'Onaylandı';
      if (ok) { s.kalan = r.kalan_limit; t.bos = Math.max(0, t.bos - 1); if (!CANLI) { yerelHarc.unshift({ tarih: new Date().toLocaleString('tr-TR'), tesis: t.ad, tur: t.tur, tutar: r.tutar, sofor_id: s.id }); sakla('yerel_harc', yerelHarc.slice(0, 30)); } }
      ust(); liste();
      setTimeout(() => { const el = $('qrok'); if (el) { try { const q = qrcode(0, 'M'); q.addData(r.qr_kod); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); } catch (e) { } } }, 0);
      ac(`<button class="x" aria-label="Kapat">×</button><div class="res ${ok ? 'ok' : 'red'}">${ok ? '<svg viewBox="0 0 100 100" width="76" height="76"><circle cx="50" cy="50" r="45" fill="none" stroke="#fff" stroke-width="7"/><path d="M28 52 L44 67 L73 36" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ''}<b>${ok ? 'ONAYLANDI' : r.durum === 'Hata' ? 'HATA' : 'REDDEDİLDİ'}</b>${ok ? `${tl(r.tutar)} ödendi<br>Kalan limit ${tl(r.kalan_limit)}` : esc(r.neden || '')}<small>${r.qr_kod ? 'Onay kodu ' + esc(r.qr_kod) : ''}</small></div>${ok ? '<div class="qr" id="qrok"></div><p class="mt" style="text-align:center">Bu onay kodunu tesis görevlisine gösterin; tesis panelinden doğrular.</p>' : ''}<div style="height:12px"></div><button class="btn g x" style="float:none;width:100%;height:auto;border-radius:14px;margin:0;background:var(--n);color:var(--p)">Tamam</button>`);
      if (ok && CANLI && r.rezervasyon_id) {
        $('qrok').nextElementSibling.insertAdjacentHTML('afterend', `<div class="dgm"><b>${esc(t.ad)} nasıldı?</b><div class="yl5">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-v="${i}" aria-label="${i} yıldız">★</button>`).join('')}</div><textarea id="dyz" maxlength="300" placeholder="Yorumunuz (isteğe bağlı)"></textarea><button class="btn" id="dgon" disabled>Değerlendir</button><p class="msg" id="dmsg"></p></div>`);
        let puan = 0; const yb = [...sh.querySelectorAll('.yl5 button')];
        yb.forEach(b => b.addEventListener('click', () => { puan = +b.dataset.v; yb.forEach(x => x.classList.toggle('on', +x.dataset.v <= puan)); $('dgon').disabled = false; }));
        $('dgon').addEventListener('click', async () => {
          $('dgon').disabled = true;
          try { const d = await NMAPI.degerlendir(r.rezervasyon_id, puan, $('dyz').value.trim()); t.puan = d.puan; t.ps = d.sayi; sh.querySelector('.dgm').innerHTML = `<b>Teşekkürler! ${'★'.repeat(puan)}</b><p class="mt">Tesisin puanı artık ★ ${d.puan.toFixed(1)}.</p>`; liste(); }
          catch (e) { $('dmsg').textContent = e.message; $('dmsg').className = 'msg red'; $('dgon').disabled = false; }
        });
      }
    });
  }

  // ---- SEFER ----
  const KAL = NM.yerSecici($('kalil'), $('kalilce')), VAR = NM.yerSecici($('varil'), $('varilce'));
  KAL.ver(oku('kal', 'Niksar, Tokat')); VAR.ver(oku('var', 'Gaziantep'));
  $('sw').addEventListener('click', () => { const x = KAL.al(), y = VAR.al(); if (y) KAL.ver(y[0]); if (x) VAR.ver(x[0]); });
  const yr = new Date(Date.now() + 864e5), z = n => String(n).padStart(2, '0');
  $('tar').value = `${yr.getFullYear()}-${z(yr.getMonth() + 1)}-${z(yr.getDate())}`;
  function aracDoldur() { const s = sofor(); if (!s) return; $('arac').innerHTML = ARAC.filter(a => a.firma_id === s.firma_id).map(a => `<option value="${a.id}" ${a.durum !== 'Aktif' ? 'disabled' : ''}>${esc(a.plaka)} · ${esc(a.model)}${a.durum !== 'Aktif' ? ' (bakımda)' : ''}</option>`).join(''); const i = ARAC.find(a => a.firma_id === s.firma_id && a.durum === 'Aktif'); if (i) $('arac').value = i.id; }
  let PL = null;
  $('planla').addEventListener('click', () => {
    const A = KAL.al(), B = VAR.al();
    if (!A || !B) { $('plan').innerHTML = `<p class="msg red">${!A ? 'Kalkış' : 'Varış'} ilini seçin.</p>`; return; }
    if (A[0] === B[0]) { $('plan').innerHTML = '<p class="msg red">Kalkış ve varış aynı olamaz.</p>'; return; }
    sakla('kal', A[0]); sakla('var', B[0]);
    const [h, m] = ($('saat').value || '06:00').split(':').map(Number);
    PL = NM.planla(A, B, h * 60 + m, TESIS);
    const hh = x => NM.saat(x) + (NM.gun(x) ? ` <small>+${NM.gun(x)} gün</small>` : '');
    let no = 0;
    const vis = PL.S.filter(s => s.k !== 'yol' && !(s.k === 'gec' && s.sanal));
    $('plan').innerHTML = `<div class="ozet"><div>Mesafe<b>≈ ${PL.mesafe} km</b></div><div>Sürüş<b>${NM.sure(PL.surus)}</b></div><div>Varış<b>${hh(PL.T1)}</b></div></div>
      <ul class="durak">${vis.map(s => `<li class="${s.k === 'mola' ? (s.gece ? 'm n' : 'm') : ''}"><span class="d">${s.k === 'mola' ? ++no : s.k === 'end' ? '✓' : '•'}</span><span class="tm">${hh(s.t0)}${s.dk ? ' – ' + hh(s.t1) : ''}</span><b>${esc(s.ad)}</b><p>km ${s.km}${s.tip ? ' · ' + esc(s.tip) + ' · ' + (s.dk >= 60 ? NM.sure(s.dk) : s.dk + ' dk') : ''}${s.tl ? ' · ' + tl(s.tl) : ''}</p></li>`).join('')}</ul>
      <button class="btn ok" id="skay">Seferi kaydet</button><p class="msg" id="smsg"></p>
      <p class="not">Molalar 4,5 saat aralıksız / 9 saat günlük sürüş kuralına göre yerleştirildi. Mesafeler yaklaşıktır.</p>`;
    $('skay').addEventListener('click', async () => {
      const msg = $('smsg');
      if (!sid) { girisEkrani('Seferi kaydetmek için giriş yapın.'); return; }
      if (!CANLI) { msg.textContent = 'Sunucuya bağlı değilsiniz; sefer kaydedilemedi.'; msg.className = 'msg red'; return; }
      $('skay').disabled = true;
      try { const r = await NMAPI.seferKaydet(NM.kayitBicimi(PL, $('tar').value, sid, +$('arac').value)); if (r.hata) throw new Error(r.hata); msg.textContent = `Sefer #${r.sefer_id} kaydedildi. Firmanız panelde görüyor.`; msg.className = 'msg ok'; }
      catch (e) { msg.textContent = 'Kaydedilemedi: ' + e.message; msg.className = 'msg red'; $('skay').disabled = false; }
    });
  });

  // ---- HARCAMALAR ----
  async function harcamalar() {
    const s = sofor(); if (!s) { $('harc').innerHTML = '<div class="empty">Harcamalarınızı görmek için <button class="lnk" id="hgir">giriş yapın</button>.</div>'; $('hgir').onclick = () => girisEkrani(); return; }
    let son = [], ay = 0, adet = 0;
    if (CANLI) { try { const r = await NMAPI.rapor(); son = r.son_harcamalar; ay = r.bu_ay.toplam; adet = r.bu_ay.adet; const g = await NMAPI.sofor(s.id); s.kalan = g.kalan_limit; ust(); } catch (e) { $('harc').innerHTML = `<p class="msg red">${esc(e.message)}</p>`; return; } }
    else { son = yerelHarc.filter(h => h.sofor_id === s.id); ay = son.reduce((x, h) => x + h.tutar, 0); adet = son.length; }
    $('harc').innerHTML = `<div class="big"><span>Bugün harcanan</span><b>${tl(s.limit - s.kalan)}</b><span>Günlük limit ${tl(s.limit)} · kalan ${tl(s.kalan)}</span></div>
      <div class="ozet" style="grid-template-columns:1fr 1fr;margin-bottom:12px"><div>Bu ay toplam<b>${tl(ay)}</b></div><div>Bu ay işlem<b>${adet}</b></div></div>
      <ul class="hl">${son.length ? son.map(h => `<li><div>${esc(h.tesis)}<span>${esc(String(h.tarih).slice(0, 16))} · ${esc(h.tur)}</span></div><b>${tl(h.tutar)}</b></li>`).join('') : '<li class="empty">Henüz harcama yok.</li>'}</ul>`;
  }

  // ---- SEFERLERİM ----
  async function seferlerim() {
    if (!sid) { $('sefl').innerHTML = '<div class="empty">Seferlerinizi görmek için giriş yapın.</div>'; return; }
    if (!CANLI) { $('sefl').innerHTML = '<div class="empty">Seferler sunucuya bağlıyken listelenir.</div>'; return; }
    try {
      const L = await NMAPI.seferler({});
      $('sefl').innerHTML = L.length ? L.map(s => `<div class="big"><span>#${s.sefer_id} · ${esc(s.plaka)} · ${esc(s.durum)}</span><b style="font-size:19px">${esc(s.kalkis)} → ${esc(s.varis)}</b><span>${esc(String(s.planlanan_cikis).slice(0, 16))} → ${esc(String(s.planlanan_varis).slice(0, 16))} · ${s.mesafe_km} km</span><ul class="hl">${s.molalar.map(m => `<li><div>${esc(m.mola_yeri)}<span>${esc(String(m.baslangic).slice(11, 16))}–${esc(String(m.bitis).slice(11, 16))} · ${esc(m.mola_turu)}</span></div><b>km ${m.km}</b></li>`).join('')}</ul></div>`).join('') : '<div class="empty">Henüz kayıtlı seferiniz yok. "Sefer" sekmesinden planlayıp kaydedin.</div>';
    } catch (e) { $('sefl').innerHTML = `<p class="msg red">${esc(e.message)}</p>`; }
  }

  // ---- başlat ----
  liste();
  ust(); if (sofor()) aracDoldur(); else girisEkrani();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
