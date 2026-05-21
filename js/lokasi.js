// ===== LOKASI TPS (API-Connected + Realtime Polling) =====

// ── State polling ─────────────────────────────────────────────
let _lokasiPollTimer   = null;   // setInterval handle
let _lokasiLastHash    = null;   // hash terakhir yang diketahui
let _lokasiPollActive  = false;  // apakah halaman lokasi sedang aktif

// ── Konstanta ─────────────────────────────────────────────────
const POLL_INTERVAL_MS = 5000;   // cek setiap 5 detik

// ─────────────────────────────────────────────────────────────
// RENDER UTAMA
// ─────────────────────────────────────────────────────────────
async function renderLokasi() {
  stopLokasiPolling(); // hentikan polling lama jika ada

  const sec = document.getElementById('section-lokasi');
  sec.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:200px;color:var(--text2)">⏳ Memuat data lokasi...</div>`;

  let lokasiData = [];
  let statsData  = {};

  const [resLokasi, resStats] = await Promise.all([
    API.lokasiList({ tipe: 'tps' }),
    API.lokasiStats(),
  ]);

  if (resLokasi && resLokasi.success) {
    lokasiData = resLokasi.data;
    statsData  = resStats?.data || {};
  } else {
    lokasiData = LOKASI.filter(l => l.tipe === 'tps');
    statsData  = {
      aktif: lokasiData.filter(l=>l.status==='aktif').length,
      maintenance: lokasiData.filter(l=>l.status==='maintenance').length,
      total_volume: lokasiData.reduce((s,l)=>s+l.volume,0),
    };
  }

  appState.lokasiCache = lokasiData;

  _renderLokasiShell(lokasiData, statsData);

  // Ambil hash awal untuk baseline polling
  const resHash = await API.lokasiHash();
  if (resHash && resHash.success) _lokasiLastHash = resHash.data.hash;

  // Mulai polling
  startLokasiPolling();
}

