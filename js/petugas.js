// ===== HALAMAN PETUGAS =====
let dataPetugas = [];

async function renderPetugas() {
  const res = await API.petugasList();
  if (res && res.success) {
    dataPetugas = res.data.map(p => ({
      ...p, 
      id: p.id,
      kode: p.kode,
      name: p.nama,
      phone: p.telepon || '-',
      kendaraan_id: p.kendaraan_id,
      vehicle: p.nomor_plat || p.tipe_kendaraan || '-',
      zone: p.zona || '-',
      today: p.rute_hari_ini || '-',
      status: p.status
    }));
  } else {
    dataPetugas = PETUGAS; // fallback
  }

  document.getElementById('section-petugas').innerHTML = `
  <div class="anim-in">
    <div class="page-header">
      <div>
        <h2 class="page-title">Manajemen Petugas</h2>
        <p class="page-sub">Kelola data dan penugasan petugas pengangkut sampah.</p>
      </div>
      ${appState.currentUser?.role === 'admin' ? `<button class="btn-primary" onclick="showAddPetugas()">+ Tambah Petugas</button>` : ''}
    </div>

    <div class="stats-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:20px">
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">TOTAL PETUGAS</span><div class="stat-icon-box icon-blue">👷</div></div>
        <div class="stat-value">${dataPetugas.length}</div>
        <div class="stat-note note-muted">Terdaftar</div>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">AKTIF HARI INI</span><div class="stat-icon-box icon-green">✅</div></div>
        <div class="stat-value">${dataPetugas.filter(p=>p.status==='aktif').length}</div>
        <div class="stat-note note-up">Sedang bertugas</div>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">LIBUR / CUTI</span><div class="stat-icon-box icon-yellow">🏖️</div></div>
        <div class="stat-value">${dataPetugas.filter(p=>p.status==='libur').length}</div>
        <div class="stat-note note-warn">Tidak bertugas</div>
      </div>
    </div>

    <div class="petugas-grid" id="petugas-grid">
      ${dataPetugas.map(p => renderPetugasCard(p)).join('')}
    </div>
  </div>`;
}

function renderPetugasCard(p) {
  const initials = p.name.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
  return `
  <div class="petugas-card">
    <div class="pk-avatar">${initials}</div>
    <div class="pk-name">${p.name}</div>
    <div class="pk-id">${p.id}</div>
    <div class="pk-row">📞 ${p.phone}</div>
    <div class="pk-row">🚛 ${p.vehicle}</div>
    <div class="pk-row">📍 ${p.zone}</div>
    <div class="pk-row">📋 Rute hari ini: <strong style="margin-left:4px">${p.today}</strong></div>
    <div style="margin-top:8px">${p.status === 'aktif'
      ? '<span class="badge-pill pill-green">Aktif</span>'
      : '<span class="badge-pill pill-yellow">Libur</span>'}</div>
    ${appState.currentUser?.role === 'admin' ? `
    <div class="pk-actions">
      <button class="btn-edit" onclick="editPetugas('${p.id}')">✏ Edit</button>
      <button class="btn-primary" style="padding:6px 12px;font-size:.8rem" onclick="tugasPetugas('${p.id}')">📍 Tugaskan</button>
      <button class="btn-danger" onclick="hapusPetugas('${p.id}')">🗑</button>
    </div>
    ` : ''}
  </div>`;
}

