// NakilMola web sitesi: tesis bulma, QR ödeme, sefer planlayıcı ve role göre paneller (şoför / firma / tesis)
(async function () {
  const $ = id => document.getElementById(id);
  const tl = n => Number(n).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' ₺';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const yd = p => { const n = Math.max(0, Math.min(5, Math.round(p))); return `<span class="yd" aria-label="${n} yıldız">${'★'.repeat(n)}<em>${'★'.repeat(5 - n)}</em></span>`; };
  const simdi = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; };

  // ---- Oturum ve veri kaynağı ----
  let { CANLI, K } = await NMUYE.baslat();
  const ROL = K ? K.rol : null;
  let TESIS = null, SOF = [], ARAC = [];
  if (CANLI) {
    try {
      TESIS = await NMAPI.tesisler();
      if (ROL === 'sofor' || ROL === 'firma') { const r = await NMAPI.soforler(); SOF = r.soforler; ARAC = r.araclar; }
    } catch (e) { CANLI = false; }
  }
  if (!CANLI) {
    // Örnek mod: örnek veriler + bu sekmede yapılan örnek ödemeler/değişiklikler
    TESIS = NM_ORNEK_TESIS.map(t => ({ ...t }));
    const deg = NMUYE.ornek.tesis(); TESIS.forEach(t => { if (deg[t.id]) Object.assign(t, deg[t.id]); });
    const od = NMUYE.ornek.odemeler(), bugun = simdi().slice(0, 10);
    const tum = NM_ORNEK_SOFOR.soforler.map(s => { const h = od.filter(o => o.sofor_id === s.id && o.durum !== 'Reddedildi' && o.tarih.startsWith(bugun)).reduce((a, o) => a + o.tutar, 0); return { ...s, harcanan: h, kalan: s.limit - h }; });
    SOF = ROL === 'sofor' ? tum.filter(s => s.id === K.sofor_id) : ROL === 'firma' ? tum.filter(s => s.firma_id === K.firma_id) : [];
    ARAC = ROL === 'sofor' || ROL === 'firma' ? NM_ORNEK_SOFOR.araclar.filter(a => a.firma_id === K.firma_id).map(a => ({ ...a })) : [];
  }
  TESIS.forEach(t => { if (t.ps == null) t.ps = t.puan ? 6 + (t.id * 7) % 41 : 0; });
  document.querySelectorAll('.mod').forEach(e => {
    e.textContent = CANLI ? 'Canlı veritabanı · MySQL' : 'Örnek veri · backend kapalı';
    e.classList.toggle('on', CANLI);
    e.title = CANLI ? 'Veriler XAMPP üzerindeki nakilmola veritabanından geliyor' : 'Sayfa XAMPP üzerinden (http://localhost/nakilmola/) açılınca gerçek veritabanını kullanır';
  });

  // =====================  TESİS BUL + QR ÖDEME  =====================
  const IL_LIST = [...new Set(TESIS.map(t => t.il))].sort((a, b) => a.localeCompare(b, 'tr'));
  $('il').innerHTML = '<option value="">Tüm iller (81)</option>' + IL_LIST.map(i => `<option>${esc(i)}</option>`).join('');
  function ilceDoldur() {
    const il = $('il').value;
    const L = il ? [...new Set(TESIS.filter(t => t.il === il && t.ilce).map(t => t.ilce))].sort((a, b) => a.localeCompare(b, 'tr')) : [];
    $('ilce').innerHTML = `<option value="">${il ? 'Tüm ilçeler (' + L.length + ')' : 'Önce il seçin'}</option>` + L.map(i => `<option>${esc(i)}</option>`).join('');
    $('ilce').disabled = !il;
  }
  ilceDoldur();
  const sofor = () => ROL === 'sofor' ? SOF[0] : null;
  function limitYaz() {
    const s = sofor(), k = $('limitk');
    if (s) { k.className = 'limit'; k.innerHTML = `Kalan günlük limit<b id="kalan">${tl(s.kalan)}</b><span>${esc(s.ad)} · ${esc(s.firma)}</span>`; return; }
    k.className = 'limit kapali';
    k.innerHTML = !K ? `<span>Ödeme yapmak için</span><button type="button" id="limgir">Şoför olarak giriş yap</button>`
      : `<span>${NMUYE.ROL[ROL]} olarak giriş yaptınız.</span><span>QR ile ödemeyi şoför hesapları yapar.</span>`;
    const b = $('limgir'); if (b) b.onclick = () => NMUYE.ac('giris', 'QR ile ödemek için şoför hesabınızla giriş yapın.');
  }
  let goster = 12;
  function ciz() {
    limitYaz();
    const il = $('il').value, ilce = $('ilce').value, tur = $('tur').value, q = $('ara').value.trim().toLocaleLowerCase('tr');
    const s = TESIS.filter(t => (!il || t.il === il) && (!ilce || t.ilce === ilce) && (!tur || t.tur === tur || t.alt === tur) &&
      (!$('agir').checked || t.agir) && (!$('dus').checked || t.dus) && (!$('bos').checked || t.bos > 0) &&
      (!q || t.ad.toLocaleLowerCase('tr').includes(q))).sort((a, b) => b.puan - a.puan || a.ad.localeCompare(b.ad, 'tr'));
    const top = s.slice(0, goster);
    $('liste').innerHTML = (s.length ? `<div class="cnt"><b>${s.length.toLocaleString('tr-TR')}</b> tesis bulundu${s.length > top.length ? ` · en yüksek puanlı ${top.length} tanesi gösteriliyor` : ''}</div>` : '') +
      (s.length ? top.map(t => `<div class="t${ROL === 'tesis' && t.id === K.tesis_id ? ' benim' : ''}"><div><h4>${esc(t.ad)}${ROL === 'tesis' && t.id === K.tesis_id ? ' <span class="tag y">Sizin tesisiniz</span>' : ''}</h4><div class="meta">${esc(t.ilce ? t.ilce + ', ' + t.il : t.il + ' merkez')} · ${esc(t.alt !== t.tur ? t.tur + ' / ' + t.alt : t.tur)} · <button type="button" class="ylink" data-y="${t.id}" title="Puan ve yorumları gör">${t.puan ? '★ ' + t.puan.toFixed(1) + ' · ' + t.ps + ' değerlendirme' : 'Henüz puan yok'}</button></div>
        <div class="tags">${t.agir ? '<span class="tag y">Ağır vasıta uygun</span>' : ''}${t.imk.map(x => `<span class="tag">${esc(x)}</span>`).join('')}</div>
        <div class="bar"><i style="width:${t.kap ? 100 * (t.kap - t.bos) / t.kap : 0}%"></i></div><div class="meta">Doluluk: ${t.kap - t.bos}/${t.kap} · ${t.bos} boş yer</div></div>
        <div class="r"><b>${tl(t.fiyat)}</b><span class="meta">ortalama tutar</span><br><button data-id="${t.id}" ${t.bos ? '' : 'disabled'}>QR ile öde</button></div></div>`).join('')
        : '<div class="empty">Bu filtrelere uyan tesis yok. Filtreleri gevşetmeyi deneyin.</div>') +
      (s.length > top.length ? `<button class="more" id="more">Daha fazla göster (${(s.length - top.length).toLocaleString('tr-TR')} tesis daha)</button>` : '');
  }
  $('liste').addEventListener('click', e => {
    if (e.target.id === 'more') { goster += 12; ciz(); return; }
    const y = e.target.closest('button[data-y]'); if (y) return yorumAc(TESIS.find(t => t.id == y.dataset.y));
    const b = e.target.closest('button[data-id]'); if (!b) return;
    if (!K) return NMUYE.ac('giris', 'QR ile ödemek için şoför hesabınızla giriş yapın.');
    if (ROL !== 'sofor') return NMUYE.bildir('QR ile ödemeyi şoför hesabı yapar. Siz ' + NMUYE.ROL[ROL].toLocaleLowerCase('tr') + ' olarak giriş yaptınız.');
    qrAc(TESIS.find(t => t.id == b.dataset.id));
  });
  $('il').addEventListener('input', () => { ilceDoldur(); goster = 12; ciz(); });
  ['ilce', 'tur', 'agir', 'dus', 'bos', 'ara'].forEach(id => $(id).addEventListener('input', () => { goster = 12; ciz(); }));

  // QR penceresi
  const modal = $('qrmodal');
  let aktif = null;
  function qrCiz(el, metin) {
    try { const q = qrcode(0, 'M'); q.addData(metin); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); }
    catch (e) { el.textContent = metin; }
  }
  function qrAc(t) {
    aktif = t; const s = sofor();
    $('qrbaslik').textContent = t.ad;
    $('qrbilgi').innerHTML = `${esc(t.ilce ? t.ilce + ', ' + t.il : t.il)} · ${esc(t.alt)}<br>Şoför: <b>${esc(s.ad)}</b> · Tutar: <b>${tl(t.fiyat)}</b> · Kalan limit: <b>${tl(s.kalan)}</b>`;
    qrCiz($('qrkod'), `NAKILMOLA|tesis=${t.id}|sofor=${s.id}|tutar=${t.fiyat}`);
    $('qrsonuc').hidden = true; $('qronay').hidden = true; $('qradim').hidden = false; $('qrgonder').disabled = false;
    modal.hidden = false; $('qrgonder').focus();
  }
  function kapat() { modal.hidden = true; aktif = null; }
  $('qrkapat').addEventListener('click', kapat);
  modal.addEventListener('click', e => { if (e.target === modal) kapat(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) kapat(); });
  $('qrgonder').addEventListener('click', async () => {
    const t = aktif, s = sofor(); if (!t || !s) return;
    $('qrgonder').disabled = true;
    let r;
    try {
      if (CANLI) r = await NMAPI.ode(t.id);
      else {
        const red = t.bos <= 0 ? 'Tesiste boş yer yok' : t.fiyat > s.kalan ? 'Günlük bütçe limiti yetersiz' : null;
        const kod = 'NM-' + simdi().slice(2, 10).replace(/-/g, '') + '-' + Math.random().toString(16).slice(2, 8).toUpperCase();
        r = { durum: red ? 'Reddedildi' : 'Onaylandı', neden: red, tutar: t.fiyat, kalan_limit: red ? s.kalan : s.kalan - t.fiyat, qr_kod: kod };
        NMUYE.ornek.ekle({ qr_kod: kod, durum: r.durum, neden: red, sofor_id: s.id, sofor: s.ad, firma: s.firma, firma_id: s.firma_id, tesis_id: t.id, tesis: t.ad, il: t.il,
          tur: { 'Otopark': 'Otopark', 'Konaklama': 'Konaklama', 'Yeme-İçme': 'Yemek' }[t.tur], tutar: red ? null : t.fiyat, tarih: simdi() });
        if (!red) NMUYE.ornek.tesisVer(t.id, { bos: t.bos - 1 });
      }
    } catch (e) { r = { durum: 'Hata', neden: e.message }; }
    const ok = r.durum === 'Onaylandı';
    if (ok) { s.kalan = r.kalan_limit; s.harcanan = (s.harcanan || 0) + r.tutar; t.bos = Math.max(0, t.bos - 1); }
    $('qradim').hidden = true;
    const el = $('qrsonuc'); el.hidden = false; el.className = 'sonuc ' + (ok ? 'ok' : 'red');
    el.innerHTML = ok
      ? `<svg viewBox="0 0 100 100" width="64" height="64"><circle cx="50" cy="50" r="45" fill="none" stroke="#fff" stroke-width="7"/><path d="M28 52 L44 67 L73 36" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg><b>ONAYLANDI</b><span>${tl(r.tutar)} harcama kaydedildi · Kalan limit ${tl(r.kalan_limit)}</span><small>Onay kodu: <span class="okod">${esc(r.qr_kod)}</span>${CANLI ? ' · veritabanına yazıldı' : ' · örnek mod'}</small>`
      : `<b>${r.durum === 'Hata' ? 'HATA' : 'REDDEDİLDİ'}</b><span>${esc(r.neden || '')}</span><small>${r.durum === 'Hata' ? '' : 'Firma yöneticisinin panelinde görünür.'}</small>`;
    if (ok) { qrCiz($('qrkod2'), r.qr_kod); $('qronay').hidden = false; degerForm($('qrdeg'), { rez: r.rezervasyon_id, kod: r.qr_kod, tesis_id: t.id, tesis: t.ad }); }
    ciz(); panelYukle();
  });
  ciz();

  // =====================  PUAN VE YORUM  =====================
  const OY = ['Park yeri geniş, tır rahat döndü. Yemekler sıcaktı.', 'Temiz ve güvenli, gece kamera vardı. Tekrar gelirim.', 'Personel ilgiliydi, QR ödeme çok hızlı oldu.',
    'Duşlar biraz kalabalıktı ama genel olarak iyi.', 'Çorbası çok iyi, fiyat da uygun.', 'Yoldan girişi kolay, tabelası uzaktan görünüyor.', 'Akşam saatinde yer kalmamıştı, erken gelmek lazım.', 'Çay ocağı 24 saat açık, şoför dostu bir yer.'];
  const OA = [['Ahmet K.', 'Yıldız Nakliyat'], ['Mehmet D.', 'Yıldız Nakliyat'], ['Mustafa Ş.', 'Yıldız Nakliyat'], ['Hasan Ç.', 'Karadeniz Lojistik'], ['Osman Y.', 'Karadeniz Lojistik']];
  function ornekYorumlar(t) {
    const benim = NMUYE.ornek.degler().filter(d => d.tesis_id === t.id);
    const gen = t.puan ? [0, 1, 2].map(i => { const k = t.id * 7 + i * 3, d = new Date(Date.now() - (i * 5 + 2) * 864e5);
      return { puan: Math.max(3, Math.min(5, Math.round(t.puan + ((k % 3) - 1) * .6))), yorum: OY[k % OY.length], sofor: OA[k % OA.length][0], firma: OA[k % OA.length][1], tarih: d.toISOString().slice(0, 10) + ' 12:00' }; }) : [];
    const yorumlar = [...benim, ...gen], dagilim = {}; yorumlar.forEach(y => dagilim[y.puan] = (dagilim[y.puan] || 0) + 1);
    return { tesis: t.ad, puan: t.puan || null, sayi: t.ps, dagilim, yorumlar };
  }
  async function yorumGetir(t) { return CANLI ? NMAPI.yorumlar(t.id) : ornekYorumlar(t); }
  function yorumHTML(r) {
    const dag = Array.isArray(r.dagilim) ? {} : (r.dagilim || {}), top = Math.max(1, ...Object.values(dag));
    return (r.puan ? `<div class="yozet"><div class="yb"><b>${r.puan.toFixed(1)}</b>${yd(r.puan)}<br><span>${r.sayi} değerlendirme</span></div>
      <div class="ydag">${[5, 4, 3, 2, 1].map(p => `<div><span>${p} ★</span><i><s style="width:${(dag[p] || 0) / top * 100}%"></s></i><span>${dag[p] || 0}</span></div>`).join('')}</div></div>` : '<p class="meta">Bu tesis henüz puanlanmadı.</p>') +
      (r.yorumlar.length ? `<ul class="yl">${r.yorumlar.map(y => `<li><div class="yu"><span>${yd(y.puan)} <b>${esc(y.sofor)}</b> · ${esc(y.firma)}</span><span>${esc(String(y.tarih).slice(0, 10))}</span></div>${y.yorum ? `<p>${esc(y.yorum)}</p>` : ''}</li>`).join('')}</ul>`
        : '<p class="meta">Henüz yazılı yorum yok. Burada ödeme yapan şoförler puan ve yorum bırakabilir.</p>');
  }
  async function yorumAc(t) {
    $('ybaslik').textContent = t.ad; $('yicerik').innerHTML = '<p class="meta">Yükleniyor…</p>'; $('ymodal').hidden = false; $('ykapat').focus();
    try { $('yicerik').innerHTML = yorumHTML(await yorumGetir(t)) + `<p class="meta" style="margin-top:12px">Puanı yalnızca bu tesiste QR ile ödeme yapmış şoförler verebilir; her ödeme için bir kez.</p>`; }
    catch (e) { $('yicerik').innerHTML = `<p class="kmsg red">${esc(e.message)}</p>`; }
  }
  $('ykapat').addEventListener('click', () => $('ymodal').hidden = true);
  $('ymodal').addEventListener('click', e => { if (e.target.id === 'ymodal') $('ymodal').hidden = true; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('ymodal').hidden = true; });
  // Değerlendirme formu: 1-5 yıldız + isteğe bağlı yorum
  function degerForm(kutu, o, sonra) {
    let puan = 0;
    kutu.innerHTML = `<div class="dform"><h4>${esc(o.tesis)} nasıldı?${o.tarih ? ` <span>· ${esc(String(o.tarih).slice(0, 16))}</span>` : ''}</h4>
      <div class="yld" role="radiogroup" aria-label="Puan">${[1, 2, 3, 4, 5].map(i => `<button type="button" role="radio" aria-checked="false" aria-label="${i} yıldız" data-v="${i}">★</button>`).join('')}</div>
      <textarea maxlength="300" placeholder="Yorumunuz (isteğe bağlı): park, temizlik, yemek, güvenlik…"></textarea>
      <div class="dalt"><button type="button" disabled>Değerlendirmeyi gönder</button><span class="dmsg"></span></div></div>`;
    const f = kutu.firstElementChild, yb = [...f.querySelectorAll('.yld button')], gon = f.querySelector('.dalt button'), msg = f.querySelector('.dmsg');
    const boya = n => yb.forEach(b => { b.classList.toggle('on', +b.dataset.v <= n); b.setAttribute('aria-checked', +b.dataset.v === puan); });
    yb.forEach(b => { b.onclick = () => { puan = +b.dataset.v; boya(puan); gon.disabled = false; }; b.onmouseenter = () => boya(+b.dataset.v); });
    f.querySelector('.yld').onmouseleave = () => boya(puan);
    gon.onclick = async () => {
      const yorum = f.querySelector('textarea').value.trim(); gon.disabled = true; msg.textContent = 'Gönderiliyor…'; msg.className = 'dmsg';
      try {
        const t = TESIS.find(x => x.id === o.tesis_id);
        if (CANLI) { const r = await NMAPI.degerlendir(o.rez, puan, yorum); if (t) { t.puan = r.puan; t.ps = r.sayi; } }
        else {
          if (NMUYE.ornek.degler().some(d => d.kod === o.kod)) throw new Error('Bu ödemeyi zaten değerlendirdiniz');
          const s = sofor(); NMUYE.ornek.degEkle({ kod: o.kod, tesis_id: o.tesis_id, tesis: o.tesis, sofor_id: s.id, sofor: s.ad.split(' ')[0] + ' ' + (s.ad.split(' ')[1] || '')[0] + '.', firma: s.firma, puan, yorum, tarih: simdi() });
          if (t) { t.puan = Math.round(((t.puan || 0) * t.ps + puan) / (t.ps + 1) * 10) / 10; t.ps++; NMUYE.ornek.tesisVer(t.id, { puan: t.puan, ps: t.ps }); }
        }
        f.classList.add('bitti'); f.innerHTML = `<h4>Teşekkürler! ${yd(puan)}</h4><p class="meta" style="margin:0">Değerlendirmeniz kaydedildi${t ? `; tesisin puanı artık ★ ${t.puan.toFixed(1)} (${t.ps} değerlendirme)` : ''}.</p>`;
        ciz(); if (sonra) sonra(); else if (ROL === 'sofor') degYukle();
      } catch (e) { msg.textContent = e.message; msg.className = 'dmsg red'; gon.disabled = false; }
    };
  }

  // =====================  SEFER PLANLAYICI (js/sefer.js)  =====================
  NMSefer.basla({ CANLI, TESIS, SOF, ARAC, K, panelYukle: () => panelYukle() });

  // =====================  PANELLER  =====================
  const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  const msgYaz = (id, m, ok) => { const e = $(id); e.textContent = m; e.className = 'kmsg ' + (ok ? 'ok' : 'red'); };
  if (!K) {
    $('pkilit').hidden = false;
    $('pkilit').addEventListener('click', e => { const b = e.target.closest('button[data-d]'); if (b) document.querySelector(`.udemo button[data-d="${b.dataset.d}"]`).click(); });
    $('pkayit').onclick = () => NMUYE.ac('kayit');
  } else if (ROL === 'tesis') { $('pts').hidden = false; }
  else { $('pfa').hidden = false; $('pyonet').hidden = ROL !== 'firma'; $('psofk').hidden = ROL === 'sofor'; $('pdeg').hidden = ROL !== 'sofor'; }
  if (ROL === 'sofor') { $('pkick').textContent = 'Şoför paneli'; $('pbas').textContent = 'Harcamalarım ve seferlerim'; $('plead').textContent = 'Bugünkü kalan limitiniz, bu ayki harcamalarınız ve planladığınız seferler. Ödemeleriniz firmanızın paneline de yansır.'; $('psonbas').textContent = 'Konum'; $('psefbas').textContent = 'Seferlerim'; }
  if (ROL === 'firma') { $('pkick').textContent = 'Firma paneli'; $('pbas').textContent = 'Harcamalar, şoförler ve seferler'; $('plead').textContent = 'Yalnızca kendi firmanızın verilerini görürsünüz. Şoför ve araç ekleyin, günlük limitleri değiştirin; QR ödemeleri ve kaydedilen seferler buraya anında yansır.'; }
  if (ROL === 'tesis') { $('pkick').textContent = 'Tesis paneli'; $('pbas').textContent = 'Tesisinizi yönetin'; $('plead').textContent = 'Boş yerinizi güncel tutun, şoförün ödeme onay kodunu doğrulayın ve bu ayki gelirinizi izleyin.'; }

  // Örnek modda rapor: hazır firma raporu + bu sekmede yapılan örnek ödemeler
  function ornekRapor() {
    const fr = JSON.parse(JSON.stringify(NM_ORNEK_RAPOR[K.firma_id] || { firma: K.firma_adi, bu_ay: { toplam: 0, adet: 0 }, reddedilen: 0, sefer_sayisi: 0, aylar: [], turler: [], soforler: [], son_harcamalar: [] }));
    const od = NMUYE.ornek.odemeler().filter(o => o.firma_id === K.firma_id && (ROL !== 'sofor' || o.sofor_id === K.sofor_id));
    const ek = od.filter(o => o.durum !== 'Reddedildi');
    fr.reddedilen += od.length - ek.length;
    fr.son_harcamalar = [...ek.map(o => ({ tarih: o.tarih, sofor: o.sofor, tesis: o.tesis, il: o.il, tur: o.tur, tutar: o.tutar })), ...fr.son_harcamalar];
    ek.forEach(o => { fr.bu_ay.toplam += o.tutar; fr.bu_ay.adet++; const s = fr.soforler.find(x => x.sofor === o.sofor); if (s) { s.toplam += o.tutar; s.adet++; } else fr.soforler.push({ sofor: o.sofor, toplam: o.tutar, adet: 1 });
      const t = fr.turler.find(x => x.tur === o.tur); if (t) t.toplam += o.tutar; else fr.turler.push({ tur: o.tur, toplam: o.tutar }); });
    if (fr.aylar.length) fr.aylar[fr.aylar.length - 1].toplam += ek.reduce((a, o) => a + o.tutar, 0);
    if (ROL === 'sofor') {
      const ben = fr.soforler.find(x => x.sofor === K.ad) || { toplam: 0, adet: 0 }, oran = fr.bu_ay.toplam ? ben.toplam / fr.bu_ay.toplam : 0;
      fr.son_harcamalar = fr.son_harcamalar.filter(x => x.sofor === K.ad);
      fr.aylar = fr.aylar.map(a => ({ ...a, toplam: Math.round(a.toplam * oran) }));
      fr.turler = fr.turler.map(t => ({ ...t, toplam: Math.round(t.toplam * oran) })).filter(t => t.toplam);
      fr.bu_ay = { toplam: ben.toplam, adet: ben.adet }; fr.soforler = [ben]; fr.reddedilen = od.length - ek.length; fr.sefer_sayisi = 0;
    }
    return fr;
  }

  async function panelYukle() {
    if (!K) return;
    if (ROL === 'tesis') return tesisYukle();
    let r, sef = [];
    if (CANLI) { try { [r, sef] = await Promise.all([NMAPI.rapor(), NMAPI.seferler({})]); } catch (e) { $('pkpi').innerHTML = `<div class="empty">Rapor alınamadı: ${esc(e.message)}</div>`; return; } }
    else r = ornekRapor();
    const s = sofor();
    $('ptop').innerHTML = ROL === 'sofor'
      ? `<b>${esc(K.ad)}</b><span>Şoför · ${esc(K.firma_adi)}</span>`
      : `<b>${esc(K.firma_adi)}</b><span>${SOF.length} şoför · ${ARAC.length} araç</span>`;
    const kpi = ROL === 'sofor'
      ? [['Bugün kalan limit', tl(s ? s.kalan : 0)], ['Bu ay harcamam', tl(r.bu_ay.toplam)], ['Bu ay işlem', r.bu_ay.adet], ['Kayıtlı seferim', CANLI ? r.sefer_sayisi : '–']]
      : [['Bu ay harcama', tl(r.bu_ay.toplam)], ['Bu ay işlem', r.bu_ay.adet], ['Reddedilen ödeme', r.reddedilen], ['Kayıtlı sefer', CANLI ? r.sefer_sayisi : '–']];
    $('pkpi').innerHTML = kpi.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
    const mx = Math.max(1, ...r.aylar.map(a => a.toplam));
    $('pay').innerHTML = r.aylar.length ? r.aylar.map((a, i) => `<div class="col"><em>${tl(a.toplam)}</em><i style="height:${a.toplam / mx * 100}%" class="${i === r.aylar.length - 1 ? 'h' : ''}"></i><span>${AY[+a.ay.slice(5) - 1]}</span></div>`).join('') : '<p class="meta">Henüz harcama yok.</p>';
    const mt = Math.max(1, ...r.turler.map(a => a.toplam));
    $('ptur').innerHTML = r.turler.length ? r.turler.map(a => `<div class="hb"><span>${esc(a.tur)}</span><div><i style="width:${a.toplam / mt * 100}%"></i></div><b>${tl(a.toplam)}</b></div>`).join('') : '<p class="meta">Bu ay harcama yok.</p>';
    $('psof').innerHTML = r.soforler.length ? r.soforler.map(a => `<tr><td>${esc(a.sofor)}</td><td>${a.adet}</td><td>${tl(a.toplam)}</td></tr>`).join('') : '<tr><td colspan="3">Bu ay harcama yok.</td></tr>';
    $('pson').innerHTML = r.son_harcamalar.length ? r.son_harcamalar.map(a => `<tr><td>${esc(String(a.tarih).slice(0, 16))}</td><td>${esc(ROL === 'sofor' ? a.il : a.sofor)}</td><td>${esc(a.tesis)}</td><td>${esc(a.tur)}</td><td>${tl(a.tutar)}</td></tr>`).join('') : '<tr><td colspan="5">Henüz harcama yok.</td></tr>';
    $('psefer').innerHTML = sef.length ? sef.map(s => `<li><b>#${s.sefer_id} ${esc(s.kalkis)}${s.ara_duraklar ? ' → ' + esc(s.ara_duraklar) : ''} → ${esc(s.varis)}</b> · ${esc(s.sofor)} · ${esc(s.plaka)} · ${s.mesafe_km} km<br><span>${esc(String(s.planlanan_cikis).slice(0, 16))} → ${esc(String(s.planlanan_varis).slice(0, 16))} · ${s.molalar.length} mola · ${esc(s.durum)}${s.yuk_turu ? ' · ' + esc(s.yuk_turu) + (s.yuk_ton ? ' ' + Number(s.yuk_ton) + ' t' : '') : ''}${s.musteri ? ' · ' + esc(s.musteri) : ''}</span></li>`).join('')
      : `<li class="meta">${CANLI ? 'Henüz kayıtlı sefer yok. Sefer planlayıcıdan "Seferi kaydet" ile ekleyin.' : 'Seferler XAMPP üzerinden açıldığında veritabanından listelenir.'}</li>`;
    if (ROL === 'firma') yonetimCiz();
    if (ROL === 'sofor') degYukle();
  }
  async function degYukle() {
    let bek, benim;
    if (CANLI) { try { ({ bekleyen: bek, benim } = await NMAPI.bekleyen()); } catch (e) { $('pbek').innerHTML = `<p class="kmsg red">${esc(e.message)}</p>`; return; } }
    else {
      const dl = NMUYE.ornek.degler();
      bek = NMUYE.ornek.odemeler().filter(o => o.sofor_id === K.sofor_id && o.durum !== 'Reddedildi' && !dl.some(d => d.kod === o.qr_kod)).map(o => ({ kod: o.qr_kod, tesis_id: o.tesis_id, tesis: o.tesis, tarih: o.tarih }));
      benim = dl.filter(d => d.sofor_id === K.sofor_id);
    }
    $('pbek').innerHTML = bek.length ? '' : `<p class="meta">Bekleyen değerlendirme yok.${CANLI ? '' : ' Tesis bul sayfasından QR ile ödeme yapınca burada görünür.'}</p>`;
    bek.slice(0, 4).forEach(b => { const d = document.createElement('div'); $('pbek').appendChild(d); degerForm(d, { rez: b.rezervasyon_id, kod: b.kod, tesis_id: b.tesis_id, tesis: b.tesis, tarih: b.tarih }, degYukle); });
    $('pbenim').innerHTML = benim.length ? benim.map(d => `<li>${yd(d.puan)} <b>${esc(d.tesis)}</b><br><span>${esc(String(d.tarih).slice(0, 16))}${d.yorum ? ' · “' + esc(d.yorum) + '”' : ''}</span></li>`).join('') : '<li class="meta">Henüz değerlendirme yapmadınız.</li>';
  }

  // ---- Firma: şoför ve araç yönetimi ----
  function yonetimCiz() {
    $('pslist').innerHTML = SOF.length ? SOF.map(s => `<tr><td><b>${esc(s.ad)}</b>${s.eposta ? `<br><span class="meta">${esc(s.eposta)}</span>` : ''}</td><td>${tl(s.kalan)}</td>
      <td><form class="lim" data-id="${s.id}"><input type="number" min="0" step="50" value="${s.limit}" aria-label="${esc(s.ad)} günlük limit"><button type="submit">Kaydet</button></form></td></tr>`).join('')
      : '<tr><td colspan="3">Henüz şoför yok. Aşağıdan ekleyin.</td></tr>';
    $('palist').innerHTML = ARAC.length ? ARAC.map(a => `<li class="arac"><span><b>${esc(a.plaka)}</b> · ${esc(a.model || 'Model yok')} · ${a.kapasite} t</span>
      <button type="button" data-a="${a.id}" class="durum ${a.durum === 'Aktif' ? 'akt' : 'bak'}">${a.durum === 'Aktif' ? 'Aktif' : 'Bakımda'}</button></li>`).join('')
      : '<li class="meta">Henüz araç yok. Aşağıdan ekleyin.</li>';
  }
  async function soforYenile() { if (CANLI) { const r = await NMAPI.soforler(); SOF.splice(0, SOF.length, ...r.soforler); ARAC.splice(0, ARAC.length, ...r.araclar); } yonetimCiz(); NMSefer.yenile && NMSefer.yenile(); panelYukle(); }
  $('pslist').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, id = +f.dataset.id, v = +f.querySelector('input').value;
    try {
      if (CANLI) await NMAPI.firma({ islem: 'limit', sofor_id: id, gunluk_limit: v });
      else { const s = SOF.find(x => x.id === id); s.kalan += v - s.limit; s.limit = v; }
      NMUYE.bildir('Günlük limit güncellendi', 'ok'); await soforYenile();
    } catch (err) { NMUYE.bildir(err.message, 'red'); }
  });
  $('palist').addEventListener('click', async e => {
    const b = e.target.closest('button[data-a]'); if (!b) return; const a = ARAC.find(x => x.id == b.dataset.a), d = a.durum === 'Aktif' ? 'Bakımda' : 'Aktif';
    try { if (CANLI) await NMAPI.firma({ islem: 'arac_durum', arac_id: a.id, durum: d }); else a.durum = d; NMUYE.bildir(`${a.plaka}: ${d}`, 'ok'); await soforYenile(); }
    catch (err) { NMUYE.bildir(err.message, 'red'); }
  });
  $('fsof').addEventListener('submit', async e => {
    e.preventDefault();
    const o = { islem: 'sofor_ekle', ad: $('fsad').value.trim(), soyad: $('fssoy').value.trim(), eposta: $('fsep').value.trim(), sifre: $('fssf').value, gunluk_limit: +$('fslim').value, ehliyet: $('fseh').value };
    if (!CANLI) return msgYaz('fsofmsg', 'Şoför eklemek gerçek veritabanı ister: siteyi XAMPP üzerinden açın.');
    try { const r = await NMAPI.firma(o); msgYaz('fsofmsg', r.mesaj, true); e.target.reset(); $('fslim').value = 1500; await soforYenile(); }
    catch (err) { msgYaz('fsofmsg', err.message); }
  });
  $('farac').addEventListener('submit', async e => {
    e.preventDefault();
    const o = { islem: 'arac_ekle', plaka: $('fapl').value, model: $('famod').value, kapasite_ton: +$('fakap').value };
    if (!CANLI) return msgYaz('faracmsg', 'Araç eklemek gerçek veritabanı ister: siteyi XAMPP üzerinden açın.');
    try { const r = await NMAPI.firma(o); msgYaz('faracmsg', r.mesaj, true); e.target.reset(); $('fakap').value = 26; await soforYenile(); }
    catch (err) { msgYaz('faracmsg', err.message); }
  });

  // ---- Tesis paneli ----
  let TP = null;
  async function tesisYukle() {
    if (CANLI) { try { TP = await NMAPI.tesisPanel(); } catch (e) { $('tkpi').innerHTML = `<div class="empty">Panel alınamadı: ${esc(e.message)}</div>`; return; } }
    else {
      const t = TESIS.find(x => x.id === K.tesis_id), ay = simdi().slice(0, 7), bugun = simdi().slice(0, 10);
      const od = NMUYE.ornek.odemeler().filter(o => o.tesis_id === K.tesis_id);
      const ok = od.filter(o => o.durum !== 'Reddedildi' && o.tarih.startsWith(ay));
      TP = { tesis: t, bu_ay: { toplam: ok.reduce((a, o) => a + o.tutar, 0), adet: ok.length }, bugun: od.filter(o => o.durum !== 'Reddedildi' && o.tarih.startsWith(bugun)).length, rezervasyonlar: od };
    }
    const t = TP.tesis;
    $('tsb').innerHTML = `<div><b>${esc(t.ad)}</b><span>${esc(t.ilce ? t.ilce + ', ' + t.il : t.il)} · ${esc(t.alt !== t.tur ? t.tur + ' / ' + t.alt : t.tur)} · ${t.puan ? '★ ' + t.puan.toFixed(1) + ' (' + t.ps + ' değerlendirme)' : 'Henüz puan yok'}</span></div><a href="#demo" class="lnk">Aramada nasıl görünüyor →</a>`;
    $('tkpi').innerHTML = `<div><span>Boş yer</span><b>${t.bos} <small>/ ${t.kap}</small></b><p class="pm"><button type="button" data-b="-1" aria-label="Boş yeri azalt">−</button><button type="button" data-b="1" aria-label="Boş yeri artır">+</button></p></div>
      <div><span>Bu ay gelir</span><b>${tl(TP.bu_ay.toplam)}</b></div><div><span>Bu ay ödeme</span><b>${TP.bu_ay.adet}</b></div><div><span>Bugünkü rezervasyon</span><b>${TP.bugun}</b></div>`;
    $('tgbos').max = t.kap; $('tgbos').value = t.bos; $('tgfiy').value = t.fiyat;
    const rozet = d => `<span class="rz ${d === 'Onaylandı' ? 'on' : d === 'Kullanıldı' ? 'ku' : 're'}">${d}</span>`;
    $('trez').innerHTML = TP.rezervasyonlar.length ? TP.rezervasyonlar.map(r => `<tr><td>${esc(String(r.tarih).slice(5, 16))}</td><td>${esc(r.sofor)}<br><span class="meta">${esc(r.firma)}</span></td><td>${r.tutar != null ? tl(r.tutar) : '–'}</td><td>${rozet(r.durum)}<br><span class="meta kod">${esc(r.qr_kod)}</span></td></tr>`).join('')
      : `<tr><td colspan="4">${CANLI ? 'Henüz rezervasyon yok.' : 'Henüz ödeme yok. Şoför hesabıyla bu tesise QR ödeme yapıp buraya dönün.'}</td></tr>`;
    try { const tt = TESIS.find(x => x.id === t.id) || t; if (tt.ps == null) tt.ps = t.ps || 0; $('tyorum').innerHTML = yorumHTML(await yorumGetir(tt)); }
    catch (e) { $('tyorum').innerHTML = `<p class="kmsg red">${esc(e.message)}</p>`; }
  }
  async function tesisGuncelle(bos, fiyat) {
    const t = TP.tesis;
    if (bos < 0 || bos > t.kap) throw new Error(`Boş yer 0 ile ${t.kap} arasında olmalı`);
    if (CANLI) await NMAPI.tesisIslem({ islem: 'guncelle', bos_kapasite: bos, ort_fiyat: fiyat });
    else NMUYE.ornek.tesisVer(t.id, { bos, fiyat });
    const a = TESIS.find(x => x.id === t.id); if (a) { a.bos = bos; a.fiyat = fiyat; }
    ciz(); await tesisYukle();
  }
  $('tkpi').addEventListener('click', async e => {
    const b = e.target.closest('button[data-b]'); if (!b || !TP) return;
    try { await tesisGuncelle(TP.tesis.bos + +b.dataset.b, TP.tesis.fiyat); } catch (err) { NMUYE.bildir(err.message, 'red'); }
  });
  $('tgun').addEventListener('submit', async e => {
    e.preventDefault();
    try { await tesisGuncelle(+$('tgbos').value, +$('tgfiy').value); msgYaz('tgunmsg', 'Kaydedildi. Şoförler aramada yeni bilgiyi görür.', true); }
    catch (err) { msgYaz('tgunmsg', err.message); }
  });
  $('tqr').addEventListener('submit', async e => {
    e.preventDefault();
    const kod = $('tqrk').value.trim().toUpperCase(); let r;
    try {
      if (CANLI) r = await NMAPI.tesisIslem({ islem: 'qr', qr_kod: kod });
      else {
        const L = NMUYE.ornek.odemeler(), o = L.find(x => x.qr_kod === kod && x.tesis_id === K.tesis_id);
        if (!o) throw new Error('Bu tesise ait böyle bir kod bulunamadı');
        r = { sofor: o.sofor, firma: o.firma, tutar: o.tutar, durum: o.durum === 'Onaylandı' ? 'Geçerli' : 'Geçersiz', neden: o.durum === 'Kullanıldı' ? 'Bu kod daha önce kullanıldı' : o.durum === 'Reddedildi' ? 'Bu ödeme reddedilmişti: ' + o.neden : null };
        if (o.durum === 'Onaylandı') { o.durum = 'Kullanıldı'; NMUYE.ornek.guncelle(L); }
      }
      const ok = r.durum === 'Geçerli';
      $('tqrs').innerHTML = `<div class="tqs ${ok ? 'ok' : 'red'}"><b>${ok ? '✓ Kod geçerli' : '✕ ' + esc(r.neden)}</b><span>${esc(r.sofor)} · ${esc(r.firma)}${r.tutar != null ? ' · ' + tl(r.tutar) : ''}</span>${ok ? '<span>Ödeme alındı, kod kullanıldı olarak işaretlendi.</span>' : ''}</div>`;
      if (ok) $('tqrk').value = '';
      tesisYukle();
    } catch (err) { $('tqrs').innerHTML = `<div class="tqs red"><b>✕ ${esc(err.message)}</b></div>`; }
  });

  panelYukle();
})();
