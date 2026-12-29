<?php
// Tesis işletmecisi paneli (giriş gerekli, rol: tesis)
// GET  api/tesis.php                                   -> kendi tesisi, bu ayki gelir, son rezervasyonlar
// POST api/tesis.php {"islem":"guncelle","bos_kapasite":12,"ort_fiyat":300}
// POST api/tesis.php {"islem":"qr","qr_kod":"NM-261230-A1B2C3"}  -> şoförün kodunu doğrular, "Kullanıldı" yapar
require __DIR__ . '/_ortak.php';
$k = giris_gerekli(['tesis']);
$pdo = db(); $tid = $k['tesis_id'];
$tesis = function () use ($pdo, $tid) { $s = $pdo->prepare('SELECT * FROM tesis WHERE tesis_id = ?'); $s->execute([$tid]); return $s->fetch(); };

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
  $q = function ($sql) use ($pdo, $tid) { $s = $pdo->prepare($sql); $s->execute([$tid]); return $s; };
  $ay = $q("SELECT COALESCE(SUM(h.tutar),0) toplam, COUNT(*) adet FROM harcama h JOIN rezervasyon r USING (rezervasyon_id) WHERE r.tesis_id = ? AND DATE_FORMAT(h.harcama_tarihi,'%Y-%m') = DATE_FORMAT(CURDATE(),'%Y-%m')")->fetch();
  $bugun = $q("SELECT COUNT(*) FROM rezervasyon WHERE tesis_id = ? AND durum <> 'Reddedildi' AND DATE(olusturma) = CURDATE()")->fetchColumn();
  $rez = $q("SELECT r.qr_kod, r.durum, r.red_nedeni, r.olusturma, CONCAT(s.ad,' ',s.soyad) sofor, f.firma_adi firma, h.tutar
             FROM rezervasyon r JOIN sofor s USING (sofor_id) JOIN firma f ON f.firma_id = s.firma_id LEFT JOIN harcama h USING (rezervasyon_id)
             WHERE r.tesis_id = ? ORDER BY r.olusturma DESC LIMIT 15")->fetchAll();
  cevap(['tesis' => tesis_bicim($tesis()), 'bu_ay' => ['toplam' => (float)$ay['toplam'], 'adet' => (int)$ay['adet']], 'bugun' => (int)$bugun,
    'rezervasyonlar' => array_map(fn($r) => ['qr_kod' => $r['qr_kod'], 'durum' => $r['durum'], 'neden' => $r['red_nedeni'], 'tarih' => $r['olusturma'],
      'sofor' => $r['sofor'], 'firma' => $r['firma'], 'tutar' => $r['tutar'] !== null ? (float)$r['tutar'] : null], $rez)]);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') cevap(['hata' => 'GET veya POST bekleniyor'], 405);
$g = govde();

if (($g['islem'] ?? '') === 'guncelle') {
  $t = $tesis();
  $bos = isset($g['bos_kapasite']) ? (int)$g['bos_kapasite'] : (int)$t['bos_kapasite'];
  if ($bos < 0 || $bos > (int)$t['kapasite']) cevap(['hata' => "Boş yer 0 ile {$t['kapasite']} arasında olmalı"], 400);
  $fiyat = isset($g['ort_fiyat']) && is_numeric($g['ort_fiyat']) ? round((float)$g['ort_fiyat'], 2) : (float)$t['ort_fiyat'];
  if ($fiyat < 0 || $fiyat > 100000) cevap(['hata' => 'Geçersiz tutar'], 400);
  $pdo->prepare('UPDATE tesis SET bos_kapasite = ?, ort_fiyat = ? WHERE tesis_id = ?')->execute([$bos, $fiyat, $tid]);
  cevap(['mesaj' => 'Tesis bilgisi güncellendi', 'tesis' => tesis_bicim($tesis())]);
}

if (($g['islem'] ?? '') === 'qr') {
  $kod = strtoupper(trim((string)($g['qr_kod'] ?? '')));
  if (preg_match('/^NAKILMOLA\|/', $kod)) cevap(['hata' => 'Bu, ödeme öncesi gösterilen kod. Şoförün ödeme sonrası aldığı NM-… işlem kodunu okutun.'], 400);
  $s = $pdo->prepare("SELECT r.rezervasyon_id, r.durum, r.red_nedeni, r.olusturma, CONCAT(s.ad,' ',s.soyad) sofor, f.firma_adi firma, h.tutar
                      FROM rezervasyon r JOIN sofor s USING (sofor_id) JOIN firma f ON f.firma_id = s.firma_id LEFT JOIN harcama h USING (rezervasyon_id)
                      WHERE r.qr_kod = ? AND r.tesis_id = ?");
  $s->execute([$kod, $tid]);
  $r = $s->fetch();
  if (!$r) cevap(['hata' => 'Bu tesise ait böyle bir kod bulunamadı'], 404);
  $bilgi = ['sofor' => $r['sofor'], 'firma' => $r['firma'], 'tutar' => $r['tutar'] !== null ? (float)$r['tutar'] : null, 'tarih' => $r['olusturma']];
  if ($r['durum'] === 'Reddedildi') cevap(['durum' => 'Geçersiz', 'neden' => 'Bu ödeme reddedilmişti: ' . $r['red_nedeni']] + $bilgi);
  if ($r['durum'] === 'Kullanıldı') cevap(['durum' => 'Geçersiz', 'neden' => 'Bu kod daha önce kullanıldı'] + $bilgi);
  $pdo->prepare("UPDATE rezervasyon SET durum = 'Kullanıldı' WHERE rezervasyon_id = ?")->execute([$r['rezervasyon_id']]);
  cevap(['durum' => 'Geçerli', 'neden' => null] + $bilgi);
}
cevap(['hata' => 'Bilinmeyen işlem'], 400);
