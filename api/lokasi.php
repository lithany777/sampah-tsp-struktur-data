<?php
// ============================================================
// lokasi.php — CRUD Lokasi TPS
// GET    /api/lokasi.php              → list semua
// GET    /api/lokasi.php?id=1         → detail satu
// POST   /api/lokasi.php              → tambah
// PUT    /api/lokasi.php?id=1         → update
// DELETE /api/lokasi.php?id=1         → hapus
// GET    /api/lokasi.php?action=stats → statistik
// ============================================================
require_once __DIR__ . '/config.php';

$user   = requireAuth();
$method = $_SERVER['REQUEST_METHOD'];
$id     = isset($_GET['id']) ? (int)$_GET['id'] : null;
$action = $_GET['action'] ?? '';
$pdo    = getDB();

// ── STATS ────────────────────────────────────────────────────
if ($action === 'stats') {
    $stats = $pdo->query('
        SELECT
          COUNT(*) as total,
          SUM(tipe="tps")         as total_tps,
          SUM(status="aktif")     as aktif,
          SUM(status="maintenance") as maintenance,
          SUM(volume)             as total_volume
        FROM lokasi_tps
    ')->fetch();
    respond(true, $stats);
}

// ── GET LIST / DETAIL ─────────────────────────────────────────
if ($method === 'GET') {
    if ($id) {
        $stmt = $pdo->prepare('SELECT * FROM lokasi_tps WHERE id = ?');
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if (!$row) respondError('Lokasi tidak ditemukan', 404);
        respond(true, $row);
    }

    // Filter & search
    $where  = ['1=1'];
    $params = [];
    if (!empty($_GET['status'])) { $where[] = 'status = ?'; $params[] = $_GET['status']; }
    if (!empty($_GET['tipe']))   { $where[] = 'tipe = ?';   $params[] = $_GET['tipe']; }
    if (!empty($_GET['q'])) {
        $where[]  = '(nama LIKE ? OR kode LIKE ? OR alamat LIKE ?)';
        $like     = '%' . $_GET['q'] . '%';
        $params   = array_merge($params, [$like, $like, $like]);
    }

    $sql  = 'SELECT * FROM lokasi_tps WHERE ' . implode(' AND ', $where) . ' ORDER BY tipe DESC, kode ASC';
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    respond(true, $stmt->fetchAll());
}

// ── POST (Tambah) ─────────────────────────────────────────────
if ($method === 'POST') {
    requireAdmin();
    $d = getInput();
    $required = ['kode','nama','latitude','longitude'];
    foreach ($required as $f) {
        if (empty($d[$f])) respondError("Field '$f' wajib diisi");
    }

    // Cek kode unik
    $ck = $pdo->prepare('SELECT id FROM lokasi_tps WHERE kode = ?');
    $ck->execute([$d['kode']]);
    if ($ck->fetch()) respondError('Kode lokasi sudah digunakan');

    $stmt = $pdo->prepare('
        INSERT INTO lokasi_tps (kode,nama,alamat,latitude,longitude,tipe,volume,status,catatan)
        VALUES (?,?,?,?,?,?,?,?,?)
    ');
    $stmt->execute([
        strtoupper(trim($d['kode'])),
        trim($d['nama']),
        $d['alamat']   ?? '',
        (float)$d['latitude'],
        (float)$d['longitude'],
        $d['tipe']     ?? 'tps',
        (int)($d['volume'] ?? 0),
        $d['status']   ?? 'aktif',
        $d['catatan']  ?? '',
    ]);
    $new = $pdo->lastInsertId();
    $stmt2 = $pdo->prepare('SELECT * FROM lokasi_tps WHERE id = ?');
    $stmt2->execute([$new]);
    respond(true, $stmt2->fetch(), 'Lokasi berhasil ditambahkan', 201);
}

// ── PUT (Update) ──────────────────────────────────────────────
if ($method === 'PUT') {
    requireAdmin();
    if (!$id) respondError('ID diperlukan');
    $d = getInput();

    $stmt = $pdo->prepare('
        UPDATE lokasi_tps
        SET nama=?, alamat=?, latitude=?, longitude=?, volume=?, status=?, catatan=?, updated_at=NOW()
        WHERE id=?
    ');
    $stmt->execute([
        trim($d['nama']      ?? ''),
        $d['alamat']         ?? '',
        (float)($d['latitude']  ?? 0),
        (float)($d['longitude'] ?? 0),
        (int)($d['volume']   ?? 0),
        $d['status']         ?? 'aktif',
        $d['catatan']        ?? '',
        $id,
    ]);
    if ($stmt->rowCount() === 0) respondError('Lokasi tidak ditemukan atau tidak ada perubahan', 404);
    $stmt2 = $pdo->prepare('SELECT * FROM lokasi_tps WHERE id = ?');
    $stmt2->execute([$id]);
    respond(true, $stmt2->fetch(), 'Lokasi berhasil diupdate');
}

// ── DELETE ───────────────────────────────────────────────────
if ($method === 'DELETE') {
    requireAdmin();
    if (!$id) respondError('ID diperlukan');
    $row = $pdo->prepare('SELECT tipe FROM lokasi_tps WHERE id = ?');
    $row->execute([$id]);
    $loc = $row->fetch();
    if (!$loc) respondError('Lokasi tidak ditemukan', 404);
    if ($loc['tipe'] === 'depot') respondError('Depot tidak dapat dihapus');

    $pdo->prepare('DELETE FROM lokasi_tps WHERE id = ?')->execute([$id]);
    respond(true, null, 'Lokasi berhasil dihapus');
}

respondError('Method tidak didukung', 405);
