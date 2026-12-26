import { getElementWorldTransform } from '../engine/wallGeometry';
import { encodePr4yProjectBase64, PR4Y_EMBED_START, PR4Y_EMBED_END } from './projectEmbedCodec';

export function exportLevelToDXF(elements, activeLevelObj, fullState = null) {
  const levelEls = elements.filter((e) => e.levelId === activeLevelObj.id);
  const entities = [];

  const addLine = (layer, x1, y1, x2, y2) => {
    entities.push(
      `0\nLINE\n8\n${layer}\n10\n${x1.toFixed(4)}\n20\n${y1.toFixed(4)}\n30\n0.0\n11\n${x2.toFixed(4)}\n21\n${y2.toFixed(4)}\n31\n0.0`
    );
  };

  const addRotatedRect = (layer, cx, cz, w, d, rotY) => {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const corners = [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ].map(([lx, lz]) => {
      const wx = cx + lx * cos + lz * sin;
      const wy = -(cz - lx * sin + lz * cos);
      return [wx, wy];
    });

    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % 4];
      addLine(layer, a[0], a[1], b[0], b[1]);
    }
  };

  for (const el of levelEls) {
    const { position, rotation } = getElementWorldTransform(el, elements);
    const [w, , d] = el.dimensions;
    const layer = `BIM_${el.type.toUpperCase()}`;
    addRotatedRect(layer, position[0], position[2], w, d, rotation[1] || 0);
  }

  let embedComments = '';
  if (fullState) {
    const wrapped = `${PR4Y_EMBED_START}${encodePr4yProjectBase64(fullState)}${PR4Y_EMBED_END}`;
    const chunks = wrapped.match(/.{1,160}/g) || [];
    embedComments = chunks.map((c) => `999\n${c}`).join('\n') + '\n';
  }
  const dxfContent = `${embedComments}0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n6\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${entities.join('\n')}\n0\nENDSEC\n0\nEOF\n`;

  const blob = new Blob([dxfContent], { type: 'application/dxf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `FloorPlan-${activeLevelObj.id}.dxf`;
  a.click();
  URL.revokeObjectURL(url);
}
