<?php
// GET api/soforler.php       -> giriş yapan kullanıcının görebileceği şoförler (kalan günlük limitleriyle) ve araçlar
//                               şoför: yalnızca kendisi ve firmasının araçları · firma: kendi şoförleri ve araçları
// GET api/soforler.php?id=1  -> tek şoför (yetkisi varsa)
require __DIR__ . '/_ortak.php';
$k = giris_gerekli(['sofor', 'firma']);
$fid = (int)$k['firma_id'];
if (!empty($_GET['id'])) {
  $id = tamsayi($_GET['id'], 'şoför');
  $v = db()->prepare('SELECT 1 FROM sofor WHERE sofor_id = ? AND firma_id = ?'); $v->execute([$id, $fid]);
  if (($k['rol'] === 'sofor' && $id !== $k['sofor_id']) || !$v->fetch()) cevap(['hata' => 'Bu şoförü görme yetkiniz yok'], 403);
  $r = kalan_limit($id);
  cevap(['id' => $id] + array_map(fn($v) => is_numeric($v) ? (float)$v : $v, $r));
}
$sq = $k['rol'] === 'sofor'
  ? db()->prepare("SELECT v.*, s.firma_id, s.telefon, s.ehliyet_sinifi FROM v_sofor_limit v JOIN sofor s USING (sofor_id) WHERE s.sofor_id = ?")
  : db()->prepare("SELECT v.*, s.firma_id, s.telefon, s.ehliyet_sinifi FROM v_sofor_limit v JOIN sofor s USING (sofor_id) WHERE s.firma_id = ? ORDER BY v.sofor_id");
$sq->execute([$k['rol'] === 'sofor' ? $k['sofor_id'] : $fid]);
$aq = db()->prepare('SELECT arac_id, firma_id, plaka, model, kapasite_ton, durum FROM arac WHERE firma_id = ? ORDER BY arac_id');
$aq->execute([$fid]);
$e = db()->prepare("SELECT sofor_id, eposta FROM kullanici WHERE rol = 'sofor' AND sofor_id IN (SELECT sofor_id FROM sofor WHERE firma_id = ?)");
$e->execute([$fid]); $ep = array_column($e->fetchAll(), 'eposta', 'sofor_id');
cevap([
  'soforler' => array_map(fn($s) => [
    'id' => (int)$s['sofor_id'], 'ad' => $s['ad_soyad'], 'firma' => $s['firma_adi'], 'firma_id' => (int)$s['firma_id'],
    'limit' => (float)$s['gunluk_limit'], 'harcanan' => (float)$s['bugun_harcanan'], 'kalan' => (float)$s['kalan_limit'],
    'ehliyet' => $s['ehliyet_sinifi'], 'eposta' => $ep[$s['sofor_id']] ?? null,
  ], $sq->fetchAll()),
  'araclar' => array_map(fn($a) => ['id' => (int)$a['arac_id'], 'firma_id' => (int)$a['firma_id'], 'plaka' => $a['plaka'], 'model' => $a['model'], 'kapasite' => (float)$a['kapasite_ton'], 'durum' => $a['durum']], $aq->fetchAll()),
]);
