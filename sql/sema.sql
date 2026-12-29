SET NAMES utf8mb4;
-- NakilMola veritabanı (MySQL / MariaDB - XAMPP)
-- Mesleki Çözümleme I (BP207) · Abdurrezzak Yılmaz · 254309048
-- Birleşik tasarım: öneri raporundaki (firma, şoför, tesis, rezervasyon, harcama)
-- ve vizedeki (sürücü, araç, nakil/sefer, mola) tasarımlar tek şemada toplandı.

DROP DATABASE IF EXISTS nakilmola;
CREATE DATABASE nakilmola CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;
USE nakilmola;

-- 1) Nakliyat firmaları
CREATE TABLE firma (
  firma_id   INT AUTO_INCREMENT PRIMARY KEY,
  firma_adi  VARCHAR(100) NOT NULL,
  vergi_no   CHAR(10) NOT NULL UNIQUE,
  telefon    VARCHAR(20),
  eposta     VARCHAR(100)
) ENGINE=InnoDB;

-- 2) Şoförler (firma 1 - N şoför)
CREATE TABLE sofor (
  sofor_id       INT AUTO_INCREMENT PRIMARY KEY,
  firma_id       INT NOT NULL,
  ad             VARCHAR(50) NOT NULL,
  soyad          VARCHAR(50) NOT NULL,
  telefon        VARCHAR(20),
  ehliyet_sinifi VARCHAR(5) NOT NULL DEFAULT 'CE',
  gunluk_limit   DECIMAL(10,2) NOT NULL DEFAULT 1500 CHECK (gunluk_limit >= 0),
  CONSTRAINT fk_sofor_firma FOREIGN KEY (firma_id) REFERENCES firma(firma_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3) Araçlar (firma 1 - N araç)
CREATE TABLE arac (
  arac_id      INT AUTO_INCREMENT PRIMARY KEY,
  firma_id     INT NOT NULL,
  plaka        VARCHAR(12) NOT NULL UNIQUE,
  model        VARCHAR(60),
  kapasite_ton DECIMAL(5,1) CHECK (kapasite_ton > 0),
  durum        ENUM('Aktif','Bakımda') NOT NULL DEFAULT 'Aktif',
  CONSTRAINT fk_arac_firma FOREIGN KEY (firma_id) REFERENCES firma(firma_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4) Tesisler (tır parkı, lokanta, motel...)
CREATE TABLE tesis (
  tesis_id          INT AUTO_INCREMENT PRIMARY KEY,
  tesis_adi         VARCHAR(120) NOT NULL,
  tesis_turu        ENUM('Otopark','Konaklama','Yeme-İçme') NOT NULL,
  alt_tur           VARCHAR(40) NOT NULL,
  il                VARCHAR(40) NOT NULL,
  ilce              VARCHAR(40),
  enlem             DECIMAL(8,5) NOT NULL,
  boylam            DECIMAL(8,5) NOT NULL,
  agir_vasita_uygun TINYINT(1) NOT NULL DEFAULT 1,
  dus               TINYINT(1) NOT NULL DEFAULT 0,
  kapasite          INT NOT NULL CHECK (kapasite >= 0),
  bos_kapasite      INT NOT NULL,
  ort_puan          DECIMAL(2,1) CHECK (ort_puan BETWEEN 1 AND 5),
  ort_fiyat         DECIMAL(10,2) NOT NULL CHECK (ort_fiyat >= 0),
  imkanlar          VARCHAR(200),
  puan_sayisi       INT NOT NULL DEFAULT 0,
  CONSTRAINT ck_tesis_bos CHECK (bos_kapasite BETWEEN 0 AND kapasite),
  INDEX ix_tesis_il (il), INDEX ix_tesis_tur (tesis_turu, alt_tur)
) ENGINE=InnoDB;

-- 5) Seferler (vizedeki "Nakil" tablosu): şoför + araç + güzergâh
CREATE TABLE sefer (
  sefer_id        INT AUTO_INCREMENT PRIMARY KEY,
  sofor_id        INT NOT NULL,
  arac_id         INT NOT NULL,
  kalkis          VARCHAR(80) NOT NULL,
  varis           VARCHAR(80) NOT NULL,
  mesafe_km       INT NOT NULL CHECK (mesafe_km > 0),
  planlanan_cikis DATETIME NOT NULL,
  planlanan_varis DATETIME NOT NULL,
  ara_duraklar    VARCHAR(255),
  yuk_turu        VARCHAR(40),
  yuk_ton         DECIMAL(5,1) CHECK (yuk_ton IS NULL OR yuk_ton > 0),
  musteri         VARCHAR(100),
  teslim_zamani   DATETIME NULL,
  durum           ENUM('Planlandı','Yolda','Tamamlandı') NOT NULL DEFAULT 'Planlandı',
  olusturma       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT ck_sefer_zaman CHECK (planlanan_varis > planlanan_cikis),
  CONSTRAINT fk_sefer_sofor FOREIGN KEY (sofor_id) REFERENCES sofor(sofor_id),
  CONSTRAINT fk_sefer_arac  FOREIGN KEY (arac_id)  REFERENCES arac(arac_id)
) ENGINE=InnoDB;

-- 6) Molalar (sefer 1 - N mola). Mola bir tesiste veya yol kenarında olabilir.
CREATE TABLE mola (
  mola_id    INT AUTO_INCREMENT PRIMARY KEY,
  sefer_id   INT NOT NULL,
  sira       INT NOT NULL,
  mola_yeri  VARCHAR(120) NOT NULL,
  tesis_id   INT NULL,
  km         INT NOT NULL,
  baslangic  DATETIME NOT NULL,
  bitis      DATETIME NOT NULL,
  mola_turu  ENUM('Kısa mola','Zorunlu mola','Yemek molası','Gece konaklama') NOT NULL,
  CONSTRAINT ck_mola_zaman CHECK (bitis > baslangic),
  CONSTRAINT fk_mola_sefer FOREIGN KEY (sefer_id) REFERENCES sefer(sefer_id) ON DELETE CASCADE,
  CONSTRAINT fk_mola_tesis FOREIGN KEY (tesis_id) REFERENCES tesis(tesis_id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 7) Rezervasyon / QR işlemi (şoför N - N tesis ilişkisini çözer)
CREATE TABLE rezervasyon (
  rezervasyon_id INT AUTO_INCREMENT PRIMARY KEY,
  sofor_id       INT NOT NULL,
  tesis_id       INT NOT NULL,
  sefer_id       INT NULL,
  qr_kod         VARCHAR(40) NOT NULL UNIQUE,
  durum          ENUM('Onaylandı','Reddedildi','Kullanıldı') NOT NULL,
  red_nedeni     VARCHAR(120),
  olusturma      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rez_sofor FOREIGN KEY (sofor_id) REFERENCES sofor(sofor_id),
  CONSTRAINT fk_rez_tesis FOREIGN KEY (tesis_id) REFERENCES tesis(tesis_id),
  CONSTRAINT fk_rez_sefer FOREIGN KEY (sefer_id) REFERENCES sefer(sefer_id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 8) Harcamalar (onaylanan her rezervasyonun ödemesi)
CREATE TABLE harcama (
  harcama_id     INT AUTO_INCREMENT PRIMARY KEY,
  rezervasyon_id INT NOT NULL UNIQUE,
  harcama_turu   ENUM('Yemek','Konaklama','Otopark','Diğer') NOT NULL,
  tutar          DECIMAL(10,2) NOT NULL CHECK (tutar > 0),
  harcama_tarihi DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_harcama_rez FOREIGN KEY (rezervasyon_id) REFERENCES rezervasyon(rezervasyon_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 9) Kullanıcılar (üyelik). Rol: şoför, firma yöneticisi, tesis işletmecisi.
--    Şifreler PHP password_hash ile saklanır (açık şifre tutulmaz).
CREATE TABLE kullanici (
  kullanici_id INT AUTO_INCREMENT PRIMARY KEY,
  eposta       VARCHAR(120) NOT NULL UNIQUE,
  sifre_hash   VARCHAR(255) NOT NULL,
  ad_soyad     VARCHAR(100) NOT NULL,
  rol          ENUM('sofor','firma','tesis') NOT NULL,
  sofor_id     INT NULL,
  firma_id     INT NULL,
  tesis_id     INT NULL,
  olusturma    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  son_giris    DATETIME NULL,
  CONSTRAINT fk_kul_sofor FOREIGN KEY (sofor_id) REFERENCES sofor(sofor_id) ON DELETE CASCADE,
  CONSTRAINT fk_kul_firma FOREIGN KEY (firma_id) REFERENCES firma(firma_id) ON DELETE CASCADE,
  CONSTRAINT fk_kul_tesis FOREIGN KEY (tesis_id) REFERENCES tesis(tesis_id) ON DELETE CASCADE,
  CONSTRAINT ck_kul_rol CHECK ((rol='sofor' AND sofor_id IS NOT NULL) OR (rol='firma' AND firma_id IS NOT NULL) OR (rol='tesis' AND tesis_id IS NOT NULL))
) ENGINE=InnoDB;

-- 10) Değerlendirmeler: şoför, ödeme yaptığı tesise 1-5 puan ve yorum verir (her ödeme için bir kez).
--     Tesisin ort_puan ve puan_sayisi alanları her yeni değerlendirmede güncellenir.
CREATE TABLE degerlendirme (
  degerlendirme_id INT AUTO_INCREMENT PRIMARY KEY,
  rezervasyon_id   INT NOT NULL UNIQUE,
  sofor_id         INT NOT NULL,
  tesis_id         INT NOT NULL,
  puan             TINYINT NOT NULL CHECK (puan BETWEEN 1 AND 5),
  yorum            VARCHAR(300),
  tarih            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_deg_rez   FOREIGN KEY (rezervasyon_id) REFERENCES rezervasyon(rezervasyon_id) ON DELETE CASCADE,
  CONSTRAINT fk_deg_sofor FOREIGN KEY (sofor_id) REFERENCES sofor(sofor_id) ON DELETE CASCADE,
  CONSTRAINT fk_deg_tesis FOREIGN KEY (tesis_id) REFERENCES tesis(tesis_id) ON DELETE CASCADE,
  INDEX ix_deg_tesis (tesis_id, tarih)
) ENGINE=InnoDB;

-- Görünüm: şoförlerin bugünkü harcaması ve kalan limiti
CREATE VIEW v_sofor_limit AS
SELECT s.sofor_id, CONCAT(s.ad,' ',s.soyad) AS ad_soyad, f.firma_adi, s.gunluk_limit,
       COALESCE(SUM(CASE WHEN DATE(h.harcama_tarihi)=CURDATE() THEN h.tutar END),0) AS bugun_harcanan,
       s.gunluk_limit - COALESCE(SUM(CASE WHEN DATE(h.harcama_tarihi)=CURDATE() THEN h.tutar END),0) AS kalan_limit
FROM sofor s
JOIN firma f ON f.firma_id = s.firma_id
LEFT JOIN rezervasyon r ON r.sofor_id = s.sofor_id AND r.durum <> 'Reddedildi'
LEFT JOIN harcama h ON h.rezervasyon_id = r.rezervasyon_id
GROUP BY s.sofor_id, ad_soyad, f.firma_adi, s.gunluk_limit;
