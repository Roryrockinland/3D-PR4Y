import { ROOF_STYLES_META, ROOF_ADDONS_META } from '../engine/roofGeometry';

export const RENDER_STYLE_PRESETS = [
  {
    id: 'golden_tropical',
    name: 'Golden Hour Tropical Modern',
    badge: 'Terpopuler',
    lightingEn: 'warm golden hour late-afternoon sunlight casting long crisp architectural shadows, soft glowing amber sky with wispy clouds, warm 3000K interior lights glowing through the glass windows',
    lightingId: 'cahaya sore golden hour hangat yang menciptakan bayangan arsitektur tajam memanjang, langit senja keemasan dengan awan lembut, serta lampu interior hangat 3000K menyala dari balik jendela kaca',
    cameraEn: 'eye-level 24mm tilt-shift architectural photography, razor-sharp vertical lines, ultra-realistic depth',
    cameraId: 'fotografi arsitektur lensa 24mm tilt-shift sejajar mata, garis vertikal bangunan tegak lurus tajam, kedalaman foto realistis',
  },
  {
    id: 'bright_daylight',
    name: 'Daylight Architectural (Siang Cerah)',
    badge: 'Katalog Properti',
    lightingEn: 'bright crisp midday natural daylight, clear tropical blue sky with soft white cumulus clouds, crisp natural sunlight reflecting off glass and roof tiles',
    lightingId: 'cahaya matahari siang hari alami yang cerah dan jernih, langit biru tropis dengan awan putih halus, pantulan realistis pada kaca jendela dan material atap',
    cameraEn: 'ArchDaily editorial architectural photography, 28mm full-frame lens, high dynamic range, vivid true-to-life colors',
    cameraId: 'fotografi editorial arsitektur kelas ArchDaily, lensa 28mm full-frame, warna akurat natural, detail tekstur sangat tajam',
  },
  {
    id: 'twilight_luxury',
    name: 'Twilight / Blue Hour Luxury',
    badge: 'Mewah',
    lightingEn: 'dramatic twilight blue hour dusk sky, deep cobalt blue ambiance contrasted with luxurious warm golden interior lighting, recessed soffit spotlights, and landscaped garden uplights illuminating the facade',
    lightingId: 'suasana senja twilight / blue hour dramatis dengan langit biru tua, kontras dengan pencahayaan interior keemasan mewah, lampu downlight tritisan, dan lampu sorot taman',
    cameraEn: 'luxury real estate twilight photography, 24mm architectural lens, cinematic color grading, subtle lens bloom on warm fixtures',
    cameraId: 'fotografi real estate mewah suasana malam twilight, lensa 24mm, pencahayaan sinematik dramatis dan refleksi kaca realistis',
  },
  {
    id: 'scandi_morning',
    name: 'Scandinavian Clean Morning',
    badge: 'Minimalis',
    lightingEn: 'soft diffused overcast morning light, gentle airy atmosphere, clean neutral tones, subtle ambient occlusion in wall joints and roof overhangs',
    lightingId: 'cahaya pagi lembut merata, atmosfer bersih dan tenang, warna netral elegan dengan bayangan halus pada sudut dinding dan tritisan atap',
    cameraEn: 'minimalist contemporary architecture photography, 35mm lens, clean composition, ultra-high material fidelity',
    cameraId: 'fotografi arsitektur minimalis kontemporer, lensa 35mm, komposisi bersih dan tekstur material sangat nyata',
  },
  {
    id: 'drone_aerial',
    name: 'Aerial Drone Real Estate View',
    badge: 'Foto Udara',
    lightingEn: 'bright afternoon aerial sunlight revealing full roof geometry, surrounding neighborhood trees, paved driveway, and lush backyard garden',
    lightingId: 'cahaya sore dari sudut pandang udara yang memperlihatkan keseluruhan bentuk atap, taman halaman depan-belakang, jalan paving, dan pepohonan sekitar',
    cameraEn: '45-degree aerial drone architectural photograph, 24mm Hasselblad drone camera, crystal clear sharpness across the entire roof and property',
    cameraId: 'foto udara drone sudut 45 derajat dengan kamera Hasselblad, ketajaman tinggi memperlihatkan bentuk atap dan kavling secara menyeluruh',
  },
  {
    id: 'interior_real',
    name: 'Interior Photorealistic View',
    badge: 'Interior',
    lightingEn: 'natural sunlight streaming through the windows onto polished floor tiles, balanced with warm recessed ceiling lights and soft global illumination',
    lightingId: 'sinar matahari alami masuk melalui bukaan jendela menyinari lantai, dipadukan lampu plafon hangat dan pantulan cahaya ruangan yang lembut',
    cameraEn: 'interior design magazine photography, 20mm wide architectural lens, realistic wood grain, curtains, and natural shadows',
    cameraId: 'fotografi majalah desain interior, lensa wide 20mm, serat kayu dan keramik realistis dengan bayangan alami',
  },
];

