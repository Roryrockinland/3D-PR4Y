import { getMouldingMeta } from './mouldingCatalog';
import { getElectricityMeta, getPvcPipeMeta } from './mepPropertyCatalog';
import { getSengRoofMeta, evaluateSengWaveHeightM } from './sengRoofCatalog';

const previewCache = new Map();

function drawBlueprintBg(ctx, w, h) {
  ctx.fillStyle = '#071a33';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 12; x < w; x += 16) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 12; y < h; y += 16) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
  ctx.strokeRect(4, 4, w - 8, h - 8);
}

function drawStudio3DBg(ctx, w, h, isExterior = false) {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (isExterior) {
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.55, '#1e293b');
    grad.addColorStop(1, '#090d16');
  } else {
    grad.addColorStop(0, '#0b1224');
    grad.addColorStop(0.55, '#17253d');
    grad.addColorStop(1, '#060a14');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural studio floor highlight
  const rad = ctx.createRadialGradient(w * 0.5, h * 0.65, 6, w * 0.5, h * 0.65, w * 0.58);
  rad.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);
}

function drawMouldingCard(ctx, w, h, itemId, mode) {
  const meta = getMouldingMeta(itemId);
  const prof = meta.profile;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [px, py] of prof) {
    if (px < minX) minX = px; if (px > maxX) maxX = px;
    if (py < minY) minY = py; if (py > maxY) maxY = py;
  }
  const spanX = Math.max(0.02, maxX - minX);
  const spanY = Math.max(0.02, maxY - minY);

  if (mode === '2d') {
    drawBlueprintBg(ctx, w, h);
    const sc = Math.min((w * 0.52) / spanX, (h * 0.58) / spanY);
    const ox = w * 0.28;
    const oy = h * 0.52 + ((minY + maxY) / 2) * sc;

    // Cross-section polygon
    ctx.beginPath();
    prof.forEach(([px, py], i) => {
      const sx = ox + (px - minX) * sc;
      const sy = oy - py * sc;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.fill();
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Dimension labels
    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(`${meta.widthMm}×${meta.heightMm}mm`, 10, h - 10);
    if (meta.hasLed) {
      ctx.fillStyle = '#fde68a';
      ctx.fillText('LED COVE', w - 62, h - 10);
    } else if (meta.hasDentils) {
      ctx.fillStyle = '#fcd34d';
      ctx.fillText('DENTIL 3D', w - 66, h - 10);
    }
  } else {
    drawStudio3DBg(ctx, w, h, meta.scope === 'exterior');
    // Draw sleek 3D isometric extruded L-corner specimen!
    const sc = Math.min(42 / spanX, 42 / spanY);
    const basePts = prof.map(([px, py]) => [(px - minX) * sc, -(py - (minY + maxY) / 2) * sc]);
    const dx = 68;
    const dy = -22;
    const ox = 46;
    const oy = h * 0.56;

    // Back extruded faces (shaded)
    for (let k = 0; k < basePts.length; k++) {
      const a = basePts[k];
      const b = basePts[(k + 1) % basePts.length];
      ctx.beginPath();
      ctx.moveTo(ox + a[0], oy + a[1]);
      ctx.lineTo(ox + a[0] + dx, oy + a[1] + dy);
      ctx.lineTo(ox + b[0] + dx, oy + b[1] + dy);
      ctx.lineTo(ox + b[0], oy + b[1]);
      ctx.closePath();
      const shade = 0.72 + ((k % 3) * 0.1);
      ctx.fillStyle = meta.color === '#334155' ? '#475569' : shade > 0.85 ? meta.color : '#cbd5e1';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15,23,42,0.45)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
    // Front cut cross-section cap
    ctx.beginPath();
    basePts.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(ox + px, oy + py);
      else ctx.lineTo(ox + px, oy + py);
    });
    ctx.closePath();
    ctx.fillStyle = meta.color;
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Glowing LED line if cove LED
    if (meta.hasLed) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(ox + 26, oy - 6);
      ctx.lineTo(ox + 26 + dx, oy - 6 + dy);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    // Dentil teeth blocks if dentil cornice
    if (meta.hasDentils) {
      ctx.fillStyle = '#e7dec8';
      for (let t = 0; t < 5; t++) {
        const tx = ox + 16 + (dx * (t + 0.5)) / 5;
        const ty = oy + 6 + (dy * (t + 0.5)) / 5;
        ctx.fillRect(tx, ty, 8, 9);
        ctx.strokeStyle = '#475569';
        ctx.strokeRect(tx, ty, 8, 9);
      }
    }
  }
}

