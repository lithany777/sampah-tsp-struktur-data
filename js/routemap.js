// ===== HALAMAN PETA RUTE TSP =====
let mapInstance = null;
let routeLayer = null;
let markerLayer = null;
let _algoDetailResult = null; // Simpan result yang sedang ditampilkan di modal detail

async function renderRouteMap() {
  const resRute = await API.ruteList();
  const savedRoutes = (resRute && resRute.success) ? resRute.data : RUTE_HISTORY;
  appState.petugasCache = (await API.petugasList({ status:'aktif' }))?.data || PETUGAS;

  document.getElementById('section-route-map').innerHTML = `
  <div class="anim-in">
    <div class="page-header">
      <div>
        <h2 class="page-title">Peta Rute TSP</h2>
        <p class="page-sub">Visualisasi rute optimal pengangkutan sampah.</p>
      </div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:#fff;padding:8px;border-radius:12px;box-shadow:0 2px 14px rgba(0,0,0,0.04);border:1px solid var(--border)">
        
        <div style="position:relative">
          <select id="sel-rute" style="appearance:none;background:#f8fafc;border:1px solid #cbd5e1;padding:9px 36px 9px 16px;border-radius:8px;font-family:Inter,sans-serif;font-size:.85rem;font-weight:600;color:#334155;cursor:pointer;outline:none;min-width:240px;transition:0.2s" onfocus="this.style.borderColor='#3b82f6';this.style.boxShadow='0 0 0 3px rgba(59,130,246,0.1)'" onblur="this.style.borderColor='#cbd5e1';this.style.boxShadow='none'" onchange="loadSavedRoute(this.value)">
            <option value="">-- Pilih Rute Tersimpan --</option>
            ${savedRoutes.map(r => `<option value="${r.id}">${r.kode||r.id} (${r.petugas_nama||r.petugas})</option>`).join('')}
          </select>
          <div style="position:absolute;right:14px;top:50%;transform:translateY(-50%);pointer-events:none;font-size:.65rem;color:#64748b">▼</div>
        </div>

        ${appState.currentUser?.role === 'admin' ? `
        <button class="btn-secondary" onclick="showManajemenRuteModal()" style="background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;padding:9px 16px;border-radius:8px;font-family:Inter,sans-serif;font-weight:700;font-size:.85rem;cursor:pointer;display:flex;align-items:center;gap:6px;transition:0.2s" onmouseover="this.style.background='#e2e8f0'" onmouseout="this.style.background='#f1f5f9'">
          ⚙️ Kelola Rute
        </button>

        <button class="btn-primary" onclick="showTambahRuteModal()" style="background:linear-gradient(135deg,#059669,#10b981);color:#fff;border:none;padding:10px 18px;border-radius:8px;font-family:Inter,sans-serif;font-weight:700;font-size:.85rem;cursor:pointer;display:flex;align-items:center;gap:6px;box-shadow:0 4px 12px rgba(16,185,129,0.25);transition:0.2s" onmouseover="this.style.transform='translateY(-1px)'" onmouseout="this.style.transform='translateY(0)'">
          ➕ Rute Baru
        </button>
        ` : ''}

      </div>
    </div>

    <div class="map-layout">
      <!-- PANEL KIRI -->
      <div class="map-panel" id="map-panel-container">
        <div style="padding:40px 20px;text-align:center;color:var(--text2)">
          <div style="font-size:3rem;margin-bottom:10px">🗺️</div>
          <div style="font-weight:700;color:var(--text);margin-bottom:4px">Belum Ada Rute Ditampilkan</div>
          <div style="font-size:.85rem">Pilih rute dari dropdown di atas atau buat rute baru untuk melihat visualisasi.</div>
        </div>
      </div>

      <!-- MAP KANAN -->
      <div id="main-map" style="min-height:500px"></div>
    </div>

    <!-- TABEL MATRIKS JARAK -->
    <div id="matrix-container"></div>
  </div>`;

  // Init empty Leaflet map
  setTimeout(() => {
    if (mapInstance) { mapInstance.remove(); mapInstance = null; }
    mapInstance = L.map('main-map', { zoomControl: false }).setView([-7.5510, 110.8280], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors', maxZoom: 19,
    }).addTo(mapInstance);
    L.control.zoom({ position: 'topright' }).addTo(mapInstance);
  }, 100);
}

function renderRoutePanel(result, pName, pVehicle) {
  const panel = document.getElementById('map-panel-container');
  if (!panel) return;
  panel.innerHTML = `
    <div class="map-panel-header">
      <div class="route-badges">
        <span class="route-badge">✅ RUTE OPTIMAL</span>
      </div>
      <div class="staff-name" id="staff-display">${pName || 'Petugas'}</div>
      <div class="staff-vehicle" id="vehicle-display">Kendaraan: ${pVehicle || '-'}</div>
      <div class="route-meta">
        <div class="meta-box">
          <div class="meta-label">TOTAL JARAK</div>
          <div class="meta-value">${result.totalDistance.toFixed(1)}<span class="meta-unit"> km</span></div>
        </div>
        <div class="meta-box">
          <div class="meta-label">EST. WAKTU</div>
          <div class="meta-value">${formatDuration(result.totalMinutes)}</div>
        </div>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap">
        <div style="background:#ecfdf5;color:#16a34a;padding:4px 10px;border-radius:6px;font-size:.75rem;font-weight:700">
          📍 ${result.stopCount} Titik TPS
        </div>
        <div style="background:#eff6ff;color:#1d4ed8;padding:4px 10px;border-radius:6px;font-size:.75rem;font-weight:700">
          ⬇ Hemat ${result.improvement}% (Heuristik)
        </div>
      </div>
      ${result.algorithmLog ? `<button class="btn-detail-algo" onclick="showAlgoDetail(appState.tspResult)">🧮 Detail Perhitungan Algoritma Heuristik</button>` : ''}
    </div>
    <div class="route-seq-title" style="padding-top:14px">URUTAN RUTE</div>
    <div class="route-seq" id="route-seq">
      ${renderRouteSequence(result)}
    </div>`;
}