// ─────────────────────────────────────────────────────────────
// BUILD HTML SHELL (sekali saat mount)
// ─────────────────────────────────────────────────────────────
function _renderLokasiShell(lokasiData, statsData) {
  const sec = document.getElementById('section-lokasi');
  const aktif = parseInt(statsData.aktif) || lokasiData.filter(l=>l.status==='aktif').length;
  const maint = parseInt(statsData.maintenance) || lokasiData.filter(l=>l.status==='maintenance').length;

  sec.innerHTML = `
  <div class="anim-in">
    <div class="page-header">
      <div>
        <h2 class="page-title">Manajemen Lokasi TPS</h2>
        <p class="page-sub">Kelola zona layanan dan titik pengumpulan sampah.
          <span id="rt-badge" style="
            display:inline-flex;align-items:center;gap:5px;
            background:#ecfdf5;color:#16a34a;
            border:1px solid #86efac;border-radius:20px;
            font-size:.72rem;font-weight:700;padding:2px 10px;margin-left:8px;vertical-align:middle">
            <span id="rt-dot" style="width:7px;height:7px;background:#22c55e;border-radius:50%;display:inline-block;animation:pulse-dot 1.4s infinite"></span>
            LIVE
          </span>
        </p>
      </div>
      ${appState.currentUser?.role === 'admin' ? `<button class="btn-primary" onclick="showAddLokasi()">+ Tambah Lokasi</button>` : ''}
    </div>
    <div class="loc-grid">
      <div>
        <div class="action-bar">
          <div class="filters">
            <input type="text" class="search-bar" placeholder="Cari nama, kode, alamat..." oninput="searchLokasi(this.value)" style="width:250px"/>
          </div>
          <div style="display:flex;gap:8px">
            <button class="btn-filter" onclick="filterLokasiStatus('aktif')">✅ Aktif</button>
            <button class="btn-filter" onclick="filterLokasiStatus('maintenance')">🔧 Maintenance</button>
            <button class="btn-filter" onclick="filterLokasiStatus('')">Semua</button>
          </div>
        </div>
        <div class="card" style="padding:0;overflow:hidden">
          <div class="table-wrap">
            <table>
              <thead><tr><th>ID/KODE</th><th>NAMA LOKASI</th><th>ALAMAT</th><th>VOLUME</th><th>STATUS</th>${appState.currentUser?.role === 'admin' ? `<th>AKSI</th>` : ''}</tr></thead>
              <tbody id="lokasi-tbody">${renderLokasiRows(lokasiData)}</tbody>
            </table>
          </div>
        </div>
      </div>

      <div>
        <div class="card" style="margin-bottom:16px">
          <div style="background:linear-gradient(135deg,#0d1b4b,#1e3a8a);border-radius:10px;padding:20px;text-align:center;margin-bottom:12px">
            <div style="font-size:2rem">🌍</div>
            <div style="color:#fff;font-weight:700;margin-top:4px">Zona Aktif</div>
            <div id="rt-aktif-count" style="color:#60a5fa;font-size:2.2rem;font-weight:900">${aktif}</div>
          </div>
          <div class="card-title">Kesehatan Lokasi</div>
          <div class="loc-health" id="rt-health" style="margin-top:10px">
            ${_renderHealth(aktif, maint, lokasiData.length)}
          </div>
        </div>
        <div class="card">
          <div class="card-title">📦 Volume per TPS</div>
          <div style="margin-top:12px" id="rt-volume">
            ${_renderVolume(lokasiData)}
          </div>
        </div>
      </div>
    </div>
  </div>`;

  // Injek animasi pulse dot jika belum ada
  if (!document.getElementById('rt-pulse-style')) {
    const st = document.createElement('style');
    st.id = 'rt-pulse-style';
    st.textContent = `
      @keyframes pulse-dot {
        0%,100%{opacity:1;transform:scale(1)}
        50%{opacity:.4;transform:scale(1.5)}
      }
      @keyframes rt-flash-row {
        0%{background:rgba(59,130,246,.18)}
        100%{background:transparent}
      }
      @keyframes rt-fade-in {
        from{opacity:0;transform:translateY(-6px)}
        to{opacity:1;transform:translateY(0)}
      }
      .rt-row-new   { animation: rt-flash-row 1.8s ease forwards; }
      .rt-row-enter { animation: rt-fade-in .4s ease forwards; }
    `;
    document.head.appendChild(st);
  }
}

// ─────────────────────────────────────────────────────────────
// POLLING REALTIME
// ─────────────────────────────────────────────────────────────
function startLokasiPolling() {
  _lokasiPollActive = true;
  _lokasiPollTimer  = setInterval(_pollLokasi, POLL_INTERVAL_MS);
}

function stopLokasiPolling() {
  _lokasiPollActive = false;
  if (_lokasiPollTimer) { clearInterval(_lokasiPollTimer); _lokasiPollTimer = null; }
  _lokasiLastHash = null;
}

async function _pollLokasi() {
  // Jangan poll jika halaman lokasi tidak aktif
  if (!_lokasiPollActive) return;
  if (appState.currentPage !== 'lokasi') { stopLokasiPolling(); return; }
  if (IS_OFFLINE_MODE) return;

  try {
    const res = await API.lokasiHash();
    if (!res || !res.success) return;

    const newHash = res.data.hash;
    if (newHash === _lokasiLastHash) return; // Tidak ada perubahan

    // Hash berbeda → ada perubahan, ambil data penuh
    _lokasiLastHash = newHash;
    await _applyLokasiUpdate();
  } catch (e) {
    console.warn('[Realtime] Poll lokasi gagal:', e);
  }
}

