/**
 * Traffic Flow & Tropical Natural Ventilation Heatmap + Comfort Score (0-100)
 * -------------------------------------------------------------------------------
 * Menganalisis:
 * 1. Cross-Ventilation (bukaan jendela/pintu lintas sisi mata angin N/S/E/W)
 * 2. Window-to-Wall Ratio (WWR) untuk pencahayaan alami & efisiensi termal tropis
 * 3. Traffic Flow & Bottleneck (jarak sirkulasi pintu-ruang & deteksi ruang tanpa pintu)
 * 4. Grid Heatmap 2D siap-render + Comfort Score (0-100)
 */

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const r1 = (v) => Math.round((Number(v) || 0) * 10) / 10;

export function analyzeTrafficAndVentilation(elements = [], levels = []) {
  const walls = (elements || []).filter((e) => e.type === 'wall' || e.type === 'glassWall');
  const windows = (elements || []).filter((e) => e.type === 'window' || e.type === 'glassWall');
  const doors = (elements || []).filter((e) => e.type === 'door');
  const rooms = (elements || []).filter((e) => e.type === 'room');

  // Hitung bounding box bangunan (XZ)
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const geomEls = [...walls, ...rooms, ...windows, ...doors];
  for (const el of geomEls) {
    const px = Number(el.position?.[0]) || 0;
    const pz = Number(el.position?.[2]) || 0;
    const w = Number(el.dimensions?.[0]) || 1;
    const d = Number(el.dimensions?.[2]) || 1;
    minX = Math.min(minX, px - w / 2);
    maxX = Math.max(maxX, px + w / 2);
    minZ = Math.min(minZ, pz - d / 2);
    maxZ = Math.max(maxZ, pz + d / 2);
  }
  if (!Number.isFinite(minX)) {
    minX = -5;
    maxX = 5;
    minZ = -5;
    maxZ = 5;
  }
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const spanX = Math.max(2, maxX - minX);
  const spanZ = Math.max(2, maxZ - minZ);

  // 1. Sebaran bukaan pada 4 sisi mata angin (Utara -Z, Selatan +Z, Timur +X, Barat -X)
  const openingsBySide = { north: 0, south: 0, east: 0, west: 0 };
  let totalOpeningAreaM2 = 0;
  for (const op of [...windows, ...doors]) {
    const px = Number(op.position?.[0]) || 0;
    const pz = Number(op.position?.[2]) || 0;
    const w = Number(op.dimensions?.[0]) || 0.9;
    const h = Number(op.dimensions?.[1]) || (op.type === 'door' ? 2.1 : 1.2);
    totalOpeningAreaM2 += w * h;

    const relX = (px - cx) / (spanX / 2);
    const relZ = (pz - cz) / (spanZ / 2);
    if (Math.abs(relZ) >= Math.abs(relX)) {
      if (relZ < 0) openingsBySide.north += 1;
      else openingsBySide.south += 1;
    } else {
      if (relX > 0) openingsBySide.east += 1;
      else openingsBySide.west += 1;
    }
  }

  let totalWallAreaM2 = 0;
  for (const w of walls) {
    totalWallAreaM2 += (Number(w.dimensions?.[0]) || 1) * (Number(w.dimensions?.[1]) || 3);
  }
  const wwrPct = totalWallAreaM2 > 0 ? r1((totalOpeningAreaM2 / totalWallAreaM2) * 100) : 0;

  // Cross-ventilation terjadi jika ada bukaan berhadapan (Utara+Selatan atau Timur+Barat)
  const hasNSFlow = openingsBySide.north > 0 && openingsBySide.south > 0;
  const hasEWFlow = openingsBySide.east > 0 && openingsBySide.west > 0;
  const activeSides = Object.values(openingsBySide).filter((c) => c > 0).length;

  let ventilationScore = 40;
  if (hasNSFlow) ventilationScore += 25;
  if (hasEWFlow) ventilationScore += 20;
  if (activeSides >= 3) ventilationScore += 10;
  if (wwrPct >= 15 && wwrPct <= 40) ventilationScore += 5;
  ventilationScore = clamp(Math.round(ventilationScore), 0, 100);

  // Daylight score berdasarkan WWR ideal iklim tropis (15%-35% optimal; >55% terlalu panas)
  let daylightScore = 50;
  if (wwrPct >= 15 && wwrPct <= 38) daylightScore = 92;
  else if (wwrPct >= 10 && wwrPct <= 48) daylightScore = 78;
  else if (wwrPct > 48) daylightScore = 65; // risiko silau & solar heat gain
  else daylightScore = clamp(Math.round(35 + wwrPct * 3), 25, 70);

  // 2. Traffic Flow & Bottleneck Check
  const narrowDoors = doors.filter((d) => (Number(d.dimensions?.[0]) || 0.9) < 0.75);
  const isolatedRooms = rooms.filter((rm) => {
    const rx = Number(rm.position?.[0]) || 0;
    const rz = Number(rm.position?.[2]) || 0;
    const rw = Number(rm.dimensions?.[0]) || 3;
    const rd = Number(rm.dimensions?.[2]) || 3;
    const radius = Math.hypot(rw / 2, rd / 2) + 1.2;
    return !doors.some((dr) => {
      if (dr.levelId && rm.levelId && dr.levelId !== rm.levelId) return false;
      return Math.hypot((dr.position?.[0] || 0) - rx, (dr.position?.[2] || 0) - rz) <= radius;
    });
  });

  let circulationScore = 95;
  circulationScore -= narrowDoors.length * 10;
  circulationScore -= isolatedRooms.length * 15;
  if (doors.length === 0 && rooms.length > 0) circulationScore -= 30;
  circulationScore = clamp(Math.round(circulationScore), 20, 100);

  // 3. Comfort Score Total (0-100)
  const comfortScore = clamp(
    Math.round(ventilationScore * 0.45 + daylightScore * 0.3 + circulationScore * 0.25),
    0,
    100
  );
  const thermalGrade = comfortScore >= 85 ? 'A' : comfortScore >= 70 ? 'B' : comfortScore >= 55 ? 'C' : 'D';

  // 4. Grid Heatmap 2D (8x6 sel) untuk visualisasi airflow & kepadatan sirkulasi
  const cols = 8;
  const rows = 6;
  const heatmapCells = [];
  const airflowSources = [...windows, ...doors];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const gx = minX + ((c + 0.5) / cols) * spanX;
      const gz = minZ + ((r + 0.5) / rows) * spanZ;
      let airIntensity = 0.15;
      for (const src of airflowSources) {
        const dist = Math.hypot((src.position?.[0] || 0) - gx, (src.position?.[2] || 0) - gz);
        airIntensity += Math.exp(-(dist * dist) / (spanX * 1.1)) * 0.42;
      }
      let trafficIntensity = 0.1;
      for (const dr of doors) {
        const dist = Math.hypot((dr.position?.[0] || 0) - gx, (dr.position?.[2] || 0) - gz);
        trafficIntensity += Math.exp(-(dist * dist) / 4.5) * 0.65;
      }
      heatmapCells.push({
        col: c,
        row: r,
        airflow: clamp(Math.round(airIntensity * 100) / 100, 0, 1),
        traffic: clamp(Math.round(trafficIntensity * 100) / 100, 0, 1),
      });
    }
  }

  // Rekomendasi 0-Token
  const recommendations = [];
  if (!hasNSFlow && !hasEWFlow) {
    recommendations.push('Tambahkan jendela di sisi dinding berlawanan (Utara-Selatan atau Timur-Barat) untuk mengaktifkan aliran angin silang (cross-ventilation).');
  }
  if (wwrPct < 15) {
    recommendations.push(`Rasio bukaan terhadap dinding (${wwrPct}%) masih rendah; target ideal tropis adalah 15%–35% agar ruangan terang & tidak lembap.`);
  } else if (wwrPct > 45) {
    recommendations.push(`Rasio bukaan (${wwrPct}%) sangat tinggi; pertimbangkan overstek/kanopi peneduh di sisi Barat & Timur agar ruangan tidak panas sore hari.`);
  }
  if (narrowDoors.length > 0) {
    recommendations.push(`${narrowDoors.length} pintu memiliki lebar < 75 cm; perlebar minimal 80–90 cm untuk sirkulasi ergonomis.`);
  }
  if (isolatedRooms.length > 0) {
    recommendations.push(`${isolatedRooms.length} ruang belum terdeteksi memiliki akses pintu terdekat (${isolatedRooms.map((r) => r.name || r.id).slice(0, 3).join(', ')}).`);
  }
  if (recommendations.length === 0) {
    recommendations.push('Aliran angin silang, rasio bukaan tropis, dan sirkulasi pintu sudah berada pada kondisi optimal.');
  }

  return {
    comfortScore,
    thermalGrade,
    ventilationScore,
    daylightScore,
    circulationScore,
    wwrPct,
    hasCrossVentilation: hasNSFlow || hasEWFlow,
    openingsBySide,
    narrowDoorCount: narrowDoors.length,
    isolatedRoomCount: isolatedRooms.length,
    grid: { cols, rows, cells: heatmapCells },
    recommendations,
    levelCount: Math.max(1, (levels || []).length),
  };
}
