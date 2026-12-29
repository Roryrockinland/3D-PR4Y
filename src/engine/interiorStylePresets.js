/**
 * 1-Click Architectural Interior & Exterior Style Presets for 3D-PR4Y
 * Updates wall finishes, floor tiles, doors/windows, ceilings & furniture palettes
 * without changing geometry, coordinates, or structural dimensions.
 */

export const INTERIOR_STYLE_PRESETS = [
  {
    id: 'classic_white',
    name: 'Classic White (Default)',
    subtitle: 'Full acian & cat putih bersih, lantai granit terang, kusen kayu hangat.',
    swatch: '#f8fafc',
    wallMaterial: 'aci_plaster',
    wallColor: '#f8fafc',
    floorMaterial: 'room_granite',
    floorTileType: 'granite_white_60',
    doorMaterial: 'wood',
    ceilingStyle: 'drop_led',
    furnitureMaterial: 'wood_hpl',
    roofMaterial: 'roofTile',
  },
  {
    id: 'tropical_modern',
    name: 'Tropical Modern',
    subtitle: 'Nuansa krem hangat, kayu jati natural, plafon drop LED & atap terakota.',
    swatch: '#d6c4ae',
    wallMaterial: 'aci_plaster',
    wallColor: '#efe7da',
    floorMaterial: 'marble',
    floorTileType: 'marble_cream_80',
    doorMaterial: 'wood',
    ceilingStyle: 'drop_led',
    furnitureMaterial: 'wood',
    roofMaterial: 'roofTile',
  },
  {
    id: 'japandi',
    name: 'Japandi Minimalist',
    subtitle: 'Putih tulang tenang, lantai kayu hangat, furnitur minimalis rapi.',
    swatch: '#e5dcc5',
    wallMaterial: 'aci_plaster',
    wallColor: '#f3efe6',
    floorMaterial: 'wood',
    floorTileType: 'wood_oak_plank',
    doorMaterial: 'wood_hpl',
    ceilingStyle: 'flat',
    furnitureMaterial: 'wood',
    roofMaterial: 'metalRoof',
  },
  {
    id: 'industrial',
    name: 'Industrial Urban',
    subtitle: 'Dinding semen ekspos abu, lantai beton halus, rangka hitam tegas.',
    swatch: '#64748b',
    wallMaterial: 'concrete',
    wallColor: '#94a3b8',
    floorMaterial: 'concrete',
    floorTileType: 'concrete_polished',
    doorMaterial: 'wood_dark',
    ceilingStyle: 'flat',
    furnitureMaterial: 'wood_dark',
    roofMaterial: 'metalRoof',
  },
];

export function applyStylePresetToElements(elements = [], presetId = 'classic_white') {
  const preset =
    INTERIOR_STYLE_PRESETS.find((p) => p.id === presetId) || INTERIOR_STYLE_PRESETS[0];

  const updated = elements.map((el) => {
    if (!el || typeof el !== 'object') return el;
    if (el.type === 'wall') {
      return {
        ...el,
        material: preset.wallMaterial,
        paintColor: preset.wallColor,
        hasPlaster: preset.wallMaterial === 'aci_plaster',
        hasPaint: true,
      };
    }
    if (el.type === 'floor') {
      return {
        ...el,
        material: preset.floorMaterial,
        floorTileType: preset.floorTileType,
      };
    }
    if (el.type === 'door') {
      return { ...el, material: preset.doorMaterial };
    }
    if (el.type === 'ceiling') {
      return { ...el, material: 'ceiling_gypsum', ceilingStyle: preset.ceilingStyle, hasDownlights: true };
    }
    if (el.type === 'roof') {
      return { ...el, material: preset.roofMaterial };
    }
    if (el.type === 'family' && el.category !== 'lighting' && el.category !== 'sanitary') {
      return { ...el, material: preset.furnitureMaterial };
    }
    return el;
  });

  return { preset, elements: updated };
}
