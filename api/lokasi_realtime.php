<?php
// ============================================================
// lokasi_realtime.php — Lightweight Realtime Sync Endpoint
// GET /api/lokasi_realtime.php          → hash + timestamp + count
// GET /api/lokasi_realtime.php?full=1  → hash + full lokasi list
// ============================================================
require_once __DIR__ . '/config.php';

$user = requireAuth();
$pdo  = getDB();

// ── Ambil semua lokasi tipe=tps, ringan ──────────────────────
$stmt = $pdo->query('SELECT id, kode, nama, alamat, latitude, longitude, volume, status, tipe, updated_at FROM lokasi_tps ORDER BY tipe DESC, kode ASC');
$rows = $stmt->fetchAll();

// Hash ringan dari gabungan id+updated_at semua baris
$hashInput = implode('|', array_map(fn($r) => $r['id'] . ':' . ($r['updated_at'] ?? ''), $rows));
$hash      = md5($hashInput);
$count     = count($rows);

$tpsRows = array_values(array_filter($rows, fn($r) => $r['tipe'] === 'tps'));
$allRows = $rows;

if (!empty($_GET['full'])) {
    // Mode full — kembalikan seluruh data beserta hash
    respond(true, [
        'hash'   => $hash,
        'count'  => $count,
        'lokasi' => array_map(fn($r) => [
            'id'        => (int)$r['id'],
            'kode'      => $r['kode'],
            'nama'      => $r['nama'],
            'alamat'    => $r['alamat'],
            'latitude'  => (float)$r['latitude'],
            'longitude' => (float)$r['longitude'],
            'volume'    => (int)$r['volume'],
            'status'    => $r['status'],
            'tipe'      => $r['tipe'],
        ], $allRows),
    ]);
}

// Mode lite — hanya hash + count + last_update
$lastUpdate = '';
if (!empty($rows)) {
    $times = array_column($rows, 'updated_at');
    sort($times);
    $lastUpdate = end($times) ?? '';
}

respond(true, [
    'hash'        => $hash,
    'count'       => $count,
    'tps_count'   => count($tpsRows),
    'last_update' => $lastUpdate,
]);
