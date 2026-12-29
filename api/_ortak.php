<?php
// Ortak yardımcılar: veritabanı bağlantısı, JSON çıktı, istek gövdesi
date_default_timezone_set('Europe/Istanbul');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

// ---- Oturum (üyelik) ----
// Giriş yapan kullanıcının bilgisi PHP oturumunda tutulur; tarayıcıya yalnızca oturum çerezi gider.
if (session_status() === PHP_SESSION_NONE) {
  session_name('NAKILMOLA');
  session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax']);
  session_start();
}
function oturum(): ?array { return $_SESSION['kullanici'] ?? null; }
// Giriş zorunlu; $roller verilirse yalnızca o rollere izin verir.
function giris_gerekli(array $roller = []): array {
  $k = oturum();
  if (!$k) cevap(['hata' => 'Bu işlem için giriş yapmalısınız', 'giris_gerekli' => true], 401);
  if ($roller && !in_array($k['rol'], $roller, true)) cevap(['hata' => 'Bu işlem için yetkiniz yok'], 403);
  return $k;
}

function db(): PDO {
  static $pdo = null;
  if ($pdo) return $pdo;
  $a = require __DIR__ . '/ayar.php';
  try {
    $pdo = new PDO("mysql:host={$a['host']};port={$a['port']};dbname={$a['veritabani']};charset=utf8mb4",
      $a['kullanici'], $a['sifre'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
      ]);
    $pdo->exec("SET time_zone = '+03:00'");
  } catch (PDOException $e) {
    cevap(['hata' => 'Veritabanına bağlanılamadı. XAMPP\'te MySQL açık mı, nakilmola veritabanı kurulu mu?'], 500);
  }
  return $pdo;
}

function cevap($veri, int $kod = 200): void {
  http_response_code($kod);
  echo json_encode($veri, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
  exit;
}

function govde(): array {
  $j = json_decode(file_get_contents('php://input') ?: '[]', true);
  return is_array($j) ? $j : [];
}

function tamsayi($v, string $alan): int {
  if (!is_numeric($v) || (int)$v <= 0) cevap(['hata' => "Geçersiz $alan"], 400);
  return (int)$v;
}

// Tesis satırını uygulamanın kullandığı biçime çevirir
function tesis_bicim(array $t): array {
  return [
    'id' => (int)$t['tesis_id'], 'ad' => $t['tesis_adi'], 'tur' => $t['tesis_turu'], 'alt' => $t['alt_tur'],
    'il' => $t['il'], 'ilce' => $t['ilce'], 'enlem' => (float)$t['enlem'], 'boylam' => (float)$t['boylam'],
    'agir' => (bool)$t['agir_vasita_uygun'], 'dus' => (bool)$t['dus'], 'kap' => (int)$t['kapasite'],
    'bos' => (int)$t['bos_kapasite'], 'puan' => (float)$t['ort_puan'], 'ps' => (int)($t['puan_sayisi'] ?? 0), 'fiyat' => (float)$t['ort_fiyat'],
    'imk' => $t['imkanlar'] ? array_map('trim', explode(',', $t['imkanlar'])) : [],
  ];
}

function kalan_limit(int $sofor_id): array {
  $s = db()->prepare("SELECT gunluk_limit, bugun_harcanan, kalan_limit, ad_soyad, firma_adi FROM v_sofor_limit WHERE sofor_id = ?");
  $s->execute([$sofor_id]);
  $r = $s->fetch();
  if (!$r) cevap(['hata' => 'Şoför bulunamadı'], 404);
  return $r;
}
