<p align="center">
  <img src="img/logo.svg" alt="NakilMola logosu" width="110">
</p>

<h1 align="center">NakilMola</h1>
<p align="center"><b>Nakliyat Firmaları İçin Konaklama ve Yeme-İçme Ağı Sistemi</b><br>
<i>Yolda güvenli mola, firmada şeffaf harcama.</i></p>

---

| | |
|---|---|
| **Ders** | Mesleki Çözümleme I (BP207) |
| **Okul** | Tokat Gaziosmanpaşa Üniversitesi · Niksar MYO · Bilgisayar Teknolojileri Bölümü |
| **Ders sorumlusu** | Öğr. Gör. Muhammet Esat Özdağ |
| **Hazırlayan** | Abdurrezzak Yılmaz (254309048) |
| **Dönem** | 2026–2027 Güz |

## Proje hakkında

NakilMola, şehirlerarası tır ve kamyon şoförlerinin güzergâh üzerindeki güvenli tır parkı, dinlenme tesisi ve yeme-içme noktalarını bulmasını, QR kod ile firmanın belirlediği günlük bütçe içinde ödeme yapmasını ve seferini yasal mola sürelerine göre planlamasını sağlar. Nakliyat firması tüm harcamaları ve seferleri tek panelden izler.

## Sistemin parçaları

| Parça | Klasör | Ne yapar |
|---|---|---|
| Veritabanı | `sql/` | MySQL/MariaDB, 10 tablo, 1 görünüm, 2.327 örnek tesis (81 il + ~900 ilçe) |
| Backend (REST API) | `api/` | PHP 8 + PDO, JSON döndürür |
| Web sitesi ve paneller | `index.html`, `js/` | Üyelik, tesis bul, QR ile öde, sefer planlayıcı, şoför / firma / tesis panelleri |
| Şoför mobil uygulaması | `mobil/` | Telefona kurulabilen web uygulaması (PWA) |

### Veritabanı (birleşik tasarım)

Öneri raporundaki `firma, sofor, tesis, rezervasyon, harcama` tasarımı ile vizedeki `sürücü, araç, nakil (sefer), mola` tasarımı tek şemada birleştirildi:

| Tablo | Açıklama | İlişki |
|---|---|---|
| `firma` | Nakliyat firmaları | firma 1–N sofor, firma 1–N arac |
| `sofor` | Şoförler, günlük bütçe limiti | sofor 1–N sefer, sofor 1–N rezervasyon |
| `arac` | Tırlar (plaka UNIQUE, Aktif/Bakımda) | arac 1–N sefer |
| `tesis` | Tır parkı, lokanta, motel… (il, ilçe, konum, doluluk, puan) | tesis 1–N mola, tesis 1–N rezervasyon |
| `sefer` | Şoför + araç + güzergâh, ara duraklar, yük türü/tonaj, müşteri, teslim saati | sefer 1–N mola |
| `mola` | Seferdeki molalar (kısa, zorunlu, yemek, gece) | mola N–1 tesis (boş olabilir) |
| `rezervasyon` | QR işlemi: onaylandı / reddedildi + neden | şoför–tesis çoka-çok ilişkisini çözer |
| `harcama` | Onaylanan ödemenin tutarı ve türü | rezervasyon 1–1 harcama |
| `kullanici` | Giriş hesapları: e-posta, şifre özeti (`password_hash`), rol | rolüne göre 1 şoföre, 1 firmaya ya da 1 tesise bağlı |
| `degerlendirme` | Şoförün ödeme yaptığı tesise verdiği puan (1–5) ve yorum; her ödeme için bir kez | rezervasyon 1–1 degerlendirme, tesis 1–N degerlendirme |

Görünüm `v_sofor_limit`: her şoförün bugünkü harcaması ve kalan limiti. CHECK kısıtları: limit ≥ 0, tutar > 0, boş yer ≤ kapasite, varış > çıkış, bitiş > başlangıç.

![E-R diyagramı](img/er.svg)

### Üyelik ve yetki

Üç rol vardır. Her kullanıcı giriş yapınca yalnızca kendi verisini görür; kontrol sunucuda (PHP) yapılır.

