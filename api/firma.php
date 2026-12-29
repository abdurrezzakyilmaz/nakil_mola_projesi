<?php
// Firma yöneticisi işlemleri (giriş gerekli, rol: firma)
// POST api/firma.php {"islem":"sofor_ekle","ad":"..","soyad":"..","telefon":"..","ehliyet":"CE","gunluk_limit":1500,"eposta":"..","sifre":".."}
//   -> şoför kaydı ve şoförün giriş hesabı birlikte açılır
// POST api/firma.php {"islem":"limit","sofor_id":3,"gunluk_limit":1800}
// POST api/firma.php {"islem":"arac_ekle","plaka":"60 NM 100","model":"..","kapasite_ton":26}
// POST api/firma.php {"islem":"arac_durum","arac_id":2,"durum":"Bakımda"}
require __DIR__ . '/_ortak.php';
$k = giris_gerekli(['firma']);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') cevap(['hata' => 'POST bekleniyor'], 405);
$pdo = db(); $g = govde(); $fid = $k['firma_id'];
$limit = fn($v) => is_numeric($v) && $v >= 0 && $v <= 100000 ? round((float)$v, 2) : cevap(['hata' => 'Günlük limit 0 ile 100.000 ₺ arasında olmalı'], 400);

if (($g['islem'] ?? '') === 'limit') {
  $sid = tamsayi($g['sofor_id'] ?? 0, 'şoför');
  $l = $limit($g['gunluk_limit'] ?? null);
  $s = $pdo->prepare('UPDATE sofor SET gunluk_limit = ? WHERE sofor_id = ? AND firma_id = ?');
  $s->execute([$l, $sid, $fid]);
  $v = $pdo->prepare('SELECT 1 FROM sofor WHERE sofor_id = ? AND firma_id = ?'); $v->execute([$sid, $fid]);
  if (!$v->fetch()) cevap(['hata' => 'Bu şoför firmanıza ait değil'], 403);
  cevap(['mesaj' => 'Limit güncellendi'] + kalan_limit($sid));
}

if (($g['islem'] ?? '') === 'sofor_ekle') {
  $ad = mb_substr(trim($g['ad'] ?? ''), 0, 50); $soyad = mb_substr(trim($g['soyad'] ?? ''), 0, 50);
  $eposta = mb_strtolower(mb_substr(trim($g['eposta'] ?? ''), 0, 120)); $sifre = (string)($g['sifre'] ?? '');
  $ehl = $g['ehliyet'] ?? 'CE';
  if (!in_array($ehl, ['C', 'CE', 'C1', 'C1E', 'D'], true)) $ehl = 'CE';
  if ($ad === '' || $soyad === '') cevap(['hata' => 'Şoförün adını ve soyadını girin'], 400);
  if (!filter_var($eposta, FILTER_VALIDATE_EMAIL)) cevap(['hata' => 'Geçerli bir e-posta girin'], 400);
  if (strlen($sifre) < 6) cevap(['hata' => 'Şifre en az 6 karakter olmalı'], 400);
  $l = $limit($g['gunluk_limit'] ?? 1500);
  $v = $pdo->prepare('SELECT 1 FROM kullanici WHERE eposta = ?'); $v->execute([$eposta]);
  if ($v->fetch()) cevap(['hata' => 'Bu e-posta ile kayıtlı bir hesap var'], 409);
  $pdo->beginTransaction();
  try {
    $pdo->prepare('INSERT INTO sofor (firma_id, ad, soyad, telefon, ehliyet_sinifi, gunluk_limit) VALUES (?,?,?,?,?,?)')
        ->execute([$fid, $ad, $soyad, mb_substr(trim($g['telefon'] ?? ''), 0, 20) ?: null, $ehl, $l]);
    $sid = (int)$pdo->lastInsertId();
    $pdo->prepare("INSERT INTO kullanici (eposta, sifre_hash, ad_soyad, rol, sofor_id) VALUES (?,?,?,'sofor',?)")
        ->execute([$eposta, password_hash($sifre, PASSWORD_DEFAULT), "$ad $soyad", $sid]);
    $pdo->commit();
  } catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    cevap(['hata' => 'Şoför eklenemedi'], 500);
  }
  cevap(['mesaj' => "$ad $soyad eklendi. Şoför $eposta ile giriş yapabilir.", 'sofor_id' => $sid], 201);
}
if (($g['islem'] ?? '') === 'arac_ekle') {
  $plaka = mb_strtoupper(preg_replace('/\s+/', ' ', trim($g['plaka'] ?? '')), 'UTF-8');
  if (!preg_match('/^(0[1-9]|[1-7][0-9]|8[01]) [A-Z]{1,3} \d{2,5}$/', $plaka)) cevap(['hata' => 'Plakayı "60 NM 254" biçiminde girin'], 400);
  $ton = (float)($g['kapasite_ton'] ?? 0);
  if ($ton <= 0 || $ton > 60) cevap(['hata' => 'Kapasite 0 ile 60 ton arasında olmalı'], 400);
  $v = $pdo->prepare('SELECT 1 FROM arac WHERE plaka = ?'); $v->execute([$plaka]);
  if ($v->fetch()) cevap(['hata' => 'Bu plaka zaten kayıtlı'], 409);
  $pdo->prepare('INSERT INTO arac (firma_id, plaka, model, kapasite_ton) VALUES (?,?,?,?)')
      ->execute([$fid, $plaka, mb_substr(trim($g['model'] ?? ''), 0, 60) ?: null, round($ton, 1)]);
  cevap(['mesaj' => "$plaka eklendi", 'arac_id' => (int)$pdo->lastInsertId()], 201);
}

if (($g['islem'] ?? '') === 'arac_durum') {
  $aid = tamsayi($g['arac_id'] ?? 0, 'araç');
  $d = ($g['durum'] ?? '') === 'Bakımda' ? 'Bakımda' : 'Aktif';
  $v = $pdo->prepare('SELECT 1 FROM arac WHERE arac_id = ? AND firma_id = ?'); $v->execute([$aid, $fid]);
  if (!$v->fetch()) cevap(['hata' => 'Bu araç firmanıza ait değil'], 403);
  $pdo->prepare('UPDATE arac SET durum = ? WHERE arac_id = ?')->execute([$d, $aid]);
  cevap(['mesaj' => "Araç durumu: $d"]);
}
cevap(['hata' => 'Bilinmeyen işlem'], 400);