async function loadSavedRoute(id) {
  if (!id) return renderRouteMap(); // reset
  const res = await API.ruteGet(id);
  if (!res || !res.success) { showToast('Gagal memuat rute dari server!', 'error'); return; }
  
  const rute = res.data;
  const nodes = rute.sequence.map(s => ({
    id: s.lokasi_id, kode: s.lok_kode, nama: s.lok_nama, name: s.lok_nama,
    alamat: s.alamat, address: s.alamat,
    lat: parseFloat(s.latitude), lng: parseFloat(s.longitude),
    volume: parseInt(s.volume), tipe: s.tipe
  }));

  // ── Re-run TSP agar algorithmLog & dist matrix tersedia ──────
  // Depot harus di index 0 agar konsisten dengan buildDistMatrix
  const depotNode    = nodes.find(n => n.tipe === 'depot');
  const tpsNodes     = nodes.filter(n => n.tipe !== 'depot');
  const orderedNodes = depotNode ? [depotNode, ...tpsNodes] : [...nodes];

  const tspRecalc = (orderedNodes.length >= 2) ? solveTSP(orderedNodes, '07:00') : null;

  const result = {
    id: rute.id, kode: rute.kode,
    // Gunakan orderedNodes agar konsisten dengan dist matrix dari tspRecalc
    nodes        : tspRecalc ? tspRecalc.nodes : nodes,
    tour         : tspRecalc ? tspRecalc.tour  : nodes.map((n, i) => i),
    sequence: rute.sequence.map((s, i) => ({
      position: s.urutan, node: nodes[i], distFromPrev: s.jarak_prev,
      isDepot: s.tipe === 'depot', isLast: i === rute.sequence.length - 1,
      estimatedTime: s.estimasi_tiba
    })),
    totalDistance: parseFloat(rute.total_jarak), totalMinutes: parseInt(rute.total_waktu),
    improvement  : parseFloat(rute.efisiensi),
    stopCount    : nodes.filter(n => n.tipe === 'tps').length,
    nnDistance   : parseFloat(rute.jarak_nn),
    dist         : tspRecalc?.dist         ?? null,
    algorithmLog : tspRecalc?.algorithmLog ?? null,
  };
  
  appState.tspResult   = result;
  appState.activeNodes = tspRecalc ? tspRecalc.nodes : nodes;
  
  renderRoutePanel(result, rute.petugas_nama, rute.nomor_plat);
  initLeafletMap(result);
  document.getElementById('matrix-container').innerHTML = '';
}

function renderRouteSequence(result) {
  return result.sequence.map((s, i) => `
  <div class="route-stop">
    <div class="stop-dot ${s.node.tipe === 'depot' ? 'depot' : s.isLast ? 'last' : ''}"></div>
    <div class="stop-info">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div class="stop-name">${s.node.nama||s.node.name}</div>
        <div class="stop-time">${s.estimatedTime}</div>
      </div>
      ${s.node.tipe === 'depot'
        ? '<span class="stop-badge">DEPOT AWAL</span>'
        : `<div class="stop-detail">Volume: ${s.node.volume}L · ${s.distFromPrev} km dari titik sebelumnya</div>`}
      ${s.isLast && s.node.tipe === 'depot' ? '<span class="stop-badge" style="background:#fef3c7;color:#92400e">KEMBALI KE DEPOT</span>' : ''}
    </div>
  </div>`).join('');
}

function renderDistMatrix(result) {
  const nodes = result.nodes;
  const dist = result.dist;
  const limit = Math.min(nodes.length, 6);
  return `
  <div class="card" style="margin-top:16px">
    <div class="card-title">📊 Matriks Jarak (km) — TSP Input</div>
    <div class="card-sub">Jarak Haversine antar titik (menampilkan ${limit} titik pertama)</div>
    <div class="table-wrap" style="margin-top:12px">
      <table>
        <thead><tr>
          <th></th>
          ${nodes.slice(0,limit).map(n=>`<th style="white-space:nowrap">${n.kode||n.id}</th>`).join('')}
        </tr></thead>
        <tbody>
          ${nodes.slice(0,limit).map((row,i) => `
          <tr>
            <td><strong style="color:var(--primary)">${row.kode||row.id}</strong></td>
            ${nodes.slice(0,limit).map((col,j) => `
            <td style="text-align:center;${i===j?'background:#f1f5f9;color:#94a3b8':result.tour.some((t,ti)=>ti<result.tour.length-1&&((result.tour[ti]===i&&result.tour[ti+1]===j)||(result.tour[ti]===j&&result.tour[ti+1]===i)))&&i!==j?'background:#dbeafe;color:#1d4ed8;font-weight:700':''}">
              ${i===j?'—':dist[i][j].toFixed(2)}
            </td>`).join('')}
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
    <div style="margin-top:8px;font-size:.78rem;color:var(--text2)">
      🔵 Sel biru = segmen yang dipilih dalam rute optimal TSP
    </div>
  </div>`;
}

function initLeafletMap(result) {
  const mapEl = document.getElementById('main-map');
  if (!mapEl) return;

  if (mapInstance) { mapInstance.remove(); mapInstance = null; }

  mapInstance = L.map('main-map', { zoomControl: false }).setView([-7.5510, 110.8280], 14);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19,
  }).addTo(mapInstance);

  L.control.zoom({ position: 'topright' }).addTo(mapInstance);

  if (!result) return;

  const nodes = result.nodes;
  const tour = result.tour;

  const latlngs = tour.map(i => [nodes[i].lat, nodes[i].lng]);
  L.polyline(latlngs, {
    color: '#1a3f8f', weight: 4, opacity: .85,
    dashArray: '10, 6',
  }).addTo(mapInstance);

  nodes.forEach((node, idx) => {
    const isDepot = node.tipe === 'depot';
    const routePos = tour.indexOf(idx);
    const icon = L.divIcon({
      html: `<div style="
        width:${isDepot?40:32}px;height:${isDepot?40:32}px;
        background:${isDepot?'#0d1b4b':'#2b5edd'};
        border:3px solid #fff;border-radius:50%;
        display:flex;align-items:center;justify-content:center;
        color:#fff;font-size:${isDepot?'.85rem':'.75rem'};font-weight:800;
        box-shadow:0 3px 10px rgba(0,0,0,.3)
      ">${isDepot ? '🏠' : routePos}</div>`,
      iconSize: [isDepot?40:32, isDepot?40:32],
      iconAnchor: [isDepot?20:16, isDepot?20:16],
      className: '',
    });

    const marker = L.marker([node.lat, node.lng], { icon }).addTo(mapInstance);
    marker.bindPopup(`
      <div style="font-family:Inter,sans-serif;min-width:160px">
        <div style="font-weight:800;font-size:.95rem;margin-bottom:4px">${node.nama||node.name}</div>
        <div style="color:#64748b;font-size:.8rem">${node.alamat||node.address||''}</div>
        ${!isDepot ? `<div style="margin-top:6px;padding:4px 8px;background:#eff6ff;border-radius:6px;font-size:.8rem;color:#1d4ed8;font-weight:600">Volume: ${node.volume} L</div>` : ''}
        ${!isDepot ? `<div style="margin-top:4px;font-size:.78rem;color:#16a34a">Urutan ke-${routePos} dalam rute TSP</div>` : ''}
      </div>
    `, { maxWidth: 220 });
  });

  for (let i = 0; i < tour.length - 1; i++) {
    const a = nodes[tour[i]], b = nodes[tour[i+1]];
    const midLat = (a.lat + b.lat) / 2;
    const midLng = (a.lng + b.lng) / 2;
    L.circleMarker([midLat, midLng], {
      radius: 4, color: '#2b5edd', fillColor: '#60a5fa',
      fillOpacity: 1, weight: 2,
    }).addTo(mapInstance);
  }
}

async function reOptimize() {
  await renderRouteMap();
}

