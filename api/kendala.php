<?php
// ============================================================
// kendala.php — CRUD Kendala / Obstacles
// ============================================================
require_once __DIR__ . '/config.php';

$user   = requireAuth();
$method = $_SERVER['REQUEST_METHOD'];
$id     = isset($_GET['id']) ? (int)$_GET['id'] : null;
$pdo    = getDB();

if ($method === 'GET') {
    if ($id) {
        $stmt = $pdo->prepare('SELECT k.*,p.nama as petugas_nama,l.nama as lokasi_nama FROM kendala k LEFT JOIN petugas p ON k.petugas_id=p.id LEFT JOIN lokasi_tps l ON k.lokasi_id=l.id WHERE k.id=?');
        $stmt->execute([$id]);
        respond(true, $stmt->fetch());
    }
    $where = ['1=1']; $params = [];
    if (!empty($_GET['status'])) { $where[] = 'k.status=?'; $params[] = $_GET['status']; }
    $stmt = $pdo->prepare('SELECT k.*,p.nama as petugas_nama,l.nama as lokasi_nama FROM kendala k LEFT JOIN petugas p ON k.petugas_id=p.id LEFT JOIN lokasi_tps l ON k.lokasi_id=l.id WHERE ' . implode(' AND ',$where) . ' ORDER BY k.created_at DESC LIMIT 50');
    $stmt->execute($params);
    respond(true, $stmt->fetchAll());
}

if ($method === 'POST') {
    $d = getInput();
    if (empty($d['deskripsi'])) respondError('Deskripsi kendala wajib diisi');
    $stmt = $pdo->prepare('INSERT INTO kendala (rute_id,lokasi_id,petugas_id,zona,deskripsi,status) VALUES (?,?,?,?,?,?)');
    $stmt->execute([$d['rute_id']??null, $d['lokasi_id']??null, $d['petugas_id']??null, $d['zona']??null, $d['deskripsi'], 'aktif']);
    // Notifikasi ke admin
    $pdo->prepare("INSERT INTO notifikasi (user_id,judul,pesan,tipe) SELECT id,'Kendala Baru',?,'warning' FROM users WHERE role='admin'")->execute([$d['deskripsi']]);
    respond(true, ['id' => $pdo->lastInsertId()], 'Kendala berhasil dilaporkan', 201);
}

if ($method === 'PUT') {
    if (!$id) respondError('ID diperlukan');
    $d = getInput();
    $pdo->prepare('UPDATE kendala SET status=?,ditinjau_oleh=? WHERE id=?')->execute([$d['status']??'ditinjau',$user['id'],$id]);
    respond(true, null, 'Status kendala diperbarui');
}

if ($method === 'DELETE') {
    requireAdmin();
    if (!$id) respondError('ID diperlukan');
    $pdo->prepare('DELETE FROM kendala WHERE id=?')->execute([$id]);
    respond(true, null, 'Kendala dihapus');
}

respondError('Method tidak didukung', 405);
