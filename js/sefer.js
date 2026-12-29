// NakilMola sefer planlayıcı arayüzü (web sitesi)
window.NMSefer = {
  basla({ CANLI, TESIS, SOF, ARAC, K, panelYukle }) {
    const ROL = K ? K.rol : null;
    const $ = id => document.getElementById(id);
    const tl = n => Number(n).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' ₺';
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const H = window.NM_HARITA;
    const prj = (la, lo) => [H.x[0] * lo + H.x[1] * la + H.x[2], H.y[0] * lo + H.y[1] * la + H.y[2]];

    // ---------- form ----------
    const KAL = NM.yerSecici($('kalil'), $('kalilce'), () => yenidenPlanla());
    const VAR = NM.yerSecici($('varil'), $('varilce'), () => yenidenPlanla());
    KAL.ver('Niksar, Tokat'); VAR.ver('Gaziantep');
    let VIAS = []; // her biri {secici, li}
    function viaEkle(etiket) {
      if (VIAS.length >= 6) return;
      const li = document.createElement('li');
      li.innerHTML = `<span class="vn"></span><select aria-label="Ara durak ili"></select><select aria-label="Ara durak ilçesi"></select><button type="button" data-a="yukari" aria-label="Yukarı taşı">↑</button><button type="button" data-a="asagi" aria-label="Aşağı taşı">↓</button><button type="button" data-a="sil" aria-label="Ara durağı sil">×</button>`;
      $('vias').appendChild(li);
      const sel = li.querySelectorAll('select');
      const o = { li, secici: NM.yerSecici(sel[0], sel[1], () => yenidenPlanla()) };
      if (etiket) o.secici.ver(etiket);
      VIAS.push(o); numarala();
    }
    function numarala() { VIAS.forEach((v, i) => v.li.querySelector('.vn').textContent = i + 1); $('viaekle').hidden = VIAS.length >= 6; }
    $('viaekle').addEventListener('click', () => { viaEkle(); });
    $('vias').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const i = VIAS.findIndex(v => v.li === b.closest('li'));
      if (b.dataset.a === 'sil') { VIAS[i].li.remove(); VIAS.splice(i, 1); }
      else if (b.dataset.a === 'yukari' && i > 0) { [VIAS[i - 1], VIAS[i]] = [VIAS[i], VIAS[i - 1]]; $('vias').insertBefore(VIAS[i - 1].li, VIAS[i].li); }
      else if (b.dataset.a === 'asagi' && i < VIAS.length - 1) { [VIAS[i + 1], VIAS[i]] = [VIAS[i], VIAS[i + 1]]; $('vias').insertBefore(VIAS[i].li, VIAS[i + 1].li); }
      numarala(); yenidenPlanla();
    });
    $('sw').addEventListener('click', () => {
      const a = KAL.al(), b = VAR.al(); if (b) KAL.ver(b[0]); if (a) VAR.ver(a[0]);
      const ters = VIAS.map(v => v.secici.al()).reverse(); VIAS.forEach((v, i) => ters[i] && v.secici.ver(ters[i][0])); yenidenPlanla();
    });

    const yarin = new Date(Date.now() + 864e5), z = n => String(n).padStart(2, '0');
    const isoGun = d => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
    $('star').value = isoGun(yarin);
    document.querySelectorAll('input[name="zmod"]').forEach(r => r.addEventListener('change', () => { $('zetiket').textContent = r.value === 'teslim' && r.checked ? 'Teslim saati' : 'Hareket saati'; if (r.checked) { $('hsa').value = r.value === 'teslim' ? '17:00' : '06:00'; } yenidenPlanla(); }));
    ['star', 'hsa'].forEach(id => $(id).addEventListener('change', yenidenPlanla));

    function soforDoldur() {
      const once = $('ssof').value;
      $('ssof').innerHTML = SOF.length ? SOF.map(s => `<option value="${s.id}">${esc(s.ad)} · ${esc(s.firma)}</option>`).join('')
        : `<option value="">${!K ? 'Kaydetmek için giriş yapın' : ROL === 'tesis' ? 'Sefer kaydı şoför ve firmalar içindir' : 'Önce firma panelinden şoför ekleyin'}</option>`;
      if (SOF.some(s => s.id == once)) $('ssof').value = once;
      $('ssof').disabled = SOF.length < 2;
    }
    soforDoldur();
    NMSefer.yenile = () => { soforDoldur(); aracDoldur(); };
    function aracDoldur() {
      const s = SOF.find(x => x.id == $('ssof').value) || SOF[0];
      if (!s) { $('sarac').innerHTML = '<option value="">–</option>'; $('sarac').disabled = true; yukKontrol(); return; }
      $('sarac').disabled = false;
      $('sarac').innerHTML = ARAC.filter(a => a.firma_id === s.firma_id).map(a => `<option value="${a.id}" ${a.durum !== 'Aktif' ? 'disabled' : ''}>${esc(a.plaka)} · ${esc(a.model)} · ${a.kapasite || '?'} t${a.durum !== 'Aktif' ? ' (bakımda)' : ''}</option>`).join('');
      const ilk = ARAC.find(a => a.firma_id === s.firma_id && a.durum === 'Aktif'); if (ilk) $('sarac').value = ilk.id;
      yukKontrol();
    }
    function yukKontrol() {
      const a = ARAC.find(x => x.id == $('sarac').value), t = +$('yton').value;
      $('yukmsg').textContent = a && a.kapasite && t > a.kapasite ? `Yük, aracın kapasitesini (${a.kapasite} ton) aşıyor.` : '';
    }
    $('ssof').addEventListener('input', aracDoldur); $('sarac').addEventListener('input', yukKontrol); $('yton').addEventListener('input', yukKontrol);
    aracDoldur();

    // ayarlar
    const ayar = () => ({ hiz: +$('ahiz').value, gunluk: +$('agun').value, aralik: +$('aara').value, geceYok: $('agece').checked,
      ogle: (([h, m]) => h * 60 + m)($('aogle').value.split(':').map(Number)), aksam: (([h, m]) => h * 60 + m)($('aaksam').value.split(':').map(Number)) });
    $('ahiz').addEventListener('input', () => { $('ahizd').textContent = $('ahiz').value + ' km/s'; });
    ['ahiz', 'agun', 'aara', 'agece', 'aogle', 'aaksam'].forEach(id => $(id).addEventListener('change', yenidenPlanla));
    $('asifirla').addEventListener('click', () => { $('ahiz').value = 65; $('ahizd').textContent = '65 km/s'; $('agun').value = 540; $('aara').value = 270; $('agece').checked = false; $('aogle').value = '12:00'; $('aaksam').value = '19:00'; yenidenPlanla(); });

    const EX = [['Niksar, Tokat', [], 'Gaziantep'], ['Niksar, Tokat', ['Malatya'], 'Gaziantep'], ['İstanbul', ['Ankara'], 'Van'], ['Bodrum, Muğla', [], 'Kars'], ['Samsun', ['Kayseri', 'Adana'], 'Hatay']];
    $('ex').innerHTML = '<span>Hazır örnekler:</span>' + EX.map(([a, v, b], i) => `<button type="button" data-i="${i}">${[a, ...v, b].map(x => x.split(',')[0]).join(' → ')}</button>`).join('');
    $('ex').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const [a, v, c] = EX[+b.dataset.i];
      VIAS.forEach(x => x.li.remove()); VIAS = []; KAL.ver(a); VAR.ver(c); v.forEach(x => viaEkle(x)); numarala(); yenidenPlanla();
    });

    // ---------- plan durumu ----------
    let R = null, MOLA = [], BAS = 360, PL = null, elle = false;
    function noktalar() { const A = KAL.al(), B = VAR.al(); if (!A || !B) return null; return [A, ...VIAS.map(v => v.secici.al()).filter(Boolean), B]; }
    function yenidenPlanla() {
      $('kaydetmsg').textContent = '';
      const N = noktalar();
      if (!N) { $('sbas').textContent = 'Kalkış ve varış ilini seçin'; temizle(); return; }
      if (N.some((y, i) => i && y[0] === N[i - 1][0])) { $('sbas').textContent = 'Art arda aynı yer seçilmiş'; temizle(); return; }
      R = NM.rota(N);
      const [h, m] = ($('hsa').value || '06:00').split(':').map(Number), dk = h * 60 + m;
      const teslim = document.querySelector('input[name="zmod"]:checked').value === 'teslim';
      BAS = teslim ? NM.teslimeGore(R, dk, ayar(), TESIS) : dk;
      MOLA = NM.otoMola(R, BAS, ayar(), TESIS); elle = false;
      ciz();
    }
    function temizle() { $('tl').innerHTML = ''; $('sum').innerHTML = ''; $('uyari').innerHTML = ''; PL = null; haritaCiz(); }
    function yenidenZamanla() { elle = true; ciz(); }

    // ---------- çizim ----------
    const hh = m => NM.saat(m) + (NM.gun(m) > 0 ? ` <small>+${NM.gun(m)} gün</small>` : NM.gun(m) < 0 ? ' <small>önceki gün</small>' : '');
    const SURELER = [[15, '15 dk'], [30, '30 dk'], [45, '45 dk'], [60, '1 saat'], [90, '1,5 saat'], [120, '2 saat'], [540, '9 saat (gece, kısaltılmış)'], [660, '11 saat (gece)']];
    function ciz() {
      PL = NM.zamanla(R, MOLA, BAS, ayar());
      const teslim = document.querySelector('input[name="zmod"]:checked').value === 'teslim';
      $('sbas').textContent = PL.baslik;
      $('sum').innerHTML = [['Mesafe', '≈ ' + PL.mesafe + ' km'], ['Sürüş', NM.sure(PL.surus)], ['Mola', PL.molalar.length + ' yerde'], [teslim ? 'En geç hareket' : 'Hareket', hh(PL.T0)], ['Varış', hh(PL.T1)], ['Yol harcaması', tl(PL.harcama)]]
        .map(([a, b], i) => `<div class="${teslim && i === 3 ? 'vurgu' : ''}"><span>${a}</span><b>${b}</b></div>`).join('');
      const hata = PL.uyarilar.filter(u => u.tur !== 'bilgi'), bilgi = PL.uyarilar.filter(u => u.tur === 'bilgi');
      $('uyari').innerHTML = (hata.length ? `<div class="uy hata"><b>Kurala aykırı ${hata.length} durum var</b><ul>${hata.map(u => `<li>${esc(u.metin)}</li>`).join('')}</ul></div>` : `<div class="uy ok"><b>Plan sürüş ve mola kurallarına uygun.</b>${elle ? ' Elle yaptığınız değişiklikler kontrol edildi.' : ''}</div>`)
        + bilgi.map(u => `<div class="uy bilgi">${esc(u.metin)}</div>`).join('');
      $('otomatik').hidden = !elle;
      // zaman çizelgesi
      let no = 0; const ihlalC = new Set(PL.uyarilar.filter(u => u.tur !== 'bilgi').map(u => u.c));
      $('tl').innerHTML = PL.S.filter(s => s.k !== 'yol').map(s => {
        const i = PL.S.indexOf(s);
        if (s.k === 'mola') {
          s.no = ++no;
          const ts = NM.uygunTesisler(TESIS, R.pts[s.c]).slice(0, 40);
          return `<li class="m ${s.gece ? 'n' : ''}" data-c="${s.c}"><span class="dot">${s.no}</span><div class="ust"><span class="tm">${hh(s.t0)} – ${hh(s.t1)}</span><b class="nm">${esc(s.ad)}</b><span class="ttur">${esc(s.tip)}${s.elle ? ' · elle' : ''}</span></div>
            <div class="ed"><select data-a="tesis" aria-label="Mola tesisi"><option value="">Yol kenarı (tesis yok)</option>${ts.map(t => `<option value="${t.id}" ${s.tesis && s.tesis.id === t.id ? 'selected' : ''} ${t.bos ? '' : 'disabled'}>${esc(t.ad)} · ${esc(t.alt)}${t.ilce ? ' · ' + esc(t.ilce) : ''} · ${t.bos ? tl(t.fiyat) : 'dolu'}</option>`).join('')}</select>
            <select data-a="sure" aria-label="Mola süresi">${SURELER.map(([v, a]) => `<option value="${v}" ${v === s.dk ? 'selected' : ''}>${a}</option>`).join('')}${SURELER.some(x => x[0] === s.dk) ? '' : `<option value="${s.dk}" selected>${NM.sure(s.dk)}</option>`}</select>
            <button type="button" data-a="sil">Molayı sil</button></div>
            <p>km ${s.km} · ${esc(s.d)}${s.tl ? ' · ' + tl(s.tl) : ''}</p>${s.tl ? `<span class="pay" hidden>QR ile ödendi · ${tl(s.tl)}</span>` : ''}</li>`;
        }
        if (s.k === 'gec') return `<li class="g ${s.sanal ? 'sanal' : ''} ${s.ara ? 'ara' : ''} ${ihlalC.has(s.c) ? 'ihlal' : ''}" data-c="${s.c}"><span class="dot">${s.ara ? '◆' : '·'}</span><span class="tm">${hh(s.t0)}</span><b class="nm">${esc(s.ad)}</b> <span class="ttur">km ${s.km}${s.ara ? ' · ara durak' : ''}</span> <button type="button" class="ince ekle" data-a="ekle">+ Mola ekle</button></li>`;
        return `<li class="${s.k === 'end' ? 'son' : ''} ${s.k === 'end' && ihlalC.has(s.c) ? 'ihlal' : ''}" data-c="${s.c}"><span class="dot">${s.k === 'end' ? '✓' : '▶'}</span><span class="tm">${hh(s.t0)}</span><b class="nm">${esc(s.ad)}</b><p>km ${s.km} · ${esc(s.d)}</p></li>`;
      }).join('');
      haritaCiz(); dur(); cur = 0; draw(0);
    }
    $('tl').addEventListener('change', e => {
      const li = e.target.closest('li[data-c]'); if (!li) return; const c = +li.dataset.c, m = MOLA.find(x => x.c === c); if (!m) return;
      if (e.target.dataset.a === 'sure') { m.dk = +e.target.value; m.tip = NM.molaTipi(m.dk); if (m.dk < 540 && !m.tesis?.tur.includes('Konaklama') && m.dk >= 45 && [ayar().ogle, ayar().aksam].some(y => Math.abs((PL.S.find(s => s.k === 'mola' && s.c === c).t0 % 1440) - y) < 120)) m.tip = 'Yemek molası'; }
      if (e.target.dataset.a === 'tesis') { m.tesis = TESIS.find(t => t.id == e.target.value) || null; }
      m.elle = true; yenidenZamanla();
    });
    $('tl').addEventListener('click', e => {
      const b = e.target.closest('button[data-a]'); if (!b) return; const c = +b.closest('li').dataset.c;
      if (b.dataset.a === 'sil') { MOLA = MOLA.filter(x => x.c !== c); yenidenZamanla(); }
      if (b.dataset.a === 'ekle') {
        const p = R.pts[c], t = NM.uygunTesisler(TESIS, p).find(x => x.bos > 0 && (x.ilce === p[5] || !p[5]));
        MOLA.push({ c, dk: 45, tip: 'Zorunlu mola', tesis: t || null, elle: true }); MOLA.sort((a, b) => a.c - b.c); yenidenZamanla();
      }
    });
    $('otomatik').addEventListener('click', () => { MOLA = NM.otoMola(R, BAS, ayar(), TESIS); elle = false; ciz(); });

    // ---------- Türkiye haritası ----------
    const svg = $('tmap');
    let P = [], segL = [], rd = null, Lp = 0, trk = null, tamEkran = false;
    svg.innerHTML = `<g id="iller">${H.iller.map(([ad, d]) => `<path d="${d}" data-il="${esc(ad)}"><title>${esc(ad)}</title></path>`).join('')}</g><g id="rota"></g>`;
    function haritaCiz() {
      const g = $('rota');
      svg.querySelectorAll('#iller path').forEach(p => p.classList.remove('yol'));
      if (!PL) { g.innerHTML = ''; svg.setAttribute('viewBox', H.kutu.join(' ')); rd = null; return; }
      const geçilen = new Set(PL.pts.map(p => p[3]));
      svg.querySelectorAll('#iller path').forEach(p => p.classList.toggle('yol', geçilen.has(p.dataset.il)));
      P = PL.pts.map(p => prj(p[1], p[2]));
      const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
      let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      if (tamEkran) { [x0, y0] = [H.kutu[0], H.kutu[1]]; x1 = x0 + H.kutu[2]; y1 = y0 + H.kutu[3]; }
      else { const pad = 60; x0 -= pad; x1 += pad; y0 -= pad; y1 += pad; const w = Math.max(x1 - x0, 260), h2 = Math.max(y1 - y0, 160), oran = 2.0; let W = w, Hh = h2; if (W / Hh < oran) W = Hh * oran; else Hh = W / oran; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; x0 = cx - W / 2; y0 = cy - Hh / 2; x1 = x0 + W; y1 = y0 + Hh; }
      svg.setAttribute('viewBox', `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
      const k = (x1 - x0) / 1030; // ölçek: yazı ve çizgi kalınlığı
      const d = 'M' + P.map(p => p.map(v => v.toFixed(1)).join(' ')).join(' L');
      let s = `<path d="${d}" class="rt0" style="stroke-width:${9 * k}"/><path id="rdone" d="${d}" class="rt1" style="stroke-width:${3.6 * k}"/>`;
      PL.pts.forEach((p, i) => {
        const [x, y] = P[i], st = PL.S.find(s => s.c === i && s.k !== 'yol'), m = st && st.k === 'mola', uc = i === 0 || i === PL.pts.length - 1, ara = p[6] && !uc;
        if (m) s += `<circle cx="${x}" cy="${y}" r="${8 * k}" class="${st.gece ? 'gc' : 'mc'}"/><text x="${x}" y="${y + 3.2 * k}" class="mn" style="font-size:${9 * k}px">${st.no}</text>`;
        else if (uc || ara) s += `<circle cx="${x}" cy="${y}" r="${(uc ? 7.5 : 6) * k}" class="${uc ? 'uc' : 'ar'}"/>`;
        if (uc || ara) s += `<text x="${x}" y="${y - 12 * k}" class="lb" style="font-size:${13 * k}px;stroke-width:${3.5 * k}px">${esc(p[0])}</text>`;
      });
      s += `<g id="trk"><circle r="${11 * k}" class="tg"/><rect x="${-8 * k}" y="${-5 * k}" width="${16 * k}" height="${10 * k}" rx="${2 * k}" class="tb"/><rect x="${4 * k}" y="${-5 * k}" width="${4 * k}" height="${10 * k}" rx="${1.2 * k}" fill="#1652A8"/></g>`;
      g.innerHTML = s; rd = $('rdone'); Lp = rd.getTotalLength(); rd.style.strokeDasharray = Lp; trk = $('trk');
      segL = [0]; for (let i = 1; i < P.length; i++) segL.push(segL[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    }
    $('zoom').addEventListener('click', () => { tamEkran = !tamEkran; $('zoom').textContent = tamEkran ? 'Rotaya yakınlaştır' : 'Tüm Türkiye'; haritaCiz(); draw(cur); });

    // ---------- animasyon ----------
    function draw(m) {
      if (!rd || !PL) return; const now = PL.T0 + m; $('clk').innerHTML = '<small>Saat</small> ' + NM.saat(now) + (NM.gun(now) > 0 ? ` <small>+${NM.gun(now)} gün</small>` : '');
      let pos = 0; for (const s of PL.S) { if (now < s.t0) break; if (s.k === 'yol') { const f = Math.min(1, (now - s.t0) / s.dur); pos = segL[s.a] + (segL[s.b] - segL[s.a]) * f; } else pos = segL[s.c]; }
      const tot = segL[segL.length - 1] || 1, p = rd.getPointAtLength(pos / tot * Lp);
      trk.setAttribute('transform', `translate(${p.x} ${p.y})`); rd.style.strokeDashoffset = Lp - pos / tot * Lp;
      $('tl').querySelectorAll('li[data-c]').forEach(li => {
        const s = PL.S.find(x => x.c === +li.dataset.c && x.k !== 'yol'); if (!s) return;
        const on = m > 0 && now >= s.t0 && (now < s.t1 || (s.dk === 0 && now < s.t0 + 12)); li.classList.toggle('on', on); li.classList.toggle('done', m > 0.01 && now >= s.t1 && !on);
        const pay = li.querySelector('.pay'); if (pay) pay.hidden = !(m > 0 && now >= s.t0 + Math.min(5, s.dk));
      });
    }
    let raf = 0, start = 0, cur = 0;
    const DUR = () => Math.min(50000, Math.max(16000, (PL.T1 - PL.T0) * 40));
    function loop(ts) { if (!start) start = ts - cur / (PL.T1 - PL.T0) * DUR(); cur = Math.min(PL.T1 - PL.T0, (ts - start) / DUR() * (PL.T1 - PL.T0)); draw(cur); if (cur < PL.T1 - PL.T0) raf = requestAnimationFrame(loop); else { $('go').textContent = '▶ Tekrar oynat'; raf = 0; } }
    function dur() { cancelAnimationFrame(raf); raf = 0; start = 0; $('go').textContent = '▶ Seferi oynat'; }
    $('go').addEventListener('click', e => { if (!PL) return; if (raf) { cancelAnimationFrame(raf); raf = 0; e.target.textContent = '▶ Devam et'; return; } if (cur >= PL.T1 - PL.T0) cur = 0; start = 0; e.target.textContent = '❚❚ Duraklat'; raf = requestAnimationFrame(loop); });
    $('rs').addEventListener('click', () => { dur(); cur = 0; draw(0); });

    // ---------- kaydet ----------
    $('kaydet').addEventListener('click', async () => {
      if (!PL) return; const msg = $('kaydetmsg');
      const hata = PL.uyarilar.filter(u => u.tur !== 'bilgi');
      if (hata.length) { msg.textContent = 'Önce kurala aykırı durumları düzeltin (molaları düzenleyin ya da "Otomatik planla"ya basın).'; msg.className = 'kmsg red'; return; }
      const a = ARAC.find(x => x.id == $('sarac').value), ton = +$('yton').value;
      if (a && a.kapasite && ton > a.kapasite) { msg.textContent = 'Yük aracın kapasitesini aşıyor.'; msg.className = 'kmsg red'; return; }
      if (!K) { msg.textContent = 'Seferi kaydetmek için şoför ya da firma hesabıyla giriş yapın.'; msg.className = 'kmsg red'; NMUYE.ac('giris', 'Seferi kaydetmek için şoför ya da firma hesabıyla giriş yapın.'); return; }
      if (ROL === 'tesis') { msg.textContent = 'Sefer kaydı şoför ve firma hesapları içindir.'; msg.className = 'kmsg red'; return; }
      if (!$('ssof').value || !$('sarac').value) { msg.textContent = 'Şoför ve araç seçin (firma panelinden ekleyebilirsiniz).'; msg.className = 'kmsg red'; return; }
      if (!CANLI) { msg.textContent = 'Kaydetmek için siteyi XAMPP üzerinden açın (http://localhost/nakilmola/).'; msg.className = 'kmsg red'; return; }
      const teslim = document.querySelector('input[name="zmod"]:checked').value === 'teslim';
      const tarih = $('star').value, ek = { yuk_turu: $('ytur').value, yuk_ton: ton || null, musteri: $('ymus').value.trim() };
      if (teslim) { const d = new Date(tarih + 'T' + $('hsa').value); ek.teslim_zamani = `${tarih} ${$('hsa').value}`; }
      try {
        $('kaydet').disabled = true;
        const r = await NMAPI.seferKaydet(NM.kayitBicimi(PL, tarih, +$('ssof').value, +$('sarac').value, ek));
        if (r.hata) throw new Error(r.hata);
        msg.textContent = `Sefer #${r.sefer_id} kaydedildi (${r.mola_sayisi} mola). Panelinizde görünüyor.`; msg.className = 'kmsg ok'; if (panelYukle) panelYukle();
      } catch (e) { msg.textContent = 'Kaydedilemedi: ' + e.message; msg.className = 'kmsg red'; }
      finally { $('kaydet').disabled = false; }
    });

    yenidenPlanla();
  }
};