/**
 * Menganalisis elemen 3D aktual dari proyek 3D-PR4Y untuk disisipkan ke dalam prompt render AI secara otomatis.
 */
export function extractModelArchitecturalSummary(elements, levels, materials) {
  const walls = elements.filter((e) => e.type === 'wall');
  const roofs = elements.filter((e) => e.type === 'roof');
  const doors = elements.filter((e) => e.type === 'door');
  const windows = elements.filter((e) => e.type === 'window');
  const rooms = elements.filter((e) => e.type === 'room');

  const wallMats = [...new Set(walls.map((w) => materials[w.material]?.name || w.material))];
  const roofMats = [...new Set(roofs.map((r) => materials[r.material]?.name || r.material))];
  const roofStyles = [
    ...new Set(
      roofs.map((r) => {
        const found = ROOF_STYLES_META.find((m) => m.id === (r.roofStyle || 'hip'));
        return found ? found.shortName : r.roofStyle || 'Hip';
      })
    ),
  ];

  const activeAddons = [
    ...new Set(
      roofs.flatMap((r) =>
        ROOF_ADDONS_META.filter((a) => r.roofAddons?.[a.id]).map((a) => a.name)
      )
    ),
  ];

  const hasCrossGable = roofs.some((r) => Boolean(r.connectedToRoofId));
  const doorStyles = [...new Set(doors.map((d) => d.doorStyle || 'panel'))];
  const winStyles = [...new Set(windows.map((w) => w.windowStyle || 'casement'))];

  const activeLevelIds = new Set(elements.map((e) => e.levelId));
  const floorCount = Math.max(1, activeLevelIds.size);

  return {
    wallCount: walls.length,
    roofCount: roofs.length,
    doorCount: doors.length,
    windowCount: windows.length,
    roomNames: rooms.map((r) => r.name),
    wallMats: wallMats.length > 0 ? wallMats.join(', ') : 'Plastered Masonry Wall',
    roofMats: roofMats.length > 0 ? roofMats.join(', ') : 'Ceramic Roof Tile',
    roofStyles: roofStyles.length > 0 ? roofStyles.join(' & ') : 'Hip Roof',
    hasCrossGable,
    activeAddons,
    doorStyles,
    winStyles,
    floorCount,
  };
}

/**
 * Menghasilkan prompt render AI real-life yang presisi dan langsung siap salin untuk Google Gemini atau ChatGPT.
 */