| Rol | Ne yapabilir | Hesabı kim açar |
|---|---|---|
| Şoför | Kendi limitini, harcamalarını ve seferlerini görür; QR ile kendi adına öder; sefer kaydeder | Firma yöneticisi, firma panelinden |
| Firma yöneticisi | Kendi firmasının raporu; şoför ve araç ekler, günlük limit değiştirir, aracı bakıma alır; şoförleri için sefer kaydeder | Kendisi, "Üye ol" ile |
| Tesis işletmecisi | Kendi tesisinin boş yerini ve fiyatını günceller, şoförün ödeme onay kodunu (NM-…) doğrular, gelirini görür | Kendisi, "Üye ol" ile |

Şifreler `password_hash` ile saklanır, oturum PHP session çerezinde tutulur (HttpOnly, SameSite=Lax). Tesis arama herkese açıktır.

**Deneme hesapları** (kurulumla gelir):

| Rol | E-posta | Şifre |
|---|---|---|
| Şoför (Ahmet Kaya, Yıldız Nakliyat) | `sofor@nakilmola.com` | `sofor123` |
| Firma yöneticisi (Yıldız Nakliyat) | `firma@nakilmola.com` | `firma123` |
| Tesis işletmecisi (Niksar Kavşak Pide Salonu) | `tesis@nakilmola.com` | `tesis123` |
| Firma yöneticisi (Karadeniz Lojistik) | `karadeniz@nakilmola.com` | `firma123` |
| Şoför (Hasan Çelik, Karadeniz Lojistik) | `hasan@nakilmola.com` | `sofor123` |
| **Kendi hesabım:** firma yöneticisi (Abdurrezzak Yılmaz, Yılmaz Nakliyat) | `abdurrezzak@nakilmola.com` | `yilmaz2026` |

Sunum akışı: şoför olarak Niksar Kavşak Pide Salonu'na QR ile öde → aynı ekranda yıldız ver, yorum yaz → çıkan NM-… onay kodunu not et → tesis olarak giriş yap → kodu doğrula (ikinci denemede "daha önce kullanıldı" der), yorumu tesis panelinde gör → firma olarak giriş yap → harcama panelde görünür.

### Backend uç noktaları

| İstek | Yetki | Açıklama |
|---|---|---|
| `GET api/` | herkes | Bağlantı testi |
| `GET api/tesisler.php?il=&tur=&agir=1&dus=1&bos=1&q=` | herkes | Tesis arama |
| `GET/POST api/oturum.php` | herkes | Oturum bilgisi; `giris`, `cikis`, `kayit` (firma / tesis) |
| `GET api/soforler.php` | şoför, firma | Görebildiği şoförler (kalan limitle) ve araçlar |
| `POST api/odeme.php` `{tesis_id}` | şoför | QR ödeme: limit ve boş yer kontrolü, transaction ile rezervasyon + harcama kaydı |
| `POST api/sefer.php` | şoför, firma | Seferi ve molalarını kaydeder (bakımdaki araç, kapasite aşımı ve başka firmanın şoförü/aracı reddedilir) |
| `GET api/sefer.php` | şoför, firma | Kendi / firmasının seferleri ve molaları |
| `GET api/rapor.php` | şoför, firma | Aylık harcama, tür dağılımı, şoför bazında toplam, son işlemler |
| `POST api/firma.php` | firma | `sofor_ekle`, `limit`, `arac_ekle`, `arac_durum` |
| `GET/POST api/tesis.php` | tesis | Tesis paneli; `guncelle` (boş yer, fiyat), `qr` (onay kodu doğrulama) |
| `GET api/degerlendirme.php?tesis_id=` | herkes | Tesisin ortalama puanı, puan dağılımı ve son yorumları |
| `GET/POST api/degerlendirme.php` | şoför | Değerlendirme bekleyen ödemeler; puan + yorum gönderme (tesisin ortalaması güncellenir) |

### Sefer planlayıcı (`js/planlayici.js`, `js/sefer.js`)