function drawElectricityCard(ctx, w, h, itemId, mode) {
  const meta = getElectricityMeta(itemId);
  if (mode === '2d') {
    drawBlueprintBg(ctx, w, h);
    ctx.strokeStyle = '#38bdf8';
    ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
    ctx.lineWidth = 2;

    if (itemId === 'elec_mcb_box') {
      ctx.strokeRect(w * 0.3, h * 0.16, w * 0.4, h * 0.66);
      ctx.fillStyle = 'rgba(56,189,248,0.18)';
      ctx.fillRect(w * 0.3, h * 0.16, w * 0.4, h * 0.66);
      ctx.strokeStyle = '#fde047';
      for (let i = 0; i < 4; i++) {
        ctx.strokeRect(w * 0.36 + i * 15, h * 0.42, 11, 22);
      }
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 9px monospace';
      ctx.fillText('MCB PANEL', w * 0.34, h * 0.32);
    } else if (itemId === 'elec_switch_socket') {
      ctx.strokeRect(w * 0.22, h * 0.28, w * 0.56, h * 0.42);
      ctx.strokeRect(w * 0.28, h * 0.36, w * 0.16, h * 0.26);
      ctx.beginPath(); ctx.arc(w * 0.62, h * 0.49, 13, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(w * 0.59, h * 0.47, 3, 4);
      ctx.fillRect(w * 0.64, h * 0.47, 3, 4);
    } else if (itemId === 'elec_tdus') {
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, 22, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w * 0.18, h * 0.5); ctx.lineTo(w * 0.82, h * 0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.5); ctx.lineTo(w * 0.5, h * 0.84); ctx.stroke();
    } else if (itemId === 'elec_led_sconce' || itemId === 'elec_flood_led') {
      ctx.strokeRect(w * 0.38, h * 0.28, w * 0.24, h * 0.42);
      ctx.strokeStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(w * 0.4, h * 0.26); ctx.lineTo(w * 0.26, h * 0.1);
      ctx.moveTo(w * 0.6, h * 0.26); ctx.lineTo(w * 0.74, h * 0.1);
      ctx.moveTo(w * 0.4, h * 0.72); ctx.lineTo(w * 0.26, h * 0.88);
      ctx.moveTo(w * 0.6, h * 0.72); ctx.lineTo(w * 0.74, h * 0.88);
      ctx.stroke();
    } else {
      // Straight Neon / LED Batten / Cove LED
      ctx.strokeRect(w * 0.12, h * 0.4, w * 0.76, h * 0.18);
      ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
      ctx.fillRect(w * 0.16, h * 0.43, w * 0.68, h * 0.12);
      if (itemId === 'elec_neon_double') {
        ctx.strokeRect(w * 0.14, h * 0.32, w * 0.72, h * 0.34);
      }
      ctx.strokeStyle = '#fde047';
      ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.14); ctx.lineTo(w * 0.5, h * 0.4); ctx.stroke();
    }

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText(meta.watts > 0 ? `ELECTRICITY • ${meta.watts}W` : 'ELECTRICITY', 10, h - 9);
  } else {
    drawStudio3DBg(ctx, w, h, meta.scope === 'exterior');
    if (itemId === 'elec_mcb_box') {
      ctx.fillStyle = '#475569';
      ctx.fillRect(w * 0.32, h * 0.14, w * 0.36, h * 0.7);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(w * 0.35, h * 0.19, w * 0.3, h * 0.6);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(w * 0.35, h * 0.19, w * 0.3, 10);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(w * 0.38 + i * 13, h * 0.42, 9, 20);
        ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#38bdf8';
        ctx.fillRect(w * 0.39 + i * 13, h * 0.47, 7, 6);
      }
    } else if (itemId === 'elec_switch_socket') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(w * 0.22, h * 0.26, w * 0.56, h * 0.46);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(w * 0.27, h * 0.33, w * 0.18, h * 0.32);
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.arc(w * 0.62, h * 0.49, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(w * 0.58, h * 0.46, 3, 6);
      ctx.fillRect(w * 0.64, h * 0.46, 3, 6);
    } else if (itemId === 'elec_tdus') {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(w * 0.14, h * 0.45, w * 0.72, 10);
      ctx.fillRect(w * 0.47, h * 0.5, 10, h * 0.36);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2; ctx.stroke();
    } else if (itemId === 'elec_led_sconce' || itemId === 'elec_flood_led') {
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.2, 4, w * 0.5, h * 0.2, 46);
      glow.addColorStop(0, 'rgba(253, 224, 71, 0.75)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(w * 0.38, h * 0.3, w * 0.24, h * 0.4);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(w * 0.4, h * 0.28, w * 0.2, 6);
      ctx.fillRect(w * 0.4, h * 0.68, w * 0.2, 6);
    } else {
      // Glowing Neon / LED Tube 3D
      const isWarm = itemId === 'elec_led_cove';
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.52, 8, w * 0.5, h * 0.52, w * 0.48);
      glow.addColorStop(0, isWarm ? 'rgba(253, 224, 71, 0.65)' : 'rgba(224, 242, 254, 0.7)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(w * 0.1, h * 0.42, w * 0.8, 12);
      ctx.fillStyle = isWarm ? '#fef08a' : '#ffffff';
      ctx.shadowColor = isWarm ? '#facc15' : '#38bdf8';
      ctx.shadowBlur = 14;
      ctx.fillRect(w * 0.14, h * 0.48, w * 0.72, itemId === 'elec_neon_double' ? 14 : 9);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#334155';
      ctx.fillRect(w * 0.1, h * 0.42, 8, 18);
      ctx.fillRect(w * 0.86, h * 0.42, 8, 18);
    }
  }
}

