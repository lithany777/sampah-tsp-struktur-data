// ============================================================
// app.js — Main Controller (Auth + Navigation + API Integration)
// ============================================================

let currentRole = 'admin';

function switchRole(role) {
  currentRole = role;
  document.getElementById('tab-admin').classList.toggle('active', role === 'admin');
  document.getElementById('tab-petugas').classList.toggle('active', role === 'petugas');
}

// ── LOGIN ───────────────────────────────────────────────────
async function doLogin(e) {
  e.preventDefault();
  const username = document.getElementById('login-user').value.trim();
  const password = document.getElementById('login-pass').value;
  const errEl = document.getElementById('login-error');
  const btnEl = document.querySelector('.btn-signin');

  errEl.classList.add('hidden');
  btnEl.textContent = 'Memeriksa...';
  btnEl.disabled = true;

  // Cek apakah API tersedia
  const apiOnline = await checkApiAvailability();

  let user = null;

  if (apiOnline) {
    // ── Login via API PHP ──
    const res = await API.login(username, password, currentRole);
    if (res && res.success) {
      localStorage.setItem('dr_token', res.data.token);
      user = res.data.user;
      document.getElementById('notif-count').textContent = res.data.notif_count || 0;
    }
  } else {
    // ── Fallback: data lokal ──
    const found = USERS.find(u => u.id === username && u.pass === password && u.role === currentRole);
    if (found) user = { id: found.id, nama: found.name, role: found.role, username: found.id };
  }

  btnEl.textContent = 'Masuk';
  btnEl.disabled = false;

  if (!user) {
    errEl.classList.remove('hidden');
    return;
  }

  appState.currentUser = user;
  document.getElementById('page-login').classList.add('hidden');
  document.getElementById('page-app').classList.remove('hidden');
  document.getElementById('user-avatar').textContent = user.nama.charAt(0).toUpperCase();
  document.body.classList.remove('login-body');

  // Sembunyikan menu petugas bagi role petugas
  if (user.role === 'petugas') {
    const nav = document.getElementById('nav-petugas');
    if (nav) nav.style.display = 'none';
  }

  showPage('dashboard');
}

// ── LOGOUT ──────────────────────────────────────────────────
function doLogout() {
  if (!confirm('Keluar dari sistem?')) return;
  // Hentikan semua polling aktif
  if (typeof stopLokasiPolling === 'function') stopLokasiPolling();
  localStorage.removeItem('dr_token');
  appState.currentUser = null;
  if (mapInstance) { try { mapInstance.remove(); } catch (e) { } mapInstance = null; }
  document.getElementById('page-app').classList.add('hidden');
  document.getElementById('page-login').classList.remove('hidden');
  document.body.classList.add('login-body');
  document.getElementById('login-user').value = '';
  document.getElementById('login-pass').value = '';
}

// ── NAVIGATION ──────────────────────────────────────────────
function showPage(name) {
  // Hentikan polling lokasi jika navigasi ke halaman lain
  if (appState.currentPage === 'lokasi' && name !== 'lokasi') {
    if (typeof stopLokasiPolling === 'function') stopLokasiPolling();
  }

  appState.currentPage = name;

  document.querySelectorAll('.section').forEach(s => {
    s.classList.add('hidden');
    s.classList.remove('active');
  });
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const sec = document.getElementById('section-' + name);
  if (sec) { sec.classList.remove('hidden'); sec.classList.add('active'); }
  const nav = document.getElementById('nav-' + name);
  if (nav) nav.classList.add('active');

  // Render halaman
  const renders = {
    'dashboard': renderDashboard,
    'lokasi': renderLokasi,
    'route-map': renderRouteMap,
    'petugas': renderPetugas,
    'performa': renderPerforma,
  };
  if (renders[name]) renders[name]();
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('collapsed');
}

// ── TOPBAR FUNCTIONALITY ────────────────────────────────────
function toggleDropdown(id, event) {
  if (event) event.stopPropagation();
  const dropdown = document.getElementById(id);
  const isHidden = dropdown.classList.contains('hidden');

  // Close all other dropdowns
  document.querySelectorAll('.dropdown').forEach(d => d.classList.add('hidden'));

  if (isHidden) {
    dropdown.classList.remove('hidden');
    if (id === 'notif-dropdown') loadNotifications();
  }
}

