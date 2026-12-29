// Yandan kaydırmalı sayfalar: üstteki sayfa şeridi, oklar, klavye (← →) ve parmakla kaydırma.
// Sayfa içi bağlantılar (#demo, #panel …) ilgili sayfaya kayar; adres çubuğundaki # da güncellenir.
window.NMSayfa = (function () {
  const sc = document.getElementById('sayfalar');
  const S = [...document.querySelectorAll('.sayfa')];
  const geri = document.getElementById('pgeri'), ileri = document.getElementById('pileri'), nk = document.getElementById('serit');
  const yolf = document.getElementById('yolf'), yolt = document.getElementById('yolt'), ust = document.querySelector('header.top');
  const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // her sayfanın adresi: ilk bölümün id'si (ana sayfa için #ana)
  const adres = s => s.id === 'ana' ? 'ana' : (s.querySelector('section[id]') || s).id;
  let aktif = -1;

  nk.innerHTML = S.map((s, i) => `${i ? '<i class="ara"></i>' : ''}<button type="button" role="tab" data-p="${i}" title="${s.dataset.ad}"><b>${i + 1}</b><span>${s.dataset.ad}</span></button>`).join('');
  // sabit üst kısmın yüksekliği (menü + şerit) sayfaların yüksekliğini belirler
  const yukseklik = () => document.documentElement.style.setProperty('--ust', ust.offsetHeight + 'px');
  yukseklik();
  S.forEach((s, i) => {
    s.tabIndex = -1;
    if (i < S.length - 1) s.insertAdjacentHTML('beforeend', `<div class="sonraki"><button type="button" data-p="${i + 1}"><small>Sonraki sayfa</small> ${S[i + 1].dataset.ad} →</button></div>`);
  });

  function isaretle(i) {
    if (i === aktif) return; aktif = i;
    nk.querySelectorAll('button').forEach(b => { const p = +b.dataset.p, on = p === i; b.classList.toggle('on', on); b.classList.toggle('gecti', p < i); b.setAttribute('aria-selected', on); });
    const btn = nk.querySelector(`button[data-p="${i}"]`);
    if (btn) { const r = btn.getBoundingClientRect(), x = r.left + r.width / 2; yolf.style.width = x + 'px'; yolt.style.left = x + 'px';
      if (nk.scrollWidth > nk.clientWidth) nk.scrollTo({ left: btn.offsetLeft - nk.clientWidth / 2 + btn.offsetWidth / 2, behavior: azHareket ? 'auto' : 'smooth' }); }
    geri.hidden = i === 0; ileri.hidden = i === S.length - 1;
    if (S[i + 1]) ileri.setAttribute('aria-label', 'Sonraki sayfa: ' + S[i + 1].dataset.ad);
    if (S[i - 1]) geri.setAttribute('aria-label', 'Önceki sayfa: ' + S[i - 1].dataset.ad);
    try { history.replaceState(null, '', '#' + adres(S[i])); } catch (e) { }
  }
  function git(i, hedef, animasyon = true) {
    i = Math.max(0, Math.min(S.length - 1, i));
    const s = S[i], davranis = animasyon && !azHareket ? 'smooth' : 'auto';
    sc.scrollTo({ left: i * sc.clientWidth, behavior: davranis });
    let ust = 0;
    if (hedef && hedef !== s && !(hedef.matches('section') && hedef === s.querySelector('section'))) ust = hedef.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop - 8;
    s.scrollTo({ top: Math.max(0, ust), behavior: davranis });
    isaretle(i);
  }
  function hedefeGit(id, animasyon) {
    const el = id && document.getElementById(id); if (!el) return false;
    const s = el.closest('.sayfa'); if (!s) return false;
    git(S.indexOf(s), el, animasyon); return true;
  }

  // sayfa içi bağlantılar
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-p]');
    if (b && (b.closest('#serit') || b.closest('.sonraki'))) { git(+b.dataset.p); return; }
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute('href').slice(1);
    if (hedefeGit(id || 'ana')) e.preventDefault();
  });
  geri.addEventListener('click', () => git(aktif - 1));
  ileri.addEventListener('click', () => git(aktif + 1));

  // klavye: form alanında ya da açık pencere varken çalışmaz
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target.closest('input,select,textarea,[contenteditable]')) return;
    if (document.querySelector('.um:not([hidden]),.qrm:not([hidden])')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' && e.shiftKey) { e.preventDefault(); git(aktif + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); git(aktif - 1); }
  });

  // parmakla / dokunmatik yüzeyle kaydırınca hangi sayfada olduğumuzu güncelle
  let t = 0;
  sc.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => isaretle(Math.round(sc.scrollLeft / sc.clientWidth)), 80); }, { passive: true });
  addEventListener('resize', () => { yukseklik(); if (aktif >= 0) { sc.scrollTo({ left: aktif * sc.clientWidth, behavior: 'auto' }); const a = aktif; aktif = -1; isaretle(a); } });
  nk.addEventListener('scroll', () => { const a = aktif; aktif = -1; isaretle(a); }, { passive: true });

  // açılışta adres çubuğundaki # (ör. giriş sonrası #panel)
  const ilk = location.hash.slice(1);
  if (!hedefeGit(ilk, false)) git(0, null, false);
  // içerik sonradan yüklenince (site.js) hedefi tekrar hizala
  if (ilk && ilk !== 'ana') setTimeout(() => hedefeGit(ilk, false), 900);
  addEventListener('hashchange', () => hedefeGit(location.hash.slice(1)));

  return { git, hedefeGit, get aktif() { return aktif; } };
})();