function drawPvcPipeCard(ctx, w, h, itemId, mode) {
  const meta = getPvcPipeMeta(itemId);
  if (mode === '2d') {
    drawBlueprintBg(ctx, w, h);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.2;
    if (itemId === 'pvc_pipe_waste') {
      ctx.strokeRect(w * 0.42, h * 0.12, w * 0.16, h * 0.74);
      ctx.strokeStyle = '#fbbf24';
      ctx.strokeRect(w * 0.36, h * 0.3, w * 0.28, 6);
      ctx.strokeRect(w * 0.36, h * 0.65, w * 0.28, 6);
    } else if (itemId === 'pvc_elbow_90') {
      ctx.beginPath();
      ctx.moveTo(w * 0.26, h * 0.36); ctx.lineTo(w * 0.62, h * 0.36); ctx.lineTo(w * 0.62, h * 0.78);
      ctx.moveTo(w * 0.26, h * 0.56); ctx.lineTo(w * 0.44, h * 0.56); ctx.lineTo(w * 0.44, h * 0.78);
      ctx.stroke();
    } else if (itemId === 'pvc_tee') {
      ctx.strokeRect(w * 0.16, h * 0.34, w * 0.68, h * 0.2);
      ctx.strokeRect(w * 0.4, h * 0.54, w * 0.2, h * 0.26);
    } else if (itemId === 'pvc_valve') {
      ctx.strokeRect(w * 0.16, h * 0.44, w * 0.68, h * 0.18);
      ctx.strokeStyle = '#f87171';
      ctx.strokeRect(w * 0.34, h * 0.22, w * 0.32, 9);
      ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.31); ctx.lineTo(w * 0.5, h * 0.44); ctx.stroke();
    } else if (itemId === 'pvc_faucet') {
      ctx.strokeRect(w * 0.22, h * 0.42, w * 0.42, 12);
      ctx.strokeRect(w * 0.56, h * 0.48, 12, 22);
      ctx.strokeStyle = '#34d399';
      ctx.strokeRect(w * 0.28, h * 0.26, 26, 7);
    } else {
      ctx.strokeRect(w * 0.1, h * 0.42, w * 0.8, 14);
      ctx.strokeStyle = '#fbbf24';
      ctx.strokeRect(w * 0.28, h * 0.36, 7, 26);
      ctx.strokeRect(w * 0.68, h * 0.36, 7, 26);
    }
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText(`PIPA PVC • Ø${Math.round(meta.pipeDiameter * 1000)}mm`, 10, h - 9);
  } else {
    drawStudio3DBg(ctx, w, h, meta.scope === 'exterior');
    const pipeGrad = ctx.createLinearGradient(0, h * 0.35, 0, h * 0.65);
    pipeGrad.addColorStop(0, '#cbd5e1');
    pipeGrad.addColorStop(0.45, '#94a3b8');
    pipeGrad.addColorStop(1, '#475569');

    if (itemId === 'pvc_pipe_waste') {
      const vg = ctx.createLinearGradient(w * 0.4, 0, w * 0.6, 0);
      vg.addColorStop(0, '#94a3b8'); vg.addColorStop(0.5, '#cbd5e1'); vg.addColorStop(1, '#334155');
      ctx.fillStyle = vg;
      ctx.fillRect(w * 0.42, h * 0.1, w * 0.16, h * 0.8);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(w * 0.37, h * 0.3, w * 0.26, 7);
      ctx.fillRect(w * 0.37, h * 0.66, w * 0.26, 7);
    } else if (itemId === 'pvc_elbow_90') {
      ctx.fillStyle = pipeGrad;
      ctx.fillRect(w * 0.26, h * 0.36, w * 0.36, 20);
      ctx.fillRect(w * 0.44, h * 0.36, 20, h * 0.44);
    } else if (itemId === 'pvc_tee') {
      ctx.fillStyle = pipeGrad;
      ctx.fillRect(w * 0.16, h * 0.34, w * 0.68, 20);
      ctx.fillRect(w * 0.42, h * 0.48, 20, h * 0.32);
    } else if (itemId === 'pvc_valve') {
      ctx.fillStyle = pipeGrad;
      ctx.fillRect(w * 0.16, h * 0.44, w * 0.68, 18);
      ctx.fillStyle = '#334155';
      ctx.fillRect(w * 0.44, h * 0.36, 16, 34);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(w * 0.32, h * 0.24, w * 0.36, 10);
    } else if (itemId === 'pvc_faucet') {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(w * 0.24, h * 0.42, w * 0.4, 14);
      ctx.fillRect(w * 0.56, h * 0.48, 12, 24);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(w * 0.28, h * 0.28, 28, 8);
    } else {
      ctx.fillStyle = pipeGrad;
      ctx.fillRect(w * 0.1, h * 0.42, w * 0.8, 16);
      ctx.fillStyle = '#334155';
      ctx.fillRect(w * 0.28, h * 0.38, 7, 24);
      ctx.fillRect(w * 0.68, h * 0.38, 7, 24);
    }
  }
}