// ─────────────────────────────────────────────────────────────
// APPLY UPDATE — patch DOM secara granular
// ─────────────────────────────────────────────────────────────
async function _applyLokasiUpdate() {
  const res = await API.lokasiRealtimeFull();
  if (!res || !res.success) return;

  const freshAll  = res.data.lokasi;   // semua tipe (tps + depot)
  const freshTps  = freshAll.filter(l => l.tipe === 'tps');

  const oldCache  = appState.lokasiCache || [];
  const oldIds    = new Set(oldCache.map(l => l.id));
  const newIds    = new Set(freshTps.map(l => l.id));

  const added   = freshTps.filter(l => !oldIds.has(l.id));
  const removed = oldCache.filter(l => !newIds.has(l.id));
  const updated = freshTps.filter(l => {
    const old = oldCache.find(o => o.id === l.id);
    return old && (old.nama !== l.nama || old.volume !== l.volume || old.status !== l.status || old.alamat !== l.alamat);
  });

  // Update cache
  appState.lokasiCache = freshTps;

  // ── Patch tabel ──────────────────────────────────────────────
  const tbody = document.getElementById('lokasi-tbody');
  if (!tbody) return;

  // Hapus baris yang sudah tidak ada
  removed.forEach(l => {
    const row = tbody.querySelector(`tr[data-id="${l.id}"]`);
    if (row) {
      row.style.transition = 'opacity .4s, transform .4s';
      row.style.opacity    = '0';
      row.style.transform  = 'translateX(30px)';
      setTimeout(() => row.remove(), 420);
      showToast(`🗑 Lokasi "${l.nama}" dihapus`, 'info');
    }
  });

  // Update baris yang berubah
  updated.forEach(l => {
    const row = tbody.querySelector(`tr[data-id="${l.id}"]`);
    if (row) {
      row.innerHTML = _lokasiRowCells(l);
      row.classList.remove('rt-row-new');
      void row.offsetWidth; // reflow trigger
      row.classList.add('rt-row-new');
    }
  });

  // Tambah baris baru di atas
  added.forEach(l => {
    const tr = document.createElement('tr');
    tr.dataset.id = l.id;
    tr.className  = 'rt-row-enter';
    tr.innerHTML  = _lokasiRowCells(l);
    tbody.prepend(tr);
    setTimeout(() => tr.classList.add('rt-row-new'), 450);
    showToast(`✅ Lokasi "${l.nama}" ditambahkan`, 'success');
  });

  // Pastikan semua baris existing punya data-id
  Array.from(tbody.querySelectorAll('tr')).forEach(tr => {
    if (!tr.dataset.id) {
      const fresh = freshTps.find(l => tr.innerHTML.includes(l.kode));
      if (fresh) tr.dataset.id = fresh.id;
    }
  });

  // ── Patch sidebar stats ──────────────────────────────────────
  if (added.length || removed.length || updated.length) {
    const aktif = freshTps.filter(l => l.status === 'aktif').length;
    const maint = freshTps.filter(l => l.status === 'maintenance').length;

    const elCount = document.getElementById('rt-aktif-count');
    if (elCount) {
      elCount.style.transition = 'transform .25s, color .25s';
      elCount.style.transform  = 'scale(1.3)';
      elCount.style.color      = '#34d399';
      elCount.textContent      = aktif;
      setTimeout(() => { elCount.style.transform = 'scale(1)'; elCount.style.color = '#60a5fa'; }, 350);
    }

    const elHealth = document.getElementById('rt-health');
    if (elHealth) elHealth.innerHTML = _renderHealth(aktif, maint, freshTps.length);

    const elVol = document.getElementById('rt-volume');
    if (elVol) elVol.innerHTML = _renderVolume(freshTps);
  }
}

