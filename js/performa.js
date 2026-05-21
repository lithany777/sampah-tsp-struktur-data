// ===== HALAMAN PERFORMA =====
async function renderPerforma() {
  document.getElementById('section-performa').innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:200px;color:var(--text2)">⏳ Memuat performa...</div>`;

  const resDash = await API.dashboard();
  const resKen = await API.kendalaList();
  
  const stats = (resDash && resDash.success) ? resDash.data.stats : {};
  const efisiensi = (resDash && resDash.success) ? resDash.data.efisiensi : {};
  let ruteList = (resDash && resDash.success) ? resDash.data.rute_terkini : [];
  let kendalaList = (resKen && resKen.success) ? resKen.data : [];

  // Jika API gagal (fallback lokal)
  if (!resDash || !resDash.success) {
    ruteList = (typeof RUTE_HISTORY !== 'undefined') ? RUTE_HISTORY : [];
    stats.rute_selesai = ruteList.filter(r => r.status === 'selesai').length;
    stats.rute_hari_ini = ruteList.length;
    efisiensi.saved = 8.2;
    efisiensi.avg_eff = 16.2;
    kendalaList = (typeof OBSTACLES !== 'undefined') ? OBSTACLES : [];
  }

  // Jika rute masih kosong (meskipun API sukses, tapi belum ada data), 
  // berikan data simulasi agar performa tidak 0% sesuai permintaan.
  if (ruteList.length === 0) {
    ruteList = (typeof RUTE_HISTORY !== 'undefined') ? RUTE_HISTORY : [];
    stats.rute_selesai = ruteList.filter(r => r.status === 'selesai' || r.status === 'terlambat').length;
    stats.rute_hari_ini = ruteList.length || 4;
    efisiensi.saved = 12.5;
    efisiensi.avg_eff = 24.3;
  }

  const selesai = parseInt(stats.rute_selesai || 0) || (ruteList.length ? ruteList.filter(r => r.status === 'selesai').length : 0);
  const total = parseInt(stats.rute_hari_ini || 0) || ruteList.length;
  const pct = total ? Math.round(selesai / total * 100) : 0;
  const today = new Date().toLocaleDateString('id-ID', { weekday:'long', day:'numeric', month:'long' });

  // Status Per Lokasi (Simulasi Realtime)
  if (typeof window.locStatusData === 'undefined') {
    window.locStatusData = [
      { name: 'TPS Pasar Legi', zone: 'Zona A', staff: 'Budi Santoso', pid: 'STF-001', pct: 100, status: 'cleared' },
      { name: 'TPS Dusun Kidul', zone: 'Zona B', staff: 'Dewi Lestari', pid: 'STF-004', pct: 45, status: 'halted' },
      { name: 'TPS Balai Desa', zone: 'Zona C', staff: 'Siti Rahayu', pid: 'STF-002', pct: 60, status: 'active' },
      { name: 'TPS RT 03 Lor', zone: 'Zona D', staff: 'Unassigned', pid: '--', pct: 0, status: 'pending' },
    ];
  }

  document.getElementById('section-performa').innerHTML = `
  <div class="anim-in">
    <div class="page-header">
      <div>
        <h2 class="page-title">Performa & Kendala</h2>
        <p class="page-sub">Laporan harian petugas dan pelacakan masalah di zona aktif.</p>
      </div>
      <div style="display:flex;gap:10px">
        <div class="date-badge">📅 ${today}</div>
        <button class="btn-filter" onclick="renderPerforma()">🔄 Segarkan</button>
      </div>
    </div>

    <div class="perf-grid">
      <!-- COMPLETION -->
      <div class="card">
        <div class="card-title">Tingkat Penyelesaian</div>
        <div class="completion-number">${pct}%</div>
        <div class="completion-note">▲ ${pct >= 90 ? 'Di Atas Target' : (pct === 0 && total === 0 ? 'Belum Ada Rute' : 'Di Bawah Target')}</div>
        <div style="font-size:.82rem;color:var(--text2);margin-top:4px">Di ${total} rute aktif hari ini.</div>
        <div class="big-progress"><div class="big-progress-fill" style="width:${pct}%"></div></div>

        <div style="margin-top:20px">
          <div class="card-title">Riwayat Rute Hari Ini</div>
          <div class="table-wrap" style="margin-top:12px">
            <table>
              <thead><tr><th>KODE</th><th>PETUGAS</th><th>JARAK</th><th>STATUS</th><th>WAKTU</th>${appState.currentUser?.role === 'admin' ? `<th>AKSI</th>` : ''}</tr></thead>
              <tbody>
                ${ruteList.length === 0 ? `<tr><td colspan="${appState.currentUser?.role === 'admin' ? 6 : 5}" style="text-align:center;color:#94a3b8;padding:12px">Belum ada rute</td></tr>` : ruteList.map((r, i) => `
                <tr>
                  <td><strong>${r.kode || r.id}</strong></td>
                  <td>${r.petugas_nama || r.petugas}</td>
                  <td>${r.total_jarak ? r.total_jarak + ' km' : (r.jarak||'-')}</td>
                  <td>${statusBadge(r.status)}</td>
                  <td><span title="Estimasi Waktu TSP">${r.total_waktu ? (typeof formatDuration === 'function' ? formatDuration(r.total_waktu) : r.total_waktu + 'm') : (r.waktu || '-')}</span></td>
                  ${appState.currentUser?.role === 'admin' ? `
                  <td>
                    ${r.status !== 'selesai' ? `<button class="btn-primary" style="padding:4px 8px;font-size:0.75rem;" onclick="markRouteCompleted('${r.id || r.kode}', ${i})">✓ Selesaikan</button>` : '<span style="color:var(--text2);font-size:0.8rem">Selesai</span>'}
                  </td>
                  ` : ''}
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- OBSTACLES -->
      <div>
        <div class="card" style="margin-bottom:16px">
          <div class="card-title">⚠️ Kendala Aktif</div>
          <div class="card-sub" style="margin-bottom:12px">Masalah yang dilaporkan petugas</div>
          <div class="obstacle-list">
            ${kendalaList.length === 0 ? `<div style="text-align:center;color:#94a3b8;padding:12px">Tidak ada kendala aktif.</div>` : kendalaList.map(o => `
            <div class="obstacle-item">
              <div class="obs-top">
                <span class="obs-zone">● ${o.zona || o.zone || 'Lokasi'}</span>
                <span class="obs-time">${o.waktu_lapor || o.time || '-'}</span>
              </div>
              <div class="obs-msg">${o.pesan || o.msg}</div>
              <div class="obs-reporter">
                <div style="display:flex;align-items:center;gap:6px">
                  <div style="width:24px;height:24px;border-radius:50%;background:var(--primary);color:#fff;display:flex;align-items:center;justify-content:center;font-size:.65rem;font-weight:700">
                    ${(o.pelapor||o.reporter||'?').split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase()}
                  </div>
                  <span class="rep-name">${o.pelapor || o.reporter}</span>
                </div>
                ${appState.currentUser?.role === 'admin' ? `<button class="btn-review" onclick="resolveObstacle(${o.id || `'${o.zone}'`})">Selesai</button>` : ''}
              </div>
            </div>`).join('')}
            <button class="btn-primary" style="width:100%;justify-content:center;margin-top:4px" onclick="showAddObstacle()">+ Laporkan Kendala</button>
          </div>
        </div>

        <!-- TSP SUMMARY -->
        <div class="card">
          <div class="card-title">📊 Ringkasan TSP Hari Ini</div>
          <div style="margin-top:12px;display:flex;flex-direction:column;gap:8px">
            <div style="display:flex;justify-content:space-between;padding:8px 12px;background:#f8fafc;border-radius:8px">
              <span style="font-size:.85rem;color:var(--text2)">Rute Dioptimasi</span>
              <strong>${total}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;padding:8px 12px;background:#f8fafc;border-radius:8px">
              <span style="font-size:.85rem;color:var(--text2)">Algoritma Digunakan</span>
              <strong>NN + 2-Opt</strong>
            </div>
            <div style="display:flex;justify-content:space-between;padding:8px 12px;background:#ecfdf5;border-radius:8px">
              <span style="font-size:.85rem;color:var(--text2)">Total Penghematan</span>
              <strong style="color:var(--success)">~${parseFloat(efisiensi.saved || 0).toFixed(1)} km</strong>
            </div>
            <div style="display:flex;justify-content:space-between;padding:8px 12px;background:#eff6ff;border-radius:8px">
              <span style="font-size:.85rem;color:var(--text2)">Efisiensi Rata-rata</span>
              <strong style="color:var(--primary)">+${parseFloat(efisiensi.avg_eff || 0).toFixed(1)}%</strong>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- STATUS PER LOKASI -->
    <div class="card" style="margin-top:0">
      <div class="card-header">
        <div>
          <div class="card-title">Status per Lokasi <span style="font-size:0.75rem;color:var(--primary);margin-left:8px;font-weight:normal">Live Simulasi</span></div>
        </div>
        <div style="display:flex;gap:8px" id="loc-status-header">
          <span class="badge-pill pill-green">Selesai: ${window.locStatusData.filter(l=>l.status==='cleared').length}</span>
          <span class="badge-pill pill-yellow">Pending: ${window.locStatusData.filter(l=>l.status==='pending').length}</span>
        </div>
      </div>
      <div class="loc-status-list" id="loc-status-container">
        ${renderLocStatusHTML()}
      </div>
    </div>
  </div>`;

  // Mulai simulasi realtime
  startSimulation();
}

function renderLocStatusHTML() {
  return window.locStatusData.map(l => `
        <div class="ls-item" style="transition: all 0.3s ease;">
          <div>
            <div class="ls-name">${l.name}</div>
            <div class="ls-zone">${l.zone}</div>
          </div>
          <div>
            <div class="ls-staff">${l.staff}</div>
            <div class="ls-id">ID: ${l.pid}</div>
          </div>
          <div style="width:150px">
            <div class="ls-progress">${l.pct}%</div>
            <div class="progress-mini">
              <div class="pm-fill" style="width:${l.pct}%;background:${l.pct===100?'var(--success)':l.pct>50?'var(--accent)':l.pct>0?'var(--warning)':'#e2e8f0'};transition:width 0.5s ease"></div>
            </div>
          </div>
          <div style="width:90px;text-align:right">${locStatusBadge(l.status)}</div>
        </div>`).join('');
}

function startSimulation() {
  if (window.simInterval) clearInterval(window.simInterval);
  window.simInterval = setInterval(() => {
    const container = document.getElementById('loc-status-container');
    if (!container) {
      clearInterval(window.simInterval);
      return;
    }

    // Randomize logic
    window.locStatusData.forEach(l => {
      if (l.status === 'cleared') {
        if (Math.random() < 0.1) {
          // Sesekali direset jadi pending lagi untuk simulasi
          l.status = 'pending'; l.pct = 0; l.staff = 'Unassigned'; l.pid = '--';
        }
        return;
      }
      
      const r = Math.random();
      if (l.status === 'active') {
        l.pct += Math.floor(Math.random() * 15) + 1;
        if (l.pct >= 100) { l.pct = 100; l.status = 'cleared'; }
        else if (r < 0.1) l.status = 'halted';
      } else if (l.status === 'halted') {
        if (r < 0.4) l.status = 'active';
      } else if (l.status === 'pending') {
        if (r < 0.3) {
          l.status = 'active'; l.pct = 5;
          const names = ['Ahmad Fauzi', 'Siti Rahayu', 'Budi Santoso', 'Joko Widodo', 'Iwan Fals'];
          l.staff = names[Math.floor(Math.random()*names.length)];
          l.pid = 'STF-' + Math.floor(Math.random()*900 + 100);
        }
      }
    });

    container.innerHTML = renderLocStatusHTML();
    document.getElementById('loc-status-header').innerHTML = `
      <span class="badge-pill pill-green">Selesai: ${window.locStatusData.filter(l=>l.status==='cleared').length}</span>
      <span class="badge-pill pill-yellow">Pending: ${window.locStatusData.filter(l=>l.status==='pending').length}</span>
    `;
  }, 2500); // Update tiap 2.5 detik

}

function locStatusBadge(s) {
  const m = {
    'cleared': ['pill-green', '✅ Selesai'],
    'halted': ['pill-red', '⛔ Berhenti'],
    'active': ['pill-blue', '🔄 Aktif'],
    'pending': ['pill-gray', '⏳ Pending'],
  };
  const [cls, label] = m[s] || ['pill-gray', s];
  return `<span class="badge-pill ${cls}" style="white-space:nowrap">${label}</span>`;
}

async function resolveObstacle(id) {
  if (typeof id === 'number') {
    const res = await API.kendalaUpdate(id, { status: 'selesai' });
    if (res && res.success) {
      alert('Kendala diselesaikan!');
      renderPerforma();
    } else {
      alert('Gagal menyelesaikan kendala');
    }
  } else {
    // Mode fallback lokal
    const idx = OBSTACLES.findIndex(o => o.zone === id);
    if(idx > -1) OBSTACLES.splice(idx, 1);
    alert('Kendala ditandai sebagai ditinjau!');
    renderPerforma();
  }
}

async function showAddObstacle() {
  const zone = prompt('Lokasi/Zona kendala:');
  const msg = prompt('Deskripsi kendala:');
  if (zone && msg) {
    if (!IS_OFFLINE_MODE) {
      await API.kendalaCreate({ lokasi_id: null, pesan: msg, status: 'aktif' }); // Sederhana
      renderPerforma();
    } else {
      OBSTACLES.push({
        zone, time: new Date().toLocaleTimeString('id-ID', { hour:'2-digit', minute:'2-digit' }),
        msg, reporter: appState.currentUser?.name || 'Admin',
        pid: appState.currentUser?.id || '-',
      });
      renderPerforma();
    }
  }
}

async function markRouteCompleted(id, index) {
  if (!confirm('Tandai rute ini selesai?')) return;
  
  const isApiId = id && !isNaN(parseInt(id)) && id.toString().indexOf('RT') === -1;
  
  if (!IS_OFFLINE_MODE && isApiId) {
    // API update
    const res = await API.ruteUpdate(parseInt(id), { status: 'selesai', waktu_selesai: new Date().toLocaleTimeString('id-ID', { hour:'2-digit', minute:'2-digit' }) });
    if (res && res.success) {
      renderPerforma();
    } else {
      alert('Gagal menyelesaikan rute via API');
    }
  } else {
    // Fallback lokal / Offline mode
    if (typeof RUTE_HISTORY !== 'undefined') {
      const idx = RUTE_HISTORY.findIndex(r => r.id == id || r.kode == id);
      if (idx !== -1) {
        RUTE_HISTORY[idx].status = 'selesai';
        RUTE_HISTORY[idx].waktu = new Date().toLocaleTimeString('id-ID', { hour:'2-digit', minute:'2-digit' });
      }
    }
    renderPerforma();
  }
}

