// ===== DASHBOARD (API-Connected) =====
async function renderDashboard() {
  const sec = document.getElementById('section-dashboard');
  sec.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:200px;color:var(--text2)">⏳ Memuat data...</div>`;

  // Ambil data dari API (atau fallback ke data lokal)
  let stats, ruteList, efisiensi;
  const res = await API.dashboard();
  if (res && res.success) {
    stats      = res.data.stats;
    ruteList   = res.data.rute_terkini;
    efisiensi  = res.data.efisiensi;
  } else {
    // Fallback lokal
    const aktifLokasi = LOKASI.filter(l => l.status === 'aktif').length;
    stats = {
      total_lokasi: LOKASI.filter(l=>l.tipe==='tps').length,
      lokasi_aktif: aktifLokasi - 1,
      petugas_aktif: PETUGAS.filter(p=>p.status==='aktif').length,
      kendala_aktif: OBSTACLES.length,
    };
    ruteList  = RUTE_HISTORY;
    efisiensi = { avg_eff: 16.2, saved: 8.2 };
  }

  // Inject simulasi jika kosong (sinkron dengan performa)
  if (ruteList.length === 0) {
    ruteList = (typeof RUTE_HISTORY !== 'undefined') ? RUTE_HISTORY : [];
    if (!stats) stats = {};
    stats.rute_selesai = ruteList.filter(r => r.status === 'selesai' || r.status === 'terlambat').length;
    stats.rute_hari_ini = ruteList.length || 4;
    efisiensi = { avg_eff: 24.3, saved: 12.5 };
  }

  const today = new Date().toLocaleDateString('id-ID', { weekday:'long', day:'numeric', month:'long', year:'numeric' });
  const selesai = parseInt(stats.rute_selesai || 0) || ruteList.filter(r => r.status === 'selesai').length;
  const totalRute = parseInt(stats.rute_hari_ini || 0) || ruteList.length;
  const pct     = totalRute ? Math.round(selesai / totalRute * 100) : 0;

  sec.innerHTML = `
  <div class="anim-in">
    <div class="page-header">
      <div>
        <h2 class="page-title">Dashboard</h2>
        <p class="page-sub">Metrik langsung dan aktivitas rute pengangkutan.</p>
      </div>
      <div class="date-badge">📅 ${today}</div>
    </div>

    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">TOTAL LOKASI TPS</span><div class="stat-icon-box icon-blue">📌</div></div>
        <div class="stat-value">${stats.total_lokasi ?? LOKASI.filter(l=>l.tipe==='tps').length}</div>
        <div class="stat-note note-up">↑ ${stats.lokasi_aktif ?? '-'} aktif hari ini</div>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">PETUGAS AKTIF</span><div class="stat-icon-box icon-green">👷</div></div>
        <div class="stat-value">${stats.petugas_aktif ?? PETUGAS.filter(p=>p.status==='aktif').length}</div>
        <div class="stat-note note-up">Sedang bertugas</div>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">JARAK DIHEMAT (TSP)</span><div class="stat-icon-box icon-yellow">🛣️</div></div>
        <div class="stat-value">${parseFloat(efisiensi.saved ?? 8.2).toFixed(1)}<span class="stat-unit"> km</span></div>
        <div class="stat-note note-up">Efisiensi rata-rata: ${parseFloat(efisiensi.avg_eff ?? 16.2).toFixed(1)}%</div>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">KENDALA AKTIF</span><div class="stat-icon-box icon-red">⚠️</div></div>
        <div class="stat-value" style="color:var(--danger)">${stats.kendala_aktif ?? OBSTACLES.length}</div>
        <div class="stat-note note-danger">Perlu perhatian</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Penyelesaian Rute Terkini</div>
            <div class="card-sub">Status rute pengangkutan hari ini</div>
          </div>
          <span class="view-all" onclick="showPage('performa')">Lihat Semua</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>ID RUTE</th><th>PETUGAS</th><th>STATUS</th><th>WAKTU</th><th>JARAK</th></tr></thead>
            <tbody>
              ${ruteList.length ? ruteList.map(r => `
              <tr>
                <td><strong>${r.kode || r.id}</strong></td>
                <td><span style="display:inline-flex;align-items:center;gap:6px">
                  <span style="width:26px;height:26px;border-radius:50%;background:linear-gradient(135deg,var(--primary),var(--accent));color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:.7rem;font-weight:700">
                    ${(r.petugas_nama||r.petugas||'?').split(' ').map(w=>w[0]).join('').slice(0,2)}
                  </span>
                  ${r.petugas_nama || r.petugas || '-'}
                </span></td>
                <td>${statusBadge(r.status)}</td>
                <td><span title="Estimasi Waktu TSP">${r.total_waktu ? (typeof formatDuration === 'function' ? formatDuration(r.total_waktu) : r.total_waktu + 'm') : (r.waktu || '--')}</span></td>
                <td>${r.total_jarak ? r.total_jarak + ' km' : r.jarak || '-'}</td>
              </tr>`).join('') : `<tr><td colspan="5" style="text-align:center;color:var(--text2);padding:24px">Belum ada rute hari ini</td></tr>`}
            </tbody>
          </table>
        </div>
        <div style="margin-top:16px;padding:14px;background:#f8fafc;border-radius:10px;display:flex;align-items:center;justify-content:space-between">
          <span style="font-size:.85rem;color:var(--text2)">Tingkat penyelesaian hari ini</span>
          <strong style="color:var(--primary);font-size:1.1rem">${pct}%</strong>
        </div>
      </div>

      <div>
        <div class="card" style="margin-bottom:16px">
          <div class="card-header">
            <div class="card-title">Peta Live</div>
            <span style="cursor:pointer;font-size:.85rem;color:var(--primary-light)" onclick="showPage('route-map')">↗ Buka Peta</span>
          </div>
          <div style="background:linear-gradient(135deg,#d1fae5,#a7f3d0,#6ee7b7);border-radius:10px;height:140px;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:8px;cursor:pointer;position:relative" onclick="showPage('route-map')">
            <div style="font-size:2.5rem">🗺️</div>
            <div style="font-size:.82rem;color:#064e3b;font-weight:700">Klik untuk lihat Peta Rute TSP</div>
            <div style="position:absolute;bottom:10px;left:10px;background:#fff;border-radius:6px;padding:5px 10px;display:flex;align-items:center;gap:6px;font-size:.75rem;font-weight:600;box-shadow:0 2px 8px rgba(0,0,0,.1)">
              <div class="dot-green"></div> ${stats.petugas_aktif ?? PETUGAS.filter(p=>p.status==='aktif').length} Kendaraan Aktif
            </div>
          </div>
        </div>

        <div class="tsp-algo-box">
          <div class="algo-title">🧮 ALGORITMA TSP AKTIF</div>
          <div class="algo-step"><span class="algo-num">1</span> Nearest Neighbor Heuristic</div>
          <div class="algo-step"><span class="algo-num">2</span> 2-Opt Local Search</div>
          <div class="algo-step"><span class="algo-num">✓</span> Efisiensi: <strong style="color:#86efac;margin-left:4px">${parseFloat(efisiensi.avg_eff ?? 16.2).toFixed(1)}% lebih pendek</strong></div>
          <div class="algo-step"><span class="algo-num">✓</span> Hemat: <strong style="color:#86efac;margin-left:4px">${parseFloat(efisiensi.saved ?? 8.2).toFixed(1)} km hari ini</strong></div>
        </div>
      </div>
    </div>
  </div>`;
}

function statusBadge(status) {
  const map = {
    'selesai'  : ['pill-green', '✅ Selesai'],
    'proses'   : ['pill-blue',  '🔄 Proses'],
    'terlambat': ['pill-red',   '⏰ Terlambat'],
    'pending'  : ['pill-gray',  '⏳ Pending'],
    'batal'    : ['pill-gray',  '❌ Batal'],
  };
  const [cls, label] = map[status] || ['pill-gray', status];
  return `<span class="badge-pill ${cls}">${label}</span>`;
}
