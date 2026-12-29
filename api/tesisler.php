<?php
// GET api/tesisler.php?il=Tokat&tur=Yeme-İçme&agir=1&dus=1&bos=1&q=pide
require __DIR__ . '/_ortak.php';
$w = []; $p = [];
if (!empty($_GET['il']))   { $w[] = 'il = ?'; $p[] = $_GET['il']; }
if (!empty($_GET['tur']))  { $w[] = '(tesis_turu = ? OR alt_tur = ?)'; $p[] = $_GET['tur']; $p[] = $_GET['tur']; }
if (!empty($_GET['agir'])) { $w[] = 'agir_vasita_uygun = 1'; }
if (!empty($_GET['dus']))  { $w[] = 'dus = 1'; }
if (!empty($_GET['bos']))  { $w[] = 'bos_kapasite > 0'; }
if (!empty($_GET['q']))    { $w[] = '(tesis_adi LIKE ? OR ilce LIKE ?)'; $p[] = '%' . $_GET['q'] . '%'; $p[] = '%' . $_GET['q'] . '%'; }
$limit = min(5000, max(1, (int)($_GET['limit'] ?? 5000)));
$sql = 'SELECT * FROM tesis' . ($w ? ' WHERE ' . implode(' AND ', $w) : '') . " ORDER BY ort_puan DESC, tesis_adi LIMIT $limit";
$s = db()->prepare($sql);
$s->execute($p);
cevap(array_map('tesis_bicim', $s->fetchAll()));
