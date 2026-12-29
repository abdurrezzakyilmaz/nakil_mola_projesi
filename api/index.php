<?php
// API durum kontrolü: api/ adresini açınca veritabanı bağlantısını test eder
require __DIR__ . '/_ortak.php';
$t = db()->query('SELECT COUNT(*) FROM tesis')->fetchColumn();
cevap(['durum' => 'çalışıyor', 'veritabani' => 'nakilmola', 'tesis_sayisi' => (int)$t,
  'uclar' => ['GET tesisler.php', 'GET soforler.php', 'POST odeme.php', 'GET/POST sefer.php', 'GET rapor.php']]);
