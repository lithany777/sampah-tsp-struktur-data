<?php
// ============================================================
// auth.php — Login, Logout, Profil
// POST /api/auth.php?action=login
// POST /api/auth.php?action=logout
// GET  /api/auth.php?action=me
// ============================================================
require_once __DIR__ . '/config.php';

$action = $_GET['action'] ?? getInput()['action'] ?? '';

switch ($action) {

    // ── LOGIN ─────────────────────────────────────────────────
    case 'login':
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') respondError('Method not allowed', 405);
        $input    = getInput();
        $username = trim($input['username'] ?? '');
        $password = $input['password'] ?? '';
        $role     = $input['role'] ?? 'admin';

        if (!$username || !$password) respondError('Username dan password wajib diisi');

        $pdo  = getDB();
        $stmt = $pdo->prepare(
            'SELECT id, username, password, nama, role, status FROM users
             WHERE username = ? AND role = ? AND status = "aktif" LIMIT 1'
        );
        $stmt->execute([$username, $role]);
        $user = $stmt->fetch();

        // Cek password (support bcrypt hash ATAU plain untuk dev)
        $valid = false;
        if ($user) {
            if (password_verify($password, $user['password'])) {
                $valid = true;
            } elseif ($user['password'] === $password) {
                // Fallback plain text (dev only — hapus di production!)
                $valid = true;
            }
        }

        if (!$valid) respondError('Username, password, atau role tidak valid', 401);

        // Buat token sederhana (base64 JSON)
        $payload = json_encode([
            'user_id' => $user['id'],
            'role'    => $user['role'],
            'exp'     => time() + SESSION_LIFETIME,
        ]);
        $token = base64_encode($payload);

        // Hitung notifikasi belum dibaca
        $nStmt = $pdo->prepare('SELECT COUNT(*) as cnt FROM notifikasi WHERE user_id = ? AND dibaca = 0');
        $nStmt->execute([$user['id']]);
        $notifCount = (int)($nStmt->fetch()['cnt'] ?? 0);

        respond(true, [
            'token'       => $token,
            'user'        => [
                'id'       => $user['id'],
                'username' => $user['username'],
                'nama'     => $user['nama'],
                'role'     => $user['role'],
            ],
            'notif_count' => $notifCount,
        ], 'Login berhasil');

    // ── ME ────────────────────────────────────────────────────
    case 'me':
        $user = requireAuth();
        respond(true, $user);

    // ── GANTI PASSWORD ────────────────────────────────────────
    case 'change_password':
        $user  = requireAuth();
        $input = getInput();
        $old   = $input['old_password'] ?? '';
        $new   = $input['new_password'] ?? '';
        if (strlen($new) < 6) respondError('Password baru minimal 6 karakter');

        $pdo  = getDB();
        $stmt = $pdo->prepare('SELECT password FROM users WHERE id = ?');
        $stmt->execute([$user['id']]);
        $row = $stmt->fetch();
        if (!password_verify($old, $row['password']) && $row['password'] !== $old) {
            respondError('Password lama tidak sesuai');
        }

        $hash = password_hash($new, PASSWORD_BCRYPT);
        $pdo->prepare('UPDATE users SET password = ? WHERE id = ?')->execute([$hash, $user['id']]);
        respond(true, null, 'Password berhasil diubah');

    // ── NOTIFIKASI ────────────────────────────────────────────
    case 'notifikasi':
        $user = requireAuth();
        $pdo  = getDB();
        $stmt = $pdo->prepare(
            'SELECT * FROM notifikasi WHERE user_id = ? ORDER BY created_at DESC LIMIT 20'
        );
        $stmt->execute([$user['id']]);
        $rows = $stmt->fetchAll();

        // Tandai semua dibaca
        $pdo->prepare('UPDATE notifikasi SET dibaca=1 WHERE user_id=?')->execute([$user['id']]);
        respond(true, $rows);

    default:
        respondError('Action tidak dikenali', 404);
}
