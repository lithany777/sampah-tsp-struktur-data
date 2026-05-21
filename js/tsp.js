// ===== ALGORITMA TSP =====
// Menggunakan: Nearest Neighbor Heuristic + 2-opt Improvement

/**
 * Hitung jarak Haversine antar dua koordinat (km)
 */
function haversine(a, b) {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const x = Math.sin(dLat/2)**2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1-x));
}
function toRad(d) { return d * Math.PI / 180; }

/**
 * Buat matriks jarak dari daftar node
 */
function buildDistMatrix(nodes) {
  const n = nodes.length;
  const mat = Array.from({length: n}, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      if (i !== j) mat[i][j] = haversine(nodes[i], nodes[j]);
  return mat;
}

/**
 * Nearest Neighbor Heuristic - mulai dari depot (index 0)
 * Mengembalikan tour + log setiap langkah
 */
function nearestNeighbor(dist, nodes) {
  const n = dist.length;
  const visited = new Array(n).fill(false);
  const tour = [0];
  visited[0] = true;

  const steps = []; // Log setiap langkah NN

  for (let step = 1; step < n; step++) {
    const last = tour[tour.length - 1];
    let nearest = -1, minD = Infinity;
    const candidates = [];

    for (let j = 0; j < n; j++) {
      if (!visited[j]) {
        candidates.push({ idx: j, dist: dist[last][j] });
        if (dist[last][j] < minD) {
          minD = dist[last][j]; nearest = j;
        }
      }
    }

    // Urutkan kandidat untuk log
    candidates.sort((a, b) => a.dist - b.dist);

    steps.push({
      step,
      from: last,
      fromName: nodes[last].nama || nodes[last].name,
      to: nearest,
      toName: nodes[nearest].nama || nodes[nearest].name,
      distance: parseFloat(minD.toFixed(4)),
      candidates: candidates.map(c => ({
        idx: c.idx,
        name: nodes[c.idx].nama || nodes[c.idx].name,
        dist: parseFloat(c.dist.toFixed(4)),
        chosen: c.idx === nearest,
      })),
      tourSoFar: [...tour, nearest].map(i => nodes[i].nama || nodes[i].name),
    });

    tour.push(nearest);
    visited[nearest] = true;
  }
  tour.push(0); // kembali ke depot

  steps.push({
    step: n,
    from: tour[n - 1],
    fromName: nodes[tour[n - 1]].nama || nodes[tour[n - 1]].name,
    to: 0,
    toName: nodes[0].nama || nodes[0].name,
    distance: parseFloat(dist[tour[n - 1]][0].toFixed(4)),
    candidates: [],
    isReturn: true,
    tourSoFar: tour.map(i => nodes[i].nama || nodes[i].name),
  });

  return { tour, steps };
}

/**
 * Hitung total jarak sebuah tour
 */
function tourLength(tour, dist) {
  let total = 0;
  for (let i = 0; i < tour.length - 1; i++)
    total += dist[tour[i]][tour[i+1]];
  return total;
}

/**
 * 2-opt improvement
 * Mengembalikan tour terbaik + log setiap swap yang berhasil meningkatkan solusi
 */
function twoOpt(tour, dist, nodes, maxIter = 500) {
  let improved = true, iter = 0;
  let best = [...tour];
  let bestLen = tourLength(best, dist);
  const swapLog = []; // Log setiap swap yang berhasil

  while (improved && iter < maxIter) {
    improved = false; iter++;
    for (let i = 1; i < best.length - 2; i++) {
      for (let j = i + 1; j < best.length - 1; j++) {
        // reverse segment i..j
        const newTour = [...best.slice(0, i), ...best.slice(i, j+1).reverse(), ...best.slice(j+1)];
        const newLen = tourLength(newTour, dist);
        if (newLen < bestLen - 1e-10) {
          const gain = bestLen - newLen;
          swapLog.push({
            iteration: iter,
            swapI: i,
            swapJ: j,
            nodeI: nodes[best[i]].nama || nodes[best[i]].name,
            nodeJ: nodes[best[j]].nama || nodes[best[j]].name,
            nodeIPrev: nodes[best[i - 1]].nama || nodes[best[i - 1]].name,
            nodeJNext: nodes[best[j + 1]] ? (nodes[best[j + 1]].nama || nodes[best[j + 1]].name) : nodes[0].nama || nodes[0].name,
            beforeLen: parseFloat(bestLen.toFixed(4)),
            afterLen: parseFloat(newLen.toFixed(4)),
            gain: parseFloat(gain.toFixed(4)),
            tourBefore: best.map(idx => nodes[idx].nama || nodes[idx].name),
            tourAfter: newTour.map(idx => nodes[idx].nama || nodes[idx].name),
          });
          best = newTour; bestLen = newLen; improved = true;
        }
      }
    }
  }
  return { tour: best, length: bestLen, iterations: iter, swapLog };
}

/**
 * Fungsi utama TSP
 * @param {Array} nodes - array of {id, name, lat, lng}
 * @param {String} startTime - Waktu mulai (default '07:00')
 * @returns {Object} hasil optimasi + log detail perhitungan
 */
function solveTSP(nodes, startTime = '07:00') {
  if (nodes.length < 2) return null;
  const dist = buildDistMatrix(nodes);

  // === FASE 1: Nearest Neighbor Heuristic ===
  const { tour: nnTour, steps: nnSteps } = nearestNeighbor(dist, nodes);
  const nnLen = tourLength(nnTour, dist);

  // === FASE 2: 2-opt Improvement ===
  const { tour: optTour, length: optLen, iterations, swapLog } = twoOpt(nnTour, dist, nodes);

  // Hitung waktu estimasi (avg speed 25 km/h + 10 menit/stop)
  const stopTime = (nodes.length - 1) * 10; // menit
  const driveTime = (optLen / 25) * 60;
  const totalMin = Math.round(stopTime + driveTime);

  // Susun sequence dengan detail
  const sequence = optTour.map((idx, pos) => ({
    position: pos,
    node: nodes[idx],
    distFromPrev: pos === 0 ? 0 : parseFloat(dist[optTour[pos-1]][idx].toFixed(2)),
    isDepot: idx === 0,
    isLast: pos === optTour.length - 1,
    estimatedTime: estimateArrival(startTime, pos, dist, optTour),
  }));

  // === LOG DETAIL MATRIKS JARAK ===
  const distMatrixLog = nodes.map((nodeA, i) =>
    nodes.map((nodeB, j) => ({
      from: nodeA.nama || nodeA.name,
      to: nodeB.nama || nodeB.name,
      dist: i === j ? 0 : parseFloat(dist[i][j].toFixed(4)),
    }))
  );

  return {
    tour: optTour,
    nodes,
    dist,
    sequence,
    totalDistance: parseFloat(optLen.toFixed(2)),
    nnDistance: parseFloat(nnLen.toFixed(2)),
    improvement: parseFloat(((nnLen - optLen) / nnLen * 100).toFixed(1)),
    totalMinutes: totalMin,
    iterations,
    stopCount: nodes.length - 1,

    // === DATA PERHITUNGAN DETAIL ===
    algorithmLog: {
      // Informasi umum
      totalNodes: nodes.length,
      startNode: nodes[0].nama || nodes[0].name,

      // Fase 1: Nearest Neighbor
      nnPhase: {
        totalDistance: parseFloat(nnLen.toFixed(4)),
        tourOrder: nnTour.map(i => nodes[i].nama || nodes[i].name),
        steps: nnSteps,
      },

      // Fase 2: 2-Opt
      twoOptPhase: {
        totalDistance: parseFloat(optLen.toFixed(4)),
        tourOrder: optTour.map(i => nodes[i].nama || nodes[i].name),
        iterations,
        swapCount: swapLog.length,
        swapLog,
        improvement: parseFloat(((nnLen - optLen) / nnLen * 100).toFixed(2)),
        savedKm: parseFloat((nnLen - optLen).toFixed(4)),
      },

      // Matriks jarak (sebagian)
      distMatrix: dist,
      distMatrixLog,
    },
  };
}

function estimateArrival(startTime, pos, dist, tour) {
  if (pos === 0) return startTime;
  let totalMin = 0;
  for (let i = 0; i < pos; i++) {
    totalMin += (dist[tour[i]][tour[i+1]] / 25) * 60 + 10;
  }
  const [h, m] = startTime.split(':').map(Number);
  const totalM = h * 60 + m + Math.round(totalMin);
  const hh = String(Math.floor(totalM / 60) % 24).padStart(2, '0');
  const mm = String(totalM % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatDuration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}j ${m}m` : `${m}m`;
}