function drawCustomFamilyCard(ctx, w, h, family, mode) {
  const parts = Array.isArray(family?.parts) ? family.parts : [];
  if (mode === '2d') {
    drawBlueprintBg(ctx, w, h);
    const boxW = w * 0.62;
    const boxH = h * 0.62;
    const cx = w * 0.5;
    const cy = h * 0.48;
    ctx.strokeStyle = 'rgba(125,211,252,0.45)';
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH);
    ctx.setLineDash([]);
    parts.forEach((p) => {
      const px = cx + (p.relPos?.[0] || 0) * boxW;
      const py = cy - (p.relPos?.[1] || 0) * boxH;
      const pw = Math.max(4, (p.relSize?.[0] || 0.2) * boxW);
      const ph = Math.max(4, (p.relSize?.[1] || 0.2) * boxH);
      ctx.fillStyle = 'rgba(56,189,248,0.22)';
      ctx.fillRect(px - pw / 2, py - ph / 2, pw, ph);
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px - pw / 2, py - ph / 2, pw, ph);
    });
    const [fw, fh, fd] = family?.defaultDimensions || [1.5, 1.5, 0.8];
    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText(`${fw}×${fh}×${fd}m`, 10, h - 9);
  } else {
    drawStudio3DBg(ctx, w, h, family?.scope === 'exterior');
    const boxW = w * 0.56;
    const boxH = h * 0.62;
    const cx = w * 0.5;
    const cy = h * 0.52;
    parts.forEach((p) => {
      const px = cx + (p.relPos?.[0] || 0) * boxW + (p.relPos?.[2] || 0) * 16;
      const py = cy - (p.relPos?.[1] || 0) * boxH - (p.relPos?.[2] || 0) * 8;
      const pw = Math.max(5, (p.relSize?.[0] || 0.2) * boxW);
      const ph = Math.max(5, (p.relSize?.[1] || 0.2) * boxH);
      ctx.fillStyle = p.color || '#64748b';
      ctx.globalAlpha = Math.max(0.35, p.opacity ?? 1);
      ctx.fillRect(px - pw / 2, py - ph / 2, pw, ph);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(15,23,42,0.65)';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(px - pw / 2, py - ph / 2, pw, ph);
    });
  }
}

