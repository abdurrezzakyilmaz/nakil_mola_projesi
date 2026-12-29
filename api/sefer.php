<?php
// POST api/sefer.php  -> planlanan seferi, yük bilgisini ve molalarını kaydeder
//   {"sofor_id":1,"arac_id":1,"kalkis":"Niksar, Tokat","varis":"Gaziantep","mesafe_km":525,
//    "cikis":"2026-12-30 06:00","varis_zaman":"2026-12-30 15:35","ara_duraklar":["Malatya"],
//    "yuk_turu":"Gıda","yuk_ton":18,"musteri":"...","teslim_zamani":"2026-12-30 17:00",
//    "molalar":[{"yer":"...","tesis_id":12,"km":245,"baslangic":"...","bitis":"...","tur":"Zorunlu mola"}]}
// GET  api/sefer.php   -> şoför: kendi seferleri · firma: firmasının seferleri (molalarıyla)
// Giriş gerekli. Şoför yalnızca kendi adına, firma yalnızca kendi şoförü ve aracıyla sefer kaydedebilir.
require __DIR__ . '/_ortak.php';
$k = giris_gerekli(['sofor', 'firma']);
$pdo = db();
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
  if ($k['rol'] === 'sofor') { $w = 'WHERE s.sofor_id = ?'; $p = [$k['sofor_id']]; }
  else { $w = 'WHERE so.firma_id = ?'; $p = [$k['firma_id']]; }
  $q = $pdo->prepare("SELECT s.*, CONCAT(so.ad,' ',so.soyad) sofor, a.plaka FROM sefer s JOIN sofor so USING (sofor_id) JOIN arac a USING (arac_id) $w ORDER BY s.sefer_id DESC LIMIT 20");
  $q->execute($p);
  $seferler = $q->fetchAll();
  $m = $pdo->prepare('SELECT sira, mola_yeri, tesis_id, km, baslangic, bitis, mola_turu FROM mola WHERE sefer_id = ? ORDER BY sira');
  foreach ($seferler as &$s) { $m->execute([$s['sefer_id']]); $s['molalar'] = $m->fetchAll(); }
  cevap($seferler);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') cevap(['hata' => 'GET veya POST bekleniyor'], 405);
$g = govde();
$sofor_id = $k['rol'] === 'sofor' ? $k['sofor_id'] : tamsayi($g['sofor_id'] ?? 0, 'şoför');
$arac_id = tamsayi($g['arac_id'] ?? 0, 'araç');
$v = $pdo->prepare('SELECT 1 FROM sofor WHERE sofor_id = ? AND firma_id = ?'); $v->execute([$sofor_id, $k['firma_id']]);
if (!$v->fetch()) cevap(['hata' => 'Bu şoför firmanıza ait değil'], 403);
$km = tamsayi($g['mesafe_km'] ?? 0, 'mesafe');
$kalkis = trim($g['kalkis'] ?? ''); $varis = trim($g['varis'] ?? '');
if ($kalkis === '' || $varis === '' || $kalkis === $varis) cevap(['hata' => 'Kalkış ve varış farklı olmalı'], 400);
$cikis = $g['cikis'] ?? ''; $varz = $g['varis_zaman'] ?? '';
if (!strtotime($cikis) || !strtotime($varz) || strtotime($varz) <= strtotime($cikis)) cevap(['hata' => 'Geçersiz saatler'], 400);
$turler = ['Kısa mola', 'Zorunlu mola', 'Yemek molası', 'Gece konaklama'];
$a = $pdo->prepare("SELECT durum, kapasite_ton FROM arac WHERE arac_id = ? AND firma_id = ?"); $a->execute([$arac_id, $k['firma_id']]);
$ar = $a->fetch();
if (!$ar) cevap(['hata' => 'Araç bulunamadı ya da firmanıza ait değil'], 404);
if ($ar['durum'] !== 'Aktif') cevap(['hata' => 'Bu araç bakımda, sefere çıkamaz'], 409);
if (isset($g['yuk_ton']) && is_numeric($g['yuk_ton']) && (float)$g['yuk_ton'] > (float)$ar['kapasite_ton']) cevap(['hata' => "Yük ({$g['yuk_ton']} ton) aracın kapasitesini ({$ar['kapasite_ton']} ton) aşıyor"], 409);
$pdo->beginTransaction();
try {
  $ara = array_slice(array_filter(array_map('strval', (array)($g['ara_duraklar'] ?? []))), 0, 10);
  $ton = isset($g['yuk_ton']) && is_numeric($g['yuk_ton']) && $g['yuk_ton'] > 0 ? round((float)$g['yuk_ton'], 1) : null;
  $teslim = !empty($g['teslim_zamani']) && strtotime($g['teslim_zamani']) ? date('Y-m-d H:i:s', strtotime($g['teslim_zamani'])) : null;
  $pdo->prepare('INSERT INTO sefer (sofor_id, arac_id, kalkis, varis, mesafe_km, planlanan_cikis, planlanan_varis, ara_duraklar, yuk_turu, yuk_ton, musteri, teslim_zamani) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
      ->execute([$sofor_id, $arac_id, mb_substr($kalkis, 0, 80), mb_substr($varis, 0, 80), $km, date('Y-m-d H:i:s', strtotime($cikis)), date('Y-m-d H:i:s', strtotime($varz)),
        $ara ? mb_substr(implode(' → ', $ara), 0, 255) : null, !empty($g['yuk_turu']) ? mb_substr($g['yuk_turu'], 0, 40) : null, $ton,
        !empty($g['musteri']) ? mb_substr(trim($g['musteri']), 0, 100) : null, $teslim]);
  $id = (int)$pdo->lastInsertId();
  $ins = $pdo->prepare('INSERT INTO mola (sefer_id, sira, mola_yeri, tesis_id, km, baslangic, bitis, mola_turu) VALUES (?,?,?,?,?,?,?,?)');
  foreach (array_values($g['molalar'] ?? []) as $i => $m) {
    $tur = in_array($m['tur'] ?? '', $turler, true) ? $m['tur'] : 'Kısa mola';
    $ins->execute([$id, $i + 1, mb_substr($m['yer'] ?? 'Mola', 0, 120), !empty($m['tesis_id']) ? (int)$m['tesis_id'] : null,
      (int)($m['km'] ?? 0), date('Y-m-d H:i:s', strtotime($m['baslangic'])), date('Y-m-d H:i:s', strtotime($m['bitis'])), $tur]);
  }
  $pdo->commit();
  cevap(['sefer_id' => $id, 'mola_sayisi' => count($g['molalar'] ?? []), 'mesaj' => 'Sefer kaydedildi'], 201);
} catch (Throwable $e) {
  if ($pdo->inTransaction()) $pdo->rollBack();
  cevap(['hata' => 'Sefer kaydedilemedi'], 500);
}
