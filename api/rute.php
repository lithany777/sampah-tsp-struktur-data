<?php
// ============================================================
// rute.php — Manajemen Rute TSP
// GET  /api/rute.php               → list rute (hari ini)
// GET  /api/rute.php?id=1          → detail + sequence
// POST /api/rute.php               → buat & simpan rute TSP
// PUT  /api/rute.php?id=1          → update status
// GET  /api/rute.php?action=stats  → stats performa
// ============================================================
require_once __DIR__ . '/config.php';

$user   = requireAuth();
$method = $_SERVER['REQUEST_METHOD'];
$id     = isset($_GET['id']) ? (int)$_GET['id'] : null;
$action = $_GET['action'] ?? '';
$pdo    = getDB();

// ── STATS ─────────────────────────────────────────────────────
if ($action === 'stats') {
    $tanggal = $_GET['tanggal'] ?? date('Y-m-d');
    $stats = $pdo->prepare("
        SELECT
          COUNT(*) as total,
          SUM(status='selesai') as selesai,
          SUM(status='proses') as proses,
          SUM(status='terlambat') as terlambat,
          SUM(status='pending') as pending,
          COALESCE(SUM(total_jarak),0) as total_jarak,
          COALESCE(AVG(efisiensi),0) as avg_efisiensi
        FROM rute WHERE tanggal = ?
    ");
    $stats->execute([$tanggal]);
    respond(true, $stats->fetch());
}

// ── GET LIST ──────────────────────────────────────────────────
if ($method === 'GET') {
    if ($id) {
        // Detail rute + sequence
        $rStmt = $pdo->prepare('
            SELECT r.*, p.nama as petugas_nama, p.kode as petugas_kode, k.nomor_plat
            FROM rute r
            LEFT JOIN petugas  p ON r.petugas_id = p.id
            LEFT JOIN kendaraan k ON p.kendaraan_id = k.id
            WHERE r.id = ?
        ');
        $rStmt->execute([$id]);
        $rute = $rStmt->fetch();
        if (!$rute) respondError('Rute tidak ditemukan', 404);

        // Ambil detail urutan
        $dStmt = $pdo->prepare('
            SELECT rd.*, l.kode as lok_kode, l.nama as lok_nama,
                   l.alamat, l.latitude, l.longitude, l.volume, l.tipe
            FROM rute_detail rd
            JOIN lokasi_tps l ON rd.lokasi_id = l.id
            WHERE rd.rute_id = ?
            ORDER BY rd.urutan ASC
        ');
        $dStmt->execute([$id]);
        $rute['sequence'] = $dStmt->fetchAll();
        respond(true, $rute);
    }

    $tanggal = $_GET['tanggal'] ?? date('Y-m-d');
    $where = ['r.tanggal = ?']; $params = [$tanggal];
    if (!empty($_GET['status']))     { $where[] = 'r.status = ?';     $params[] = $_GET['status']; }
    if (!empty($_GET['petugas_id'])) { $where[] = 'r.petugas_id = ?'; $params[] = (int)$_GET['petugas_id']; }

    $stmt = $pdo->prepare('
        SELECT r.*, p.nama as petugas_nama, p.kode as petugas_kode, k.nomor_plat
        FROM rute r
        LEFT JOIN petugas p   ON r.petugas_id   = p.id
        LEFT JOIN kendaraan k ON p.kendaraan_id  = k.id
        WHERE ' . implode(' AND ', $where) . '
        ORDER BY r.created_at DESC
    ');
    $stmt->execute($params);
    respond(true, $stmt->fetchAll());
}

// ── POST (Buat Rute Baru dari Hasil TSP) ─────────────────────
if ($method === 'POST') {
    $d = getInput();

    // Validasi
    if (empty($d['petugas_id'])) respondError('petugas_id wajib diisi');
    if (empty($d['sequence']) || !is_array($d['sequence'])) respondError('sequence (urutan lokasi) wajib diisi');

    // Generate kode rute
    $maxKode = $pdo->query("SELECT MAX(CAST(SUBSTRING(kode,4) AS UNSIGNED)) as mx FROM rute WHERE kode LIKE 'RT-%'")->fetch();
    $next    = ($maxKode['mx'] ?? 0) + 1;
    $kode    = 'RT-' . str_pad($next, 3, '0', STR_PAD_LEFT);
    $tanggal = $d['tanggal'] ?? date('Y-m-d');

    $pdo->beginTransaction();
    try {
        // Insert header rute
        $hStmt = $pdo->prepare('
            INSERT INTO rute
              (kode,petugas_id,tanggal,status,total_jarak,total_waktu,jarak_nn,efisiensi,algoritma,catatan,dispatched_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,NOW())
        ');
        $hStmt->execute([
            $kode,
            (int)$d['petugas_id'],
            $tanggal,
            'proses',
            (float)($d['total_jarak']  ?? 0),
            (int)($d['total_waktu']    ?? 0),
            (float)($d['jarak_nn']     ?? 0),
            (float)($d['efisiensi']    ?? 0),
            $d['algoritma']            ?? 'Heuristik',
            $d['catatan']              ?? '',
        ]);
        $ruteId = (int)$pdo->lastInsertId();

        // Insert detail sequence
        $dStmt = $pdo->prepare('
            INSERT INTO rute_detail (rute_id,lokasi_id,urutan,jarak_prev,estimasi_tiba)
            VALUES (?,?,?,?,?)
        ');
        foreach ($d['sequence'] as $idx => $stop) {
            if (empty($stop['lokasi_id'])) continue;
            $dStmt->execute([
                $ruteId,
                (int)$stop['lokasi_id'],
                $idx,
                (float)($stop['jarak_prev']     ?? 0),
                $stop['estimasi_tiba']           ?? null,
            ]);
        }

        $pdo->commit();

        // Tambah notifikasi untuk admin
        $pdo->prepare("
            INSERT INTO notifikasi (user_id,judul,pesan,tipe)
            SELECT id,'Rute Baru Dibuat',CONCAT('Rute $kode berhasil dibuat dan dikirim ke petugas.'),'success'
            FROM users WHERE role='admin'
        ")->execute();

        // Return data rute lengkap
        $full = $pdo->prepare('
            SELECT r.*, p.nama as petugas_nama, k.nomor_plat
            FROM rute r LEFT JOIN petugas p ON r.petugas_id=p.id
            LEFT JOIN kendaraan k ON p.kendaraan_id=k.id WHERE r.id=?
        ');
        $full->execute([$ruteId]);
        respond(true, $full->fetch(), "Rute $kode berhasil dibuat", 201);

    } catch (Exception $e) {
        $pdo->rollBack();
        respondError('Gagal menyimpan rute: ' . $e->getMessage(), 500);
    }
}

// ── PUT (Update Status) ───────────────────────────────────────
if ($method === 'PUT') {
    if (!$id) respondError('ID diperlukan');
    $d = getInput();

    $fields  = []; $params = [];
    $allowed = ['status','waktu_mulai','waktu_selesai','catatan','total_jarak','total_waktu','jarak_nn','efisiensi','petugas_id'];
    foreach ($allowed as $f) {
        if (isset($d[$f])) { $fields[] = "$f=?"; $params[] = $d[$f]; }
    }
    if (!$fields && empty($d['sequence'])) respondError('Tidak ada field yang diupdate');

    // Jika selesai, set waktu_selesai otomatis
    if (($d['status'] ?? '') === 'selesai' && !isset($d['waktu_selesai'])) {
        $fields[] = 'waktu_selesai=?';
        $params[] = date('H:i:s');
    }

    $fields[] = 'updated_at=NOW()';
    $params[] = $id;

    $pdo->beginTransaction();
    try {
        if ($fields) {
            $pdo->prepare('UPDATE rute SET ' . implode(',', $fields) . ' WHERE id=?')->execute($params);
        }

        // Jika sequence diupdate
        if (!empty($d['sequence'])) {
            $pdo->prepare('DELETE FROM rute_detail WHERE rute_id=?')->execute([$id]);
            $dStmt = $pdo->prepare('INSERT INTO rute_detail (rute_id,lokasi_id,urutan,jarak_prev,estimasi_tiba) VALUES (?,?,?,?,?)');
            foreach ($d['sequence'] as $idx => $stop) {
                if (empty($stop['lokasi_id'])) continue;
                $dStmt->execute([
                    $id,
                    (int)$stop['lokasi_id'],
                    $idx,
                    (float)($stop['jarak_prev'] ?? 0),
                    $stop['estimasi_tiba'] ?? null,
                ]);
            }
        }
        $pdo->commit();
        respond(true, null, 'Rute berhasil diperbarui');
    } catch (Exception $e) {
        $pdo->rollBack();
        respondError('Gagal update rute: ' . $e->getMessage(), 500);
    }
}

// ── DELETE ──────────────────────────────────────────────────────
if ($method === 'DELETE') {
    if (!$id) respondError('ID diperlukan');
    $pdo->prepare('DELETE FROM rute_detail WHERE rute_id=?')->execute([$id]);
    $pdo->prepare('DELETE FROM rute WHERE id=?')->execute([$id]);
    respond(true, null, 'Rute berhasil dihapus');
}

respondError('Method tidak didukung', 405);