const TERRAIN_PROMPT_CONTEXT = {
  empty_dark: {
    en: 'clean contemporary architectural site plot with neat concrete paving, manicured minimalist garden borders, and natural clear daylight sky',
    id: 'lahan arsitektur modern bersih dengan perkerasan rapi, taman minimalis terawat, dan pencahayaan langit cerah natural',
  },
  rural_village: {
    en: 'peaceful Indonesian rural village setting with natural earthy reddish-brown soil, sparse patches of wild grass, a gravel country lane, tropical village trees, and gentle green hills in the distance',
    id: 'suasana pedesaan asri dengan tanah alami kecoklatan, rumput liar sedikit, jalan kerikil desa, pepohonan tropis, dan perbukitan hijau di kejauhan',
  },
  suburban_cluster: {
    en: 'modern residential housing cluster neighborhood with manicured front lawn, paved asphalt/block residential street, concrete curb sidewalks, street lamps, and tasteful neighboring modern houses',
    id: 'lingkungan perumahan cluster modern dengan taman rapi, jalan paving/aspal perumahan, trotoar kanstin, lampu jalan, dan deretan rumah tetangga modern',
  },
  urban_city: {
    en: 'contemporary urban city district with concrete plaza frontage, two-lane city boulevard with road markings and crosswalk, street lamps, and a realistic skyline of mid-rise and high-rise buildings in the background',
    id: 'kawasan perkotaan modern dengan halaman beton rapi, jalan raya kota bermarka dan zebra cross, lampu jalan kota, serta deretan gedung bertingkat di latar belakang',
  },
  highland_mountain: {
    en: 'lush tropical highland mountain valley with dense pine and tropical trees, rich green meadow, natural andesite boulders, cool atmospheric mist, and dramatic mountain peaks in the background',
    id: 'lembah villa pegunungan sejuk dengan padang rumput hijau subur, hutan cemara lebat, batu andesit, kabut tipis, dan pemandangan gunung tinggi di latar belakang',
  },
  coastal_beach: {
    en: 'luxury tropical coastal beachfront resort lot with bright warm sand, swaying coconut palm trees, and a shimmering turquoise ocean with gentle white waves on the horizon',
    id: 'lahan resort tepi pantai tropis dengan hamparan pasir cerah, pohon kelapa, dan laut biru berkilau berombak putih di cakrawala',
  },
  arid_desert: {
    en: 'minimalist arid sunlit dry earth lot with sandy gravel soil, sparse dry shrubs, natural desert rocks, and distant rocky hills',
    id: 'lahan kering minimalis berpasir dan berbatu dengan vegetasi sangat minim dan perbukitan batu di kejauhan',
  },
};