// ─────────────────────────────────────────────────────────────
// HELPERS RENDER PARSIAL
// ─────────────────────────────────────────────────────────────
function _lokasiRowCells(l) {
  const isAdmin = appState.currentUser?.role === 'admin';
  return `
    <td><strong style="color:var(--primary)">${l.kode||l.id}</strong></td>
    <td><strong>${l.nama||l.name}</strong></td>
    <td style="color:var(--text2);font-size:.82rem;max-width:180px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${l.alamat||l.address||''}</td>
    <td>${l.volume} L</td>
    <td>${l.status==='aktif'?'<span class="badge-pill pill-green">✅ Aktif</span>':'<span class="badge-pill pill-yellow">🔧 Maintenance</span>'}</td>
    ${isAdmin ? `<td>
      <button class="btn-edit" onclick="editLokasi(${l.id})">✏ Edit</button>
      <button class="btn-danger" onclick="hapusLokasi(${l.id})" style="margin-left:4px">🗑</button>
    </td>` : ''}`;
}

function _renderHealth(aktif, maint, total) {
  const pAktif = total ? Math.round(aktif/total*100) : 0;
  const pMaint = total ? Math.round(maint/total*100) : 0;
  return `
    <div class="health-label"><span>Operasional</span><span>${pAktif}%</span></div>
    <div class="health-bar"><div class="health-fill fill-blue" style="width:${pAktif}%"></div></div>
    <div class="health-label"><span>Maintenance</span><span>${pMaint}%</span></div>
    <div class="health-bar"><div class="health-fill fill-red" style="width:${pMaint}%"></div></div>`;
}

function _renderVolume(data) {
  return data.slice(0,6).map(l=>`
    <div style="margin-bottom:10px">
      <div style="display:flex;justify-content:space-between;font-size:.8rem;margin-bottom:3px">
        <span style="font-weight:600">${l.nama||l.name}</span>
        <span style="color:var(--text2)">${l.volume}L</span>
      </div>
      <div class="health-bar"><div class="health-fill fill-blue" style="width:${Math.min(100,Math.round(l.volume/200*100))}%"></div></div>
    </div>`).join('');
}

// ─────────────────────────────────────────────────────────────
// TABEL ROWS (full render — untuk filter/search)
// ─────────────────────────────────────────────────────────────
function renderLokasiRows(data) {
  if (!data.length) return `<tr><td colspan="6" style="text-align:center;color:var(--text2);padding:24px">Tidak ada data lokasi</td></tr>`;
  return data.map(l => `
  <tr data-id="${l.id||''}">
    ${_lokasiRowCells(l)}
  </tr>`).join('');
}

// ─────────────────────────────────────────────────────────────
// SEARCH & FILTER
// ─────────────────────────────────────────────────────────────
function searchLokasi(q) {
  const data = (appState.lokasiCache || LOKASI.filter(l=>l.tipe==='tps'))
    .filter(l => {
      const s = q.toLowerCase();
      return (l.nama||l.name||'').toLowerCase().includes(s)
          || (l.kode||l.id||'').toLowerCase().includes(s)
          || (l.alamat||l.address||'').toLowerCase().includes(s);
    });
  document.getElementById('lokasi-tbody').innerHTML = renderLokasiRows(data);
}

async function filterLokasiStatus(status) {
  const res = await API.lokasiList(status ? { status } : {});
  const data = (res && res.success) ? res.data.filter(l=>l.tipe==='tps') : LOKASI.filter(l=>l.tipe==='tps' && (!status || l.status===status));
  document.getElementById('lokasi-tbody').innerHTML = renderLokasiRows(data);
}