async function dispatchRoute() {
  const pidSel  = document.getElementById('sel-petugas')?.value;
  const tsp     = appState.tspResult;
  if (!tsp) return alert('Belum ada hasil optimasi TSP!');

  const all   = appState.petugasCache || PETUGAS;
  const p     = all.find(x => (x.id||x.kode) == pidSel);
  const pName = p?.nama || p?.name || 'Petugas';

  const sequence = tsp.sequence
    .filter(s => s.node.id || s.node.db_id)
    .map(s => ({
      lokasi_id    : s.node.id || s.node.db_id,
      urutan       : s.position,
      jarak_prev   : s.distFromPrev,
      estimasi_tiba: s.estimatedTime,
    }));
    
  const payload = {
    petugas_id  : parseInt(pidSel) || null,
    total_jarak : tsp.totalDistance,
    total_waktu : tsp.totalMinutes,
    jarak_nn    : tsp.nnDistance,
    efisiensi   : tsp.improvement,
    algoritma   : 'Heuristik',
    sequence,
  };

  const res = await API.ruteCreate(payload);
  if (res && res.success) {
    alert(`✅ Rute ${res.data.kode} berhasil dikirim ke ${pName}!`);
  } else {
    RUTE_HISTORY.unshift({ id:'RT-LOCAL', petugas: pName, status:'proses', waktu:'--', jarak: tsp.totalDistance.toFixed(1)+' km', tsp:true });
    alert(`✅ Rute berhasil dibuat (mode offline) untuk ${pName}!`);
  }
  showPage('performa');
}

async function hapusSavedRoute(id) {
  if (!confirm('Yakin ingin menghapus rute ini?')) return;
  const res = await API.ruteDelete(id);
  if (res && res.success) {
    showToast('Rute berhasil dihapus', 'success');
    renderRouteMap(); // reload UI
  } else {
    showToast(res?.message || 'Gagal menghapus rute', 'error');
  }
}

async function editSavedRoute(id) {
  const res = await API.ruteGet(id);
  if (!res || !res.success) return showToast('Gagal memuat rute untuk diedit', 'error');
  
  const rute = res.data;
  await showTambahRuteModal();
  
  const modal = document.getElementById('modal-rute-baru');
  modal.dataset.editId = rute.id;
  modal.dataset.kode = rute.kode;
  document.querySelector('.modal-title').innerHTML = `✏️ Edit Rute: ${rute.kode}`;
  const btnSave = document.getElementById('btn-save-rute');
  btnSave.innerHTML = '💾 Update Rute';

  if (rute.petugas_id) {
    const nrPet = document.getElementById('nr-petugas');
    if(nrPet) nrPet.value = rute.petugas_id;
  }
  
  document.querySelectorAll('.tps-cb').forEach(cb => cb.checked = false);
  rute.sequence.forEach(s => {
    if (s.tipe !== 'depot') {
      const cb = document.querySelector(`.tps-cb[data-id="${s.lokasi_id}"]`) || document.querySelector(`.tps-cb[value="${s.lokasi_id}"]`);
      if (cb) cb.checked = true;
    }
  });
}

