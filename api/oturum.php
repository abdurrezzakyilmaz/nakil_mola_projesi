<?php
// Üyelik: giriş, çıkış, üye olma
// GET  api/oturum.php                               -> {"kullanici": {...} | null}
// POST api/oturum.php {"islem":"giris","eposta":"...","sifre":"..."}
// POST api/oturum.php {"islem":"cikis"}
// POST api/oturum.php {"islem":"kayit","rol":"firma"|"tesis", ...}
//   Şoför hesapları firma yöneticisi tarafından açılır (api/firma.php).
require __DIR__ . '/_ortak.php';
$pdo = db();

// Oturumda saklanacak kullanıcı bilgisi (ad, rol ve bağlı olduğu kayıt)
function kullanici_bilgi(PDO $pdo, array $u): array {
  $k = ['id' => (int)$u['kullanici_id'], 'eposta' => $u['eposta'], 'ad' => $u['ad_soyad'], 'rol' => $u['rol'],
        'sofor_id' => $u['sofor_id'] ? (int)$u['sofor_id'] : null, 'firma_id' => $u['firma_id'] ? (int)$u['firma_id'] : null,
        'tesis_id' => $u['tesis_id'] ? (int)$u['tesis_id'] : null];
  if ($k['rol'] === 'sofor') {
    $s = $pdo->prepare('SELECT s.firma_id, f.firma_adi FROM sofor s JOIN firma f USING (firma_id) WHERE s.sofor_id = ?');
    $s->execute([$k['sofor_id']]); $r = $s->fetch();
    $k['firma_id'] = (int)$r['firma_id']; $k['firma_adi'] = $r['firma_adi'];
  } elseif ($k['rol'] === 'firma') {
    $s = $pdo->prepare('SELECT firma_adi FROM firma WHERE firma_id = ?'); $s->execute([$k['firma_id']]);
    $k['firma_adi'] = $s->fetchColumn();
  } else {
    $s = $pdo->prepare('SELECT tesis_adi, il, ilce FROM tesis WHERE tesis_id = ?'); $s->execute([$k['tesis_id']]); $r = $s->fetch();
    $k['tesis_adi'] = $r['tesis_adi']; $k['il'] = $r['il']; $k['ilce'] = $r['ilce'];
  }
  return $k;
}
function oturum_ac(PDO $pdo, int $id): array {
  $s = $pdo->prepare('SELECT * FROM kullanici WHERE kullanici_id = ?'); $s->execute([$id]);
  $u = $s->fetch();
  session_regenerate_id(true);
  $_SESSION['kullanici'] = kullanici_bilgi($pdo, $u);
  $pdo->prepare('UPDATE kullanici SET son_giris = NOW() WHERE kullanici_id = ?')->execute([$id]);
  return $_SESSION['kullanici'];
}
function metin($v, int $max): string { return mb_substr(trim((string)$v), 0, $max); }

if ($_SERVER['REQUEST_METHOD'] === 'GET') cevap(['kullanici' => oturum()]);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') cevap(['hata' => 'GET veya POST bekleniyor'], 405);
$g = govde();
$islem = $g['islem'] ?? '';

if ($islem === 'cikis') {
  $_SESSION = [];
  session_destroy();
  cevap(['kullanici' => null]);
}

if ($islem === 'giris') {
  $eposta = mb_strtolower(metin($g['eposta'] ?? '', 120));
  $sifre = (string)($g['sifre'] ?? '');
  $s = $pdo->prepare('SELECT kullanici_id, sifre_hash FROM kullanici WHERE eposta = ?');
  $s->execute([$eposta]);
  $u = $s->fetch();
  if (!$u || !password_verify($sifre, $u['sifre_hash'])) {
    usleep(400000); // deneme-yanılmayı yavaşlatır
    cevap(['hata' => 'E-posta veya şifre hatalı'], 401);
  }
  cevap(['kullanici' => oturum_ac($pdo, (int)$u['kullanici_id'])]);
}

