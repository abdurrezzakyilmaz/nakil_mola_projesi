<?php
// POST api/odeme.php  {"tesis_id":9,"sefer_id":null,"tutar":260}   (giriş gerekli, rol: şoför)
// QR kod ile ödeme: şoförün günlük limiti ve tesisin boş yeri kontrol edilir.
// Onaylanırsa rezervasyon + harcama kaydı oluşur, tesisin boş kapasitesi 1 azalır.
// Reddedilirse rezervasyon "Reddedildi" olarak, nedeniyle birlikte kaydedilir.
require __DIR__ . '/_ortak.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') cevap(['hata' => 'POST bekleniyor'], 405);
$k = giris_gerekli(['sofor']);
$g = govde();
$sofor_id = $k['sofor_id']; // ödeme her zaman giriş yapan şoför adına yapılır
$tesis_id = tamsayi($g['tesis_id'] ?? 0, 'tesis');
$sefer_id = !empty($g['sefer_id']) ? (int)$g['sefer_id'] : null;

$pdo = db();
$pdo->beginTransaction();
try {
  $s = $pdo->prepare('SELECT sofor_id FROM sofor WHERE sofor_id = ? FOR UPDATE');
  $s->execute([$sofor_id]);
  if (!$s->fetch()) { $pdo->rollBack(); cevap(['hata' => 'Şoför bulunamadı'], 404); }
  $s = $pdo->prepare('SELECT * FROM tesis WHERE tesis_id = ? FOR UPDATE');
  $s->execute([$tesis_id]);
  $t = $s->fetch();
  if (!$t) { $pdo->rollBack(); cevap(['hata' => 'Tesis bulunamadı'], 404); }

  $tutar = isset($g['tutar']) && is_numeric($g['tutar']) && $g['tutar'] > 0 ? round((float)$g['tutar'], 2) : (float)$t['ort_fiyat'];
  $lim = kalan_limit($sofor_id);
  $kalan = (float)$lim['kalan_limit'];

  $red = null;
  if ((int)$t['bos_kapasite'] <= 0) $red = 'Tesiste boş yer yok';
  elseif ($tutar > $kalan) $red = 'Günlük bütçe limiti yetersiz';

  $qr = 'NM-' . date('ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
  $pdo->prepare('INSERT INTO rezervasyon (sofor_id, tesis_id, sefer_id, qr_kod, durum, red_nedeni) VALUES (?,?,?,?,?,?)')
      ->execute([$sofor_id, $tesis_id, $sefer_id, $qr, $red ? 'Reddedildi' : 'Onaylandı', $red]);
  $rez_id = (int)$pdo->lastInsertId();

  if (!$red) {
    $tur = ['Otopark' => 'Otopark', 'Konaklama' => 'Konaklama', 'Yeme-İçme' => 'Yemek'][$t['tesis_turu']] ?? 'Diğer';
    $pdo->prepare('INSERT INTO harcama (rezervasyon_id, harcama_turu, tutar) VALUES (?,?,?)')->execute([$rez_id, $tur, $tutar]);
    $pdo->prepare('UPDATE tesis SET bos_kapasite = bos_kapasite - 1 WHERE tesis_id = ?')->execute([$tesis_id]);
    $kalan -= $tutar;
  }
  $pdo->commit();
  cevap([
    'durum' => $red ? 'Reddedildi' : 'Onaylandı', 'neden' => $red, 'qr_kod' => $qr, 'rezervasyon_id' => $rez_id,
    'tesis' => $t['tesis_adi'], 'tutar' => $tutar, 'kalan_limit' => round($kalan, 2), 'sofor' => $lim['ad_soyad'],
  ], $red ? 200 : 201);
} catch (Throwable $e) {
  if ($pdo->inTransaction()) $pdo->rollBack();
  cevap(['hata' => 'Ödeme kaydedilemedi'], 500);
}
