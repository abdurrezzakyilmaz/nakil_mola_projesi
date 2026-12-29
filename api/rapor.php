<?php
// GET api/rapor.php   (giriş gerekli)
//   firma yöneticisi -> kendi firmasının harcama raporu
//   şoför            -> yalnızca kendi harcamaları
require __DIR__ . '/_ortak.php';
$k = giris_gerekli(['sofor', 'firma']);
$pdo = db();
$f = $k['rol'] === 'firma' ? $k['firma_id'] : null;
$so = $k['rol'] === 'sofor' ? $k['sofor_id'] : null;
$kosul = $so ? 's.sofor_id = :id' : 's.firma_id = :id';
$id = $so ?: $f;
$temel = "FROM harcama h JOIN rezervasyon r USING (rezervasyon_id) JOIN sofor s ON s.sofor_id = r.sofor_id JOIN tesis t ON t.tesis_id = r.tesis_id WHERE $kosul";
$q = function ($sql) use ($pdo, $id) { $s = $pdo->prepare($sql); $s->execute([':id' => $id]); return $s; };

$firma = $pdo->prepare('SELECT firma_adi FROM firma WHERE firma_id = ?');
$firma->execute([$f ?: $pdo->query("SELECT firma_id FROM sofor WHERE sofor_id = " . (int)$so)->fetchColumn()]);
$bu_ay = $q("SELECT COALESCE(SUM(h.tutar),0) toplam, COUNT(*) adet $temel AND DATE_FORMAT(h.harcama_tarihi,'%Y-%m') = DATE_FORMAT(CURDATE(),'%Y-%m')")->fetch();
$aylar = $q("SELECT DATE_FORMAT(h.harcama_tarihi,'%Y-%m') ay, SUM(h.tutar) toplam $temel AND h.harcama_tarihi >= DATE_SUB(DATE_FORMAT(CURDATE(),'%Y-%m-01'), INTERVAL 5 MONTH) GROUP BY ay ORDER BY ay")->fetchAll();
$turler = $q("SELECT h.harcama_turu tur, SUM(h.tutar) toplam $temel AND DATE_FORMAT(h.harcama_tarihi,'%Y-%m') = DATE_FORMAT(CURDATE(),'%Y-%m') GROUP BY tur ORDER BY toplam DESC")->fetchAll();
$soforler = $q("SELECT CONCAT(s.ad,' ',s.soyad) sofor, SUM(h.tutar) toplam, COUNT(*) adet $temel AND DATE_FORMAT(h.harcama_tarihi,'%Y-%m') = DATE_FORMAT(CURDATE(),'%Y-%m') GROUP BY s.sofor_id ORDER BY toplam DESC")->fetchAll();
$son = $q("SELECT h.harcama_tarihi tarih, CONCAT(s.ad,' ',s.soyad) sofor, t.tesis_adi tesis, t.il, h.harcama_turu tur, h.tutar, r.qr_kod $temel ORDER BY h.harcama_tarihi DESC LIMIT 10")->fetchAll();
$red = $pdo->prepare("SELECT COUNT(*) FROM rezervasyon r JOIN sofor s USING (sofor_id) WHERE r.durum = 'Reddedildi' AND $kosul AND DATE_FORMAT(r.olusturma,'%Y-%m') = DATE_FORMAT(CURDATE(),'%Y-%m')");
$red->execute([':id' => $id]);
$sefer = $pdo->prepare("SELECT COUNT(*) FROM sefer x JOIN sofor s USING (sofor_id) WHERE $kosul");
$sefer->execute([':id' => $id]);
$n = fn($r, $k) => array_map(fn($x) => array_map(fn($v) => is_numeric($v) && !preg_match('/^NM-/', (string)$v) ? (float)$v : $v, $x), $r);
cevap([
  'firma' => $firma->fetchColumn(),
  'bu_ay' => ['toplam' => (float)$bu_ay['toplam'], 'adet' => (int)$bu_ay['adet']],
  'reddedilen' => (int)$red->fetchColumn(),
  'sefer_sayisi' => (int)$sefer->fetchColumn(),
  'aylar' => $n($aylar, 0), 'turler' => $n($turler, 0), 'soforler' => $n($soforler, 0), 'son_harcamalar' => $n($son, 0),
]);