if ($islem === 'kayit') {
  $rol = $g['rol'] ?? '';
  if (!in_array($rol, ['firma', 'tesis'], true)) cevap(['hata' => 'Üye olma yalnızca firma ve tesis işletmecileri içindir. Şoför hesaplarını firmanız açar.'], 400);
  $ad = metin($g['ad_soyad'] ?? '', 100);
  $eposta = mb_strtolower(metin($g['eposta'] ?? '', 120));
  $sifre = (string)($g['sifre'] ?? '');
  if (mb_strlen($ad) < 3) cevap(['hata' => 'Ad soyad girin'], 400);
  if (!filter_var($eposta, FILTER_VALIDATE_EMAIL)) cevap(['hata' => 'Geçerli bir e-posta girin'], 400);
  if (strlen($sifre) < 6) cevap(['hata' => 'Şifre en az 6 karakter olmalı'], 400);
  $v = $pdo->prepare('SELECT 1 FROM kullanici WHERE eposta = ?'); $v->execute([$eposta]);
  if ($v->fetch()) cevap(['hata' => 'Bu e-posta ile kayıtlı bir hesap var'], 409);
  $hash = password_hash($sifre, PASSWORD_DEFAULT);

  $pdo->beginTransaction();
  try {
    if ($rol === 'firma') {
      $fad = metin($g['firma_adi'] ?? '', 100);
      $vno = preg_replace('/\D/', '', (string)($g['vergi_no'] ?? ''));
      if (mb_strlen($fad) < 2) cevap(['hata' => 'Firma adını girin'], 400);
      if (strlen($vno) !== 10) cevap(['hata' => 'Vergi numarası 10 haneli olmalı'], 400);
      $v = $pdo->prepare('SELECT 1 FROM firma WHERE vergi_no = ?'); $v->execute([$vno]);
      if ($v->fetch()) { $pdo->rollBack(); cevap(['hata' => 'Bu vergi numarasıyla kayıtlı bir firma var'], 409); }
      $pdo->prepare('INSERT INTO firma (firma_adi, vergi_no, telefon, eposta) VALUES (?,?,?,?)')
          ->execute([$fad, $vno, metin($g['telefon'] ?? '', 20) ?: null, $eposta]);
      $fid = (int)$pdo->lastInsertId();
      $pdo->prepare("INSERT INTO kullanici (eposta, sifre_hash, ad_soyad, rol, firma_id) VALUES (?,?,?,'firma',?)")->execute([$eposta, $hash, $ad, $fid]);
    } else {
      $tad = metin($g['tesis_adi'] ?? '', 120);
      $tur = $g['tesis_turu'] ?? '';
      $alt = metin($g['alt_tur'] ?? '', 40) ?: $tur;
      $il = metin($g['il'] ?? '', 40); $ilce = metin($g['ilce'] ?? '', 40) ?: null;
      $en = (float)($g['enlem'] ?? 0); $bo = (float)($g['boylam'] ?? 0);
      $kap = (int)($g['kapasite'] ?? 0); $fiyat = (float)($g['ort_fiyat'] ?? -1);
      if (mb_strlen($tad) < 3) cevap(['hata' => 'Tesis adını girin'], 400);
      if (!in_array($tur, ['Otopark', 'Konaklama', 'Yeme-İçme'], true)) cevap(['hata' => 'Tesis türünü seçin'], 400);
      if ($il === '') cevap(['hata' => 'İl seçin'], 400);
      if ($en < 35 || $en > 42.5 || $bo < 25.5 || $bo > 45) cevap(['hata' => 'Konum Türkiye sınırları içinde olmalı'], 400);
      if ($kap < 1 || $kap > 2000) cevap(['hata' => 'Kapasite 1 ile 2000 arasında olmalı'], 400);
      if ($fiyat < 0 || $fiyat > 100000) cevap(['hata' => 'Ortalama tutarı girin'], 400);
      $imk = implode(', ', array_slice(array_filter(array_map(fn($x) => metin($x, 30), (array)($g['imkanlar'] ?? []))), 0, 6));
      $pdo->prepare('INSERT INTO tesis (tesis_adi, tesis_turu, alt_tur, il, ilce, enlem, boylam, agir_vasita_uygun, dus, kapasite, bos_kapasite, ort_puan, ort_fiyat, imkanlar) VALUES (?,?,?,?,?,?,?,?,?,?,?,NULL,?,?)')
          ->execute([$tad, $tur, $alt, $il, $ilce, round($en, 5), round($bo, 5), empty($g['agir']) ? 0 : 1, empty($g['dus']) ? 0 : 1, $kap, $kap, round($fiyat, 2), $imk ?: null]);
      $tid = (int)$pdo->lastInsertId();
      $pdo->prepare("INSERT INTO kullanici (eposta, sifre_hash, ad_soyad, rol, tesis_id) VALUES (?,?,?,'tesis',?)")->execute([$eposta, $hash, $ad, $tid]);
    }
    $kid = (int)$pdo->lastInsertId();
    $pdo->commit();
  } catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    cevap(['hata' => 'Kayıt oluşturulamadı'], 500);
  }
  cevap(['kullanici' => oturum_ac($pdo, $kid), 'mesaj' => 'Hesabınız oluşturuldu'], 201);
}
cevap(['hata' => 'Bilinmeyen işlem'], 400);