Kalkış ve varış il/ilçe listelerinden seçilir (81 il, 922 ilçe), en fazla 6 ara durak eklenip sırası değiştirilebilir. Rota, il sınırları çizili Türkiye haritasında gösterilir. Yük türü, tonaj (araç kapasitesi kontrolü) ve müşteri girilir; "Teslim saatine göre" seçilirse en geç hareket saati hesaplanır. Ayarlar: ortalama hız, günlük azami sürüş, molasız azami sürüş, gece sürmeme, yemek saatleri.

Molalar önce otomatik yerleştirilir; sonra her molanın tesisi ve süresi değiştirilebilir, mola eklenip silinebilir. Her değişiklikte kurallar yeniden kontrol edilir ve aykırı durumlar uyarı olarak gösterilir; uyarı varken sefer kaydedilmez. Kurallar:

- Aralıksız en fazla **4,5 saat** sürüş → **45 dk** mola (15 + 30 olarak bölünebilir)
- Günlük en fazla **9 saat** sürüş → en az **11 saat** gece dinlenmesi
- Kalan yol kısaysa günlük sürüş 10 saate uzatılır (haftada en fazla iki kez)
- Her mola için o ilçe ya da ildeki uygun tesis önerilir (çay ocağı, lokanta, tır parkı, motel)

Mesafeler kuş uçuşu uzaklığın 1,3 katı alınarak yaklaşık hesaplanır, ortalama tır hızı 65 km/s kabul edilir.

## Kurulum (XAMPP)

1. Bu klasörü `C:\xampp\htdocs\nakilmola` içine kopyalayın.
2. XAMPP Control Panel'de **Apache** ve **MySQL**'i başlatın.
3. Tarayıcıda **http://localhost/nakilmola/kurulum.php** adresini açıp **Veritabanını kur**'a basın.
   (Alternatif: phpMyAdmin → İçe aktar → `sql/nakilmola.sql`)
4. Site: **http://localhost/nakilmola/** · Mobil uygulama: **http://localhost/nakilmola/mobil/**

Veritabanı şifreniz farklıysa `api/ayar.php` dosyasını düzenleyin.

**Telefonda açmak için:** Bilgisayar ve telefon aynı Wi-Fi'da olmalı. Bilgisayarın IP adresini `ipconfig` ile öğrenin ve telefonda `http://<IP>/nakilmola/mobil/` adresini açın. Tarayıcı menüsünden "Ana ekrana ekle" ile uygulama gibi kurulur.

Sayfalar backend olmadan (dosyaya çift tıklayarak) da açılır; o zaman örnek verilerle çalışır, ödemeler ve seferler kaydedilmez.

## Klasör yapısı

```
nakilmola/
├── index.html          Web sitesi ve paneller
├── kurulum.php         Tek tıkla veritabanı kurulumu
├── api/                PHP backend (ayar, _ortak, oturum, tesisler, soforler, odeme, sefer, rapor, firma, tesis)
├── js/                 planlayici.js, sefer.js, uyelik.js, api.js, site.js, harita.js, veri.js (il/ilçe konumları), qrcode.js, örnek veriler
├── mobil/              Şoför uygulaması (index.html, app.js, manifest.json, sw.js, ikonlar)
├── sql/                sema.sql, ornek_veri.sql, nakilmola.sql (ikisi birlikte)
└── img/                logo.svg, er_kavramsal.svg ve er.svg (E-R diyagramları), dfd.jpg (veri akış diyagramı)
```

## Sonraki adımlar

- Gerçek yol mesafeleri için harita servisi (OSRM / Google Directions)
- Firma–tesis anlaşmaları
- Şifre sıfırlama (e-posta ile)
- Mobil uygulamanın Flutter ile yerel (native) sürümü

## Kullanılan açık kaynaklar

- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) – QR kod çizimi
- [turkey-map-react](https://github.com/erdigokce/turkey-map-react) (MIT) – il sınırları SVG yolları
- İlçe konumları: [GeoNames](https://www.geonames.org/) (CC BY 4.0), ilçe listesi: memleketim-tr-cities

Tesis, firma ve şoför verileri örnektir; gerçek işletmeler değildir.

---

<p align="center">© 2026 Abdurrezzak Yılmaz · Tokat Gaziosmanpaşa Üniversitesi Niksar MYO</p>