function drawDoorCard(ctx, w, h, itemObj, mode) {
  const id = typeof itemObj === 'string' ? itemObj : itemObj?.id || 'panel';
  const dims = (typeof itemObj === 'object' && itemObj?.defaultDimensions) || [1.0, 2.15, 0.24];
  const isArch = id === 'arched_double' || id === 'empty_arch';
  const isDouble = id === 'french' || id === 'arched_double' || id === 'sliding' || id === 'curved_sliding';
  const isGlass = id === 'french' || id === 'sliding' || id === 'curved_sliding';
  const isCurvedPlan = id === 'curved_sliding' || id === 'curved_pivot';
  const isEmpty = id === 'empty_opening' || id === 'empty_arch';
  const isPivot = id === 'pivot' || id === 'curved_pivot';

  if (mode === '2d') {
    drawBlueprintBg(ctx, w, h);
    // Wall base line + CAD plan swing symbol
    const cx = w / 2;
    const wy = h * 0.62;
    const dw = id === 'sliding' || id === 'curved_sliding' ? 88 : isDouble ? 74 : 52;
    const x1 = cx - dw / 2;
    const x2 = cx + dw / 2;

    // Wall segments left & right
    ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.6;
    ctx.fillRect(16, wy - 6, x1 - 16, 12);
    ctx.strokeRect(16, wy - 6, x1 - 16, 12);
    ctx.fillRect(x2, wy - 6, w - 16 - x2, 12);
    ctx.strokeRect(x2, wy - 6, w - 16 - x2, 12);

    // Threshold / jambs
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x1, wy - 7); ctx.lineTo(x1, wy + 7);
    ctx.moveTo(x2, wy - 7); ctx.lineTo(x2, wy + 7);
    ctx.stroke();

    if (isEmpty) {
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = isArch ? '#f59e0b' : '#7dd3fc';
      ctx.strokeRect(x1, wy - 5, dw, 10);
      ctx.setLineDash([]);
      if (isArch) {
        ctx.beginPath();
        ctx.arc(cx, wy, dw * 0.5, Math.PI, 0);
        ctx.strokeStyle = '#fcd34d';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    } else if (id === 'sliding' || id === 'curved_sliding') {
      if (isCurvedPlan) {
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(cx, wy + 52, 68, -Math.PI * 0.68, -Math.PI * 0.45); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, wy + 56, 68, -Math.PI * 0.55, -Math.PI * 0.32); ctx.stroke();
      } else {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(x1 + 2, wy - 2); ctx.lineTo(cx + 8, wy - 2); ctx.stroke();
        ctx.strokeStyle = '#bae6fd';
        ctx.beginPath(); ctx.moveTo(cx - 8, wy + 2); ctx.lineTo(x2 - 2, wy + 2); ctx.stroke();
      }
      // Slide arrows
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(cx - 24, wy - 14); ctx.lineTo(cx - 6, wy - 14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 24, wy + 16); ctx.lineTo(cx + 6, wy + 16); ctx.stroke();
    } else if (isDouble) {
      const leaf = dw / 2;
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x1, wy); ctx.lineTo(x1, wy - leaf); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x2, wy); ctx.lineTo(x2, wy - leaf); ctx.stroke();
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(x1, wy, leaf, -Math.PI / 2, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(x2, wy, leaf, Math.PI, Math.PI * 1.5); ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const pivotOff = isPivot ? 10 : 0;
      const leaf = dw - pivotOff;
      ctx.strokeStyle = isCurvedPlan ? '#c084fc' : '#67e8f9';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(x1 + pivotOff, wy); ctx.lineTo(x1 + pivotOff, wy - leaf); ctx.stroke();
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.6)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(x1 + pivotOff, wy, leaf, -Math.PI / 2, 0); ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText(`2D PLAN • ${dims[0]}×${dims[1]}m`, 10, h - 9);
    if (isArch) {
      ctx.fillStyle = '#fcd34d';
      ctx.fillText('ARCH', w - 36, h - 9);
    } else if (isEmpty) {
      ctx.fillStyle = '#fb923c';
      ctx.fillText('OPEN', w - 36, h - 9);
    }
    return;
  }

  // 3D Isometric Studio Preview
  drawStudio3DBg(ctx, w, h, false);
  const dw = isDouble ? 68 : 48;
  const dh = 76;
  const dx = 18;
  const dy = -11;
  const x = w * 0.44 - dw / 2;
  const y = h * 0.86 - dh;

  // Floor shadow
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(x + dw / 2 + 12, y + dh + 4, dw * 0.72, 7, -0.06, 0, Math.PI * 2);
  ctx.fill();

  const traceOutline = (ox = 0, oy = 0, pad = 0) => {
    const px = x + ox - pad;
    const py = y + oy - pad;
    const pw = dw + pad * 2;
    const ph = dh + pad;
    ctx.beginPath();
    if (isArch) {
      const r = pw / 2;
      ctx.moveTo(px, py + ph);
      ctx.lineTo(px, py + r);
      ctx.arc(px + r, py + r, r, Math.PI, 0);
      ctx.lineTo(px + pw, py + ph);
    } else {
      ctx.rect(px, py, pw, ph);
    }
    ctx.closePath();
  };

  // Back frame extrusion
  traceOutline(dx, dy, 5);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Outer front frame
  traceOutline(0, 0, 5);
  ctx.fillStyle = isGlass ? '#475569' : '#3b2416';
  ctx.fill();
  ctx.strokeStyle = isCurvedPlan ? '#67e8f9' : '#94a3b8';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Door leaf / opening interior
  traceOutline(0, 0, 0);
  if (isEmpty) {
    ctx.fillStyle = '#0a1426';
    ctx.fill();
    ctx.strokeStyle = isArch ? '#fcd34d' : '#7dd3fc';
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (isGlass) {
    const grad = ctx.createLinearGradient(x, y, x + dw, y + dh);
    grad.addColorStop(0, 'rgba(125,211,252,0.75)');
    grad.addColorStop(0.5, 'rgba(14,165,233,0.42)');
    grad.addColorStop(1, 'rgba(224,242,254,0.65)');
    ctx.fillStyle = grad;
    ctx.fill();
    // Divider mullions
    ctx.fillStyle = id === 'french' ? '#7c4a21' : '#334155';
    ctx.fillRect(x + dw / 2 - 2, y, 4, dh);
    if (id === 'french') {
      ctx.fillRect(x, y + dh * 0.34, dw, 2.5);
      ctx.fillRect(x, y + dh * 0.66, dw, 2.5);
    }
    // Diagonal glass sheen
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 8, y + 18); ctx.lineTo(x + 22, y + 4); ctx.stroke();
  } else {
    const woodGrad = ctx.createLinearGradient(x, y, x + dw, y + dh);
    woodGrad.addColorStop(0, isPivot ? '#92400e' : '#a16207');
    woodGrad.addColorStop(1, '#5c3317');
    ctx.fillStyle = woodGrad;
    ctx.fill();

    if (id === 'arched_double') {
      ctx.strokeStyle = '#3b1f0e';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + dw / 2, y); ctx.lineTo(x + dw / 2, y + dh); ctx.stroke();
      ctx.strokeStyle = 'rgba(253,230,138,0.6)';
      ctx.strokeRect(x + 7, y + dh * 0.42, dw / 2 - 12, dh * 0.46);
      ctx.strokeRect(x + dw / 2 + 5, y + dh * 0.42, dw / 2 - 12, dh * 0.46);
    } else if (isPivot) {
      // Vertical glass strip + long pull handle
      ctx.fillStyle = 'rgba(125,211,252,0.72)';
      ctx.fillRect(x + 9, y + 7, 7, dh - 14);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x + dw - 10, y + 20, 3, dh - 40);
    } else {
      // Classic 6-panel reliefs
      ctx.strokeStyle = 'rgba(253,230,138,0.35)';
      ctx.lineWidth = 1.2;
      for (let r = 0; r < 3; r++) {
        ctx.strokeRect(x + 6, y + 7 + r * 22, dw / 2 - 9, 17);
        ctx.strokeRect(x + dw / 2 + 3, y + 7 + r * 22, dw / 2 - 9, 17);
      }
      // Brass handle
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(x + dw - 8, y + dh * 0.54, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Curved arc badge if curved variant
  if (isCurvedPlan) {
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(x + dw / 2, y + dh + 14, dw * 0.65, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 9.5px monospace';
  ctx.fillText(`3D • ${dims[0]}×${dims[1]}m`, 10, h - 9);
}

function drawWindowCard(ctx, w, h, itemObj, mode) {
  const id = typeof itemObj === 'string' ? itemObj : itemObj?.id || 'casement';
  const dims = (typeof itemObj === 'object' && itemObj?.defaultDimensions) || [1.6, 1.35, 0.24];
  const isArch = id === 'arched_classic';
  const isRound = id === 'oculus_round';
  const isCurve = id === 'curved_panorama';
  const isLouver = id === 'louver';
  const isGrid = id === 'classicGrid';
  const isSliding = id === 'sliding';
  const isEmpty = id === 'empty_opening';

  if (mode === '2d') {
    drawBlueprintBg(ctx, w, h);
    const cx = w / 2;
    const wy = h * 0.52;
    const ww = isRound ? 56 : isCurve ? 104 : 84;
    const x1 = cx - ww / 2;
    const x2 = cx + ww / 2;

    // Wall segments
    ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.6;
    ctx.fillRect(14, wy - 7, x1 - 14, 14);
    ctx.strokeRect(14, wy - 7, x1 - 14, 14);
    ctx.fillRect(x2, wy - 7, w - 14 - x2, 14);
    ctx.strokeRect(x2, wy - 7, w - 14 - x2, 14);

    if (isEmpty) {
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#fb923c';
      ctx.strokeRect(x1, wy - 6, ww, 12);
      ctx.setLineDash([]);
    } else if (isCurve) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(cx, wy + 58, 78, -Math.PI * 0.7, -Math.PI * 0.3); ctx.stroke();
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(cx, wy + 62, 78, -Math.PI * 0.7, -Math.PI * 0.3); ctx.stroke();
    } else {
      // Standard CAD window triple-line symbol
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x1, wy - 7, ww, 14);
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x1, wy); ctx.lineTo(x2, wy); ctx.stroke();
      if (isSliding) {
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(cx - 26, wy - 14); ctx.lineTo(cx - 6, wy - 14); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + 26, wy + 14); ctx.lineTo(cx + 6, wy + 14); ctx.stroke();
      } else if (isRound) {
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(cx, wy, 22, 0, Math.PI * 2); ctx.stroke();
      } else if (isLouver) {
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 1;
        for (let lx = x1 + 10; lx < x2 - 6; lx += 10) {
          ctx.beginPath(); ctx.moveTo(lx, wy - 5); ctx.lineTo(lx + 4, wy + 5); ctx.stroke();
        }
      } else {
        ctx.beginPath(); ctx.moveTo(cx, wy - 7); ctx.lineTo(cx, wy + 7); ctx.stroke();
      }
    }

    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText(`2D PLAN • ${dims[0]}×${dims[1]}m`, 10, h - 9);
    if (isRound) {
      ctx.fillStyle = '#67e8f9'; ctx.fillText('ROUND', w - 42, h - 9);
    } else if (isArch) {
      ctx.fillStyle = '#fcd34d'; ctx.fillText('ARCH', w - 36, h - 9);
    } else if (isEmpty) {
      ctx.fillStyle = '#fb923c'; ctx.fillText('OPEN', w - 36, h - 9);
    }
    return;
  }

  // 3D Isometric Studio Preview
  drawStudio3DBg(ctx, w, h, false);
  const cx = w * 0.48;
  const cy = h * 0.47;
  const ww = isRound ? 60 : isCurve ? 96 : 82;
  const wh = isRound ? 60 : isArch ? 70 : isLouver ? 44 : 58;
  const x = cx - ww / 2;
  const y = cy - wh / 2 + 2;
  const dx = 14, dy = -8;

  const traceWin = (ox = 0, oy = 0, pad = 0) => {
    ctx.beginPath();
    if (isRound) {
      ctx.arc(cx + ox, cy + 2 + oy, ww / 2 + pad, 0, Math.PI * 2);
    } else if (isArch) {
      const pw = ww + pad * 2;
      const r = pw / 2;
      const px = x + ox - pad;
      const py = y + oy - pad;
      const ph = wh + pad * 2;
      ctx.moveTo(px, py + ph);
      ctx.lineTo(px, py + r);
      ctx.arc(px + r, py + r, r, Math.PI, 0);
      ctx.lineTo(px + pw, py + ph);
    } else {
      ctx.rect(x + ox - pad, y + oy - pad, ww + pad * 2, wh + pad * 2);
    }
    ctx.closePath();
  };

  // Back frame extrusion
  traceWin(dx, dy, 5);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Front frame
  traceWin(0, 0, 5);
  ctx.fillStyle = isArch || isGrid ? '#475569' : '#334155';
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Interior glass / louvers / empty opening
  traceWin(0, 0, 0);
  if (isEmpty) {
    ctx.fillStyle = '#071120';
    ctx.fill();
    ctx.strokeStyle = '#fb923c';
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    const grad = ctx.createLinearGradient(x, y, x + ww, y + wh);
    grad.addColorStop(0, 'rgba(186,230,253,0.85)');
    grad.addColorStop(0.55, 'rgba(14,165,233,0.48)');
    grad.addColorStop(1, 'rgba(224,242,254,0.75)');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = '#e2e8f0';
    if (isLouver) {
      ctx.lineWidth = 2.6;
      for (let ly = y + 8; ly < y + wh - 4; ly += 8) {
        ctx.beginPath(); ctx.moveTo(x + 2, ly); ctx.lineTo(x + ww - 2, ly); ctx.stroke();
      }
    } else if (isGrid) {
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, y + wh); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y + wh / 3); ctx.lineTo(x + ww, y + wh / 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y + (wh * 2) / 3); ctx.lineTo(x + ww, y + (wh * 2) / 3); ctx.stroke();
    } else if (isArch) {
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, y + wh); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y + ww / 2); ctx.lineTo(x + ww, y + ww / 2); ctx.stroke();
      // Fanlight rays
      ctx.lineWidth = 1.1;
      for (const ang of [-Math.PI * 0.75, -Math.PI * 0.25]) {
        ctx.beginPath();
        ctx.moveTo(cx, y + ww / 2);
        ctx.lineTo(cx + Math.cos(ang) * (ww / 2), y + ww / 2 + Math.sin(ang) * (ww / 2));
        ctx.stroke();
      }
    } else if (isRound) {
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - ww / 2, cy + 2); ctx.lineTo(cx + ww / 2, cy + 2);
      ctx.moveTo(cx, cy + 2 - ww / 2); ctx.lineTo(cx, cy + 2 + ww / 2);
      ctx.stroke();
    } else if (isCurve) {
      ctx.lineWidth = 2;
      for (let i = 1; i <= 3; i++) {
        const mx = x + (ww * i) / 4;
        ctx.beginPath(); ctx.moveTo(mx, y); ctx.lineTo(mx, y + wh); ctx.stroke();
      }
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, y + wh + 28, ww * 0.62, Math.PI * 1.2, Math.PI * 1.8);
      ctx.stroke();
    } else {
      // Casement / Sliding mullion
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx, y + wh); ctx.stroke();
      if (isSliding) {
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(cx - 18, y + wh / 2); ctx.lineTo(cx - 6, y + wh / 2); ctx.stroke();
      }
    }

    // Glass reflection slash
    if (!isLouver) {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + 12, y + 20); ctx.lineTo(x + 26, y + 6); ctx.stroke();
    }
  }

  // Sill shelf (bottom)
  if (!isRound) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x - 7, y + wh + 4, ww + 14, 5);
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 9.5px monospace';
  ctx.fillText(`3D • ${dims[0]}×${dims[1]}m`, 10, h - 9);
}

