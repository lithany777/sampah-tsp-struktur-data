// ============================================================
// api.js — Layer Komunikasi Frontend ↔ Backend PHP
// Semua fetch ke API PHP ada di sini
// ============================================================

// Sesuaikan BASE_URL dengan lokasi proyek di XAMPP
// Contoh: http://localhost/sampah-tsp/api
const API_BASE = window.location.origin + '/sampah-tsp/api';

// ── HTTP Helper ──────────────────────────────────────────────
async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem('dr_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE}/${endpoint}`;

  try {
    const res = await fetch(url, { ...options, headers });
    const json = await res.json();
    if (!json.success && res.status === 401) {
      // Token expired → logout
      doLogout();
      return null;
    }
    return json;
  } catch (err) {
    console.error('[API Error]', endpoint, err);
    // Jika API tidak tersedia, return null (gunakan data lokal sebagai fallback)
    return null;
  }
}

const API = {
  // ── AUTH ────────────────────────────────────────────────────
  login: (username, password, role) =>
    apiFetch('auth.php?action=login', {
      method: 'POST',
      body: JSON.stringify({ username, password, role }),
    }),

  me: () => apiFetch('auth.php?action=me'),

  gantiPassword: (old_password, new_password) =>
    apiFetch('auth.php?action=change_password', {
      method: 'POST',
      body: JSON.stringify({ old_password, new_password }),
    }),

  notifikasi: () => apiFetch('auth.php?action=notifikasi'),

  // ── DASHBOARD ────────────────────────────────────────────────
  dashboard: (tanggal = '') =>
    apiFetch(`dashboard.php${tanggal ? '?tanggal=' + tanggal : ''}`),

  // ── LOKASI ──────────────────────────────────────────────────
  lokasiList: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiFetch(`lokasi.php${q ? '?' + q : ''}`);
  },
  lokasiGet:    (id) => apiFetch(`lokasi.php?id=${id}`),
  lokasiStats:  ()   => apiFetch('lokasi.php?action=stats'),
  lokasiCreate: (data) => apiFetch('lokasi.php', { method: 'POST', body: JSON.stringify(data) }),
  lokasiUpdate: (id, data) => apiFetch(`lokasi.php?id=${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  lokasiDelete: (id) => apiFetch(`lokasi.php?id=${id}`, { method: 'DELETE' }),

  // ── REALTIME SYNC ────────────────────────────────────────────
  // Cek hash ringkas (lite) — tidak mengembalikan seluruh data
  lokasiHash: () => apiFetch('lokasi_realtime.php'),
  // Ambil hash + seluruh data sekaligus
  lokasiRealtimeFull: () => apiFetch('lokasi_realtime.php?full=1'),

  // ── PETUGAS ─────────────────────────────────────────────────
  petugasList:   (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiFetch(`petugas.php${q ? '?' + q : ''}`);
  },
  petugasGet:    (id)   => apiFetch(`petugas.php?id=${id}`),
  petugasCreate: (data) => apiFetch('petugas.php', { method: 'POST', body: JSON.stringify(data) }),
  petugasUpdate: (id, data) => apiFetch(`petugas.php?id=${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  petugasDelete: (id)   => apiFetch(`petugas.php?id=${id}`, { method: 'DELETE' }),

  // ── RUTE ────────────────────────────────────────────────────
  ruteList:   (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiFetch(`rute.php${q ? '?' + q : ''}`);
  },
  ruteGet:    (id)   => apiFetch(`rute.php?id=${id}`),
  ruteStats:  (tanggal = '') => apiFetch(`rute.php?action=stats${tanggal ? '&tanggal=' + tanggal : ''}`),
  ruteCreate: (data) => apiFetch('rute.php', { method: 'POST', body: JSON.stringify(data) }),
  ruteUpdate: (id, data) => apiFetch(`rute.php?id=${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  ruteDelete: (id) => apiFetch(`rute.php?id=${id}`, { method: 'DELETE' }),

  // ── KENDALA ─────────────────────────────────────────────────
  kendalaList:   (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return apiFetch(`kendala.php${q ? '?' + q : ''}`);
  },
  kendalaCreate: (data) => apiFetch('kendala.php', { method: 'POST', body: JSON.stringify(data) }),
  kendalaUpdate: (id, data) => apiFetch(`kendala.php?id=${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  kendalaDelete: (id)   => apiFetch(`kendala.php?id=${id}`, { method: 'DELETE' }),

  // ── KENDARAAN ───────────────────────────────────────────────
  kendaraanList: () => apiFetch('kendaraan.php'),
};

// ── Offline/Fallback Mode ────────────────────────────────────
// Jika API tidak tersedia (server PHP belum aktif),
// gunakan data lokal dari data.js sebagai fallback
let IS_OFFLINE_MODE = false;

async function checkApiAvailability() {
  try {
    const res = await fetch(`${API_BASE}/auth.php?action=me`, {
      method: 'GET',
      signal: AbortSignal.timeout(2000),
    });
    IS_OFFLINE_MODE = false;
    return true;
  } catch {
    IS_OFFLINE_MODE = true;
    console.warn('[DesaRoute] API tidak tersedia, menggunakan data lokal (offline mode)');
    showOfflineBanner();
    return false;
  }
}

function showOfflineBanner() {
  if (document.getElementById('offline-banner')) return;
  const banner = document.createElement('div');
  banner.id = 'offline-banner';
  banner.style.cssText = `
    position:fixed;bottom:16px;right:16px;z-index:9999;
    background:linear-gradient(135deg,#f59e0b,#d97706);color:#fff;
    padding:10px 18px;border-radius:10px;font-size:.82rem;font-weight:600;
    box-shadow:0 4px 16px rgba(0,0,0,.2);display:flex;align-items:center;gap:8px
  `;
  banner.innerHTML = '⚠️ Mode Offline — API PHP tidak terdeteksi. Data menggunakan cache lokal.';
  document.body.appendChild(banner);
}
