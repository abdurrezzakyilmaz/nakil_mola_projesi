// NakilMola üyelik: giriş / üye ol penceresi, üst menüdeki hesap düğmesi ve oturum bilgisi.
// Sayfa XAMPP üzerinden açıksa oturum PHP'de (api/oturum.php) tutulur.
// Backend kapalıyken (örnek mod) yalnızca deneme hesaplarıyla giriş yapılabilir; bilgi tarayıcı sekmesinde saklanır.
window.NMUYE = (function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ROL = { sofor: 'Şoför', firma: 'Firma yöneticisi', tesis: 'Tesis işletmecisi' };
  const DEMO = [
    { eposta: 'sofor@nakilmola.com', sifre: 'sofor123', k: { id: 1, ad: 'Ahmet Kaya', rol: 'sofor', sofor_id: 1, firma_id: 1, tesis_id: null, firma_adi: 'Yıldız Nakliyat' } },
    { eposta: 'firma@nakilmola.com', sifre: 'firma123', k: { id: 2, ad: 'Yıldız Nakliyat Yöneticisi', rol: 'firma', sofor_id: null, firma_id: 1, tesis_id: null, firma_adi: 'Yıldız Nakliyat' } },
    { eposta: 'tesis@nakilmola.com', sifre: 'tesis123', k: { id: 3, ad: 'Niksar Kavşak Pide Salonu İşletmecisi', rol: 'tesis', sofor_id: null, firma_id: null, tesis_id: 9, tesis_adi: 'Niksar Kavşak Pide Salonu', il: 'Tokat', ilce: 'Niksar' } },
    { eposta: 'abdurrezzak@nakilmola.com', sifre: 'yilmaz2026', k: { id: 9, ad: 'Abdurrezzak Yılmaz', rol: 'firma', sofor_id: null, firma_id: 3, tesis_id: null, firma_adi: 'Yılmaz Nakliyat', eposta: 'abdurrezzak@nakilmola.com' } }
  ];
  // sessionStorage bazı ortamlarda kapalı olabilir; o zaman bellekte tutulur
  const bellek = {};
  const depo = {
    al(a) { try { return JSON.parse(sessionStorage.getItem(a)); } catch (e) { return bellek[a] ?? null; } },
    ver(a, v) { try { sessionStorage.setItem(a, JSON.stringify(v)); } catch (e) { bellek[a] = v; } },
  };
  let CANLI = false, K = null;

  // ---------- pencere ----------
  const html = `
  <div class="um" id="uyemodal" hidden><div class="uk" role="dialog" aria-modal="true" aria-labelledby="uybaslik">
    <button class="ux" id="uykapat" aria-label="Kapat">×</button>
    <div class="ulogo"><img src="img/logo.svg" alt=""><b id="uybaslik">Nakil<span>Mola</span> hesabı</b></div>
    <p class="unot" id="uynot" hidden></p>
    <div class="usek" role="tablist"><button type="button" data-s="giris" class="on" role="tab">Giriş yap</button><button type="button" data-s="kayit" role="tab">Üye ol</button></div>
    <form id="ugiris" class="uf" autocomplete="on">
      <label>E-posta<input type="email" id="uge" autocomplete="username" required placeholder="ornek@firma.com"></label>
      <label>Şifre<input type="password" id="ugs" autocomplete="current-password" required minlength="6"></label>
      <button class="ubtn" type="submit">Giriş yap</button>
      <p class="umsg" id="ugmsg" role="alert"></p>
      <div class="udemo"><span>Deneme hesapları (sunum için):</span>
        <button type="button" data-d="0"><i style="background:var(--sign)"></i>Şoför</button>
        <button type="button" data-d="1"><i style="background:var(--amber2)"></i>Firma yöneticisi</button>
        <button type="button" data-d="2"><i style="background:var(--green)"></i>Tesis işletmecisi</button>
      </div>
    </form>
    <form id="ukayit" class="uf" hidden autocomplete="on">
      <div class="urol">
        <label><input type="radio" name="urol" value="firma" checked><span><b>Nakliyat firması</b>Şoförlerinizi ve araçlarınızı ekleyin, harcamaları izleyin</span></label>
        <label><input type="radio" name="urol" value="tesis"><span><b>Tesis işletmecisi</b>Tesisinizi ağa ekleyin, QR ödemeleri alın</span></label>
      </div>
      <p class="uip">Şoför misiniz? Hesabınızı çalıştığınız firma açar; size verilen e-posta ve şifreyle giriş yapın.</p>
      <div class="u2"><label>Ad soyad<input id="uad" required autocomplete="name"></label><label>Telefon<input id="utel" type="tel" autocomplete="tel" placeholder="05xx xxx xx xx"></label></div>
      <div class="u2"><label>E-posta<input type="email" id="uke" required autocomplete="email"></label><label>Şifre (en az 6)<input type="password" id="uks" required minlength="6" autocomplete="new-password"></label></div>
      <div data-r="firma" class="u2"><label>Firma adı<input id="ufad"></label><label>Vergi no (10 hane)<input id="ufvn" inputmode="numeric" maxlength="10"></label></div>
      <div data-r="tesis" hidden>
        <div class="u2"><label>Tesis adı<input id="utad"></label><label>Tür<select id="uttur"><option value="Otopark">Otopark / TIR parkı</option><option value="Konaklama">Konaklama</option><option value="Yeme-İçme">Yeme-İçme</option></select></label></div>
        <div class="u2"><label>Alt tür<select id="utalt"></select></label><label>İl<select id="util"></select></label></div>
        <div class="u2"><label>İlçe<select id="utilce"></select></label><label>Kapasite (araç / kişi)<input id="utkap" type="number" min="1" max="2000" value="20"></label></div>
        <div class="u2"><label>Ortalama tutar (₺)<input id="utfiyat" type="number" min="0" step="10" value="300"></label>
          <div class="uck"><label><input type="checkbox" id="utagir" checked> Ağır vasıta uygun</label><label><input type="checkbox" id="utdus"> Duş var</label></div></div>
      </div>
      <button class="ubtn" type="submit">Hesabı oluştur</button>
      <p class="umsg" id="ukmsg" role="alert"></p>
    </form>
  </div></div>
  <div class="utoast" id="utoast" role="status" hidden></div>`;
  document.body.insertAdjacentHTML('beforeend', html);

  const ALT = { 'Otopark': ['TIR Parkı', 'Lojistik Park', 'Otopark'], 'Konaklama': ['Motel', 'Otel', 'Dinlenme Tesisi', 'Konukevi'], 'Yeme-İçme': ['Lokanta', 'Pide & Kebap', 'Dinlenme Tesisi', 'Kafe', 'Çay Ocağı'] };
  function altDoldur() { $('utalt').innerHTML = ALT[$('uttur').value].map(a => `<option>${a}</option>`).join(''); }
  function ilceDoldur() {
    const il = $('util').value;
    const L = (window.NM_ILCE || []).filter(x => x[1] === il).sort((a, b) => a[0].localeCompare(b[0], 'tr'));
    $('utilce').innerHTML = '<option value="">Merkez</option>' + L.map(x => `<option>${esc(x[0])}</option>`).join('');
  }
  $('util').innerHTML = (window.NM_IL || []).map(x => `<option>${esc(x[0])}</option>`).join('');
  $('util').value = 'Tokat'; altDoldur(); ilceDoldur();
  $('uttur').addEventListener('change', altDoldur); $('util').addEventListener('change', ilceDoldur);

  function sekme(s) {
    document.querySelectorAll('.usek button').forEach(b => { b.classList.toggle('on', b.dataset.s === s); b.setAttribute('aria-selected', b.dataset.s === s); });
    $('ugiris').hidden = s !== 'giris'; $('ukayit').hidden = s !== 'kayit';
    $('ugmsg').textContent = $('ukmsg').textContent = '';
  }
  document.querySelector('.usek').addEventListener('click', e => { const b = e.target.closest('button'); if (b) sekme(b.dataset.s); });
  document.querySelectorAll('input[name="urol"]').forEach(r => r.addEventListener('change', () => {
    const v = document.querySelector('input[name="urol"]:checked').value;
    document.querySelectorAll('#ukayit [data-r]').forEach(d => d.hidden = d.dataset.r !== v);
  }));
  function ac(s = 'giris', not = '') {
    sekme(s); $('uynot').hidden = !not; $('uynot').textContent = not;
    $('uyemodal').hidden = false; setTimeout(() => (s === 'giris' ? $('uge') : $('uad')).focus(), 30);
  }
  function kapat() { $('uyemodal').hidden = true; }
  $('uykapat').addEventListener('click', kapat);
  $('uyemodal').addEventListener('click', e => { if (e.target.id === 'uyemodal') kapat(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('uyemodal').hidden) kapat(); });

  let tt = 0;
  function bildir(m, tur = '') { const t = $('utoast'); t.textContent = m; t.className = 'utoast ' + tur; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 4200); }

  function tamam(k, mesaj) {
    depo.ver('nm_hosgeldin', mesaj || `Hoş geldiniz, ${k.ad.split(' ')[0]}`);
    if (!CANLI) depo.ver('nm_oturum', k);
    location.hash = k.rol === 'sofor' ? '#demo' : '#panel';
    location.reload();
  }
  async function girisYap(eposta, sifre) {
    const msg = $('ugmsg'); msg.textContent = 'Giriş yapılıyor…'; msg.className = 'umsg';
    if (!CANLI) {
      const d = DEMO.find(x => x.eposta === eposta.trim().toLowerCase() && x.sifre === sifre);
      if (!d) { msg.textContent = 'Örnek modda yalnızca deneme hesapları çalışır. Kendi hesabınız için siteyi XAMPP üzerinden açın.'; msg.className = 'umsg red'; return; }
      return tamam(d.k);
    }
    try { const r = await NMAPI.giris(eposta, sifre); tamam(r.kullanici); }
    catch (e) { msg.textContent = e.message; msg.className = 'umsg red'; }
  }
  $('ugiris').addEventListener('submit', e => { e.preventDefault(); girisYap($('uge').value, $('ugs').value); });
  document.querySelector('.udemo').addEventListener('click', e => {
    const b = e.target.closest('button[data-d]'); if (!b) return;
    const d = DEMO[+b.dataset.d]; $('uge').value = d.eposta; $('ugs').value = d.sifre; girisYap(d.eposta, d.sifre);
  });
  $('ukayit').addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('ukmsg'); msg.className = 'umsg';
    if (!CANLI) { msg.textContent = 'Üye olma gerçek veritabanı ister: siteyi XAMPP üzerinden (http://localhost/nakilmola/) açın. Burada deneme hesaplarıyla giriş yapabilirsiniz.'; msg.className = 'umsg red'; return; }
    const rol = document.querySelector('input[name="urol"]:checked').value;
    const o = { rol, ad_soyad: $('uad').value, eposta: $('uke').value, sifre: $('uks').value, telefon: $('utel').value };
    if (rol === 'firma') Object.assign(o, { firma_adi: $('ufad').value, vergi_no: $('ufvn').value });
    else {
      const il = $('util').value, ilce = $('utilce').value;
      const yer = ilce ? (NM_ILCE.find(x => x[0] === ilce && x[1] === il)) : null, ilk = NM_IL.find(x => x[0] === il);
      Object.assign(o, { tesis_adi: $('utad').value, tesis_turu: $('uttur').value, alt_tur: $('utalt').value, il, ilce,
        enlem: yer ? yer[2] : ilk[1], boylam: yer ? yer[3] : ilk[2], kapasite: +$('utkap').value, ort_fiyat: +$('utfiyat').value,
        agir: $('utagir').checked, dus: $('utdus').checked, imkanlar: $('utdus').checked ? ['Duş'] : [] });
    }
    msg.textContent = 'Hesap oluşturuluyor…';
    try { const r = await NMAPI.kayit(o); tamam(r.kullanici, 'Hesabınız oluşturuldu. Hoş geldiniz!'); }
    catch (err) { msg.textContent = err.message; msg.className = 'umsg red'; }
  });

  // ---------- üst menü ----------
  function ustCiz() {
    const nav = document.querySelector('header.top nav'); if (!nav) return;
    let el = $('uyebtn'); if (!el) { el = document.createElement('div'); el.id = 'uyebtn'; nav.appendChild(el); }
    if (!K) { el.innerHTML = '<button type="button" class="ugb" id="ugac">Giriş yap</button>'; $('ugac').onclick = () => ac('giris'); return; }
    const alt = K.rol === 'tesis' ? K.tesis_adi : K.firma_adi;
    el.innerHTML = `<button type="button" class="uchip r-${K.rol}" id="uchip" aria-expanded="false"><i>${esc(K.ad[0])}</i><span><b>${esc(K.ad)}</b><small>${ROL[K.rol]}</small></span></button>
      <div class="umenu" id="umenu" hidden><div class="umh"><b>${esc(K.ad)}</b><span>${ROL[K.rol]} · ${esc(alt || '')}</span><span>${esc(K.eposta || '')}</span></div>
      <a href="#panel">${K.rol === 'tesis' ? 'Tesis panelim' : K.rol === 'firma' ? 'Firma panelim' : 'Harcamalarım'}</a>${K.rol === 'sofor' ? '<a href="#demo">Tesis bul ve öde</a><a href="#sefer">Sefer planla</a>' : K.rol === 'firma' ? '<a href="#sefer">Sefer planla</a>' : ''}
      <button type="button" id="ucikis">Çıkış yap</button></div>`;
    $('uchip').onclick = e => { e.stopPropagation(); const m = $('umenu'); m.hidden = !m.hidden; $('uchip').setAttribute('aria-expanded', !m.hidden); };
    document.addEventListener('click', e => { if (!e.target.closest('#uyebtn')) $('umenu').hidden = true; });
    $('umenu').addEventListener('click', e => { if (e.target.tagName === 'A') $('umenu').hidden = true; });
    $('ucikis').onclick = async () => {
      if (CANLI) { try { await NMAPI.cikis(); } catch (e) { } } else depo.ver('nm_oturum', null);
      depo.ver('nm_hosgeldin', 'Çıkış yapıldı'); location.hash = ''; location.reload();
    };
  }

  async function baslat() {
    CANLI = await NMAPI.kontrol();
    if (CANLI) { try { K = (await NMAPI.oturum()).kullanici; } catch (e) { K = null; } }
    else K = depo.al('nm_oturum');
    ustCiz();
    const h = depo.al('nm_hosgeldin'); if (h) { depo.ver('nm_hosgeldin', null); setTimeout(() => bildir(h, 'ok'), 300); }
    return { CANLI, K };
  }

  // Örnek modda yapılan ödemeler (sekme kapanana kadar saklanır; tesis panelinde QR doğrulamada kullanılır)
  const ornek = {
    odemeler: () => depo.al('nm_odemeler') || [],
    ekle: o => depo.ver('nm_odemeler', [o, ...ornek.odemeler()].slice(0, 50)),
    guncelle: l => depo.ver('nm_odemeler', l),
    tesis: () => depo.al('nm_tesis') || {},
    tesisVer: (id, v) => { const t = ornek.tesis(); t[id] = { ...(t[id] || {}), ...v }; depo.ver('nm_tesis', t); },
    degler: () => depo.al('nm_deg') || [],
    degEkle: d => depo.ver('nm_deg', [d, ...ornek.degler()].slice(0, 50)),
  };
  return { baslat, ac, bildir, ROL, ornek, get K() { return K; }, get CANLI() { return CANLI; } };
})();
