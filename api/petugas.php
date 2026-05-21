<?php
// ============================================================
// petugas.php — CRUD Petugas
// ============================================================
require_once __DIR__ . '/config.php';

$user   = requireAuth();
$method = $_SERVER['REQUEST_METHOD'];
$id     = isset($_GET['id']) ? (int)$_GET['id'] : null;
$pdo    = getDB();

// ── GET ────────────────────────────────────────────────────────
if ($method === 'GET') {
    if ($id) {
        $stmt = $pdo->prepare('
            SELECT p.*, k.nomor_plat, k.tipe as tipe_kendaraan, u.username
            FROM petugas p
            LEFT JOIN kendaraan k ON p.kendaraan_id = k.id
            LEFT JOIN users     u ON p.user_id      = u.id
            WHERE p.id = ?
        ');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row) respondError('Petugas tidak ditemukan', 404);
        respond(true, $row);
    }

    $where = ['1=1']; $params = [];
    if (!empty($_GET['status'])) { $where[] = 'p.status = ?'; $params[] = $_GET['status']; }
    if (!empty($_GET['zona']))   { $where[] = 'p.zona = ?';   $params[] = $_GET['zona']; }

    $stmt = $pdo->prepare('
        SELECT p.*, k.nomor_plat, k.tipe as tipe_kendaraan,
               (SELECT kode FROM rute WHERE petugas_id = p.id AND tanggal = CURDATE() LIMIT 1) as rute_hari_ini
        FROM petugas p
        LEFT JOIN kendaraan k ON p.kendaraan_id = k.id
        WHERE ' . implode(' AND ', $where) . '
        ORDER BY p.kode ASC
    ');
    $stmt->execute($params);
    respond(true, $stmt->fetchAll());
}

// ── POST ────────────────────────────────────────────────────────
if ($method === 'POST') {
    requireAdmin();
    $d = getInput();
    if (empty($d['nama'])) respondError('Nama petugas wajib diisi');

    // Generate kode otomatis jika kosong
    if (empty($d['kode'])) {
        $maxKode = $pdo->query("SELECT MAX(CAST(SUBSTRING(kode,5) AS UNSIGNED)) as mx FROM petugas WHERE kode LIKE 'STF-%'")->fetch();
        $next    = ($maxKode['mx'] ?? 0) + 1;
        $d['kode'] = 'STF-' . str_pad($next, 3, '0', STR_PAD_LEFT);
    }

    $stmt = $pdo->prepare('
        INSERT INTO petugas (kode,nama,telepon,zona,kendaraan_id,user_id,status)
        VALUES (?,?,?,?,?,?,?)
    ');
    $stmt->execute([
        strtoupper($d['kode']),
        $d['nama'],
        $d['telepon'] ?? null,
        $d['zona'] ?? null,
        (isset($d['kendaraan_id']) && $d['kendaraan_id']) ? (int)$d['kendaraan_id'] : null,
        (isset($d['user_id']) && $d['user_id']) ? (int)$d['user_id'] : null,
        $d['status'] ?? 'aktif',
    ]);
    $newId = $pdo->lastInsertId();
    $s2 = $pdo->prepare('SELECT p.*,k.nomor_plat FROM petugas p LEFT JOIN kendaraan k ON p.kendaraan_id=k.id WHERE p.id=?');
    $s2->execute([$newId]);
    respond(true, $s2->fetch(), 'Petugas berhasil ditambahkan', 201);
}

// ── PUT ─────────────────────────────────────────────────────────
if ($method === 'PUT') {
    requireAdmin();
    if (!$id) respondError('ID diperlukan');
    $d = getInput();

    $stmt = $pdo->prepare('
        UPDATE petugas
        SET nama=?, telepon=?, zona=?, kendaraan_id=?, status=?, updated_at=NOW()
        WHERE id=?
    ');
    $stmt->execute([
        $d['nama'],
        $d['telepon'] ?? null,
        $d['zona'] ?? null,
        (isset($d['kendaraan_id']) && $d['kendaraan_id']) ? (int)$d['kendaraan_id'] : null,
        $d['status'] ?? 'aktif',
        $id,
    ]);
    respond(true, null, 'Petugas berhasil diupdate');
}

// ── DELETE ──────────────────────────────────────────────────────
if ($method === 'DELETE') {
    requireAdmin();
    if (!$id) respondError('ID diperlukan');
    $pdo->prepare('DELETE FROM petugas WHERE id = ?')->execute([$id]);
    respond(true, null, 'Petugas berhasil dihapus');
}

respondError('Method tidak didukung', 405);