export function getPropertyCardPreviewUrl(kind, itemIdOrObj, mode = '2d') {
  if (typeof document === 'undefined') return '';
  const cacheId =
    kind === 'family'
      ? `fam:${itemIdOrObj?.id}:${itemIdOrObj?.parts?.length || 0}:${mode}`
      : `${kind}:${typeof itemIdOrObj === 'object' ? itemIdOrObj?.id : itemIdOrObj}:${mode}`;
  if (previewCache.has(cacheId)) return previewCache.get(cacheId);

  const canvas = document.createElement('canvas');
  canvas.width = 200;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');

  if (kind === 'moulding') drawMouldingCard(ctx, 200, 112, itemIdOrObj, mode);
  else if (kind === 'electricity') drawElectricityCard(ctx, 200, 112, itemIdOrObj, mode);
  else if (kind === 'pvcPipe') drawPvcPipeCard(ctx, 200, 112, itemIdOrObj, mode);
  else if (kind === 'door') drawDoorCard(ctx, 200, 112, itemIdOrObj, mode);
  else if (kind === 'window') drawWindowCard(ctx, 200, 112, itemIdOrObj, mode);
  else if (kind === 'sengRoof') {
    const meta = getSengRoofMeta(itemIdOrObj);
    if (mode === '2d') {
      drawBlueprintBg(ctx, 200, 112);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 14; x <= 186; x += 2) {
        const uM = ((x - 100) / 172) * 1.1;
        const wy = evaluateSengWaveHeightM(meta, uM, 0, 1) * 520;
        const sy = 56 - wy;
        if (x === 14) ctx.moveTo(x, sy);
        else ctx.lineTo(x, sy);
      }
      ctx.stroke();
      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillText(`SENG 3D • P${meta.pitchMm} H${meta.ribHeightMm}mm`, 10, 102);
    } else {
      drawStudio3DBg(ctx, 200, 112, true);
      const dx = 54, dy = -20;
      const drawWaveRib = (shiftX, shiftY, fillCol, strokeCol) => {
        ctx.beginPath();
        for (let x = 0; x <= 110; x += 2) {
          const uM = ((x - 55) / 110) * 1.1;
          const wy = evaluateSengWaveHeightM(meta, uM, 0, 1) * 460;
          const px = 26 + shiftX + x;
          const py = 64 + shiftY - wy;
          if (x === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.lineTo(26 + shiftX + 110, 64 + shiftY + 8);
        ctx.lineTo(26 + shiftX, 64 + shiftY + 8);
        ctx.closePath();
        ctx.fillStyle = fillCol;
        ctx.fill();
      };
      drawWaveRib(dx, dy, 'rgba(148,163,184,0.35)', '#64748b');
      drawWaveRib(0, 0, meta.defaultColor || '#cbd5e1', '#f8fafc');
    }
  }
  else drawCustomFamilyCard(ctx, 200, 112, itemIdOrObj, mode);

  const url = canvas.toDataURL('image/png');
  previewCache.set(cacheId, url);
  return url;
}
