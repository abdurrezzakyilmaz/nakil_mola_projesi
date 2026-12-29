<?php
// Tesis değerlendirmeleri (puan ve yorum)
// GET  api/degerlendirme.php?tesis_id=9   -> herkese açık: tesisin ortalama puanı ve son yorumları
// GET  api/degerlendirme.php?bekleyen=1   -> şoför: ödeme yaptığı ama henüz değerlendirmediği tesisler
// POST api/degerlendirme.php {"rezervasyon_id":118,"puan":5,"yorum":"..."}  -> şoför: yalnızca kendi onaylı ödemesi için, bir kez
require __DIR__ . '/_ortak.php';
$pdo = db();
$kisalt = fn($ad, $soyad) => $ad . ' ' . mb_substr($soyad, 0, 1) . '.'; // gizlilik: "Ahmet K."

if ($_SERVER['REQUEST_METHOD'] === 'GET' && !empty($_GET['tesis_id'])) {
  $tid = tamsayi($_GET['tesis_id'], 'tesis');
  $t = $pdo->prepare('SELECT tesis_adi, ort_puan, puan_sayisi FROM tesis WHERE tesis_id = ?'); $t->execute([$tid]);
  $tr = $t->fetch(); if (!$tr) cevap(['hata' => 'Tesis bulunamadı'], 404);
  $s = $pdo->prepare("SELECT d.puan, d.yorum, d.tarih, s.ad, s.soyad, f.firma_adi FROM degerlendirme d JOIN sofor s USING (sofor_id) JOIN firma f ON f.firma_id = s.firma_id
                      WHERE d.tesis_id = ? ORDER BY d.tarih DESC LIMIT 20");
  $s->execute([$tid]);
  $dag = $pdo->prepare('SELECT puan, COUNT(*) n FROM degerlendirme WHERE tesis_id = ? GROUP BY puan'); $dag->execute([$tid]);
  cevap(['tesis' => $tr['tesis_adi'], 'puan' => $tr['ort_puan'] !== null ? (float)$tr['ort_puan'] : null, 'sayi' => (int)$tr['puan_sayisi'],
    'dagilim' => array_map('intval', array_column($dag->fetchAll(), 'n', 'puan')),
    'yorumlar' => array_map(fn($r) => ['puan' => (int)$r['puan'], 'yorum' => $r['yorum'], 'tarih' => $r['tarih'], 'sofor' => $kisalt($r['ad'], $r['soyad']), 'firma' => $r['firma_adi']], $s->fetchAll())]);
}

$k = giris_gerekli(['sofor']);
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
  $s = $pdo->prepare("SELECT r.rezervasyon_id, r.olusturma, t.tesis_id, t.tesis_adi, t.il, t.ilce FROM rezervasyon r JOIN tesis t USING (tesis_id)
                      LEFT JOIN degerlendirme d USING (rezervasyon_id)
                      WHERE r.sofor_id = ? AND r.durum IN ('Onaylandı','Kullanıldı') AND d.degerlendirme_id IS NULL AND r.olusturma >= DATE_SUB(NOW(), INTERVAL 30 DAY)
                      ORDER BY r.olusturma DESC LIMIT 10");
  $s->execute([$k['sofor_id']]);
  $b = $pdo->prepare('SELECT d.puan, d.yorum, d.tarih, t.tesis_adi FROM degerlendirme d JOIN tesis t USING (tesis_id) WHERE d.sofor_id = ? ORDER BY d.tarih DESC LIMIT 5');
  $b->execute([$k['sofor_id']]);
  cevap(['bekleyen' => array_map(fn($r) => ['rezervasyon_id' => (int)$r['rezervasyon_id'], 'tarih' => $r['olusturma'], 'tesis_id' => (int)$r['tesis_id'], 'tesis' => $r['tesis_adi'], 'yer' => $r['ilce'] ? $r['ilce'] . ', ' . $r['il'] : $r['il']], $s->fetchAll()),
    'benim' => array_map(fn($r) => ['puan' => (int)$r['puan'], 'yorum' => $r['yorum'], 'tarih' => $r['tarih'], 'tesis' => $r['tesis_adi']], $b->fetchAll())]);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') cevap(['hata' => 'GET veya POST bekleniyor'], 405);
$g = govde();
$rid = tamsayi($g['rezervasyon_id'] ?? 0, 'rezervasyon');
$puan = (int)($g['puan'] ?? 0);
if ($puan < 1 || $puan > 5) cevap(['hata' => 'Puan 1 ile 5 arasında olmalı'], 400);
$yorum = trim((string)($g['yorum'] ?? ''));
$yorum = $yorum === '' ? null : mb_substr(strip_tags($yorum), 0, 300);

$pdo->beginTransaction();
try {
  $r = $pdo->prepare('SELECT sofor_id, tesis_id, durum FROM rezervasyon WHERE rezervasyon_id = ? FOR UPDATE'); $r->execute([$rid]);
  $rz = $r->fetch();
  if (!$rz || (int)$rz['sofor_id'] !== $k['sofor_id']) { $pdo->rollBack(); cevap(['hata' => 'Bu ödeme size ait değil'], 403); }
  if ($rz['durum'] === 'Reddedildi') { $pdo->rollBack(); cevap(['hata' => 'Reddedilen ödeme değerlendirilemez'], 409); }
  $v = $pdo->prepare('SELECT 1 FROM degerlendirme WHERE rezervasyon_id = ?'); $v->execute([$rid]);
  if ($v->fetch()) { $pdo->rollBack(); cevap(['hata' => 'Bu ödemeyi zaten değerlendirdiniz'], 409); }
  $tid = (int)$rz['tesis_id'];
  $pdo->prepare('INSERT INTO degerlendirme (rezervasyon_id, sofor_id, tesis_id, puan, yorum) VALUES (?,?,?,?,?)')->execute([$rid, $k['sofor_id'], $tid, $puan, $yorum]);
  // yeni ortalama = (eski ortalama x sayı + yeni puan) / (sayı + 1)
  $pdo->prepare('UPDATE tesis SET ort_puan = ROUND((COALESCE(ort_puan,0) * puan_sayisi + ?) / (puan_sayisi + 1), 1), puan_sayisi = puan_sayisi + 1 WHERE tesis_id = ?')->execute([$puan, $tid]);
  $t = $pdo->prepare('SELECT ort_puan, puan_sayisi FROM tesis WHERE tesis_id = ?'); $t->execute([$tid]); $tr = $t->fetch();
  $pdo->commit();
  cevap(['mesaj' => 'Değerlendirmeniz kaydedildi, teşekkürler', 'tesis_id' => $tid, 'puan' => (float)$tr['ort_puan'], 'sayi' => (int)$tr['puan_sayisi']], 201);
} catch (Throwable $e) {
  if ($pdo->inTransaction()) $pdo->rollBack();
  cevap(['hata' => 'Değerlendirme kaydedilemedi'], 500);
}
