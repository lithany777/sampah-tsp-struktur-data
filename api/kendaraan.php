<?php
require_once 'config.php';
$pdo = getDB();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $pdo->query('SELECT id, nomor_plat, tipe, kapasitas, status FROM kendaraan ORDER BY nomor_plat ASC');
    $data = $stmt->fetchAll();
    respond(true, $data);
}