// ── MANAJEMEN RUTE (POPUP KELOLA) ────────────────────────────
async function showManajemenRuteModal() {
  const resRute = await API.ruteList();
  const savedRoutes = (resRute && resRute.success) ? resRute.data : RUTE_HISTORY;

  const old = document.getElementById('modal-manage-rute');
  if (old) old.remove();

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.id = 'modal-manage-rute';
  modal.innerHTML = `
  <div class="modal-box" style="max-width:650px;width:90%">
    <div class="modal-title">⚙️ Manajemen Rute Tersimpan</div>
    <div class="table-wrap" style="max-height:400px;overflow-y:auto;margin-top:16px;border-radius:8px;border:1px solid #e2e8f0">
      <table style="width:100%;border-collapse:collapse;text-align:left">
        <thead>
          <tr style="background:#f8fafc;border-bottom:2px solid #e2e8f0">
            <th style="padding:12px;font-size:.85rem;color:#64748b">KODE RUTE</th>
            <th style="padding:12px;font-size:.85rem;color:#64748b">PETUGAS</th>
            <th style="padding:12px;font-size:.85rem;color:#64748b">TANGGAL</th>
            <th style="padding:12px;font-size:.85rem;color:#64748b;text-align:center">AKSI</th>
          </tr>
        </thead>
        <tbody>
          ${savedRoutes.length === 0 ? `<tr><td colspan="4" style="text-align:center;padding:20px;color:#94a3b8">Belum ada rute tersimpan</td></tr>` : 
            savedRoutes.map(r => `
            <tr style="border-bottom:1px solid #f1f5f9">
              <td style="padding:12px;font-weight:600;color:var(--primary)">${r.kode || r.id}</td>
              <td style="padding:12px;font-size:.9rem">${r.petugas_nama || r.petugas || '-'}</td>
              <td style="padding:12px;font-size:.9rem">${r.tanggal || r.waktu || '-'}</td>
              <td style="padding:12px;text-align:center;white-space:nowrap">
                <button class="btn-edit" onclick="document.getElementById('modal-manage-rute').remove();editSavedRoute(${r.id})" style="padding:6px 12px;font-size:.75rem;margin-right:6px;border-radius:6px">✏️ Edit</button>
                <button class="btn-danger" onclick="document.getElementById('modal-manage-rute').remove();hapusSavedRoute(${r.id})" style="padding:6px 12px;font-size:.75rem;border-radius:6px">🗑 Hapus</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
    <div class="modal-actions" style="margin-top:20px">
      <button class="btn-cancel" onclick="document.getElementById('modal-manage-rute').remove()">Tutup</button>
    </div>
  </div>`;
  document.body.appendChild(modal);
}

// ── MODAL TAMBAH RUTE BARU ───────────────────────────────────
async function showTambahRuteModal() {
  const resLok = await API.lokasiList();
  const allLokasi = (resLok && resLok.success)
    ? resLok.data.map(l => ({ ...l, name: l.nama, lat: parseFloat(l.latitude), lng: parseFloat(l.longitude) }))
    : LOKASI;

  const tpsList = allLokasi.filter(l => l.tipe === 'tps');
  const depot   = allLokasi.find(l => l.tipe === 'depot') || LOKASI[0];
  
  // Ambil daftar petugas terbaru dari API
  const resPetugas = await API.petugasList({ status: 'aktif' });
  const petugasList = (resPetugas && resPetugas.success) ? resPetugas.data : (appState.petugasCache || PETUGAS.filter(p=>p.status==='aktif'));
  appState.petugasCache = petugasList;

  // Hapus modal lama jika ada
  const old = document.getElementById('modal-rute-baru');
  if (old) old.remove();

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.id = 'modal-rute-baru';
  modal.innerHTML = `
  <div class="modal-box" style="width:580px;max-height:88vh;overflow-y:auto">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
      <div class="modal-title" style="margin-bottom:0">➕ Buat Rute Baru</div>
      <button onclick="document.getElementById('modal-rute-baru').remove()" style="background:#f1f5f9;border:none;border-radius:8px;padding:6px 12px;cursor:pointer;font-size:1rem">✕</button>
    </div>

    <div class="form-row" style="margin-bottom:16px">
      <div class="f-group" style="margin-bottom:0">
        <label>PILIH PETUGAS</label>
        <select id="nr-petugas" style="padding:10px;border-radius:8px;border:1px solid var(--border);font-family:Inter,sans-serif">
          ${petugasList.map(p => `<option value="${p.id||p.kode}">${p.nama||p.name} — ${p.nomor_plat||p.vehicle||'-'}</option>`).join('')}
        </select>
      </div>
      <div class="f-group" style="margin-bottom:0">
        <label>JAM MULAI</label>
        <input id="nr-jam" type="time" value="07:00" style="width:100%;padding:10px 12px;border:1.5px solid var(--border);border-radius:9px;font-family:Inter,sans-serif;font-size:.88rem"/>
      </div>
    </div>

    <div style="background:linear-gradient(135deg,#0d1b4b,#1a3f8f);color:#fff;border-radius:10px;padding:10px 14px;margin-bottom:16px;display:flex;align-items:center;gap:10px">
      <div style="font-size:1.4rem">🏠</div>
      <div>
        <div style="font-weight:700;font-size:.9rem">${depot.nama||depot.name||'Depot Pusat'}</div>
        <div style="font-size:.75rem;color:#93c5fd">Titik awal & akhir rute (wajib)</div>
      </div>
    </div>

    <div style="margin-bottom:8px;display:flex;justify-content:space-between;align-items:center">
      <label style="font-size:.78rem;font-weight:700;color:var(--text2);letter-spacing:.5px">PILIH LOKASI TPS</label>
      <div style="display:flex;gap:8px">
        <button onclick="selectAllTPS(true)"  style="background:#eff6ff;color:var(--primary);border:none;border-radius:6px;padding:4px 10px;font-size:.75rem;font-weight:600;cursor:pointer">Pilih Semua</button>
        <button onclick="selectAllTPS(false)" style="background:#f1f5f9;color:var(--text2);border:none;border-radius:6px;padding:4px 10px;font-size:.75rem;font-weight:600;cursor:pointer">Hapus Semua</button>
      </div>
    </div>

    <div id="tps-checklist" style="display:flex;flex-direction:column;gap:6px;max-height:260px;overflow-y:auto;padding:4px 2px">
      ${tpsList.map(l => `
      <label style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:#f8fafc;border-radius:10px;cursor:pointer;border:1.5px solid transparent;transition:.15s"
             onmouseover="this.style.borderColor='var(--accent)'" onmouseout="this.style.borderColor='transparent'">
        <input type="checkbox" class="tps-cb"
               value="${l.id || l.kode}"
               data-id="${l.id || ''}"
               data-kode="${l.kode || ''}"
               data-lat="${l.latitude||l.lat}"
               data-lng="${l.longitude||l.lng}"
               data-name="${(l.nama||l.name||'').replace(/"/g,'')}"
               data-vol="${l.volume}"
               data-tipe="tps"
               ${l.status === 'aktif' ? 'checked' : ''}
               style="width:16px;height:16px;accent-color:var(--primary);cursor:pointer"/>
        <div style="flex:1">
          <div style="font-weight:700;font-size:.88rem">${l.nama||l.name}
            ${l.status!=='aktif'?'<span style="background:#fef3c7;color:#92400e;padding:1px 6px;border-radius:4px;font-size:.7rem;margin-left:4px">Maintenance</span>':''}
          </div>
          <div style="font-size:.75rem;color:var(--text2)">${l.alamat||l.address||''} · Volume: ${l.volume}L</div>
        </div>
        <div style="font-size:.72rem;color:var(--primary);font-weight:700;background:#eff6ff;padding:3px 8px;border-radius:6px">${l.kode||l.id}</div>
      </label>`).join('')}
    </div>

    <div id="nr-preview" style="margin-top:16px;display:none">
      <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:12px 14px">
        <div style="font-size:.78rem;font-weight:700;color:#16a34a;margin-bottom:8px">✅ HASIL OPTIMASI TSP</div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px" id="nr-preview-stats"></div>
        <div style="margin-top:10px;font-size:.78rem;color:var(--text2);line-height:1.6" id="nr-preview-seq"></div>
      </div>
    </div>

    <div class="modal-actions" style="margin-top:20px">
      <button class="btn-cancel" onclick="document.getElementById('modal-rute-baru').remove()">Batal</button>
      <button class="btn-primary" style="background:linear-gradient(135deg,#0891b2,#06b6d4)" onclick="previewRuteBaru()">🧮 Hitung TSP</button>
      <button class="btn-primary" id="btn-save-rute" onclick="saveRuteBaru()" disabled style="opacity:.5;cursor:not-allowed">💾 Simpan & Kirim</button>
    </div>
  </div>`;

  document.body.appendChild(modal);
  // Simpan referensi data ke modal object
  modal._allLokasi = allLokasi;
  modal._depot     = depot;
}

function selectAllTPS(check) {
  document.querySelectorAll('.tps-cb').forEach(cb => cb.checked = check);
}

function previewRuteBaru() {
  const modal    = document.getElementById('modal-rute-baru');
  const depot    = modal._depot;
  const jamMulai = document.getElementById('nr-jam').value || '07:00';
  const checked  = [...document.querySelectorAll('.tps-cb:checked')];

  if (checked.length === 0) { alert('Pilih minimal 1 lokasi TPS!'); return; }

  // Depot node
  const depotNode = {
    ...depot,
    id   : depot.id || depot.kode || 'DEPOT',
    kode : depot.kode || 'DEPOT',
    name : depot.nama || depot.name || 'Depot Pusat',
    nama : depot.nama || depot.name || 'Depot Pusat',
    lat  : parseFloat(depot.latitude || depot.lat),
    lng  : parseFloat(depot.longitude || depot.lng),
    tipe : 'depot',
  };

  const nodes = [
    depotNode,
    ...checked.map(cb => ({
      id    : cb.dataset.id || cb.value,
      kode  : cb.dataset.kode || cb.value,
      name  : cb.dataset.name,
      nama  : cb.dataset.name,
      lat   : parseFloat(cb.dataset.lat),
      lng   : parseFloat(cb.dataset.lng),
      volume: parseInt(cb.dataset.vol) || 0,
      tipe  : 'tps',
    })),
  ];

  const result = solveTSP(nodes, jamMulai);
  if (!result) { alert('Gagal menghitung TSP!'); return; }

  modal._tspResult = result;
  modal._nodes     = nodes;
  modal._jamMulai  = jamMulai;

  // Tampilkan preview stats
  document.getElementById('nr-preview').style.display = 'block';
  document.getElementById('nr-preview-stats').innerHTML = `
    <div style="background:#fff;border-radius:8px;padding:10px;text-align:center">
      <div style="font-size:.7rem;color:var(--text2);font-weight:600;margin-bottom:4px">TOTAL JARAK</div>
      <div style="font-size:1.3rem;font-weight:900;color:var(--primary)">${result.totalDistance.toFixed(2)} km</div>
    </div>
    <div style="background:#fff;border-radius:8px;padding:10px;text-align:center">
      <div style="font-size:.7rem;color:var(--text2);font-weight:600;margin-bottom:4px">EST. WAKTU</div>
      <div style="font-size:1.3rem;font-weight:900;color:var(--primary)">${formatDuration(result.totalMinutes)}</div>
    </div>
    <div style="background:#fff;border-radius:8px;padding:10px;text-align:center">
      <div style="font-size:.7rem;color:var(--text2);font-weight:600;margin-bottom:4px">EFISIENSI 2-OPT</div>
      <div style="font-size:1.3rem;font-weight:900;color:#16a34a">+${result.improvement}%</div>
    </div>`;

  document.getElementById('nr-preview-seq').innerHTML =
    '<strong style="color:var(--text)">Urutan TSP: </strong>' +
    result.sequence.map((s, i) => {
      const n = s.node;
      const nm = n.nama || n.name;
      if (i === 0 || (s.isLast && n.tipe === 'depot'))
        return `<span style="color:var(--primary);font-weight:700">${nm}</span>`;
      return `<span>${nm}<small style="color:#94a3b8"> (${s.estimatedTime})</small></span>`;
    }).join(' <span style="color:#94a3b8">→</span> ');

  // Tambah tombol detail algoritma di preview
  const previewDiv = document.getElementById('nr-preview');
  let btnAlgo = previewDiv.querySelector('.btn-detail-algo-preview');
  if (!btnAlgo) {
    btnAlgo = document.createElement('button');
    btnAlgo.className = 'btn-detail-algo btn-detail-algo-preview';
    btnAlgo.style.marginTop = '12px';
    previewDiv.appendChild(btnAlgo);
  }
  btnAlgo.innerHTML = '🧮 Lihat Detail Perhitungan Algoritma';
  btnAlgo.onclick = () => showAlgoDetail(result);

  // Enable tombol simpan
  const btnSave = document.getElementById('btn-save-rute');
  btnSave.disabled = false;
  btnSave.style.opacity = '1';
  btnSave.style.cursor  = 'pointer';

  // Simpan sementara di modal (belum update peta utama, tunggu user simpan)
  // Peta utama hanya diperbarui setelah rute benar-benar disimpan
}

// ── Helper: refresh tampilan peta & panel rute ─────────────────
function refreshMapDisplay(result, nodes, pName, pVehicle) {
  appState.tspResult   = result;
  appState.activeNodes = nodes;

  // Render ulang panel kiri sepenuhnya (menghapus state kosong)
  renderRoutePanel(result, pName, pVehicle);

  // Refresh peta Leaflet
  initLeafletMap(result);
}

// ── Toast Notifikasi ───────────────────────────────────────────
function showToast(msg, type = 'success') {
  const existing = document.getElementById('app-toast');
  if (existing) existing.remove();

  const colors = {
    success : { bg: 'linear-gradient(135deg,#059669,#10b981)', icon: '✅' },
    error   : { bg: 'linear-gradient(135deg,#dc2626,#ef4444)',  icon: '❌' },
    info    : { bg: 'linear-gradient(135deg,#0891b2,#06b6d4)',  icon: 'ℹ️' },
  };
  const c = colors[type] || colors.success;

  const toast = document.createElement('div');
  toast.id = 'app-toast';
  toast.style.cssText = `
    position:fixed;bottom:28px;right:28px;z-index:9999;
    background:${c.bg};
    color:#fff;padding:14px 20px;border-radius:14px;
    font-family:Inter,sans-serif;font-size:.9rem;font-weight:600;
    box-shadow:0 8px 30px rgba(0,0,0,.25);
    display:flex;align-items:center;gap:10px;
    transform:translateY(80px);opacity:0;
    transition:transform .35s cubic-bezier(.34,1.56,.64,1), opacity .3s ease;
    max-width:360px;
  `;
  toast.innerHTML = `<span style="font-size:1.2rem">${c.icon}</span><span>${msg}</span>`;
  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    toast.style.transform = 'translateY(0)';
    toast.style.opacity   = '1';
  });
  setTimeout(() => {
    toast.style.transform = 'translateY(80px)';
    toast.style.opacity   = '0';
    setTimeout(() => toast.remove(), 350);
  }, 3800);
}

async function saveRuteBaru() {
  const modal  = document.getElementById('modal-rute-baru');
  const tsp    = modal._tspResult;
  const nodes  = modal._nodes;
  if (!tsp) { showToast('Hitung TSP terlebih dahulu!', 'error'); return; }

  const pidSel = document.getElementById('nr-petugas').value;
  const all    = appState.petugasCache || PETUGAS;
  const p      = all.find(x => (x.id||x.kode) == pidSel);
  const pName  = p?.nama || p?.name || 'Petugas';

  // Disable tombol simpan sementara
  const btnSave = document.getElementById('btn-save-rute');
  if (btnSave) { btnSave.disabled = true; btnSave.textContent = '⏳ Menyimpan...'; }

  const sequence = tsp.sequence.map(s => ({
    lokasi_id    : s.node.id || s.node.db_id || s.node.kode,
    urutan       : s.position,
    jarak_prev   : s.distFromPrev,
    estimasi_tiba: s.estimatedTime,
  }));

  const payload = {
    petugas_id  : parseInt(pidSel) || null,
    total_jarak : tsp.totalDistance,
    total_waktu : tsp.totalMinutes,
    jarak_nn    : tsp.nnDistance,
    efisiensi   : tsp.improvement,
    algoritma   : 'Heuristik',
    sequence,
  };

  const editId = modal.dataset.editId;
  const res = editId 
    ? await API.ruteUpdate(editId, payload) 
    : await API.ruteCreate(payload);
    
  let ruteKode;
  let dbId;
  if (res && res.success) {
    ruteKode = editId ? modal.dataset.kode : res.data.kode;
    dbId = editId ? parseInt(editId) : res.data.id;
  } else {
    ruteKode = editId ? modal.dataset.kode : ('RT-' + String(RUTE_HISTORY.length + 1).padStart(3,'0'));
    if (!editId) RUTE_HISTORY.unshift({ id: ruteKode, petugas: pName, status:'proses', waktu:'--', jarak: tsp.totalDistance.toFixed(1)+' km', tsp:true });
  }

  // Tambah ID ke result agar panel bisa memunculkan tombol edit/hapus
  tsp.id = dbId;
  tsp.kode = ruteKode;

  // Tutup modal
  modal.remove();

  // Tambahkan rute ke dropdown agar langsung bisa dipilih (jika buat baru)
  const selRute = document.getElementById('sel-rute');
  if (selRute) {
    let opt = selRute.querySelector(`option[value="${dbId}"]`);
    if (!opt) {
      opt = document.createElement('option');
      selRute.appendChild(opt);
    }
    opt.value = dbId || ruteKode;
    opt.selected = true;
    opt.textContent = `${ruteKode} (${pName})`;
  }

  // ✅ Perbarui tampilan peta & panel rute dengan rute baru
  refreshMapDisplay(tsp, nodes, pName, p?.nomor_plat || p?.vehicle || '-');

  // Tampilkan toast sukses
  showToast(`Rute ${ruteKode} berhasil disimpan dan dikirim ke ${pName}!`, 'success');
}

// ============================================================
// MODAL DETAIL PERHITUNGAN ALGORITMA HEURISTIK
// ============================================================

function showAlgoDetail(result) {
  if (!result || !result.algorithmLog) {
    showToast('Data perhitungan tidak tersedia untuk rute ini.', 'info');
    return;
  }
  const log = result.algorithmLog;

  const old = document.getElementById('modal-algo-detail');
  if (old) old.remove();

  const overlay = document.createElement('div');
  overlay.className = 'algo-modal-overlay';
  overlay.id = 'modal-algo-detail';
  overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };

  overlay.innerHTML = `
  <div class="algo-modal-box">
    <!-- HEADER -->
    <div class="algo-modal-header">
      <div>
        <div class="algo-modal-title">🧮 Detail Perhitungan Algoritma Heuristik</div>
        <div class="algo-modal-subtitle">Nearest Neighbor (NN) + 2-Opt Improvement · ${log.totalNodes} titik lokasi</div>
      </div>
      <button class="algo-modal-close" onclick="document.getElementById('modal-algo-detail').remove()">✕</button>
    </div>

    <!-- TABS -->
    <div class="algo-tabs">
      <button class="algo-tab active" id="atab-ringkasan" onclick="switchAlgoTab('ringkasan')">📊 Ringkasan</button>
      <button class="algo-tab" id="atab-nn" onclick="switchAlgoTab('nn')">🔵 Fase 1: Nearest Neighbor <span class="algo-tab-badge">${log.nnPhase.steps.length} langkah</span></button>
      <button class="algo-tab" id="atab-2opt" onclick="switchAlgoTab('2opt')">⚡ Fase 2: 2-Opt <span class="algo-tab-badge">${log.twoOptPhase.swapCount} swap</span></button>
      <button class="algo-tab" id="atab-matrix" onclick="switchAlgoTab('matrix')">📐 Matriks Jarak</button>
    </div>

    <!-- TAB CONTENT -->
    <div class="algo-tab-content" id="algo-tab-body">
      ${renderAlgoTabRingkasan(log, result)}
    </div>
  </div>`;

  // Simpan referensi agar switchAlgoTab bisa mengaksesnya
  _algoDetailResult = result;
  document.body.appendChild(overlay);
}

function switchAlgoTab(tab) {
  document.querySelectorAll('.algo-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('atab-' + tab).classList.add('active');
  const body   = document.getElementById('algo-tab-body');
  const result = _algoDetailResult;
  const log    = result?.algorithmLog;
  if (!log) return;
  if (tab === 'ringkasan') body.innerHTML = renderAlgoTabRingkasan(log, result);
  if (tab === 'nn')        body.innerHTML = renderAlgoTabNN(log);
  if (tab === '2opt')      body.innerHTML = renderAlgoTab2Opt(log);
  if (tab === 'matrix')    body.innerHTML = renderAlgoTabMatrix(log, result);
}

// ── Tab 1: Ringkasan ─────────────────────────────────────────
function renderAlgoTabRingkasan(log, result) {
  const nn  = log.nnPhase;
  const opt = log.twoOptPhase;
  return `
  <div class="algo-summary-grid">
    <div class="algo-sum-card">
      <div class="algo-sum-label">TOTAL TITIK</div>
      <div class="algo-sum-val">${log.totalNodes}</div>
      <div class="algo-sum-unit">lokasi (depot + TPS)</div>
    </div>
    <div class="algo-sum-card">
      <div class="algo-sum-label">JARAK NN AWAL</div>
      <div class="algo-sum-val">${nn.totalDistance.toFixed(2)}</div>
      <div class="algo-sum-unit">km (sebelum optimasi)</div>
    </div>
    <div class="algo-sum-card green">
      <div class="algo-sum-label">JARAK SETELAH 2-OPT</div>
      <div class="algo-sum-val">${opt.totalDistance.toFixed(2)}</div>
      <div class="algo-sum-unit">km (setelah optimasi)</div>
    </div>
    <div class="algo-sum-card orange">
      <div class="algo-sum-label">PENGHEMATAN</div>
      <div class="algo-sum-val">+${opt.improvement}%</div>
      <div class="algo-sum-unit">(hemat ${opt.savedKm.toFixed(3)} km)</div>
    </div>
  </div>

  <!-- Alur Algoritma -->
  <div class="algo-section-title">⚙️ ALUR KERJA ALGORITMA</div>
  <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:20px">
    <div style="display:flex;align-items:flex-start;gap:14px;padding:14px 18px;background:#f8fafc;border-radius:12px;border-left:4px solid var(--primary)">
      <div style="font-size:1.5rem">1️⃣</div>
      <div>
        <div style="font-weight:800;color:var(--primary);margin-bottom:3px">Bangun Matriks Jarak (Haversine)</div>
        <div style="font-size:.82rem;color:var(--text2)">Hitung jarak antar semua pasang titik menggunakan formula Haversine. Menghasilkan matriks ${log.totalNodes}×${log.totalNodes} = <strong>${log.totalNodes * log.totalNodes} nilai jarak</strong>.</div>
      </div>
    </div>
    <div style="display:flex;align-items:flex-start;gap:14px;padding:14px 18px;background:#eff6ff;border-radius:12px;border-left:4px solid #3b82f6">
      <div style="font-size:1.5rem">2️⃣</div>
      <div>
        <div style="font-weight:800;color:#1d4ed8;margin-bottom:3px">Nearest Neighbor Heuristic</div>
        <div style="font-size:.82rem;color:var(--text2)">Mulai dari depot <strong>${log.startNode}</strong>, setiap langkah pilih titik terdekat yang belum dikunjungi. Total <strong>${nn.steps.length} langkah</strong>, menghasilkan rute awal <strong>${nn.totalDistance.toFixed(3)} km</strong>.</div>
        <div style="margin-top:8px;font-size:.8rem;color:#1d4ed8;font-weight:600">Rute NN: ${nn.tourOrder.join(' → ')}</div>
      </div>
    </div>
    <div style="display:flex;align-items:flex-start;gap:14px;padding:14px 18px;background:#f0fdf4;border-radius:12px;border-left:4px solid #10b981">
      <div style="font-size:1.5rem">3️⃣</div>
      <div>
        <div style="font-weight:800;color:#16a34a;margin-bottom:3px">2-Opt Improvement</div>
        <div style="font-size:.82rem;color:var(--text2)">Coba semua pasangan segmen, balik urutan jika hasilnya lebih pendek. Berjalan <strong>${opt.iterations} iterasi</strong>, menemukan <strong>${opt.swapCount} swap menguntungkan</strong>, menghemat <strong>${opt.savedKm.toFixed(3)} km (${opt.improvement}%)</strong>.</div>
        ${opt.swapCount > 0 ? `<div style="margin-top:8px;font-size:.8rem;color:#16a34a;font-weight:600">Rute Final: ${opt.tourOrder.join(' → ')}</div>` : '<div style="margin-top:6px;font-size:.8rem;color:#16a34a">Rute NN sudah optimal, tidak ada swap yang menguntungkan.</div>'}
      </div>
    </div>
  </div>

  <!-- Perbandingan -->
  <div class="algo-section-title">📊 PERBANDINGAN SEBELUM & SESUDAH</div>
  <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:center">
    <div style="background:#fff7ed;border:1.5px solid #fed7aa;border-radius:12px;padding:14px">
      <div style="font-size:.72rem;font-weight:700;color:#c2410c;margin-bottom:6px">RUTE AWAL (Nearest Neighbor)</div>
      <div style="font-size:1.4rem;font-weight:900;color:#c2410c;margin-bottom:6px">${nn.totalDistance.toFixed(3)} km</div>
      <div style="font-size:.78rem;color:#92400e">${nn.tourOrder.join(' → ')}</div>
    </div>
    <div style="text-align:center">
      <div style="font-size:1.8rem">⚡</div>
      <div style="font-size:.72rem;color:var(--text2);font-weight:600">2-OPT</div>
    </div>
    <div style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:12px;padding:14px">
      <div style="font-size:.72rem;font-weight:700;color:#16a34a;margin-bottom:6px">RUTE OPTIMAL (Setelah 2-Opt)</div>
      <div style="font-size:1.4rem;font-weight:900;color:#16a34a;margin-bottom:6px">${opt.totalDistance.toFixed(3)} km</div>
      <div style="font-size:.78rem;color:#166534">${opt.tourOrder.join(' → ')}</div>
    </div>
  </div>`;
}

// ── Tab 2: Nearest Neighbor Steps ────────────────────────────
function renderAlgoTabNN(log) {
  const nn = log.nnPhase;
  return `
  <div class="phase-header nn">
    <div class="phase-icon">🔵</div>
    <div>
      <div class="phase-title">Fase 1: Nearest Neighbor Heuristic</div>
      <div class="phase-desc">Setiap langkah: dari titik saat ini, pilih tetangga terdekat yang belum dikunjungi.</div>
    </div>
    <span class="phase-badge nn">${nn.steps.length} langkah · ${nn.totalDistance.toFixed(3)} km</span>
  </div>

  <div class="algo-section-title">📋 TABEL ITERASI NEAREST NEIGHBOR</div>
  <div style="overflow-x:auto;border-radius:10px;border:1px solid var(--border)">
  <table class="nn-step-table">
    <thead>
      <tr>
        <th style="text-align:center">LANGKAH</th>
        <th>DARI</th>
        <th></th>
        <th>KE (DIPILIH)</th>
        <th style="text-align:center">JARAK (km)</th>
        <th>KANDIDAT LAIN</th>
        <th>STATUS</th>
      </tr>
    </thead>
    <tbody>
      ${nn.steps.map(s => `
      <tr>
        <td style="text-align:center"><div class="step-num">${s.step}</div></td>
        <td style="font-weight:700;color:var(--primary)">${s.fromName}</td>
        <td class="step-arrow">→</td>
        <td style="font-weight:700;color:${s.isReturn ? '#92400e' : '#16a34a'}">${s.toName}</td>
        <td style="text-align:center">
          <span class="${s.isReturn ? 'step-return' : 'step-dist-pill'}">${s.distance} km</span>
        </td>
        <td>
          <div class="cand-list">
            ${(s.candidates || []).slice(0,5).map((c,ci) => `
              <span class="cand-pill ${c.chosen ? 'best' : 'other'}">
                ${c.chosen ? '✓ ' : ''}${c.name} (${c.dist})
              </span>`).join('')}
            ${s.isReturn ? '<span class="cand-pill other">Kembali ke depot</span>' : ''}
          </div>
        </td>
        <td style="font-size:.78rem;color:${s.isReturn ? '#92400e' : '#16a34a'};font-weight:600">
          ${s.isReturn ? '🏠 Kembali' : '✅ Dikunjungi'}
        </td>
      </tr>`).join('')}
    </tbody>
  </table>
  </div>

  <div class="algo-divider"></div>
  <div class="algo-section-title">🗺️ RUTE HASIL NEAREST NEIGHBOR</div>
  <div style="background:#eff6ff;border-radius:10px;padding:14px">
    <div class="tour-flow">
      ${nn.tourOrder.map((n,i) => `
        <span class="tour-node ${i===0||i===nn.tourOrder.length-1?'depot':''} ${i>0&&i<nn.tourOrder.length-1?'highlight':''}">${
          i===0?'🏠 ':i===nn.tourOrder.length-1?'🏠 ':'📍 '}${n}</span>
        ${i < nn.tourOrder.length-1 ? '<span class="tour-arrow">→</span>' : ''}
      `).join('')}
    </div>
    <div style="margin-top:10px;font-size:.82rem;color:var(--text2)">Total: <strong style="color:var(--primary)">${nn.totalDistance.toFixed(3)} km</strong></div>
  </div>`;
}

// ── Tab 3: 2-Opt Swap Log ────────────────────────────────────
function renderAlgoTab2Opt(log) {
  const opt = log.twoOptPhase;
  if (opt.swapCount === 0) {
    return `
    <div class="phase-header opt">
      <div class="phase-icon">⚡</div>
      <div>
        <div class="phase-title">Fase 2: 2-Opt Improvement</div>
        <div class="phase-desc">Mencoba membalik segmen untuk mendapat rute lebih pendek.</div>
      </div>
      <span class="phase-badge opt">${opt.iterations} iterasi</span>
    </div>
    <div class="no-swap-msg">
      <div class="no-swap-icon">✅</div>
      <div style="font-weight:700;color:var(--text);margin-bottom:4px">Rute Sudah Optimal!</div>
      <div style="font-size:.85rem">Setelah ${opt.iterations} iterasi, tidak ditemukan swap yang dapat mempersingkat rute.<br>Rute Nearest Neighbor sudah merupakan solusi optimal.</div>
    </div>`;
  }
  return `
  <div class="phase-header opt">
    <div class="phase-icon">⚡</div>
    <div>
      <div class="phase-title">Fase 2: 2-Opt Improvement</div>
      <div class="phase-desc">Setiap swap: balik segmen i→j jika menghasilkan rute lebih pendek.</div>
    </div>
    <span class="phase-badge opt">${opt.swapCount} swap berhasil · hemat ${opt.savedKm.toFixed(3)} km</span>
  </div>

  <div class="algo-section-title">🔄 LOG SWAP 2-OPT YANG BERHASIL</div>
  <div style="overflow-x:auto;border-radius:10px;border:1px solid var(--border)">
  <table class="swap-table">
    <thead>
      <tr>
        <th style="text-align:center">SWAP</th>
        <th>SEGMEN DIBALIK</th>
        <th style="text-align:right">SEBELUM (km)</th>
        <th style="text-align:right">SESUDAH (km)</th>
        <th style="text-align:center">PENGHEMATAN</th>
        <th>ITERASI</th>
      </tr>
    </thead>
    <tbody>
      ${opt.swapLog.map((s, idx) => `
      <tr>
        <td style="text-align:center"><div class="step-num">${idx + 1}</div></td>
        <td>
          <div style="font-size:.8rem">
            <span style="color:var(--text2)">…${s.nodeIPrev}</span>
            <span style="color:var(--danger);font-weight:700"> → ${s.nodeI}</span>
            <span style="color:var(--text2)"> … </span>
            <span style="color:var(--danger);font-weight:700">${s.nodeJ} → </span>
            <span style="color:var(--text2)">${s.nodeJNext}…</span>
          </div>
          <div style="font-size:.75rem;color:#16a34a;margin-top:3px">Dibalik: ${s.nodeI} ↔ ${s.nodeJ}</div>
        </td>
        <td style="text-align:right;font-size:.9rem;color:var(--danger);font-weight:700">${s.beforeLen}</td>
        <td style="text-align:right;font-size:.9rem;color:#16a34a;font-weight:700">${s.afterLen}</td>
        <td style="text-align:center"><span class="gain-pill">-${s.gain.toFixed(4)} km</span></td>
        <td style="font-size:.8rem;color:var(--text2)">Iter. ${s.iteration}</td>
      </tr>`).join('')}
    </tbody>
  </table>
  </div>

  <div class="algo-divider"></div>
  <div class="algo-section-title">🗺️ RUTE FINAL SETELAH 2-OPT</div>
  <div style="background:#f0fdf4;border-radius:10px;padding:14px">
    <div class="tour-flow">
      ${opt.tourOrder.map((n,i) => `
        <span class="tour-node ${i===0||i===opt.tourOrder.length-1?'depot':'highlight'}">${
          i===0?'🏠 ':i===opt.tourOrder.length-1?'🏠 ':'📍 '}${n}</span>
        ${i < opt.tourOrder.length-1 ? '<span class="tour-arrow">→</span>' : ''}
      `).join('')}
    </div>
    <div style="margin-top:10px;font-size:.82rem;color:var(--text2)">Total: <strong style="color:#16a34a">${opt.totalDistance.toFixed(3)} km</strong> (hemat ${opt.improvement}% dari NN awal)</div>
  </div>`;
}

// ── Tab 4: Matriks Jarak ─────────────────────────────────────
function renderAlgoTabMatrix(log, result) {
  // Gunakan distMatrix dari algorithmLog jika result.dist tidak tersedia
  const nodes = result.nodes;
  const dist  = result.dist || log?.distMatrix || null;
  const tour  = result.tour || [];

  // Guard: jika dist tidak tersedia sama sekali
  if (!dist || !nodes || nodes.length === 0) {
    return `
    <div style="text-align:center;padding:48px 20px;color:var(--text2)">
      <div style="font-size:2.5rem;margin-bottom:12px">📐</div>
      <div style="font-weight:700;color:var(--text);margin-bottom:6px">Matriks Jarak Tidak Tersedia</div>
      <div style="font-size:.85rem">Data matriks tidak dapat dihitung ulang untuk rute ini.</div>
    </div>`;
  }

  const n = nodes.length;

  // Set pasangan yang terpakai di rute
  const routeEdges = new Set();
  for (let i = 0; i < tour.length - 1; i++) {
    routeEdges.add(`${tour[i]}-${tour[i+1]}`);
    routeEdges.add(`${tour[i+1]}-${tour[i]}`);
  }

  // Render baris tabel dengan aman
  let tbodyRows = '';
  for (let i = 0; i < n; i++) {
    const rowN = nodes[i];
    let rowCells = `<td class="td-row-label">${rowN.kode || rowN.nama || rowN.name}</td>`;
    for (let j = 0; j < n; j++) {
      if (i === j) {
        rowCells += '<td class="td-self">—</td>';
      } else {
        const val = (dist[i] && dist[i][j] != null) ? Number(dist[i][j]).toFixed(3) : '?';
        const isRoute = routeEdges.has(`${i}-${j}`);
        rowCells += `<td class="${isRoute ? 'td-route' : ''}">${val}</td>`;
      }
    }
    tbodyRows += `<tr>${rowCells}</tr>`;
  }

  const headerCols = nodes.map(nd => `<th>${nd.kode || nd.nama || nd.name}</th>`).join('');

  return `
  <div style="margin-bottom:16px">
    <div class="algo-section-title">📐 MATRIKS JARAK HAVERSINE (km)</div>
    <div style="font-size:.8rem;color:var(--text2);margin-bottom:12px">
      Jarak antar semua pasang titik dihitung menggunakan formula Haversine.
      <span style="display:inline-block;background:#dbeafe;color:#1d4ed8;padding:2px 8px;border-radius:6px;font-size:.72rem;font-weight:700;margin-left:6px">■ Biru = Segmen aktif dalam rute</span>
    </div>
    <div class="dist-matrix-wrap">
      <table class="dist-matrix">
        <thead><tr>
          <th style="min-width:130px">DARI \ KE</th>
          ${headerCols}
        </tr></thead>
        <tbody>${tbodyRows}</tbody>
      </table>
    </div>
  </div>

  <div class="algo-divider"></div>
  <div class="algo-section-title">📐 RUMUS HAVERSINE</div>
  <div style="background:#f8fafc;border-radius:10px;padding:16px;font-size:.82rem;line-height:1.8;border:1px solid var(--border)">
    <div style="font-family:monospace;font-size:.88rem;color:var(--primary);margin-bottom:8px">
      d = 2R · arctan2(√a, √(1-a))
    </div>
    <div style="color:var(--text2)">
      dimana <strong>a = sin²(Δlat/2) + cos(lat₁)·cos(lat₂)·sin²(Δlng/2)</strong><br>
      <strong>R = 6371 km</strong> (radius bumi), koordinat dalam <strong>radian</strong>.
    </div>
  </div>

  <div class="algo-divider"></div>
  <div class="algo-section-title">📋 CONTOH PERHITUNGAN HAVERSINE</div>
  ${renderHaversineContoh(nodes, dist)}`;
}

// Tampilkan 1 contoh perhitungan Haversine secara eksplisit (baris pertama → baris kedua)
function renderHaversineContoh(nodes, dist) {
  if (!nodes || nodes.length < 2 || !dist) return '';
  const a = nodes[0], b = nodes[1];
  const dLat = ((b.lat - a.lat) * Math.PI / 180);
  const dLng = ((b.lng - a.lng) * Math.PI / 180);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const aVal   = sinLat ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * sinLng ** 2;
  const c      = 2 * Math.atan2(Math.sqrt(aVal), Math.sqrt(1 - aVal));
  const d      = (6371 * c).toFixed(4);
  const namA   = a.kode || a.nama || a.name;
  const namB   = b.kode || b.nama || b.name;
  return `
  <div style="background:#f8fafc;border-radius:10px;padding:16px;font-size:.81rem;border:1px solid var(--border);line-height:2">
    <div style="font-weight:700;color:var(--primary);margin-bottom:10px">Contoh: jarak dari <em>${namA}</em> ke <em>${namB}</em></div>
    <table style="border-collapse:collapse;width:100%">
      <tr><td style="color:var(--text2);width:200px">Δlat (rad)</td><td><code>${dLat.toFixed(6)}</code></td></tr>
      <tr><td style="color:var(--text2)">Δlng (rad)</td><td><code>${dLng.toFixed(6)}</code></td></tr>
      <tr><td style="color:var(--text2)">a</td><td><code>sin²(${(dLat/2).toFixed(4)}) + cos(${(a.lat*Math.PI/180).toFixed(4)})·cos(${(b.lat*Math.PI/180).toFixed(4)})·sin²(${(dLng/2).toFixed(4)})</code></td></tr>
      <tr><td style="color:var(--text2)">a =</td><td><code>${aVal.toFixed(6)}</code></td></tr>
      <tr><td style="color:var(--text2)">c = 2·arctan2(√a,√(1-a))</td><td><code>${c.toFixed(6)} rad</code></td></tr>
      <tr style="background:#dbeafe"><td style="color:var(--primary);font-weight:700">d = 6371 × c</td><td style="font-weight:800;color:var(--primary)"><code>${d} km</code></td></tr>
    </table>
  </div>`;
}
