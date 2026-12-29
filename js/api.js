// NakilMola API istemcisi. Sayfa XAMPP'te (http://localhost/nakilmola/) açıksa gerçek veritabanını kullanır,
// dosya olarak ya da başka yerde açılırsa örnek verilerle çalışır.
(function () {
  const kok = (document.currentScript && document.currentScript.dataset.api) || 'api/';
  let canli = null;
  async function istek(yol, govde) {
    const r = await fetch(kok + yol, govde ? { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) } : { credentials: 'same-origin', cache: 'no-store' });
    const j = await r.json().catch(() => ({ hata: 'Sunucudan geçersiz cevap' }));
    if (!r.ok && !('durum' in j)) throw new Error(j.hata || ('HTTP ' + r.status));
    return j;
  }
  async function kontrol() {
    if (canli !== null) return canli;
    if (location.protocol === 'file:') return (canli = false);
    try { const c = new AbortController(); setTimeout(() => c.abort(), 2500); const r = await fetch(kok + 'index.php', { signal: c.signal }); const j = await r.json(); canli = j.durum === 'çalışıyor'; }
    catch (e) { canli = false; }
    return canli;
  }
  window.NMAPI = {
    kontrol,
    tesisler: (f = {}) => istek('tesisler.php?' + new URLSearchParams(Object.entries(f).filter(([, v]) => v !== '' && v != null && v !== false).map(([k, v]) => [k, v === true ? 1 : v]))),
    soforler: () => istek('soforler.php'),
    sofor: id => istek('soforler.php?id=' + id),
    ode: (tesis_id, sefer_id) => istek('odeme.php', { tesis_id, sefer_id }),
    seferKaydet: k => istek('sefer.php', k),
    seferler: q => istek('sefer.php?' + new URLSearchParams(q)),
    rapor: () => istek('rapor.php'),
    // üyelik
    oturum: () => istek('oturum.php'),
    giris: (eposta, sifre) => istek('oturum.php', { islem: 'giris', eposta, sifre }),
    cikis: () => istek('oturum.php', { islem: 'cikis' }),
    kayit: o => istek('oturum.php', { islem: 'kayit', ...o }),
    firma: o => istek('firma.php', o),
    tesisPanel: () => istek('tesis.php'),
    tesisIslem: o => istek('tesis.php', o),
    // puan ve yorum
    yorumlar: tesis_id => istek('degerlendirme.php?tesis_id=' + tesis_id),
    bekleyen: () => istek('degerlendirme.php?bekleyen=1'),
    degerlendir: (rezervasyon_id, puan, yorum) => istek('degerlendirme.php', { rezervasyon_id, puan, yorum }),
  };
})();
