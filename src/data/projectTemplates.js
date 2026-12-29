/**
 * Galeri 4 Template Bangunan Siap Pakai dengan Koordinat Presisi (3D-PR4Y v37.0)
 * a) Rumah Subsidi Tipe 36 (1 Lantai)
 * b) Rumah Minimalis Tipe 45 (1 Lantai)
 * c) Rumah Modern Tipe 90 (2 Lantai + Tangga)
 * d) Ruko Komersial 3 Lantai
 */

function createStoryShell({
  levelId,
  baseY,
  L,
  W,
  H,
  isGround = false,
  isGlassFacade = false,
  seqRef,
}) {
  const els = [];
  const hL = L / 2;
  const hW = W / 2;
  const wallT = 0.2;
  const midY = Number((baseY + H / 2).toFixed(3));
  const id = (p) => p + '-' + (seqRef.n++);

  // Pelat Lantai
  els.push({
    id: id('tpl-fl'),
    type: 'floor',
    name: 'Pelat Lantai ' + levelId + ' (' + L + 'x' + W + 'm)',
    levelId,
    position: [0, Number((baseY - 0.08).toFixed(3)), 0],
    dimensions: [Number((L + 0.3).toFixed(2)), 0.16, Number((W + 0.3).toFixed(2))],
    rotation: [0, 0, 0],
    material: 'concrete',
    floorTileType: isGround ? 'granite_60' : 'wood_parquet',
    hostId: null,
  });

  // 4 Pondasi Tapak hanya di Lantai Dasar
  if (isGround) {
    [[-hL, hW], [hL, hW], [-hL, -hW], [hL, -hW]].forEach(([fx, fz], idx) => {
      els.push({
        id: id('tpl-fd'),
        type: 'foundation',
        name: 'Pondasi Tapak F' + (idx + 1),
        levelId,
        position: [fx, -0.45, fz],
        dimensions: [1.2, 0.4, 1.2],
        rotation: [0, 0, 0],
        material: 'concrete',
        hostId: null,
      });
    });
  }

  // 4 Kolom Struktur Sudut
  [[-hL, hW], [hL, hW], [-hL, -hW], [hL, -hW]].forEach(([cx, cz], idx) => {
    els.push({
      id: id('tpl-col'),
      type: 'column',
      name: 'Kolom ' + levelId + '-K' + (idx + 1),
      levelId,
      position: [cx, midY, cz],
      dimensions: [0.3, H, 0.3],
      rotation: [0, 0, 0],
      material: 'concrete',
      hostId: null,
    });
  });

  // 4 Dinding Keliling
  const wBack = id('tpl-wb');
  const wFront = id('tpl-wf');
  const wLeft = id('tpl-wl');
  const wRight = id('tpl-wr');

  els.push(
    {
      id: wBack,
      type: 'wall',
      name: 'Dinding Belakang ' + levelId,
      levelId,
      position: [0, midY, -hW],
      dimensions: [L, H, wallT],
      rotation: [0, 0, 0],
      material: 'brick',
      hostId: null,
    },
    {
      id: wFront,
      type: 'wall',
      name: 'Dinding Fasad ' + levelId,
      levelId,
      position: [0, midY, hW],
      dimensions: [L, H, wallT],
      rotation: [0, 0, 0],
      material: isGlassFacade ? 'curtain_wall_glass' : 'brick',
      wallStyle: isGlassFacade ? 'curtain_glass' : 'straight',
      hostId: null,
    },
    {
      id: wLeft,
      type: 'wall',
      name: 'Dinding Kiri ' + levelId,
      levelId,
      position: [-hL, midY, 0],
      dimensions: [W, H, wallT],
      rotation: [0, Math.PI / 2, 0],
      material: 'brick',
      hostId: null,
    },
    {
      id: wRight,
      type: 'wall',
      name: 'Dinding Kanan ' + levelId,
      levelId,
      position: [hL, midY, 0],
      dimensions: [W, H, wallT],
      rotation: [0, Math.PI / 2, 0],
      material: 'brick',
      hostId: null,
    }
  );

  // Pintu Utama di lantai dasar (jaga jarak bersih minimal 0.28m dari jendela fasad)
  const tplDoorW = Number(Math.min(1.0, Math.max(0.85, L * 0.22)).toFixed(2));
  const tplDoorX = Number((-L * 0.18).toFixed(2));
  if (isGround) {
    els.push({
      id: id('tpl-dr'),
      type: 'door',
      name: 'Pintu Utama ' + levelId,
      levelId,
      position: [tplDoorX, Number((baseY + 1.05).toFixed(3)), hW],
      dimensions: [tplDoorW, 2.1, 0.24],
      rotation: [0, 0, 0],
      material: 'wood',
      doorStyle: isGlassFacade ? 'sliding' : 'panel',
      hostId: wFront,
      offsetAlongWall: tplDoorX,
      sillHeight: 0,
    });
  }

  // Jendela Fasad & Belakang
  if (!isGlassFacade) {
    const minGap = 0.28;
    const maxWinW = isGround ? Math.max(0.6, hL - 0.15 - (tplDoorX + tplDoorW / 2 + minGap)) : Math.max(0.8, L - 0.4);
    const tplWinFW = Number(Math.min(1.4, maxWinW).toFixed(2));
    let tplWinFX = Number((L * 0.22).toFixed(2));
    if (isGround) {
      const minWinX = tplDoorX + tplDoorW / 2 + minGap + tplWinFW / 2;
      const maxWinX = hL - 0.12 - tplWinFW / 2;
      tplWinFX = Number(Math.max(minWinX, Math.min(maxWinX, tplWinFX)).toFixed(2));
    }
    if (!isGround || tplWinFX - tplWinFW / 2 >= tplDoorX + tplDoorW / 2 + minGap - 0.01) {
      els.push({
        id: id('tpl-wnf'),
        type: 'window',
        name: 'Jendela Fasad ' + levelId,
        levelId,
        position: [tplWinFX, Number((baseY + 1.55).toFixed(3)), hW],
        dimensions: [tplWinFW, 1.3, 0.24],
        rotation: [0, 0, 0],
        material: 'glass',
        windowStyle: 'casement',
        hostId: wFront,
        offsetAlongWall: tplWinFX,
        sillHeight: 0.9,
      });
    }
    els.push({
      id: id('tpl-wnb'),
      type: 'window',
      name: 'Jendela Belakang ' + levelId,
      levelId,
      position: [0, Number((baseY + 1.55).toFixed(3)), -hW],
      dimensions: [Number(Math.min(1.4, Math.max(0.7, L - 0.6)).toFixed(2)), 1.2, 0.24],
      rotation: [0, 0, 0],
      material: 'glass',
      windowStyle: 'casement',
      hostId: wBack,
      offsetAlongWall: 0,
      sillHeight: 0.95,
    });
  }

  // Balok Ring & Plafon
  els.push(
    {
      id: id('tpl-bm'),
      type: 'beam',
      name: 'Balok Ring ' + levelId,
      levelId,
      position: [0, Number((baseY + H - 0.15).toFixed(3)), hW],
      dimensions: [Number((L - 0.2).toFixed(2)), 0.3, 0.22],
      rotation: [0, 0, 0],
      material: 'concrete',
      hostId: null,
    },
    {
      id: id('tpl-cl'),
      type: 'ceiling',
      name: 'Plafon ' + levelId,
      levelId,
      position: [0, Number((baseY + H - 0.06).toFixed(3)), 0],
      dimensions: [L, 0.12, W],
      rotation: [0, 0, 0],
      material: 'ceiling_gypsum',
      ceilingStyle: 'drop_led',
      hasDownlights: true,
      hostId: null,
    }
  );

  return { els, wallIds: { wBack, wFront, wLeft, wRight } };
}