export function buildRealLifeRenderPrompt({
  elements,
  levels,
  materials,
  projectName,
  presetId = 'golden_tropical',
  lang = 'en',
  terrainType = 'empty_dark',
  options = {},
}) {
  const preset = RENDER_STYLE_PRESETS.find((p) => p.id === presetId) || RENDER_STYLE_PRESETS[0];
  const info = extractModelArchitecturalSummary(elements, levels, materials);

  const includeGarden = options.garden !== false;
  const includeRoad = options.road !== false;
  const includeLighting = options.lighting !== false;
  const includeHyperReal = options.hyperReal !== false;

  if (lang === 'id') {
    const addonsLine =
      info.activeAddons.length > 0
        ? `Pertahankan semua objek tambahan atap (${info.activeAddons.join(', ')}) dengan detail nyata.`
        : '';
    const envList = [];
    const tCtxId = TERRAIN_PROMPT_CONTEXT[terrainType]?.id || TERRAIN_PROMPT_CONTEXT.rural_village.id;
    envList.push(`konteks lokasi: ${tCtxId}`);
    if (includeGarden) envList.push('penataan lanskap halaman selaras dengan konteks lokasi tersebut');
    if (includeRoad) envList.push('halaman carport batu alam/paving block realistis dan jalan lingkungan bersih di depan bangunan');
    if (includeLighting) envList.push('lampu taman hangat, downlight plafon tritisan, serta pantulan realistis pada kaca jendela');

    return [
      `Ubah gambar model 3D arsitektur yang saya unggah ("${projectName || '3D-PR4Y Building'}") menjadi FOTO ARSITEKTUR REAL-LIFE FOTOREALISTIS 100% NYATA seperti hasil jepretan fotografer profesional.`,
      ``,
      `ATURAN KETAT GEOMETRI (WAJIB DIPATUHI):`,
      `- PERTAHANKAN 100% bentuk bangunan, sudut kamera, proporsi denah, jumlah lantai (${info.floorCount} lantai), bentuk atap (${info.roofStyles}${info.hasCrossGable ? ' dengan sambungan Cross-Gable menyatu' : ''}), serta posisi tepat setiap pintu (${info.doorCount} unit) dan jendela (${info.windowCount} unit) persis seperti pada gambar 3D yang diunggah.`,
      `- JANGAN mengubah struktur utama, JANGAN menambah/menghapus bukaan pintu atau jendela, dan JANGAN menyisakan garis grid 3D, gizmo, label teks, atau tampilan UI software.`,
      ``,
      `MATERIAL & DETAIL NYATA:`,
      `- Dinding: tekstur asli ${info.wallMats} dengan plesteran halus, nat, serta pelapukan halus alami.`,
      `- Atap: material asli ${info.roofMats} lengkap dengan lisplang, nok bubungan, dan bayangan tritisan yang tajam. ${addonsLine}`,
      `- Pintu & Jendela: kusen kayu/aluminium presisi, gagang logam realistis, kaca transparan reflektif yang memperlihatkan sedikit kedalaman interior di dalam ruangan.`,
      ``,
      `SUASANA, LINGKUNGAN & KAMERA:`,
      `- Pencahayaan: ${preset.lightingId}.`,
      envList.length > 0 ? `- Lingkungan sekitar: tambahkan ${envList.join('; ')}.` : '',
      `- Kamera & Kualitas: ${preset.cameraId}${includeHyperReal ? ', kualitas render fotorealistis 8K setara V-Ray / Corona Renderer / foto majalah ArchDaily, tajam, alami, tanpa efek kartun atau CGI palsu' : ''}.`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  // English Master Prompt (Best fidelity for Google Gemini Imagen / Nano Banana & ChatGPT Image Generation)
  const addonsEn =
    info.activeAddons.length > 0
      ? `Preserve and realistically render all roof accessories (${info.activeAddons.join(', ')}) with authentic construction detailing.`
      : '';
  const envEn = [];
  const tCtxEn = TERRAIN_PROMPT_CONTEXT[terrainType]?.en || TERRAIN_PROMPT_CONTEXT.rural_village.en;
  envEn.push(`site context: ${tCtxEn}`);
  if (includeGarden) envEn.push('authentic site-appropriate landscaping and natural plants framing the lot');
  if (includeRoad) envEn.push('natural stone paving driveway/carport, clean concrete curb, and realistic residential street frontage');
  if (includeLighting) envEn.push('warm architectural soffit downlights, subtle pathway garden lamps, and inviting warm interior glow visible behind reflective glass');

  return [
    `Transform the uploaded 3D architectural BIM screenshot ("${projectName || '3D-PR4Y Residence'}") into a breathtaking, 100% REAL-LIFE PHOTOREALISTIC ARCHITECTURAL PHOTOGRAPH.`,
    ``,
    `STRICT GEOMETRY & STRUCTURE PRESERVATION (CRITICAL):`,
    `- Keep the EXACT building massing, camera angle, perspective, proportions, ${info.floorCount}-level layout, roof geometry (${info.roofStyles}${info.hasCrossGable ? ' with intersecting Cross-Gable ridge and valley' : ''}), and exact placement of all ${info.doorCount} door(s) and ${info.windowCount} window(s) from the uploaded image.`,
    `- Do NOT alter the architectural layout or roofline. Completely remove all 3D viewport grids, axis gizmos, floating UI badges, wireframe lines, and CAD artifacts.`,
    ``,
    `PHOTOREALISTIC MATERIALS & ARCHITECTURAL DETAILS:`,
    `- Walls: authentic real-world ${info.wallMats} finish with realistic surface micro-texture, crisp edges, subtle mortar/plaster variation, and natural ambient occlusion.`,
    `- Roof: true-to-life ${info.roofMats} with dimensional tiles/seams, fascia boards, ridge caps, and crisp overhang shadows. ${addonsEn}`,
    `- Doors & Windows: finely crafted frames (${info.doorStyles.join('/')} doors, ${info.winStyles.join('/')} windows), realistic metallic hardware, and physically accurate reflective architectural glass revealing subtle furnished interior depth.`,
    ``,
    `LIGHTING, ENVIRONMENT & PHOTOGRAPHY:`,
    `- Lighting & Atmosphere: ${preset.lightingEn}.`,
    envEn.length > 0 ? `- Realistic Surroundings: naturally integrate the building onto real ground with ${envEn.join('; ')}.` : '',
    `- Camera & Quality: ${preset.cameraEn}${includeHyperReal ? ', ultra-photorealistic 8K photograph, indistinguishable from real-life DSLR architectural photography published in ArchDaily / Dezeen, global illumination, natural textures, zero CGI or plastic look' : ''}.`,
  ]
    .filter(Boolean)
    .join('\n');
}