async function showAddPetugas() {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.id = 'modal-petugas';
  
  const resK = await API.kendaraanList();
  const kendaraan = (resK && resK.success) ? resK.data : [];
  const optionsKendaraan = `<option value="">-- Tanpa Kendaraan --</option>` + kendaraan.map(k => `<option value="${k.id}">${k.nomor_plat} (${k.tipe})</option>`).join('');

  modal.innerHTML = `
  <div class="modal-box">
    <div class="modal-title">👷 Tambah Petugas</div>
    <div class="form-row">
      <div class="f-group"><label>NAMA LENGKAP</label><input id="fp-name" placeholder="Nama Petugas"/></div>
      <div class="f-group"><label>ID PETUGAS</label><input id="fp-id" placeholder="STF-005"/></div>
    </div>
    <div class="form-row">
      <div class="f-group"><label>NO. TELEPON</label><input id="fp-phone" placeholder="08xxxxxxxxx"/></div>
      <div class="f-group"><label>KENDARAAN</label>
        <select id="fp-vehicle">${optionsKendaraan}</select>
      </div>
    </div>
    <div class="form-row">
      <div class="f-group"><label>ZONA TUGAS</label>
        <select id="fp-zone"><option value="Zona A">Zona A</option><option value="Zona B">Zona B</option><option value="Zona C">Zona C</option><option value="Zona D">Zona D</option></select>
      </div>
      <div class="f-group"><label>STATUS</label>
        <select id="fp-status"><option value="aktif">Aktif</option><option value="libur">Libur</option></select>
      </div>
    </div>
    <div class="modal-actions">
      <button class="btn-cancel" onclick="document.getElementById('modal-petugas').remove()">Batal</button>
      <button class="btn-primary" onclick="savePetugas()">💾 Simpan</button>
    </div>
  </div>`;
  document.body.appendChild(modal);
}

async function savePetugas() {
  const p = {
    kode: document.getElementById('fp-id').value,
    nama: document.getElementById('fp-name').value,
    telepon: document.getElementById('fp-phone').value,
    kendaraan_id: document.getElementById('fp-vehicle').value || null,
    zona: document.getElementById('fp-zone').value,
    status: document.getElementById('fp-status').value,
  };
  if (!p.nama) return alert('Nama harus diisi!');
  
  const res = await API.petugasCreate(p);
  if (!res || !res.success) {
    alert(res?.message || 'Gagal menambah petugas.');
  }
  document.getElementById('modal-petugas').remove();
  renderPetugas();
}

async function editPetugas(id) {
  const p = dataPetugas.find(x => x.id == id);
  if (!p) return;
  
  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.id = 'modal-petugas';

  const resK = await API.kendaraanList();
  const kendaraan = (resK && resK.success) ? resK.data : [];
  const optionsKendaraan = `<option value="">-- Tanpa Kendaraan --</option>` + kendaraan.map(k => `<option value="${k.id}" ${p.kendaraan_id == k.id ? 'selected' : ''}>${k.nomor_plat} (${k.tipe})</option>`).join('');

  modal.innerHTML = `
  <div class="modal-box">
    <div class="modal-title">✏️ Edit Petugas: ${p.name}</div>
    <div class="form-row">
      <div class="f-group"><label>NAMA</label><input id="fp-name" value="${p.name}"/></div>
      <div class="f-group"><label>NO. TELEPON</label><input id="fp-phone" value="${p.phone}"/></div>
    </div>
    <div class="form-row">
      <div class="f-group"><label>KENDARAAN</label>
        <select id="fp-vehicle">${optionsKendaraan}</select>
      </div>
      <div class="f-group"><label>STATUS</label>
        <select id="fp-status">
          <option value="aktif" ${p.status==='aktif'?'selected':''}>Aktif</option>
          <option value="libur" ${p.status==='libur'?'selected':''}>Libur</option>
        </select>
      </div>
    </div>
    <div class="modal-actions">
      <button class="btn-cancel" onclick="document.getElementById('modal-petugas').remove()">Batal</button>
      <button class="btn-primary" onclick="updatePetugas('${id}')">💾 Update</button>
    </div>
  </div>`;
  document.body.appendChild(modal);
}

async function updatePetugas(id) {
  const p = dataPetugas.find(x => x.id == id);
  if (!p) return;
  const payload = {
    nama: document.getElementById('fp-name').value,
    telepon: document.getElementById('fp-phone').value,
    zona: p.zone, // Use existing
    kendaraan_id: document.getElementById('fp-vehicle').value || null,
    status: document.getElementById('fp-status').value,
  };
  const res = await API.petugasUpdate(id, payload);
  if (!res || !res.success) alert(res?.message || 'Gagal update petugas.');
  document.getElementById('modal-petugas').remove();
  renderPetugas();
}

async function hapusPetugas(id) {
  if (!confirm('Hapus petugas ini?')) return;
  await API.petugasDelete(id);
  renderPetugas();
}

function tugasPetugas(id) {
  alert(`Petugas ${id} ditugaskan! Lihat halaman Peta Rute untuk detail.`);
  showPage('route-map');
}
