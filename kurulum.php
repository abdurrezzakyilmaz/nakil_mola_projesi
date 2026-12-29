<?php
// NakilMola veritabanı kurulumu: http://localhost/nakilmola/kurulum.php
// sql/nakilmola.sql dosyasını çalıştırır (veritabanını SIFIRDAN kurar, eski kayıtları siler).
$a = require __DIR__ . '/api/ayar.php';
$mesaj = ''; $ok = null;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  mysqli_report(MYSQLI_REPORT_OFF);
  $db = @new mysqli($a['host'], $a['kullanici'], $a['sifre'], '', $a['port']);
  if ($db->connect_errno) { $ok = false; $mesaj = 'MySQL\'e bağlanılamadı: ' . $db->connect_error . ' — XAMPP Control Panel\'de MySQL çalışıyor mu?'; }
  else {
    $db->set_charset('utf8mb4');
    $sql = file_get_contents(__DIR__ . '/sql/nakilmola.sql');
    if ($db->multi_query($sql)) { do { if ($r = $db->store_result()) $r->free(); } while ($db->more_results() && $db->next_result()); }
    if ($db->errno) { $ok = false; $mesaj = 'Hata: ' . $db->error; }
    else {
      $n = $db->query('SELECT COUNT(*) FROM nakilmola.tesis')->fetch_row()[0];
      $ok = true; $mesaj = "Kurulum tamam: nakilmola veritabanı oluşturuldu, $n tesis yüklendi.";
    }
  }
}
?><!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>NakilMola kurulum</title>
<style>body{font:16px/1.6 system-ui,sans-serif;background:#0E1B2C;color:#F4F1EA;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px}
.k{background:#16263B;border-radius:20px;padding:28px;max-width:520px;width:100%}h1{margin:0 0 8px;font-size:26px}h1 span{color:#F5A524}
button,a.b{display:inline-block;margin-top:14px;min-height:48px;padding:12px 22px;border:0;border-radius:12px;background:#F5A524;color:#0E1B2C;font:inherit;font-weight:800;cursor:pointer;text-decoration:none}
.m{margin-top:14px;padding:12px 14px;border-radius:12px}.ok{background:#1F7A4D}.err{background:#B4411B}p{color:#B9C2CF}</style></head><body><div class="k">
<h1>Nakil<span>Mola</span> kurulum</h1>
<p>Bu sayfa <b>nakilmola</b> veritabanını tabloları ve örnek verileriyle birlikte kurar. Veritabanı zaten varsa <b>silinip yeniden oluşturulur</b>; yaptığınız ödemeler ve seferler sıfırlanır.</p>
<form method="post"><button>Veritabanını kur</button></form>
<?php if ($ok !== null): ?><div class="m <?= $ok ? 'ok' : 'err' ?>"><?= htmlspecialchars($mesaj) ?></div><?php endif; ?>
<?php if ($ok): ?><a class="b" href="./">Siteyi aç</a> <a class="b" href="mobil/">Mobil uygulamayı aç</a><?php endif; ?>
</div></body></html>