function loadNotifications() {
  const notifList = document.getElementById('notif-list');
  // Mock notifications
  const notifications = [
    { text: 'Truk A selesai rute', time: '2 mnt lalu' },
    { text: 'TPS 05 penuh', time: '1 jam lalu' },
    { text: 'Jadwal baru ditambahkan', time: 'Kemarin' }
  ];

  notifList.innerHTML = notifications.map(n => `
    <div class="dropdown-item">
      ${n.text} <span class="dropdown-time">${n.time}</span>
    </div>
  `).join('');
  document.getElementById('notif-count').textContent = '0';
}

function handleSearch(query) {
  const resDropdown = document.getElementById('search-results');
  if (!query.trim()) {
    resDropdown.classList.add('hidden');
    return;
  }

  query = query.toLowerCase();
  let results = [];

  // Search in TPS locations (using real-time cache if available, fallback to LOKASI)
  const lokasiData = (appState.lokasiCache && appState.lokasiCache.length > 0) ? appState.lokasiCache : (typeof LOKASI !== 'undefined' ? LOKASI : []);
  lokasiData.forEach(loc => {
    const locName = loc.nama || loc.name || '';
    const locId = loc.kode || loc.id || '';
    if (locName.toLowerCase().includes(query) || locId.toLowerCase().includes(query)) {
      results.push({ type: 'TPS', text: locName, action: () => showPage('lokasi') });
    }
  });

  // Search in Petugas (using real-time cache if available, fallback to PETUGAS)
  const petugasData = (typeof dataPetugas !== 'undefined' && dataPetugas.length > 0) ? dataPetugas : (typeof PETUGAS !== 'undefined' ? PETUGAS : []);
  petugasData.forEach(p => {
    const pName = p.nama || p.name || '';
    const pId = p.kode || p.id || '';
    if (pName.toLowerCase().includes(query) || pId.toLowerCase().includes(query)) {
      results.push({ type: 'Petugas', text: pName, action: () => showPage('petugas') });
    }
  });

  // Pages
  const pages = ['dashboard', 'lokasi', 'route-map', 'petugas', 'performa'];
  pages.forEach(p => {
    if (p.includes(query)) {
      results.push({ type: 'Halaman', text: p.toUpperCase(), action: () => showPage(p) });
    }
  });

  if (results.length === 0) {
    resDropdown.innerHTML = `<div class="dropdown-item" style="justify-content:center; color:var(--text2)">Tidak ada hasil</div>`;
  } else {
    resDropdown.innerHTML = results.slice(0, 5).map(r => `
      <div class="dropdown-item" onclick="executeSearchAction(${results.indexOf(r)})">
        <div><strong>${r.type}:</strong> ${r.text}</div>
      </div>
    `).join('');
    // Store results in window to execute action
    window._currentSearchResults = results;
  }
  resDropdown.classList.remove('hidden');
}

function executeSearchAction(index) {
  if (window._currentSearchResults && window._currentSearchResults[index]) {
    window._currentSearchResults[index].action();
    document.getElementById('search-results').classList.add('hidden');
    document.getElementById('global-search').value = '';
  }
}

// Close dropdowns when clicking outside
document.addEventListener('click', (e) => {
  if (!e.target.closest('.dropdown') && !e.target.closest('.topbar-btn') && !e.target.closest('.avatar') && !e.target.closest('.search-bar')) {
    document.querySelectorAll('.dropdown').forEach(d => d.classList.add('hidden'));
  }
});

// ── INIT ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  // Cek token yang tersimpan (auto-login)
  const token = localStorage.getItem('dr_token');
  if (token) {
    const res = await API.me();
    if (res && res.success) {
      appState.currentUser = res.data;
      document.getElementById('page-login').classList.add('hidden');
      document.getElementById('page-app').classList.remove('hidden');
      document.getElementById('user-avatar').textContent = res.data.nama.charAt(0).toUpperCase();
      document.body.classList.remove('login-body');
      showPage('dashboard');
      return;
    } else {
      localStorage.removeItem('dr_token');
    }
  }
  // Cek ketersediaan API saat halaman dimuat
  checkApiAvailability();
});