// ─────────────────────────────────────────────────────────────
// MODAL TAMBAH
// ─────────────────────────────────────────────────────────────
function showAddLokasi() {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay'; modal.id = 'modal-lokasi';
  modal.innerHTML = `
  <div class="modal-box">
    <div class="modal-title">➕ Tambah Lokasi TPS</div>
    <div class="form-row">
      <div class="f-group"><label>KODE LOKASI</label><input id="f-kode" placeholder="TPS-009"/></div>
      <div class="f-group"><label>NAMA LOKASI</label><input id="f-name" placeholder="TPS Dusun ..."/></div>
    </div>
    <div class="f-group"><label>ALAMAT</label><input id="f-addr" placeholder="Jl. ... No. ..."/></div>
    <div class="form-row">
      <div class="f-group"><label>LATITUDE</label><input id="f-lat" type="number" step="any" placeholder="-7.5500"/></div>
      <div class="f-group"><label>LONGITUDE</label><input id="f-lng" type="number" step="any" placeholder="110.8200"/></div>
    </div>
    <div style="margin-bottom:12px">
      <label style="font-size:0.75rem;font-weight:700;color:var(--text2);display:block;margin-bottom:6px">ATAU PILIH DI PETA</label>
      <div id="map-picker" style="height:200px;border-radius:8px;border:1px solid var(--border);z-index:1"></div>
    </div>
    <div class="form-row">
      <div class="f-group"><label>VOLUME (Liter)</label><input id="f-vol" type="number" placeholder="100"/></div>
      <div class="f-group"><label>STATUS</label>
        <select id="f-status"><option value="aktif">Aktif</option><option value="maintenance">Maintenance</option></select>
      </div>
    </div>
    <div class="modal-actions">
      <button class="btn-cancel" onclick="closeModal()">Batal</button>
      <button class="btn-primary" onclick="saveLokasi()">💾 Simpan</button>
    </div>
  </div>`;
  document.body.appendChild(modal);
  initMapPicker(-7.5500, 110.8200);
}

async function saveLokasi() {
  const data = {
    kode      : document.getElementById('f-kode').value,
    nama      : document.getElementById('f-name').value,
    alamat    : document.getElementById('f-addr').value,
    latitude  : parseFloat(document.getElementById('f-lat').value),
    longitude : parseFloat(document.getElementById('f-lng').value),
    volume    : parseInt(document.getElementById('f-vol').value) || 0,
    status    : document.getElementById('f-status').value,
    tipe      : 'tps',
  };
  if (!data.nama || isNaN(data.latitude)) return alert('Nama dan koordinat wajib diisi!');

  const res = await API.lokasiCreate(data);
  if (res && res.success) {
    closeModal();
    // Polling akan detect otomatis — tapi kita trigger segera
    await _applyLokasiUpdate();
  } else {
    LOKASI.push({ ...data, id: 'TPS-' + LOKASI.length, address: data.alamat, name: data.nama });
    closeModal();
    renderLokasi();
  }
}

// ─────────────────────────────────────────────────────────────
// MODAL EDIT
// ─────────────────────────────────────────────────────────────
function editLokasi(id) {
  const l = LOKASI.find(x => x.id === id || x.kode === id) || (appState.lokasiCache||[]).find(x=>x.id===id||x.kode===id);
  if (!l) return;
  const modal = document.createElement('div');
  modal.className = 'modal-overlay'; modal.id = 'modal-lokasi';
  modal.innerHTML = `
  <div class="modal-box">
    <div class="modal-title">✏️ Edit Lokasi: ${l.nama||l.name}</div>
    <div class="form-row">
      <div class="f-group"><label>NAMA LOKASI</label><input id="f-name" value="${l.nama||l.name}"/></div>
      <div class="f-group"><label>ALAMAT</label><input id="f-addr" value="${l.alamat||l.address||''}"/></div>
    </div>
    <div class="form-row">
      <div class="f-group"><label>LATITUDE</label><input id="f-lat" type="number" step="any" value="${l.latitude||l.lat}"/></div>
      <div class="f-group"><label>LONGITUDE</label><input id="f-lng" type="number" step="any" value="${l.longitude||l.lng}"/></div>
    </div>
    <div style="margin-bottom:12px">
      <label style="font-size:0.75rem;font-weight:700;color:var(--text2);display:block;margin-bottom:6px">ATAU PILIH DI PETA</label>
      <div id="map-picker" style="height:200px;border-radius:8px;border:1px solid var(--border);z-index:1"></div>
    </div>
    <div class="form-row">
      <div class="f-group"><label>VOLUME (Liter)</label><input id="f-vol" type="number" value="${l.volume}"/></div>
      <div class="f-group"><label>STATUS</label>
        <select id="f-status">
          <option value="aktif" ${l.status==='aktif'?'selected':''}>Aktif</option>
          <option value="maintenance" ${l.status==='maintenance'?'selected':''}>Maintenance</option>
        </select>
      </div>
    </div>
    <div class="modal-actions">
      <button class="btn-cancel" onclick="closeModal()">Batal</button>
      <button class="btn-primary" onclick="updateLokasi(${JSON.stringify(id)})">💾 Update</button>
    </div>
  </div>`;
  document.body.appendChild(modal);
  initMapPicker(parseFloat(l.latitude||l.lat) || -7.5500, parseFloat(l.longitude||l.lng) || 110.8200);
}

