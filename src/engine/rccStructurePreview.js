/**
 * src/engine/rccStructurePreview.js
 * Pure lightweight geometry descriptor builder for RCC Structural Anatomy
 * (inspired by MUZWalls):
 *  - Footing pads (Pondasi Cakar Ayam) + Pedestal bases
 *  - Vertical Column Rebar Bars + protruding Stek Dowels (for floor continuity)
 *  - Horizontal Stirrup / Sengkang Ties
 *  - Roof Light-Steel Truss chords & web diagonals
 *
 * Designed specifically for Three.js `InstancedMesh` rendering (1 draw call per part type)
 * and LAZY-BUILT only when X-Ray / Structure / Exploded View is turned ON.
 */

function round3(n) {
  return Math.round(n * 1000) / 1000;
}

/**
 * Generates instanced transform descriptors for footings, pedestals, rebar vertical bars,
 * protruding stek dowels, stirrup ties, and roof trusses from any BIM element list.
 */
export function buildRccAnatomyDescriptors(elements = [], options = {}) {
  const { includeRoofTrusses = true, includeRebarCages = true } = options;
  const footings = [];
  const rebarBars = [];
  const stirrups = [];
  const roofTrusses = [];

  for (const el of elements) {
    if (!el || el.hidden || !el.position || !el.dimensions) continue;
    const [px = 0, py = 0, pz = 0] = el.position;
    const [w = 0.25, h = 3.2, d = 0.25] = el.dimensions;

    // Columns -> Footing Pad (at ground base) + 4 Corner Vertical Rebar Bars + Protruding Stek + Stirrups
    if (includeRebarCages && el.type === 'column') {
      const colW = Math.max(0.14, Math.min(1.2, Number(w) || 0.25));
      const colD = Math.max(0.14, Math.min(1.2, Number(d) || 0.25));
      const colH = Math.max(0.4, Number(h) || 3.2);
      const bottomY = py - colH * 0.5;
      const topY = py + colH * 0.5;
      const cover = Math.min(0.035, Math.min(colW, colD) * 0.18);
      const stekH = 0.55; // Protruding dowel bars above column head

      // Footing pad (cakar ayam) only for columns starting near ground (Y <= 0.6)
      if (bottomY <= 0.6) {
        const padSize = Math.max(0.85, Math.max(colW, colD) * 3.4);
        footings.push({
          position: [round3(px), round3(bottomY - 0.14), round3(pz)],
          scale: [round3(padSize), 0.22, round3(padSize)],
        });
      }

      // 4 vertical corner rebar bars extending through column + protruding stek dowel
      const totalBarH = colH + stekH;
      const barMidY = (bottomY + topY + stekH) * 0.5;
      const rx = Math.max(0.04, colW * 0.5 - cover);
      const rz = Math.max(0.04, colD * 0.5 - cover);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          rebarBars.push({
            position: [round3(px + sx * rx), round3(barMidY), round3(pz + sz * rz)],
            scale: [0.018, round3(totalBarH), 0.018],
          });
        }
      }

      // Stirrups / sengkang rings spaced every 0.38m (compact count for ultra-lightweight rendering)
      const count = Math.max(4, Math.min(12, Math.floor(colH / 0.38)));
      for (let i = 0; i <= count; i++) {
        const sy = bottomY + 0.15 + ((colH - 0.3) * i) / Math.max(1, count);
        stirrups.push({
          position: [round3(px), round3(sy), round3(pz)],
          scale: [round3(rx * 2 + 0.016), 0.012, round3(rz * 2 + 0.016)],
        });
      }
    }

    // Beams / Sloof -> 2 top + 2 bottom horizontal longitudinal rebars
    if (includeRebarCages && (el.type === 'beam' || el.type === 'foundation')) {
      const bw = Math.max(0.4, Number(w) || 3);
      const bh = Math.max(0.16, Number(h) || 0.3);
      const bd = Math.max(0.12, Number(d) || 0.2);
      const ry = Number(el.rotation?.[1]) || 0;
      const cos = Math.cos(ry);
      const sin = Math.sin(ry);
      const halfD = Math.max(0.03, bd * 0.5 - 0.03);
      const halfH = Math.max(0.04, bh * 0.5 - 0.035);
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const lx = 0;
          const lz = sz * halfD;
          rebarBars.push({
            position: [round3(px + lx * cos + lz * sin), round3(py + sy * halfH), round3(pz - lx * sin + lz * cos)],
            scale: [round3(bw), 0.015, 0.015],
            rotationY: ry,
          });
        }
      }
    }

    // Roofs -> Style-aware lightweight steel kuda-kuda truss chords (hip tapers cleanly, gable stays rectangular, flat/dome skipped)
    if (includeRoofTrusses && (el.type === 'roof' || el.type === 'sengRoof')) {
      const style = String(el.roofStyle || (el.type === 'sengRoof' ? 'gable' : 'hip')).toLowerCase();
      if (style === 'flat' || style === 'dome' || style === 'l_hip' || style === 'l_gable' || style === 'u_hip' || style === 't_hip') {
        continue;
      }
      const rawW = Math.max(2, Number(w) || 6);
      const rh = Math.max(0.5, Number(h) || 1.5);
      const rawD = Math.max(2, Number(d) || 6);
      const ridgeAxis = el.ridgeAxis || (rawW >= rawD ? 'x' : 'z');
      const alongZ = ridgeAxis === 'z';
      const rw = alongZ ? rawD : rawW;
      const rd = alongZ ? rawW : rawD;
      const ry = (Number(el.rotation?.[1]) || 0) + (alongZ ? Math.PI * 0.5 : 0);
      const cos = Math.cos(ry);
      const sin = Math.sin(ry);
      const baseY = py - rh * 0.45;
      const ridgeY = py + rh * 0.42;
      const rise = Math.max(0.25, ridgeY - baseY);
      const halfLen = rw * 0.47;
      const halfSpan = rd * 0.47;
      const isHip = style === 'hip' || style === 'mansard';
      const ridgeHalf = isHip ? Math.max(0.05, halfLen - halfSpan) : halfLen;

      // Ridge beam (strictly matches hip vs gable length!)
      roofTrusses.push({
        position: [round3(px), round3(ridgeY), round3(pz)],
        scale: [round3(Math.max(0.2, ridgeHalf * 2)), 0.08, 0.06],
        rotationY: ry,
        rotationX: 0,
      });

      // Main trusses only along the ridge span (no sticking-out gable ends on hip roofs!)
      const trussSpan = Math.max(0.4, ridgeHalf * 2);
      const trussCount = isHip
        ? Math.max(2, Math.min(6, Math.round(trussSpan / 1.5) + 1))
        : Math.max(3, Math.min(7, Math.round(rw / 1.8) + 1));

      for (let i = 0; i < trussCount; i++) {
        const lx =
          trussCount === 1
            ? 0
            : -ridgeHalf + (ridgeHalf * 2 * i) / Math.max(1, trussCount - 1);
        const wx = px + lx * cos;
        const wz = pz - lx * sin;
        roofTrusses.push({
          position: [round3(wx), round3(baseY), round3(wz)],
          scale: [0.055, 0.065, round3(halfSpan * 2)],
          rotationY: ry,
          rotationX: 0,
        });
        roofTrusses.push({
          position: [round3(wx), round3((baseY + ridgeY) * 0.5), round3(wz)],
          scale: [0.05, round3(rise), 0.05],
          rotationY: ry,
          rotationX: 0,
        });
        const rafterLen = Math.hypot(halfSpan, rise);
        const pitch = Math.atan2(rise, halfSpan);
        for (const side of [-1, 1]) {
          const lz = side * halfSpan * 0.5;
          roofTrusses.push({
            position: [round3(wx + lz * sin), round3(baseY + rise * 0.5), round3(wz + lz * cos)],
            scale: [0.05, 0.065, round3(rafterLen)],
            rotationY: ry,
            rotationX: side * pitch,
          });
        }
      }

      // Hip end rafters (4 diagonal jurai + center jack rafters)
      if (isHip) {
        const pushBar = (a, b, thick = 0.052) => {
          const dx = b[0] - a[0];
          const dy = b[1] - a[1];
          const dz = b[2] - a[2];
          const len = Math.hypot(dx, dy, dz);
          if (len < 0.1) return;
          const mx = (a[0] + b[0]) * 0.5;
          const my = (a[1] + b[1]) * 0.5;
          const mz = (a[2] + b[2]) * 0.5;
          const horiz = Math.hypot(dx, dz);
          const localYaw = Math.atan2(-dz, dx);
          const pitch = Math.atan2(dy, Math.max(0.001, horiz));
          roofTrusses.push({
            position: [round3(px + mx * cos + mz * sin), round3(my), round3(pz - mx * sin + mz * cos)],
            scale: [round3(len), thick, thick],
            rotationY: ry + localYaw,
            rotationX: 0,
            rotationZ: pitch,
          });
        };
        for (const endS of [-1, 1]) {
          const rEnd = [endS * ridgeHalf, ridgeY, 0];
          pushBar([endS * halfLen, baseY, halfSpan], rEnd, 0.055);
          pushBar([endS * halfLen, baseY, -halfSpan], rEnd, 0.055);
          pushBar([endS * halfLen, baseY, 0], rEnd, 0.048);
        }
      }
    }
  }

  return {
    footings,
    rebarBars,
    stirrups,
    roofTrusses,
    totalInstances: footings.length + rebarBars.length + stirrups.length + roofTrusses.length,
  };
}
