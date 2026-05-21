<?php
// ============================================================
// dashboard.php — Statistik Dashboard (satu endpoint)
// ============================================================
require_once __DIR__ . '/config.php';
requireAuth();
$pdo = getDB();
$tanggal = $_GET['tanggal'] ?? date('Y-m-d');

$stats = $pdo->query('SELECT * FROM v_dashboard_stats')->fetch();

// Rute terkini (5 terakhir hari ini)
$rutes = $pdo->prepare('
    SELECT r.id,r.kode,r.status,r.total_jarak,r.total_waktu,r.waktu_selesai,p.nama as petugas_nama,p.kode as petugas_kode
    FROM rute r LEFT JOIN petugas p ON r.petugas_id=p.id
    WHERE r.tanggal=? ORDER BY r.created_at DESC LIMIT 5
');
$rutes->execute([$tanggal]);

// Efisiensi total
$eff = $pdo->prepare('SELECT COALESCE(AVG(efisiensi),0) as avg_eff, COALESCE(SUM(jarak_nn-total_jarak),0) as saved FROM rute WHERE tanggal=?');
$eff->execute([$tanggal]);

respond(true, [
    'stats'       => $stats,
    'rute_terkini'=> $rutes->fetchAll(),
    'efisiensi'   => $eff->fetch(),
    'tanggal'     => $tanggal,
]);