async function updateLokasi(id) {
  const data = {
    nama      : document.getElementById('f-name').value,
    alamat    : document.getElementById('f-addr').value,
    latitude  : parseFloat(document.getElementById('f-lat').value),
    longitude : parseFloat(document.getElementById('f-lng').value),
    volume    : parseInt(document.getElementById('f-vol').value) || 0,
    status    : document.getElementById('f-status').value,
  };
  const numId = typeof id === 'number' ? id : null;
  const res   = numId ? await API.lokasiUpdate(numId, data) : null;
  if (!res || !res.success) {
    const l = LOKASI.find(x=>x.id===id||x.kode===id);
    if (l) Object.assign(l, { name: data.nama, address: data.alamat, lat: data.latitude, lng: data.longitude, ...data });
  }
  closeModal();
  await _applyLokasiUpdate();
}

// ─────────────────────────────────────────────────────────────
// HAPUS
// ─────────────────────────────────────────────────────────────
async function hapusLokasi(id) {
  if (!confirm('Hapus lokasi ini?')) return;
  const numId = typeof id === 'number' ? id : null;
  if (numId) await API.lokasiDelete(numId);
  else {
    const idx = LOKASI.findIndex(x=>x.id===id||x.kode===id);
    if (idx > -1) LOKASI.splice(idx, 1);
  }
  await _applyLokasiUpdate();
}

// ─────────────────────────────────────────────────────────────
// CLOSE MODAL
// ─────────────────────────────────────────────────────────────
function closeModal() {
  ['modal-lokasi','modal-petugas'].forEach(mid => {
    const m = document.getElementById(mid);
    if (m) m.remove();
  });
}

// ─────────────────────────────────────────────────────────────
// MAP PICKER
// ─────────────────────────────────────────────────────────────
function initMapPicker(lat, lng) {
  setTimeout(() => {
    const mapEl = document.getElementById('map-picker');
    if (!mapEl) return;
    const pickerMap = L.map('map-picker').setView([lat, lng], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(pickerMap);

    let marker = L.marker([lat, lng], { draggable: true }).addTo(pickerMap);

    function updateInputs(pos) {
      document.getElementById('f-lat').value = pos.lat.toFixed(6);
      document.getElementById('f-lng').value = pos.lng.toFixed(6);
    }

    marker.on('dragend', () => updateInputs(marker.getLatLng()));
    pickerMap.on('click', e => { marker.setLatLng(e.latlng); updateInputs(e.latlng); });

    document.getElementById('f-lat').addEventListener('change', function() {
      const newLat = parseFloat(this.value);
      const newLng = parseFloat(document.getElementById('f-lng').value);
      if (!isNaN(newLat) && !isNaN(newLng)) { marker.setLatLng([newLat, newLng]); pickerMap.panTo([newLat, newLng]); }
    });
    document.getElementById('f-lng').addEventListener('change', function() {
      const newLat = parseFloat(document.getElementById('f-lat').value);
      const newLng = parseFloat(this.value);
      if (!isNaN(newLat) && !isNaN(newLng)) { marker.setLatLng([newLat, newLng]); pickerMap.panTo([newLat, newLng]); }
    });
  }, 150);
}
