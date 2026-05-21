// ===== DATA APLIKASI =====
const USERS = [
  { id: 'admin01', pass: 'admin123', role: 'admin', name: 'Administrator' },
  { id: 'petugas01', pass: 'petugas123', role: 'petugas', name: 'Budi Santoso' },
  { id: 'petugas02', pass: 'petugas123', role: 'petugas', name: 'Siti Rahayu' },
];

// Lokasi TPS (Tempat Penampungan Sementara) Desa
// Koordinat sekitar Jawa Tengah (contoh desa)
let LOKASI = [
  { id: 'DEPOT', name: 'Depot Pusat', address: 'Jl. Raya Desa No.1', lat: -7.5500, lng: 110.8200, status: 'aktif', tipe: 'depot', volume: 0 },
  { id: 'TPS-001', name: 'TPS Dusun Kidul', address: 'Jl. Kidul Rejo No.3', lat: -7.5480, lng: 110.8260, status: 'aktif', tipe: 'tps', volume: 120 },
  { id: 'TPS-002', name: 'TPS Pasar Legi', address: 'Jl. Pasar Legi No.7', lat: -7.5520, lng: 110.8310, status: 'aktif', tipe: 'tps', volume: 200 },
  { id: 'TPS-003', name: 'TPS RT 03 Lor', address: 'Gg. Mawar No.12', lat: -7.5460, lng: 110.8240, status: 'aktif', tipe: 'tps', volume: 85 },
  { id: 'TPS-004', name: 'TPS Balai Desa', address: 'Jl. Gotong Royong No.1', lat: -7.5540, lng: 110.8280, status: 'aktif', tipe: 'tps', volume: 150 },
  { id: 'TPS-005', name: 'TPS Dusun Wetan', address: 'Jl. Wetan Indah No.5', lat: -7.5510, lng: 110.8350, status: 'maintenance', tipe: 'tps', volume: 60 },
  { id: 'TPS-006', name: 'TPS Masjid Besar', address: 'Jl. Masjid Raya No.2', lat: -7.5490, lng: 110.8220, status: 'aktif', tipe: 'tps', volume: 95 },
  { id: 'TPS-007', name: 'TPS SD Negeri 1', address: 'Jl. Pendidikan No.4', lat: -7.5560, lng: 110.8300, status: 'aktif', tipe: 'tps', volume: 70 },
  { id: 'TPS-008', name: 'TPS Perumahan Griya', address: 'Perum Griya Asri Blok A', lat: -7.5530, lng: 110.8230, status: 'aktif', tipe: 'tps', volume: 180 },
];

let PETUGAS = [
  { id: 'STF-001', name: 'Budi Santoso', phone: '081234567890', vehicle: 'B 1234 XYZ', zone: 'Zona A', status: 'aktif', today: 'RT-001' },
  { id: 'STF-002', name: 'Siti Rahayu', phone: '082345678901', vehicle: 'B 5678 ABC', zone: 'Zona B', status: 'aktif', today: 'RT-002' },
  { id: 'STF-003', name: 'Ahmad Fauzi', phone: '083456789012', vehicle: 'B 9012 DEF', zone: 'Zona C', status: 'libur', today: '-' },
  { id: 'STF-004', name: 'Dewi Lestari', phone: '084567890123', vehicle: 'B 3456 GHI', zone: 'Zona A', status: 'aktif', today: 'RT-003' },
];

let RUTE_HISTORY = [
  { id: 'RT-001', petugas: 'Budi Santoso', pid: 'STF-001', status: 'selesai', waktu: '10:42', jarak: '12.4 km', tsp: true },
  { id: 'RT-002', petugas: 'Siti Rahayu', pid: 'STF-002', status: 'proses', waktu: '--', jarak: '9.8 km', tsp: true },
  { id: 'RT-003', petugas: 'Dewi Lestari', pid: 'STF-004', status: 'terlambat', waktu: '09:15', jarak: '11.2 km', tsp: true },
  { id: 'RT-004', petugas: 'Ahmad Fauzi', pid: 'STF-003', status: 'selesai', waktu: '08:30', jarak: '8.6 km', tsp: true },
];

let OBSTACLES = [
  { zone: 'TPS-002 - AKSES', time: '10:42', msg: 'Jalan menuju TPS Pasar Legi tergenang banjir, kendaraan tidak bisa masuk.', reporter: 'Budi Santoso', pid: 'STF-001' },
  { zone: 'TPS-004 - DELAY', time: '09:15', msg: 'Kemacetan di Jl. Gotong Royong. ETA tertunda 30 menit.', reporter: 'Dewi Lestari', pid: 'STF-004' },
];

// State aplikasi
let appState = {
  currentUser: null,
  currentRole: 'admin',
  currentPage: 'dashboard',
  tspResult: null,
  selectedDepot: 'DEPOT',
  mapInstance: null,
};