export const COMMERCIAL_PROJECT_TEMPLATES = [
  {
    id: 'rumah_subsidi_36',
    name: 'Rumah Subsidi Tipe 36',
    subtitle: '1 Lantai • 6.0 × 6.0 m • 2 KT, 1 KM',
    stories: 1,
    areaM2: 36,
    dimensions: [6.0, 6.0, 3.2],
    tag: 'Subsidi FLPP',
    description: 'Denah efisien 1 lantai dengan 2 kamar tidur, ruang tamu, kamar mandi, dinding sekat, pintu, jendela, pelat lantai & atap pelana genteng.',
    build: () => {
      const seq = { n: 1 };
      const L = 6.0, W = 6.0, H = 3.2;
      const levels = [
        { id: 'L1', name: 'Level 1 - Lantai Dasar', elevation: 0 },
        { id: 'L2', name: 'Level 2 - Atap', elevation: H },
      ];
      const shell = createStoryShell({ levelId: 'L1', baseY: 0, L, W, H, isGround: true, seqRef: seq });
      const elements = [
        ...shell.els,
        // Sekat ruang tidur & kamar mandi
        { id: 'tpl-pt-1', type: 'wall', name: 'Sekat Kamar Tidur', levelId: 'L1', position: [-0.3, H / 2, -0.5], dimensions: [4.8, H, 0.15], rotation: [0, Math.PI / 2, 0], material: 'brick', hostId: null },
        { id: 'tpl-pt-2', type: 'wall', name: 'Sekat Pembatas KT 1-2', levelId: 'L1', position: [-1.65, H / 2, 0], dimensions: [2.7, H, 0.15], rotation: [0, 0, 0], material: 'brick', hostId: null },
        { id: 'tpl-rm-1', type: 'room', name: 'Ruang Tamu', levelId: 'L1', position: [1.35, 0.04, 0.4], dimensions: [2.8, 0.05, 4.6], rotation: [0, 0, 0], material: 'room_granite', hostId: null },
        {
          id: 'tpl-roof-36', type: 'roof', name: 'Atap Pelana Tipe 36', levelId: 'L2',
          position: [0, Number((H + 0.95).toFixed(3)), 0], dimensions: [7.4, 1.9, 7.4], rotation: [0, 0, 0],
          material: 'roofTile', roofStyle: 'gable', roofCoveringType: 'tile', tileStyle: 'genteng_morando',
          roofTrussType: 'baja_ringan', pitchDeg: 26, overhang: 0.7, ridgeAxis: 'x', hostId: null,
        },
      ];
      return { levels, elements, projectName: 'Rumah Subsidi Tipe 36 (6x6m)' };
    },
  },
  {
    id: 'rumah_minimalis_45',
    name: 'Rumah Minimalis Tipe 45',
    subtitle: '1 Lantai • 7.5 × 6.0 m • 2 KT, Dapur, Teras',
    stories: 1,
    areaM2: 45,
    dimensions: [7.5, 6.0, 3.4],
    tag: 'Minimalis Populer',
    description: 'Hunian 1 lantai modern dengan ruang keluarga lega, 2 kamar tidur, area dapur, jendela sudut & atap limas baja ringan.',
    build: () => {
      const seq = { n: 1 };
      const L = 7.5, W = 6.0, H = 3.4;
      const levels = [
        { id: 'L1', name: 'Level 1 - Lantai Dasar', elevation: 0 },
        { id: 'L2', name: 'Level 2 - Atap', elevation: H },
      ];
      const shell = createStoryShell({ levelId: 'L1', baseY: 0, L, W, H, isGround: true, seqRef: seq });
      const elements = [
        ...shell.els,
        { id: 'tpl45-pt-1', type: 'wall', name: 'Sekat Area Tidur', levelId: 'L1', position: [-0.6, H / 2, -0.3], dimensions: [5.2, H, 0.15], rotation: [0, Math.PI / 2, 0], material: 'brick', hostId: null },
        { id: 'tpl45-pt-2', type: 'wall', name: 'Sekat Kamar 1 & 2', levelId: 'L1', position: [-2.15, H / 2, 0], dimensions: [3.1, H, 0.15], rotation: [0, 0, 0], material: 'brick', hostId: null },
        { id: 'tpl45-rm-1', type: 'room', name: 'Ruang Keluarga & Dapur', levelId: 'L1', position: [1.55, 0.04, 0], dimensions: [3.9, 0.05, 5.2], rotation: [0, 0, 0], material: 'room_granite', hostId: null },
        {
          id: 'tpl-roof-45', type: 'roof', name: 'Atap Limas Tipe 45', levelId: 'L2',
          position: [0, Number((H + 1.05).toFixed(3)), 0], dimensions: [8.9, 2.1, 7.4], rotation: [0, 0, 0],
          material: 'roofTile', roofStyle: 'hip', roofCoveringType: 'tile', tileStyle: 'genteng_beton_flat',
          roofTrussType: 'baja_ringan', pitchDeg: 26, overhang: 0.7, ridgeAxis: 'x', hostId: null,
        },
      ];
      return { levels, elements, projectName: 'Rumah Minimalis Tipe 45 (7.5x6m)' };
    },
  },
  {
    id: 'rumah_modern_90',
    name: 'Rumah Modern Tipe 90',
    subtitle: '2 Lantai + Tangga • 8.0 × 6.0 m • 3 KT, 2 KM',
    stories: 2,
    areaM2: 96,
    dimensions: [8.0, 6.0, 3.5],
    tag: '2 Lantai + Tangga',
    description: 'Rumah modern 2 lantai utuh lengkap dengan Tangga Bentuk-U menghubungkan L1 ke L2, void tangga otomatis, kolom, balok & atap limas.',
    build: () => {
      const seq = { n: 1 };
      const L = 8.0, W = 6.0, H = 3.5;
      const levels = [
        { id: 'L1', name: 'Level 1 - Lantai Dasar', elevation: 0 },
        { id: 'L2', name: 'Level 2 - Lantai Atas', elevation: H },
        { id: 'L3', name: 'Level 3 - Atap', elevation: H * 2 },
      ];
      const l1 = createStoryShell({ levelId: 'L1', baseY: 0, L, W, H, isGround: true, seqRef: seq });
      const l2 = createStoryShell({ levelId: 'L2', baseY: H, L, W, H, isGround: false, seqRef: seq });
      const elements = [
        ...l1.els,
        ...l2.els,
        { id: 'tpl90-pt-1', type: 'wall', name: 'Sekat Kamar L1', levelId: 'L1', position: [-0.8, H / 2, -0.5], dimensions: [4.8, H, 0.15], rotation: [0, Math.PI / 2, 0], material: 'brick', hostId: null },
        { id: 'tpl90-pt-2', type: 'wall', name: 'Sekat Kamar L2', levelId: 'L2', position: [-0.8, H + H / 2, 0], dimensions: [5.6, H, 0.15], rotation: [0, Math.PI / 2, 0], material: 'brick', hostId: null },
        {
          id: 'tpl90-stair-1', type: 'stair', name: 'Tangga Utama L1 -> L2', levelId: 'L1',
          baseLevelId: 'L1', topLevelId: 'L2', stairStyle: 'u_shape',
          position: [2.45, Number((H / 2).toFixed(3)), -0.2], dimensions: [2.1, H, 2.8],
          rotation: [0, 0, 0], material: 'concrete', stairWidth: 1.0, hostId: null,
        },
        {
          id: 'tpl-roof-90', type: 'roof', name: 'Atap Limas Tipe 90', levelId: 'L3',
          position: [0, Number((H * 2 + 1.05).toFixed(3)), 0], dimensions: [9.4, 2.1, 7.4], rotation: [0, 0, 0],
          material: 'roofTile', roofStyle: 'hip', roofCoveringType: 'tile', tileStyle: 'genteng_keramik_glazur',
          roofTrussType: 'baja_ringan', pitchDeg: 26, overhang: 0.7, ridgeAxis: 'x', hostId: null,
        },
      ];
      return { levels, elements, projectName: 'Rumah Modern Tipe 90 (2 Lantai)' };
    },
  },
  {
    id: 'ruko_komersial_3lt',
    name: 'Ruko Komersial 3 Lantai',
    subtitle: '3 Lantai + 2 Tangga • 5.0 × 12.0 m • Fasad Kaca',
    stories: 3,
    areaM2: 180,
    dimensions: [5.0, 12.0, 3.6],
    tag: 'Komersial 3 Lt',
    description: 'Bangunan ruko komersial 3 lantai dengan fasad dinding kaca aluminium, 2 tangga menerus L1->L2->L3, struktur kolom-balok & atap spandek 5.',
    build: () => {
      const seq = { n: 1 };
      const L = 5.0, W = 12.0, H = 3.6;
      const levels = [
        { id: 'L1', name: 'Level 1 - Area Usaha', elevation: 0 },
        { id: 'L2', name: 'Level 2 - Kantor / Operasional', elevation: H },
        { id: 'L3', name: 'Level 3 - Hunian / Gudang', elevation: Number((H * 2).toFixed(2)) },
        { id: 'L4', name: 'Level 4 - Atap Dak & Spandek', elevation: Number((H * 3).toFixed(2)) },
      ];
      const l1 = createStoryShell({ levelId: 'L1', baseY: 0, L, W, H, isGround: true, isGlassFacade: true, seqRef: seq });
      const l2 = createStoryShell({ levelId: 'L2', baseY: H, L, W, H, isGround: false, isGlassFacade: true, seqRef: seq });
      const l3 = createStoryShell({ levelId: 'L3', baseY: H * 2, L, W, H, isGround: false, isGlassFacade: true, seqRef: seq });
      const elements = [
        ...l1.els,
        ...l2.els,
        ...l3.els,
        {
          id: 'tplrk-stair-1', type: 'stair', name: 'Tangga Ruko L1 -> L2', levelId: 'L1',
          baseLevelId: 'L1', topLevelId: 'L2', stairStyle: 'u_shape',
          position: [1.15, Number((H / 2).toFixed(3)), -3.0], dimensions: [1.85, H, 2.8],
          rotation: [0, 0, 0], material: 'concrete', stairWidth: 0.92, autoVoidCutout: true, voidMargin: 0.1, hasVoidRailing: true, hostId: null,
        },
        {
          id: 'tplrk-stair-2', type: 'stair', name: 'Tangga Ruko L2 -> L3', levelId: 'L2',
          baseLevelId: 'L2', topLevelId: 'L3', stairStyle: 'u_shape',
          position: [1.15, Number((H + H / 2).toFixed(3)), -3.0], dimensions: [1.85, H, 2.8],
          rotation: [0, 0, 0], material: 'concrete', stairWidth: 0.92, autoVoidCutout: true, voidMargin: 0.1, hasVoidRailing: true, hostId: null,
        },
        {
          id: 'tpl-roof-ruko', type: 'roof', name: 'Atap Spandek Ruko 3Lt', levelId: 'L4',
          position: [0, Number((H * 3 + 0.65).toFixed(3)), 0], dimensions: [6.0, 1.3, 13.0], rotation: [0, 0, 0],
          material: 'roofTile', roofStyle: 'shed', roofCoveringType: 'seng', sengStyle: 'spandek_gelombang_5',
          roofTrussType: 'baja_wf', pitchDeg: 12, overhang: 0.5, ridgeAxis: 'x', hostId: null,
        },
      ];
      return { levels, elements, projectName: 'Ruko Komersial 3 Lantai (5x12m)' };
    },
  },
  {
    id: 'rumah_tipe_60',
    name: 'Rumah Tipe 60 Modern',
    subtitle: '1 Lantai • 8.0 × 9.0 m • 3 KT, 1 KM, Teras',
    stories: 1,
    areaM2: 60,
    dimensions: [8.0, 9.0, 3.2],
    tag: 'Populer',
    description: 'Denah keluarga modern lengkap dengan 3 kamar tidur, ruang tamu luas, dapur, kamar mandi, plafon drop LED, & elevasi teras depan.',
    build: () => {
      const seq = { n: 1 };
      const L = 8.0, W = 9.0, H = 3.2;
      const levels = [
        { id: 'L1', name: 'Level 1 - Lantai Dasar', elevation: 0 },
        { id: 'L2', name: 'Level 2 - Atap', elevation: H },
      ];
      const shell = createStoryShell({ levelId: 'L1', baseY: 0, L, W, H, isGround: true, seqRef: seq });
      shell.els[0].elevationZones = [{ id: 'ez-teras-60', side: 'south', widthM: 1.5, deltaY: -0.1, label: 'Depan (+Z)' }];
      shell.els[0].showCustomGrid = true;
      const elements = [
        ...shell.els,
        { id: 't60-pt-1', type: 'wall', name: 'Sekat Tengah', levelId: 'L1', position: [-0.5, H / 2, 0], dimensions: [8.6, H, 0.16], rotation: [0, Math.PI / 2, 0], material: 'aci_plaster', hostId: null },
        { id: 't60-pt-2', type: 'wall', name: 'Sekat KT 1-2', levelId: 'L1', position: [-2.25, H / 2, -1.0], dimensions: [3.3, H, 0.16], rotation: [0, 0, 0], material: 'aci_plaster', hostId: null },
        { id: 't60-pt-3', type: 'wall', name: 'Sekat KT 3 / KM', levelId: 'L1', position: [-2.25, H / 2, 2.0], dimensions: [3.3, H, 0.16], rotation: [0, 0, 0], material: 'aci_plaster', hostId: null },
        { id: 't60-rm-1', type: 'room', name: 'Ruang Keluarga', levelId: 'L1', position: [1.75, 0.04, 0], dimensions: [4.2, 0.05, 8.4], rotation: [0, 0, 0], material: 'room_granite', hostId: null },
        {
          id: 't60-roof', type: 'roof', name: 'Atap Limas Tipe 60', levelId: 'L2',
          position: [0, Number((H + 1.05).toFixed(3)), 0], dimensions: [9.2, 2.1, 10.2], rotation: [0, 0, 0],
          material: 'roofTile', roofStyle: 'hip', roofCoveringType: 'tile', tileStyle: 'genteng_morando',
          roofTrussType: 'baja_ringan', pitchDeg: 26, overhang: 0.6, ridgeAxis: 'z', hostId: null,
        },
      ];
      return { levels, elements, projectName: 'Rumah Tipe 60 Modern (8x9m)' };
    },
  },
  {
    id: 'rumah_tipe_72',
    name: 'Rumah Tipe 72 Tropical',
    subtitle: '1 Lantai • 8.0 × 12.0 m • 3 KT, 2 KM, Teras',
    stories: 1,
    areaM2: 72,
    dimensions: [8.0, 12.0, 3.4],
    tag: 'Tropical',
    description: 'Hunian lapang bergaya tropical modern dengan sirkulasi udara silang, plafon drop LED tinggi 3.4 m, & zona elevasi teras depan/belakang.',
    build: () => {
      const seq = { n: 1 };
      const L = 8.0, W = 12.0, H = 3.4;
      const levels = [
        { id: 'L1', name: 'Level 1 - Lantai Dasar', elevation: 0 },
        { id: 'L2', name: 'Level 2 - Atap', elevation: H },
      ];
      const shell = createStoryShell({ levelId: 'L1', baseY: 0, L, W, H, isGround: true, seqRef: seq });
      shell.els[0].elevationZones = [{ id: 'ez-teras-72', side: 'south', widthM: 2.0, deltaY: -0.1, label: 'Depan (+Z)' }];
      shell.els[0].gridStepX = 1.0;
      shell.els[0].gridStepZ = 1.5;
      const elements = [
        ...shell.els,
        { id: 't72-pt-1', type: 'wall', name: 'Sekat Utama', levelId: 'L1', position: [0, H / 2, 0], dimensions: [11.6, H, 0.16], rotation: [0, Math.PI / 2, 0], material: 'aci_plaster', hostId: null },
        { id: 't72-pt-2', type: 'wall', name: 'Sekat KT 1-2', levelId: 'L1', position: [-2.0, H / 2, -1.5], dimensions: [3.8, H, 0.16], rotation: [0, 0, 0], material: 'aci_plaster', hostId: null },
        { id: 't72-pt-3', type: 'wall', name: 'Sekat KT 3 / Servis', levelId: 'L1', position: [-2.0, H / 2, 2.5], dimensions: [3.8, H, 0.16], rotation: [0, 0, 0], material: 'aci_plaster', hostId: null },
        { id: 't72-rm-1', type: 'room', name: 'Ruang Tamu & Makan', levelId: 'L1', position: [2.0, 0.04, 0], dimensions: [3.7, 0.05, 11.4], rotation: [0, 0, 0], material: 'marble', hostId: null },
        {
          id: 't72-roof', type: 'roof', name: 'Atap Limas Tipe 72', levelId: 'L2',
          position: [0, Number((H + 1.15).toFixed(3)), 0], dimensions: [9.4, 2.3, 13.4], rotation: [0, 0, 0],
          material: 'roofTile', roofStyle: 'hip', roofCoveringType: 'tile', tileStyle: 'genteng_morando',
          roofTrussType: 'baja_ringan', pitchDeg: 27, overhang: 0.7, ridgeAxis: 'z', hostId: null,
        },
      ];
      return { levels, elements, projectName: 'Rumah Tipe 72 Tropical (8x12m)' };
    },
  },
  {
    id: 'kos_kosan_4_kamar',
    name: 'Kos-kosan 4 Kamar',
    subtitle: '1 Lantai • 8.0 × 12.0 m • 4 Kamar + Koridor',
    stories: 1,
    areaM2: 96,
    dimensions: [8.0, 12.0, 3.2],
    tag: 'Investasi',
    description: 'Layout rumah kos efisien 4 kamar dengan koridor tengah 1.8 m, siap dikembangkan jadi 2 lantai.',
    build: () => {
      const seq = { n: 1 };
      const L = 8.0, W = 12.0, H = 3.2;
      const levels = [
        { id: 'L1', name: 'Level 1 - 4 Kamar Kos', elevation: 0 },
        { id: 'L2', name: 'Level 2 - Atap', elevation: H },
      ];
      const shell = createStoryShell({ levelId: 'L1', baseY: 0, L, W, H, isGround: true, seqRef: seq });
      const elements = [
        ...shell.els,
        { id: 'tkos-k1', type: 'wall', name: 'Dinding Koridor Kiri', levelId: 'L1', position: [-0.9, H / 2, 0], dimensions: [11.6, H, 0.16], rotation: [0, Math.PI / 2, 0], material: 'aci_plaster', hostId: null },
        { id: 'tkos-k2', type: 'wall', name: 'Dinding Koridor Kanan', levelId: 'L1', position: [0.9, H / 2, 0], dimensions: [11.6, H, 0.16], rotation: [0, Math.PI / 2, 0], material: 'aci_plaster', hostId: null },
        { id: 'tkos-s1', type: 'wall', name: 'Sekat Kamar Kiri', levelId: 'L1', position: [-2.45, H / 2, 0], dimensions: [2.9, H, 0.16], rotation: [0, 0, 0], material: 'aci_plaster', hostId: null },
        { id: 'tkos-s2', type: 'wall', name: 'Sekat Kamar Kanan', levelId: 'L1', position: [2.45, H / 2, 0], dimensions: [2.9, H, 0.16], rotation: [0, 0, 0], material: 'aci_plaster', hostId: null },
        { id: 'tkos-rm1', type: 'room', name: 'Koridor Tengah', levelId: 'L1', position: [0, 0.04, 0], dimensions: [1.6, 0.05, 11.4], rotation: [0, 0, 0], material: 'room_granite', hostId: null },
        {
          id: 'tkos-roof', type: 'roof', name: 'Atap Pelana Kos-kosan', levelId: 'L2',
          position: [0, Number((H + 1.05).toFixed(3)), 0], dimensions: [9.2, 2.1, 13.2], rotation: [0, 0, 0],
          material: 'roofTile', roofStyle: 'gable', roofCoveringType: 'tile', tileStyle: 'genteng_morando',
          roofTrussType: 'baja_ringan', pitchDeg: 25, overhang: 0.6, ridgeAxis: 'z', hostId: null,
        },
      ];
      return { levels, elements, projectName: 'Kos-kosan 4 Kamar (8x12m)' };
    },
  },
];
