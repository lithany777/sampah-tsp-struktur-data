<?php
// ============================================================
// config.php — Konfigurasi & Koneksi Database
// ============================================================

define('DB_HOST', 'localhost');
define('DB_PORT', '3306');
define('DB_NAME', 'desaroute');
define('DB_USER', 'root');       // Ganti sesuai user MySQL Anda
define('DB_PASS', '');           // Ganti sesuai password MySQL Anda
define('DB_CHARSET', 'utf8mb4');

// JWT Secret (untuk session token)
define('JWT_SECRET', 'desaroute_secret_2025_tsp');
define('SESSION_LIFETIME', 3600); // 1 jam

// CORS — izinkan frontend mengakses API
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// ── Koneksi PDO ──────────────────────────────────────────────
function getDB(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=%s',
            DB_HOST, DB_PORT, DB_NAME, DB_CHARSET
        );
        try {
            $pdo = new PDO($dsn, DB_USER, DB_PASS, [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]);
        } catch (PDOException $e) {
            http_response_code(500);
            echo json_encode([
                'success' => false,
                'message' => 'Koneksi database gagal: ' . $e->getMessage()
            ]);
            exit();
        }
    }
    return $pdo;
}

// ── Helper Response ──────────────────────────────────────────
function respond(bool $success, $data = null, string $message = '', int $code = 200): void {
    http_response_code($code);
    echo json_encode([
        'success' => $success,
        'message' => $message,
        'data'    => $data,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit();
}

function respondError(string $message, int $code = 400): void {
    respond(false, null, $message, $code);
}

// ── Auth: Verifikasi session token sederhana ─────────────────
function getAuthUser(): ?array {
    $headers = getallheaders();
    $token   = $headers['Authorization'] ?? $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    $token   = str_replace('Bearer ', '', $token);
    if (!$token) return null;

    // Decode token sederhana (base64 JSON)
    $decoded = @json_decode(base64_decode($token), true);
    if (!$decoded || empty($decoded['user_id'])) return null;

    // Verifikasi dari DB
    $pdo  = getDB();
    $stmt = $pdo->prepare('SELECT id, username, nama, role, status FROM users WHERE id = ? AND status = "aktif"');
    $stmt->execute([$decoded['user_id']]);
    return $stmt->fetch() ?: null;
}

function requireAuth(): array {
    $user = getAuthUser();
    if (!$user) respondError('Unauthorized - Silakan login terlebih dahulu', 401);
    return $user;
}

function requireAdmin(): array {
    $user = requireAuth();
    if ($user['role'] !== 'admin') {
        respondError('Akses ditolak. Memerlukan hak akses Admin.', 403);
    }
    return $user;
}

// ── Input helper ─────────────────────────────────────────────
function getInput(): array {
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true) ?? [];
    return array_merge($_GET, $_POST, $data);
}
