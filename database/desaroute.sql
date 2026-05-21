-- ============================================================
-- DATABASE: desaroute
-- Sistem Optimasi Rute Pengangkutan Sampah Desa - TSP
-- ============================================================

CREATE DATABASE IF NOT EXISTS `desaroute`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `desaroute`;

-- ------------------------------------------------------------
-- TABLE: users (Admin & Petugas login)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id`         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `username`   VARCHAR(50)  NOT NULL UNIQUE,
  `password`   VARCHAR(255) NOT NULL,          -- bcrypt hash
  `nama`       VARCHAR(100) NOT NULL,
  `role`       ENUM('admin','petugas') NOT NULL DEFAULT 'petugas',
  `avatar`     VARCHAR(255) DEFAULT NULL,
  `status`     ENUM('aktif','nonaktif') NOT NULL DEFAULT 'aktif',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- TABLE: kendaraan
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `kendaraan` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `nomor_plat`  VARCHAR(20) NOT NULL UNIQUE,
  `tipe`        VARCHAR(50) DEFAULT 'Truk Sampah',
  `kapasitas`   INT DEFAULT 2000,            -- liter
  `status`      ENUM('aktif','rusak','servis') DEFAULT 'aktif',
  `created_at`  DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- TABLE: petugas
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `petugas` (
  `id`           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `kode`         VARCHAR(20) NOT NULL UNIQUE,   -- STF-001
  `nama`         VARCHAR(100) NOT NULL,
  `telepon`      VARCHAR(20) DEFAULT NULL,
  `zona`         VARCHAR(20) DEFAULT NULL,
  `kendaraan_id` INT UNSIGNED DEFAULT NULL,
  `user_id`      INT UNSIGNED DEFAULT NULL,
  `status`       ENUM('aktif','libur','nonaktif') DEFAULT 'aktif',
  `created_at`   DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at`   DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`kendaraan_id`) REFERENCES `kendaraan`(`id`) ON DELETE SET NULL,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- TABLE: lokasi_tps
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `lokasi_tps` (
  `id`         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `kode`       VARCHAR(20)  NOT NULL UNIQUE,    -- TPS-001
  `nama`       VARCHAR(100) NOT NULL,
  `alamat`     TEXT DEFAULT NULL,
  `latitude`   DECIMAL(10,7) NOT NULL,
  `longitude`  DECIMAL(10,7) NOT NULL,
  `tipe`       ENUM('depot','tps') NOT NULL DEFAULT 'tps',
  `volume`     INT DEFAULT 0,                   -- liter kapasitas
  `status`     ENUM('aktif','maintenance','nonaktif') DEFAULT 'aktif',
  `catatan`    TEXT DEFAULT NULL,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- TABLE: rute (Header rute pengangkutan)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `rute` (
  `id`              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `kode`            VARCHAR(20) NOT NULL UNIQUE,   -- RT-001
  `petugas_id`      INT UNSIGNED DEFAULT NULL,
  `tanggal`         DATE NOT NULL,
  `status`          ENUM('pending','proses','selesai','terlambat','batal') DEFAULT 'pending',
  `total_jarak`     DECIMAL(8,2) DEFAULT 0,        -- km
  `total_waktu`     INT DEFAULT 0,                  -- menit
  `jarak_nn`        DECIMAL(8,2) DEFAULT 0,         -- jarak sebelum 2-opt
  `efisiensi`       DECIMAL(5,2) DEFAULT 0,         -- % improvement
  `algoritma`       VARCHAR(50) DEFAULT 'NN+2-Opt',
  `waktu_mulai`     TIME DEFAULT NULL,
  `waktu_selesai`   TIME DEFAULT NULL,
  `catatan`         TEXT DEFAULT NULL,
  `dispatched_at`   DATETIME DEFAULT NULL,
  `created_at`      DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`petugas_id`) REFERENCES `petugas`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- TABLE: rute_detail (Urutan titik dalam rute TSP)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `rute_detail` (
  `id`             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `rute_id`        INT UNSIGNED NOT NULL,
  `lokasi_id`      INT UNSIGNED NOT NULL,
  `urutan`         INT NOT NULL DEFAULT 0,
  `jarak_prev`     DECIMAL(8,3) DEFAULT 0,     -- km dari titik sebelumnya
  `estimasi_tiba`  TIME DEFAULT NULL,
  `status`         ENUM('pending','selesai','skip') DEFAULT 'pending',
  `created_at`     DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`rute_id`)   REFERENCES `rute`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`lokasi_id`) REFERENCES `lokasi_tps`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- TABLE: kendala (Obstacles / Issues)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `kendala` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `rute_id`     INT UNSIGNED DEFAULT NULL,
  `lokasi_id`   INT UNSIGNED DEFAULT NULL,
  `petugas_id`  INT UNSIGNED DEFAULT NULL,
  `zona`        VARCHAR(50) DEFAULT NULL,
  `deskripsi`   TEXT NOT NULL,
  `waktu`       DATETIME DEFAULT CURRENT_TIMESTAMP,
  `status`      ENUM('aktif','ditinjau','selesai') DEFAULT 'aktif',
  `ditinjau_oleh` INT UNSIGNED DEFAULT NULL,
  `created_at`  DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`rute_id`)    REFERENCES `rute`(`id`) ON DELETE SET NULL,
  FOREIGN KEY (`lokasi_id`)  REFERENCES `lokasi_tps`(`id`) ON DELETE SET NULL,
  FOREIGN KEY (`petugas_id`) REFERENCES `petugas`(`id`) ON DELETE SET NULL,
  FOREIGN KEY (`ditinjau_oleh`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ------------------------------------------------------------
-- TABLE: notifikasi
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `notifikasi` (
  `id`         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id`    INT UNSIGNED DEFAULT NULL,
  `judul`      VARCHAR(150) NOT NULL,
  `pesan`      TEXT NOT NULL,
  `tipe`       ENUM('info','warning','danger','success') DEFAULT 'info',
  `dibaca`     TINYINT(1) DEFAULT 0,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ============================================================
-- SEED DATA
-- ============================================================

-- Users (password: admin123 & petugas123 - bcrypt)
INSERT INTO `users` (`username`, `password`, `nama`, `role`) VALUES
('admin01',    '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Administrator', 'admin'),
('petugas01',  '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Budi Santoso',  'petugas'),
('petugas02',  '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Siti Rahayu',   'petugas'),
('petugas03',  '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Ahmad Fauzi',   'petugas'),
('petugas04',  '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'Dewi Lestari',  'petugas');

-- NOTE: password hash di atas = 'password' (default Laravel). 
-- Jalankan script berikut untuk hash yang benar:
-- UPDATE users SET password = '$2y$10$...' WHERE username='admin01'; 

-- Kendaraan
INSERT INTO `kendaraan` (`nomor_plat`, `tipe`, `kapasitas`, `status`) VALUES
('B 1234 XYZ', 'Truk Sampah Kecil', 2000, 'aktif'),
('B 5678 ABC', 'Truk Sampah Sedang', 3000, 'aktif'),
('B 9012 DEF', 'Motor Sampah', 500,  'aktif'),
('B 3456 GHI', 'Truk Sampah Kecil', 2000, 'aktif');

-- Petugas
INSERT INTO `petugas` (`kode`, `nama`, `telepon`, `zona`, `kendaraan_id`, `user_id`, `status`) VALUES
('STF-001', 'Budi Santoso',  '081234567890', 'Zona A', 1, 2, 'aktif'),
('STF-002', 'Siti Rahayu',   '082345678901', 'Zona B', 2, 3, 'aktif'),
('STF-003', 'Ahmad Fauzi',   '083456789012', 'Zona C', 3, 4, 'libur'),
('STF-004', 'Dewi Lestari',  '084567890123', 'Zona A', 4, 5, 'aktif');

-- Lokasi TPS
INSERT INTO `lokasi_tps` (`kode`, `nama`, `alamat`, `latitude`, `longitude`, `tipe`, `volume`, `status`) VALUES
('DEPOT',   'Depot Pusat',         'Jl. Raya Desa No.1',            -7.5500000, 110.8200000, 'depot', 0,   'aktif'),
('TPS-001', 'TPS Dusun Kidul',     'Jl. Kidul Rejo No.3',           -7.5480000, 110.8260000, 'tps',   120, 'aktif'),
('TPS-002', 'TPS Pasar Legi',      'Jl. Pasar Legi No.7',           -7.5520000, 110.8310000, 'tps',   200, 'aktif'),
('TPS-003', 'TPS RT 03 Lor',       'Gg. Mawar No.12',               -7.5460000, 110.8240000, 'tps',   85,  'aktif'),
('TPS-004', 'TPS Balai Desa',      'Jl. Gotong Royong No.1',        -7.5540000, 110.8280000, 'tps',   150, 'aktif'),
('TPS-005', 'TPS Dusun Wetan',     'Jl. Wetan Indah No.5',          -7.5510000, 110.8350000, 'tps',   60,  'maintenance'),
('TPS-006', 'TPS Masjid Besar',    'Jl. Masjid Raya No.2',          -7.5490000, 110.8220000, 'tps',   95,  'aktif'),
('TPS-007', 'TPS SD Negeri 1',     'Jl. Pendidikan No.4',           -7.5560000, 110.8300000, 'tps',   70,  'aktif'),
('TPS-008', 'TPS Perumahan Griya', 'Perum Griya Asri Blok A',       -7.5530000, 110.8230000, 'tps',   180, 'aktif'),
('TPS-009', 'TPS Dusun Baru',      'Jl. Baru No.10',                -7.5505000, 110.8290000, 'tps',   100, 'aktif');

-- Rute
INSERT INTO `rute` (`id`, `kode`, `petugas_id`, `tanggal`, `status`, `total_jarak`, `total_waktu`, `jarak_nn`, `efisiensi`, `algoritma`) VALUES
(1, 'RT-001', 1, CURDATE(), 'proses', 12.50, 45, 14.20, 11.97, 'Heuristik');

-- Rute Detail (Sequence)
INSERT INTO `rute_detail` (`rute_id`, `lokasi_id`, `urutan`, `jarak_prev`, `estimasi_tiba`) VALUES
(1, 1, 0, 0.000, '07:00'),
(1, 2, 1, 2.500, '07:15'),
(1, 3, 2, 3.100, '07:30'),
(1, 4, 3, 1.800, '07:40'),
(1, 1, 4, 5.100, '08:00');

-- Notifikasi awal
INSERT INTO `notifikasi` (`user_id`, `judul`, `pesan`, `tipe`) VALUES
(1, 'Sistem Aktif', 'Sistem DesaRoute berhasil dijalankan.', 'success'),
(1, 'Kendala TPS-002', 'Banjir dilaporkan di TPS Pasar Legi.', 'warning'),
(1, 'Rute Baru', 'RT-001 berhasil dioptimasi dengan TSP.', 'info');

-- View: statistik dashboard
CREATE OR REPLACE VIEW `v_dashboard_stats` AS
SELECT
  (SELECT COUNT(*) FROM lokasi_tps WHERE tipe='tps') AS total_lokasi,
  (SELECT COUNT(*) FROM lokasi_tps WHERE status='aktif' AND tipe='tps') AS lokasi_aktif,
  (SELECT COUNT(*) FROM petugas WHERE status='aktif') AS petugas_aktif,
  (SELECT COUNT(*) FROM rute WHERE tanggal = CURDATE()) AS rute_hari_ini,
  (SELECT COUNT(*) FROM rute WHERE tanggal = CURDATE() AND status='selesai') AS rute_selesai,
  (SELECT COALESCE(SUM(total_jarak),0) FROM rute WHERE tanggal = CURDATE()) AS total_jarak_hari_ini,
  (SELECT COUNT(*) FROM kendala WHERE status='aktif') AS kendala_aktif;
