/**
 * ============================================================================
 * 3D-PR4Y — GALERI 12 TEMPLATE RUMAH INDONESIA (FULL ACIAN & TERIMA KUNCI 2026)
 * ============================================================================
 * Setiap template dilengkapi:
 *  - Pagar Keliling Full Acian (Belakang, Kiri, Kanan, Depan) + Pilar Sudut
 *    & Pilar Gerbang + Gerbang Sliding/Lipat menyatu rapi (0 celah).
 *  - Rincian Harga Paket Lengkap 2026 (Bangunan Terima Kunci + Pagar & Gerbang).
 *  - Spesifikasi Teknis Full Acian & Selesai (Pondasi, Dinding, Atap, Lantai,
 *    Plafon, Sanitair, Listrik, Carport, Septic Tank & Toren Air).
 */

export const INDONESIA_HOUSE_TEMPLATES = [
  {
    id: 'tipe_30_60',
    name: 'Rumah Subsidi Tipe 30/60 Minimalis',
    category: '1 Lantai',
    styleTag: 'Minimalis Acian Rapi',
    badge: '1 Lantai • 2 KT • 1 KM • Carport',
    stories: 1,
    bedrooms: 2,
    bathrooms: 1,
    buildingAreaM2: 30,
    landAreaM2: 60,
    dims: [6.0, 5.0, 3.1],
    lotDims: [6.0, 10.0],
    roofStyle: 'gable',
    roofCoveringType: 'tile',
    tileStyle: 'genteng_plentong',
    pricePerM2: 3900000,
    buildingPrice: 117000000,
    fenceGatePrice: 22000000,
    totalPackagePrice: 139000000,
    durationMonths: '2.5 – 3 Bulan',
    finishBadge: 'Full Acian Halus & Terima Kunci',
    fenceSpec: {
      styleName: 'Pagar Tembok Keliling Full Acian + Gerbang Sliding Hollow Hitam',
      heightM: 1.9,
      gateWidthM: 2.8,
      gateStyle: 'Sliding Hollow 40x40 Anti-Karat',
      perimeterM: 28,
      wallColor: '#e2e8f0',
      pillarColor: '#64748b',
      gateColor: '#1e293b',
    },
    description:
      'Desain rumah kompak paling populer di perumahan Indonesia (lahan 6x10 m). Sudah termasuk plester & acian halus luar-dalam, cat weatherproof, 2 kamar tidur, 1 kamar mandi kloset duduk, carport rabat beton, serta pagar keliling menyatu rapi dengan gerbang dorong.',
    specs: {
      pondasi: 'Batu kali + sloof beton bertulang & 4 cakar ayam sudut',
      dinding: 'Bata ringan Hebel 10cm, full plester + acian halus + cat 2 lapis',
      atap: 'Rangka baja ringan C75.75 + Genteng Plentong susun 3D',
      lantai: 'Keramik 50x50 cm (ruang utama) & keramik anti-slip KM',
      plafon: 'Gypsum board rangka hollow + lampu downlight LED',
      pagarGerbang: 'Tembok pagar keliling T=1.9m full acian + pilar + gerbang sliding 2.8m',
    },
    preview: {
      wall: '#f1f5f9',
      accent: '#475569',
      roof: '#b8502e',
      roofStyle: 'gable',
      gate: '#1e293b',
      fenceWall: '#cbd5e1',
      hasPool: false,
      isGlassFacade: false,
    },
  },
  {
    id: 'tipe_36_72',
    name: 'Rumah Minimalis Tipe 36/72 Modern',
    category: '1 Lantai',
    styleTag: 'Minimalis Tropis',
    badge: '1 Lantai • 2 KT • 1 KM • Taman Depan',
    stories: 1,
    bedrooms: 2,
    bathrooms: 1,
    buildingAreaM2: 36,
    landAreaM2: 72,
    dims: [6.0, 6.0, 3.2],
    lotDims: [6.0, 12.0],
    roofStyle: 'gable',
    roofCoveringType: 'tile',
    tileStyle: 'genteng_morando',
    pricePerM2: 4300000,
    buildingPrice: 154800000,
    fenceGatePrice: 26200000,
    totalPackagePrice: 181000000,
    durationMonths: '3 – 3.5 Bulan',
    finishBadge: 'Full Acian Halus & Terima Kunci',
    fenceSpec: {
      styleName: 'Pagar Tembok Full Acian + Kisi Hollow Galvanis + Gerbang Sliding 3m',
      heightM: 2.0,
      gateWidthM: 3.0,
      gateStyle: 'Sliding Hollow Galvanis + Rel Siku',
      perimeterM: 32,
      wallColor: '#e2e8f0',
      pillarColor: '#475569',
      gateColor: '#1e293b',
    },
    description:
      'Tipe favorit keluarga muda Indonesia di kavling 6x12 m. Memiliki sirkulasi silang depan-belakang, sisa halaman belakang untuk dapur, carport mobil MPV, dan pagar keliling full acian dengan pilar sudut menyatu ke gerbang depan.',
    specs: {
      pondasi: 'Tapak cakar ayam + batu kali menerus & sloof 15x20 cm',
      dinding: 'Bata ringan / bata merah full plester acian halus + cat Jotun/Dulux',
      atap: 'Baja ringan SNI + Genteng Morando susun 3D + lisplang GRC',
      lantai: 'Granit tile 60x60 cm poles + carport batu sikat',
      plafon: 'Drop ceiling gypsum + cove LED ruang tamu',
      pagarGerbang: 'Pagar keliling T=2.0m full acian + kisi depan + gerbang sliding 3.0m',
    },
    preview: {
      wall: '#f8fafc',
      accent: '#334155',
      roof: '#9c3d22',
      roofStyle: 'gable',
      gate: '#334155',
      fenceWall: '#e2e8f0',
      hasPool: false,
      isGlassFacade: false,
    },
  },
  {
    id: 'tipe_45_90',
    name: 'Rumah Skandinavia Tipe 45/90',
    category: '1 Lantai',
    styleTag: 'Skandinavia Tropis',
    badge: '1 Lantai • 2 KT • Dapur + Kanopi',
    stories: 1,
    bedrooms: 2,
    bathrooms: 1,
    buildingAreaM2: 45,
    landAreaM2: 90,
    dims: [7.5, 6.0, 3.4],
    lotDims: [7.5, 12.0],
    roofStyle: 'gable',
    roofCoveringType: 'tile',
    tileStyle: 'genteng_beton_flat',
    pricePerM2: 4800000,
    buildingPrice: 216000000,
    fenceGatePrice: 32000000,
    totalPackagePrice: 248000000,
    durationMonths: '3.5 – 4 Bulan',
    finishBadge: 'Full Acian Halus & Terima Kunci',
    fenceSpec: {
      styleName: 'Pagar Tembok Putih Acian + Gerbang Sliding Woodplank Conwood',
      heightM: 2.0,
      gateWidthM: 3.4,
      gateStyle: 'Sliding Rangka Hollow + Kisi Woodplank',
      perimeterM: 35,
      wallColor: '#f1f5f9',
      pillarColor: '#94a3b8',
      gateColor: '#8a5224',
    },
    description:
      'Gaya Skandinavia estetik dengan fasad putih bersih, aksen kayu hangat, dan atap pelana genteng beton flat abu gelap. Dilengkapi kitchen set modular, sofa L, sanitair lengkap, kanopi carport, dan pagar keliling + gerbang motif kayu woodplank.',
    specs: {
      pondasi: 'Footplate 100x100 cm + sloof beton K-250',
      dinding: 'Full plester + acian semen instan MU + cat eksterior weatherproof',
      atap: 'Baja ringan C75 + Genteng Beton Flat Doff susun bata',
      lantai: 'Granit 60x60 cm motif terang + teras keramik kayu',
      plafon: 'Plafon gypsum tinggi 3.4m + downlight warm white',
      pagarGerbang: 'Pagar keliling T=2.0m full acian putih + gerbang woodplank 3.4m',
    },
    preview: {
      wall: '#ffffff',
      accent: '#b45309',
      roof: '#334155',
      roofStyle: 'gable',
      gate: '#8a5224',
      fenceWall: '#f1f5f9',
      hasPool: false,
      isGlassFacade: false,
    },
  },
  {
    id: 'tipe_54_104',
    name: 'Rumah Industrial Tipe 54/104',
    category: '1 Lantai',
    styleTag: 'Minimalis Industrial',
    badge: '1 Lantai • 3 KT • 1 KM • Atap Miring',
    stories: 1,
    bedrooms: 3,
    bathrooms: 1,
    buildingAreaM2: 54,
    landAreaM2: 104,
    dims: [8.0, 6.8, 3.6],
    lotDims: [8.0, 13.0],
    roofStyle: 'shed',
    roofCoveringType: 'seng',
    sengStyle: 'spandek_pasir',
    pricePerM2: 5000000,
    buildingPrice: 270000000,
    fenceGatePrice: 36000000,
    totalPackagePrice: 306000000,
    durationMonths: '4 Bulan',
    finishBadge: 'Full Acian Ekspos & Terima Kunci',
    fenceSpec: {
      styleName: 'Pagar Acian Abu Semen Ekspos + Gerbang Expanded Metal Hitam',
      heightM: 2.1,
      gateWidthM: 3.6,
      gateStyle: 'Sliding Hollow 40x60 + Expanded Metal',
      perimeterM: 38,
      wallColor: '#94a3b8',
      pillarColor: '#334155',
      gateColor: '#0f172a',
    },
    description:
      'Hunian 3 kamar tidur bergaya industrial modern dengan atap miring 1 sisi spandek pasir anti-bising + jendela bovenlight terang. Finishing acian halus warna abu semen (coating anti-jamur) berpadu serasi dengan pagar keliling dan gerbang besi hitam.',
    specs: {
      pondasi: 'Cakar ayam K-250 + batu kali + sloof beton bertulang',
      dinding: 'Full acian halus coating matte industrial + aksen kusen aluminium hitam',
      atap: 'Rangka baja ringan / WF + Spandek Pasir Doff peredam hujan',
      lantai: 'Granit matte 60x60 cm + carport beton tekstur garis',
      plafon: 'Gypsum rata + pencahayaan linear LED',
      pagarGerbang: 'Pagar keliling T=2.1m acian abu + gerbang expanded metal 3.6m',
    },
    preview: {
      wall: '#cbd5e1',
      accent: '#1e293b',
      roof: '#1e293b',
      roofStyle: 'shed',
      gate: '#0f172a',
      fenceWall: '#94a3b8',
      hasPool: false,
      isGlassFacade: false,
    },
  },
  {
    id: 'tipe_60_120',
    name: 'Rumah Modern Tropis Tipe 60/120',
    category: '1 Lantai',
    styleTag: 'Modern Tropis',
    badge: '1 Lantai • 3 KT • 2 KM • Carport Luas',
    stories: 1,
    bedrooms: 3,
    bathrooms: 2,
    buildingAreaM2: 60,
    landAreaM2: 120,
    dims: [8.0, 7.5, 3.5],
    lotDims: [8.0, 15.0],
    roofStyle: 'hip',
    roofCoveringType: 'tile',
    tileStyle: 'genteng_morando',
    pricePerM2: 5200000,
    buildingPrice: 312000000,
    fenceGatePrice: 42000000,
    totalPackagePrice: 354000000,
    durationMonths: '4 – 4.5 Bulan',
    finishBadge: 'Full Acian Halus & Terima Kunci',
    fenceSpec: {
      styleName: 'Pagar Keliling Full Acian + Pilar Batu Alam + Gerbang Sliding 3.8m',
      heightM: 2.1,
      gateWidthM: 3.8,
      gateStyle: 'Sliding Galvanis + Kisi Woodplank & Pintu Orang',
      perimeterM: 42,
      wallColor: '#e2e8f0',
      pillarColor: '#475569',
      gateColor: '#78350f',
    },
    description:
      'Rumah keluarga ideal 3 kamar tidur & 2 kamar mandi di lahan lega 8x15 m. Atap limas 45° tahan cuaca tropis, halaman depan-belakang luas, kanopi carport, septic tank biofilter, toren air, dan pagar keliling full acian + gerbang lebar 3.8 m.',
    specs: {
      pondasi: 'Footplate 120x120 cm (siap tingkat) + sloof 20x30 cm',
      dinding: 'Bata ringan full plester acian halus + aksen pilar batu alam andesit',
      atap: 'Baja ringan SNI + Genteng Morando susun 3D + nok jurai',
      lantai: 'Granit tile 60x60 cm glossy + parquet kamar utama',
      plafon: 'Drop ceiling gypsum LED + lis profil minimalis',
      pagarGerbang: 'Pagar keliling T=2.1m full acian + gerbang sliding 3.8m + pintu orang',
    },
    preview: {
      wall: '#f8fafc',
      accent: '#78350f',
      roof: '#9c3d22',
      roofStyle: 'hip',
      gate: '#78350f',
      fenceWall: '#e2e8f0',
      hasPool: false,
      isGlassFacade: false,
    },
  },
  {
    id: 'tipe_70_126_japandi',
    name: 'Rumah Japandi Tipe 70/126 (High Ceiling)',
    category: '1 Lantai',
    styleTag: 'Japandi Minimalis',
    badge: '1 Lantai • 3 KT • 2 KM • Plafon 4.0m',
    stories: 1,
    bedrooms: 3,
    bathrooms: 2,
    buildingAreaM2: 70,
    landAreaM2: 126,
    dims: [9.0, 7.8, 4.0],
    lotDims: [9.0, 14.0],
    roofStyle: 'gable',
    roofCoveringType: 'tile',
    tileStyle: 'genteng_keramik_flat',
    pricePerM2: 5500000,
    buildingPrice: 385000000,
    fenceGatePrice: 46000000,
    totalPackagePrice: 431000000,
    durationMonths: '4.5 – 5 Bulan',
    finishBadge: 'Full Acian Halus & Terima Kunci',
    fenceSpec: {
      styleName: 'Pagar Tembok Krem Acian + Kisi Kayu Vertikal + Gerbang Sliding 4m',
      heightM: 2.1,
      gateWidthM: 4.0,
      gateStyle: 'Double Sliding Minimalis Motif Oak',
      perimeterM: 42,
      wallColor: '#f5f0e6',
      pillarColor: '#78716c',
      gateColor: '#9a6132',
    },
    description:
      'Tren hunian 2026 bergaya Japanese-Scandinavian (Japandi) dengan plafon tinggi 4 meter yang sejuk, palet warna krem hangat, kusen kayu/aluminium, dan pagar keliling full acian bernuansa zen yang menyatu sempurna dengan gerbang lebar 4 meter.',
    specs: {
      pondasi: 'Footplate 120x120 cm beton K-250 + sloof menerus',
      dinding: 'Full plester + acian super halus + cat warna warm ivory',
      atap: 'Baja ringan SNI + Genteng Keramik Full Flat Glossy susun bata',
      lantai: 'Granit 80x80 cm + SPC wood lantai kamar tidur',
      plafon: 'Plafon tinggi 4.0m gypsum + aksen kisi kayu WPC',
      pagarGerbang: 'Pagar keliling T=2.1m acian krem + gerbang sliding 4.0m',
    },
    preview: {
      wall: '#f5f0e6',
      accent: '#9a6132',
      roof: '#334155',
      roofStyle: 'gable',
      gate: '#9a6132',
      fenceWall: '#e7e0d3',
      hasPool: false,
      isGlassFacade: false,
    },
  },
  {
    id: 'tipe_90_120_2lt',
    name: 'Rumah 2 Lantai Tipe 90/120 Modern',
    category: '2 Lantai',
    styleTag: 'Modern Minimalis 2Lt',
    badge: '2 Lantai • 3 KT • 3 KM • Tangga U',
    stories: 2,
    bedrooms: 3,
    bathrooms: 3,
    buildingAreaM2: 96,
    landAreaM2: 120,
    dims: [8.0, 6.0, 3.5],
    lotDims: [8.0, 15.0],
    roofStyle: 'hip',
    roofCoveringType: 'tile',
    tileStyle: 'genteng_keramik_glazur',
    pricePerM2: 5600000,
    buildingPrice: 537600000,
    fenceGatePrice: 48400000,
    totalPackagePrice: 586000000,
    durationMonths: '6 – 7 Bulan',
    finishBadge: 'Full Acian Halus & Terima Kunci',
    fenceSpec: {
      styleName: 'Pagar Keliling 2.2m Full Acian + Gerbang Sliding Galvanis Tebal 4m',
      heightM: 2.2,
      gateWidthM: 4.0,
      gateStyle: 'Sliding Hollow 40x60 + Plat Cutting',
      perimeterM: 42,
      wallColor: '#e2e8f0',
      pillarColor: '#334155',
      gateColor: '#1e293b',
    },
    description:
      'Rumah 2 lantai modern paling dicari di lahan 8x15 m. Lengkap dengan Tangga Bentuk-U & void lantai 2 otomatis, 3 kamar tidur + 3 kamar mandi, carport muat 2 mobil, kitchen set, serta pagar keliling tinggi 2.2 m full acian dan gerbang sliding lebar 4 m.',
    specs: {
      pondasi: 'Cakar ayam 140x140 cm K-300 + kolom struktur 30x30 cm (8D13)',
      dinding: 'Full plester + acian halus luar-dalam + waterproofing atap/dak',
      atap: 'Baja ringan C75.75 + Genteng Keramik Glazur Glossy KIA/Kanmuri',
      lantai: 'Granit 60x60 cm (L1) + parquet kayu (L2) + railing tangga kaca',
      plafon: 'Drop ceiling LED bertingkat + instalasi listrik 2200VA',
      pagarGerbang: 'Pagar keliling T=2.2m full acian + pilar lampu + gerbang 4.0m',
    },
    preview: {
      wall: '#f8fafc',
      accent: '#334155',
      roof: '#7c2d12',
      roofStyle: 'hip',
      gate: '#1e293b',
      fenceWall: '#cbd5e1',
      hasPool: false,
      isGlassFacade: false,
    },
  },
  {
    id: 'tipe_120_150_classic',
    name: 'Rumah 2 Lantai Tipe 120/150 American Classic',
    category: '2 Lantai',
    styleTag: 'American Classic',
    badge: '2 Lantai • 4 KT • 3 KM • Pagar Tempa',
    stories: 2,
    bedrooms: 4,
    bathrooms: 3,
    buildingAreaM2: 120,
    landAreaM2: 150,
    dims: [9.0, 7.0, 3.6],
    lotDims: [10.0, 15.0],
    roofStyle: 'hip',
    roofCoveringType: 'tile',
    tileStyle: 'genteng_keramik_glazur',
    pricePerM2: 6300000,
    buildingPrice: 756000000,
    fenceGatePrice: 62000000,
    totalPackagePrice: 818000000,
    durationMonths: '7 – 8 Bulan',
    finishBadge: 'Full Acian Klasik & Terima Kunci',
    fenceSpec: {
      styleName: 'Pagar Pilar Profil Klasik Full Acian + Gerbang Besi Tempa Elegan',
      heightM: 2.3,
      gateWidthM: 4.4,
      gateStyle: 'Double Sliding Besi Tempa Klasik Hitam-Emas',
      perimeterM: 45,
      wallColor: '#f8fafc',
      pillarColor: '#cbd5e1',
      gateColor: '#1e293b',
    },
    description:
      'Hunian elegan 2 lantai bergaya American Classic dengan jendela grid simetris, lis profil fasad, 4 kamar tidur, ruang keluarga lega, dan pagar keliling full acian putih berpilar klasik yang menyatu dengan gerbang besi tempa 4.4 meter.',
    specs: {
      pondasi: 'Footplate 150x150 cm K-300 + struktur beton bertulang SNI gempa',
      dinding: 'Full acian halus + lis profil GRC fasad + cat eksterior premium',
      atap: 'Baja ringan double-C + Genteng Keramik Glazur Maroon Glossy',
      lantai: 'Granit 80x80 cm motif marmer Carrara + tangga marmer',
      plafon: 'Plafon gypsum profil mahkota klasik + lampu gantung',
      pagarGerbang: 'Pagar keliling T=2.3m pilar profil + gerbang besi tempa 4.4m',
    },
    preview: {
      wall: '#ffffff',
      accent: '#cbd5e1',
      roof: '#7f1d1d',
      roofStyle: 'hip',
      gate: '#1e293b',
      fenceWall: '#f1f5f9',
      hasPool: false,
      isGlassFacade: false,
    },
  },
  {
    id: 'tipe_160_216_villa',
    name: 'Villa Tropis Mewah 2 Lantai + Kolam Renang',
    category: 'Villa & Adat',
    styleTag: 'Resort Villa + Pool',
    badge: '2 Lantai • 4 KT • Kolam Renang • 216 m²',
    stories: 2,
    bedrooms: 4,
    bathrooms: 4,
    buildingAreaM2: 160,
    landAreaM2: 216,
    dims: [10.0, 8.0, 3.6],
    lotDims: [12.0, 18.0],
    roofStyle: 'hip',
    roofCoveringType: 'tile',
    tileStyle: 'genteng_sirap_ulin',
    pricePerM2: 7200000,
    buildingPrice: 1152000000,
    fenceGatePrice: 82000000,
    totalPackagePrice: 1234000000,
    durationMonths: '9 – 10 Bulan',
    finishBadge: 'Full Acian Premium & Terima Kunci',
    hasPool: true,
    fenceSpec: {
      styleName: 'Pagar Privasi Resort 2.4m Full Acian + Gerbang Otomatis Woodplank',
      heightM: 2.4,
      gateWidthM: 4.8,
      gateStyle: 'Automatic Sliding Gate + Pintu Akses Resort',
      perimeterM: 55,
      wallColor: '#e7e0d3',
      pillarColor: '#5c3a21',
      gateColor: '#5c3a21',
    },
    description:
      'Villa tropis 2 lantai mewah di lahan 12x18 m lengkap dengan kolam renang pribadi di halaman samping/belakang, 4 kamar tidur suite, atap limas sirap ulin, dan pagar keliling tinggi 2.4 m full acian privasi penuh dengan gerbang kayu otomatis.',
    specs: {
      pondasi: 'Footplate 160x160 cm K-300 + struktur kolam renang beton kedap air',
      dinding: 'Full acian halus + aksen kayu ulin & batu paras Bali',
      atap: 'Rangka kayu kamper / baja WF + Genteng Sirap Kayu Ulin susun bata',
      lantai: 'Marmer / Granit 100x100 cm + deck kolam kayu bengkirai',
      plafon: 'Gypsum drop ceiling + cove LED hangat & lampu taman',
      pagarGerbang: 'Pagar keliling T=2.4m full acian privasi + gerbang otomatis 4.8m',
    },
    preview: {
      wall: '#f5f0e6',
      accent: '#5c3a21',
      roof: '#5c3a21',
      roofStyle: 'hip',
      gate: '#5c3a21',
      fenceWall: '#d6c3a5',
      hasPool: true,
      isGlassFacade: false,
    },
  },
  {
    id: 'tipe_85_168_joglo',
    name: 'Rumah Limasan / Joglo Modern Tipe 85/168',
    category: 'Villa & Adat',
    styleTag: 'Limasan Jawa Modern',
    badge: '1 Lantai • 3 KT • Pendopo Teras Luas',
    stories: 1,
    bedrooms: 3,
    bathrooms: 2,
    buildingAreaM2: 85,
    landAreaM2: 168,
    dims: [10.0, 8.5, 3.8],
    lotDims: [12.0, 14.0],
    roofStyle: 'hip',
    roofCoveringType: 'tile',
    tileStyle: 'genteng_kodok',
    pricePerM2: 5400000,
    buildingPrice: 459000000,
    fenceGatePrice: 58000000,
    totalPackagePrice: 517000000,
    durationMonths: '5 – 6 Bulan',
    finishBadge: 'Full Acian Halus & Terima Kunci',
    fenceSpec: {
      styleName: 'Pagar Keliling Tembok Acian + Pilar Terakota + Gerbang Kayu-Besi',
      heightM: 2.0,
      gateWidthM: 4.2,
      gateStyle: 'Gerbang Lipat/Sliding Rangka Besi + Panel Kayu Jati',
      perimeterM: 48,
      wallColor: '#f1ede4',
      pillarColor: '#8a5224',
      gateColor: '#6b4423',
    },
    description:
      'Perpaduan rumah limasan khas Jawa Tengah yang sejuk dengan kenyamanan modern. Menggunakan genteng kodok Sokka susun 3D, plafon tinggi 3.8 m, halaman depan luas, serta pagar keliling full acian berpilar bata/terakota dan gerbang kayu-besi.',
    specs: {
      pondasi: 'Batu kali + cakar ayam sudut K-250 + sloof menerus',
      dinding: 'Bata merah full plester acian halus + cat krem klasik',
      atap: 'Kuda-kuda kayu kamper 8x12 + Genteng Kodok/Prentul Sokka susun 3D',
      lantai: 'Granit motif teraso/kayu hangat 60x60 cm',
      plafon: 'Plafon gypsum + lis kayu jati keliling',
      pagarGerbang: 'Pagar keliling T=2.0m full acian + gerbang panel kayu 4.2m',
    },
    preview: {
      wall: '#f5f0e6',
      accent: '#8a5224',
      roof: '#a84426',
      roofStyle: 'hip',
      gate: '#6b4423',
      fenceWall: '#e7e0d3',
      hasPool: false,
      isGlassFacade: false,
    },
  },
  {
    id: 'ruko_3lt_komersial',
    name: 'Ruko Komersial 3 Lantai (5×12 m)',
    category: 'Komersial',
    styleTag: 'Ruko Fasad Kaca',
    badge: '3 Lantai • 180 m² • 2 Tangga • Kaca',
    stories: 3,
    bedrooms: 2,
    bathrooms: 3,
    buildingAreaM2: 180,
    landAreaM2: 75,
    dims: [5.0, 12.0, 3.6],
    lotDims: [5.6, 15.0],
    roofStyle: 'shed',
    roofCoveringType: 'seng',
    sengStyle: 'spandek_gelombang_5',
    pricePerM2: 4900000,
    buildingPrice: 882000000,
    fenceGatePrice: 28000000,
    totalPackagePrice: 910000000,
    durationMonths: '7 – 8 Bulan',
    finishBadge: 'Full Acian Komersial & Terima Kunci',
    fenceSpec: {
      styleName: 'Pagar Batas Kiri-Kanan-Belakang Full Acian + Gerbang Lipat Depan 4.6m',
      heightM: 2.2,
      gateWidthM: 4.6,
      gateStyle: 'Folding / Sliding Gate Galvanis Komersial',
      perimeterM: 36,
      wallColor: '#cbd5e1',
      pillarColor: '#334155',
      gateColor: '#1e293b',
    },
    description:
      'Ruko komersial 3 lantai siap usaha di kavling 5.6x15 m. Fasad depan curtain wall kaca aluminium, 2 tangga menerus L1->L2->L3, area parkir depan, serta tembok batas keliling full acian dan gerbang lipat/geser pengaman.',
    specs: {
      pondasi: 'Footplate 160x160 cm K-300 + kolom struktur 35x35 cm',
      dinding: 'Full plester acian halus + fasad kaca tempered aluminium 4 inch',
      atap: 'Rangka baja WF + Spandek 5 Gelombang Zincalume Glossy',
      lantai: 'Granit komersial heavy-duty 60x60 cm di 3 lantai',
      plafon: 'Gypsum rata + lampu panel LED terang merata',
      pagarGerbang: 'Tembok keliling T=2.2m full acian + gerbang folding 4.6m',
    },
    preview: {
      wall: '#e2e8f0',
      accent: '#0284c7',
      roof: '#475569',
      roofStyle: 'shed',
      gate: '#1e293b',
      fenceWall: '#cbd5e1',
      hasPool: false,
      isGlassFacade: true,
    },
  },
  {
    id: 'kos_8pintu_2lt',
    name: 'Kos-Kosan Eksklusif 8 Pintu (Gambar Kerja 2Lt)',
    category: 'Komersial',
    styleTag: 'Investasi Kos 2Lt',
    badge: '2 Lantai • 8 Kamar 3×4m + KM Dalam • Tangga & Balkon',
    stories: 2,
    bedrooms: 8,
    bathrooms: 8,
    buildingAreaM2: 148,
    landAreaM2: 210,
    dims: [12.0, 4.2, 3.2],
    lotDims: [17.8, 13.5],
    roofStyle: 'hip',
    roofCoveringType: 'tile',
    tileStyle: 'genteng_mantili',
    pricePerM2: 4600000,
    buildingPrice: 680800000,
    fenceGatePrice: 54200000,
    totalPackagePrice: 735000000,
    durationMonths: '6 – 7 Bulan',
    finishBadge: 'Full Acian Halus & Terima Kunci',
    fenceSpec: {
      styleName: 'Pagar Keliling Pengaman Kos T=2.3m Full Acian + Gerbang Motor & Mobil',
      heightM: 2.3,
      gateWidthM: 4.2,
      gateStyle: 'Sliding Hollow Tebal + Pintu Akses Penghuni',
      perimeterM: 54,
      wallColor: '#e2e8f0',
      pillarColor: '#475569',
      gateColor: '#1e293b',
    },
    description:
      'Mengacu gambar kerja kos 2 lantai standar Indonesia: 8 kamar ukuran ideal 3×4 m (4 L1 + 4 L2) lengkap dengan sekat kamar & sekat KM dalam (1.5×1.5 m + kloset), selasar/balkon depan 1.4 m ber-railing pengaman & pagar sekat privasi antar kamar, serta akses tangga U di sisi kanan yang langsung terhubung ke selasar lantai 2.',
    specs: {
      pondasi: 'Footplate 140x140 cm K-250 + sloof & kolom praktis tiap sekat kamar',
      dinding: 'Full plester acian halus + sekat KM dalam 1.5x1.5m & sekat privasi teras/balkon',
      atap: 'Baja ringan C75 + Genteng Mantili Jumbo menutup penuh kamar, selasar & tangga',
      lantai: 'Granit 60x60 cm + selasar balkon 1.4m ber-railing pengaman T=1.05m',
      plafon: 'Gypsum + akses tangga U samping (L1->L2) + instalasi token per kamar',
      pagarGerbang: 'Pagar keliling T=2.3m full acian berjarak lega + gerbang sliding 4.2m',
    },
    preview: {
      wall: '#f1f5f9',
      accent: '#0f766e',
      roof: '#b34b2a',
      roofStyle: 'hip',
      gate: '#1e293b',
      fenceWall: '#cbd5e1',
      hasPool: false,
      isGlassFacade: false,
    },
  },
];

/**
 * Membangun seluruh elemen 3D BIM lengkap (Bangunan Full Acian + Pagar Keliling & Gerbang Menyatu Rapi)
 */
export function buildIndonesiaTemplateProject(templateId = 'tipe_36_72', options = {}) {
  const includeFenceAndGate = options.includeFenceAndGate !== false;
  const tpl =
    INDONESIA_HOUSE_TEMPLATES.find((t) => t.id === templateId) ||
    INDONESIA_HOUSE_TEMPLATES[1] ||
    INDONESIA_HOUSE_TEMPLATES[0];

  const [L, W, H] = tpl.dims;
  const [lotW, lotD] = tpl.lotDims || [L + 2.0, W + 5.0];
  const stories = tpl.stories || 1;

  const levels = [];
  for (let s = 1; s <= stories; s++) {
    levels.push({
      id: 'L' + s,
      name: 'Level ' + s + (s === 1 ? ' - Lantai Dasar' : ' - Lantai ' + s),
      elevation: Number(((s - 1) * H).toFixed(2)),
    });
  }
  levels.push({
    id: 'L' + (stories + 1),
    name: 'Level ' + (stories + 1) + ' - Atap',
    elevation: Number((stories * H).toFixed(2)),
  });

  const els = [];
  const hL = L / 2;
  const hW = W / 2;
  const wallT = 0.2;
  let seq = 1;
  const mkId = (prefix) => prefix + '-' + (seq++);

  // Jarak (setback) lega antara bangunan & pagar keliling agar tidak mepet / menabrak atap
  const isRuko = tpl.id === 'ruko_3lt_komersial';
  const isKos = tpl.id === 'kos_8pintu_2lt';
  const kosStairBayW = isKos ? 2.4 : 0; // Ruang tangga akses khusus di sisi kanan kos-kosan
  const kosCorridorD = isKos ? 1.45 : 0; // Lebar selasar/balkon depan standar gambar kerja kos (1.2-1.5m)

  const sideMargin = Number(Math.max(1.8, (lotW - L - kosStairBayW) / 2).toFixed(2));
  const backSetback = Number(Math.max(2.2, (lotD - W - kosCorridorD) * 0.35).toFixed(2));
  const minFrontYard = tpl.hasPool ? 6.2 : 4.5;
  const frontSetback = Number(Math.max(minFrontYard, lotD - W - kosCorridorD - backSetback).toFixed(2));
  const lotFrontZ = Number((hW + kosCorridorD + frontSetback).toFixed(2));
  const lotBackZ = Number((-hW - backSetback).toFixed(2));
  const lotLeftX = Number((-hL - sideMargin).toFixed(2));
  const lotRightX = Number((hL + kosStairBayW + sideMargin).toFixed(2));
  const actualLotW = Number((lotRightX - lotLeftX).toFixed(2));
  const actualLotD = Number((lotFrontZ - lotBackZ).toFixed(2));
  const lotCenterZ = Number(((lotFrontZ + lotBackZ) / 2).toFixed(2));

  const pushStoryShell = (lvlId, baseY, isGround) => {
    const midY = Number((baseY + H / 2).toFixed(3));
    const useGlassFacade = isRuko && !isGround;

    // Pelat Lantai (khusus Kos-Kosan mencakup selasar/balkon depan 1.45m + bordes akses tangga samping 2.4m)
    const floorW = isKos ? L + kosStairBayW + 0.3 : L + 0.3;
    const floorPosX = isKos ? Number((kosStairBayW / 2).toFixed(2)) : 0;
    const floorDepth = isKos ? W + kosCorridorD + 0.3 : W + 0.3;
    const floorPosZ = isKos ? Number((kosCorridorD / 2).toFixed(2)) : 0;
    els.push({
      id: mkId('el-fl'),
      type: 'floor',
      name: 'Pelat Lantai ' + lvlId + ' (' + L + 'x' + W + 'm)',
      levelId: lvlId,
      position: [floorPosX, Number((baseY - 0.08).toFixed(3)), floorPosZ],
      dimensions: [Number(floorW.toFixed(2)), 0.16, Number(floorDepth.toFixed(2))],
      rotation: [0, 0, 0],
      material: 'concrete',
      floorTileType: isGround ? 'granite_60' : 'wood_parquet',
      hostId: null,
    });

    // Pondasi Tapak Cakar Ayam di Ground
    if (isGround) {
      [[-hL, hW], [hL, hW], [-hL, -hW], [hL, -hW]].forEach(([fx, fz], idx) => {
        els.push({
          id: mkId('el-fd'),
          type: 'foundation',
          name: 'Pondasi Cakar Ayam F' + (idx + 1),
          levelId: lvlId,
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
        id: mkId('el-col'),
        type: 'column',
        name: 'Kolom ' + lvlId + '-K' + (idx + 1),
        levelId: lvlId,
        position: [cx, midY, cz],
        dimensions: [0.3, H, 0.3],
        rotation: [0, 0, 0],
        material: 'concrete',
        hostId: null,
      });
    });

    // 4 Dinding Keliling Full Acian Halus
    const wallColor = tpl.preview?.wall || '#f8fafc';
    const wNorthId = mkId('el-wn');
    const wSouthId = mkId('el-ws');
    const wWestId = mkId('el-ww');
    const wEastId = mkId('el-we');

    els.push(
      {
        id: wNorthId, type: 'wall', name: 'Dinding Belakang ' + lvlId + ' (Full Acian)', levelId: lvlId,
        position: [0, midY, -hW], dimensions: [L, H, wallT], rotation: [0, 0, 0],
        material: 'brick', customColor: wallColor, hostId: null,
      },
      {
        id: wSouthId, type: 'wall', name: 'Dinding Fasad ' + lvlId + ' (Full Acian)', levelId: lvlId,
        position: [0, midY, hW], dimensions: [L, H, wallT], rotation: [0, 0, 0],
        material: useGlassFacade ? 'curtain_wall_glass' : 'brick',
        wallStyle: useGlassFacade ? 'curtain_glass' : 'straight',
        customColor: wallColor, hostId: null,
      },
      {
        id: wWestId, type: 'wall', name: 'Dinding Kiri ' + lvlId + ' (Full Acian)', levelId: lvlId,
        position: [-hL, midY, 0], dimensions: [W, H, wallT], rotation: [0, Math.PI / 2, 0],
        material: 'brick', customColor: wallColor, hostId: null,
      },
      {
        id: wEastId, type: 'wall', name: 'Dinding Kanan ' + lvlId + ' (Full Acian)', levelId: lvlId,
        position: [hL, midY, 0], dimensions: [W, H, wallT], rotation: [0, Math.PI / 2, 0],
        material: 'brick', customColor: wallColor, hostId: null,
      }
    );

    // Pintu & Jendela Utama (Non-Kos) dengan koordinat presisi anti-overlap (min gap 0.28m)
    if (!isKos) {
      const doorW = Math.min(1.0, Math.max(0.85, L * 0.22));
      const doorX = Number((-L * 0.18).toFixed(2));
      if (isGround) {
        els.push({
          id: mkId('el-dr'), type: 'door', name: 'Pintu Utama ' + lvlId, levelId: lvlId,
          position: [doorX, Number((baseY + 1.05).toFixed(3)), hW],
          dimensions: [Number(doorW.toFixed(2)), 2.1, 0.26], rotation: [0, 0, 0],
          material: 'wood', doorStyle: isRuko ? 'sliding' : 'panel',
          hostId: wSouthId, offsetAlongWall: doorX, sillHeight: 0,
        });
      }
      if (!useGlassFacade) {
        const minGap = 0.28;
        const maxWinW = isGround ? Math.max(0.6, hL - 0.15 - (doorX + doorW / 2 + minGap)) : Math.max(0.8, L - 0.4);
        const winFrontW = Number(Math.min(1.4, maxWinW).toFixed(2));
        let winFrontX = Number((L * 0.22).toFixed(2));
        if (isGround) {
          const minWinX = doorX + doorW / 2 + minGap + winFrontW / 2;
          const maxWinX = hL - 0.12 - winFrontW / 2;
          winFrontX = Number(Math.max(minWinX, Math.min(maxWinX, winFrontX)).toFixed(2));
        }
        const canFitFrontWin = !isGround || winFrontX - winFrontW / 2 >= doorX + doorW / 2 + minGap - 0.01;
        if (canFitFrontWin) {
          els.push({
            id: mkId('el-wn-f'), type: 'window', name: 'Jendela Depan ' + lvlId, levelId: lvlId,
            position: [winFrontX, Number((baseY + 0.9 + 0.65).toFixed(3)), hW],
            dimensions: [winFrontW, 1.3, 0.26], rotation: [0, 0, 0],
            material: 'glass', windowStyle: 'casement',
            hostId: wSouthId, offsetAlongWall: winFrontX, sillHeight: 0.9,
          });
        }
        els.push({
          id: mkId('el-wn-b'), type: 'window', name: 'Jendela Belakang ' + lvlId, levelId: lvlId,
          position: [0, Number((baseY + 0.95 + 0.6).toFixed(3)), -hW],
          dimensions: [Number(Math.min(1.4, Math.max(0.7, L - 0.6)).toFixed(2)), 1.2, 0.26], rotation: [0, 0, 0],
          material: 'glass', windowStyle: 'casement',
          hostId: wNorthId, offsetAlongWall: 0, sillHeight: 0.95,
        });
      }
    }

    // Sekat, Pintu, Jendela, KM Dalam, Pagar Sekat & Railing Balkon Kos-Kosan (Gambar Kerja 8 Pintu)
    if (isKos) {
      const unitW = L / 4; // 3.00 m per kamar standar gambar kerja
      const corrFrontZ = Number((hW + kosCorridorD).toFixed(2));

      for (let k = 0; k < 4; k++) {
        const cx = -hL + unitW * (k + 0.5);
        const divX = Number((-hL + unitW * k).toFixed(2));

        // 1. Sekat Dinding Antar Kamar Penuh (k = 1, 2, 3)
        if (k > 0) {
          els.push({
            id: mkId('el-part-k'), type: 'wall', name: 'Sekat Kamar Kos ' + lvlId + '-' + k, levelId: lvlId,
            position: [divX, midY, 0], dimensions: [Number((W - 0.2).toFixed(2)), H, 0.15],
            rotation: [0, Math.PI / 2, 0], material: 'brick', customColor: wallColor, hostId: null,
          });
          // 2. Pagar / Dinding Sekat Privasi Teras & Balkon Antar Kamar (T=1.35m)
          els.push({
            id: mkId('el-div-bal'), type: 'wall', name: 'Pagar Sekat Teras/Balkon ' + lvlId + '-' + k, levelId: lvlId,
            position: [divX, Number((baseY + 0.68).toFixed(3)), Number((hW + kosCorridorD * 0.45).toFixed(2))],
            dimensions: [Number((kosCorridorD * 0.85).toFixed(2)), 1.35, 0.12],
            rotation: [0, Math.PI / 2, 0], material: 'brick', customColor: '#cbd5e1', hostId: null,
          });
        }

        // 3. Sekat Kamar Mandi Dalam (1.45 x 1.45 m di sudut belakang kanan tiap kamar) + Kloset Duduk
        const kmWallX = Number((cx + unitW / 2 - 1.45).toFixed(2));
        const kmWallZ = Number((-hW + 1.45).toFixed(2));
        els.push(
          {
            id: mkId('el-km-v'), type: 'wall', name: 'Sekat KM Dalam ' + lvlId + '-' + (k + 1), levelId: lvlId,
            position: [kmWallX, midY, Number((-hW + 0.72).toFixed(2))], dimensions: [1.45, H, 0.12],
            rotation: [0, Math.PI / 2, 0], material: 'brick', customColor: wallColor, hostId: null,
          },
          {
            id: mkId('el-km-h'), type: 'wall', name: 'Dinding Depan KM ' + lvlId + '-' + (k + 1), levelId: lvlId,
            position: [Number((cx + unitW / 2 - 0.48).toFixed(2)), midY, kmWallZ], dimensions: [0.95, H, 0.12],
            rotation: [0, 0, 0], material: 'brick', customColor: wallColor, hostId: null,
          },
          {
            id: mkId('el-wc-k'), type: 'family', familyId: 'fam-san-toilet', name: 'Kloset KM Kos ' + lvlId + '-' + (k + 1),
            levelId: lvlId, position: [Number((cx + unitW / 2 - 0.45).toFixed(2)), Number((baseY + 0.39).toFixed(2)), Number((-hW + 0.55).toFixed(2))],
            dimensions: [0.42, 0.78, 0.68], rotation: [0, 0, 0], material: 'concrete', hostId: null,
          }
        );

        // 4. Pintu & Jendela Kamar (jarak bersih minimal 25-35 cm -> bebas overlap!)
        const kMinGap = 0.25;
        const kDoorW = Number(Math.min(0.84, Math.max(0.7, unitW * 0.32)).toFixed(2));
        const kDoorH = 2.08;
        const kDoorX = Number((cx - Math.max(0.5, unitW * 0.21)).toFixed(2));
        const kMaxWinW = Math.max(0.6, (cx + unitW / 2 - 0.14) - (kDoorX + kDoorW / 2 + kMinGap));
        const kWinW = Number(Math.min(0.90, kMaxWinW).toFixed(2));
        const kWinH = 1.20;
        const kWinSill = 0.90;
        const kWinXRaw = Number((cx + Math.max(0.48, unitW * 0.19)).toFixed(2));
        const kWinX = Number(
          Math.max(
            kDoorX + kDoorW / 2 + kMinGap + kWinW / 2,
            Math.min(cx + unitW / 2 - 0.14 - kWinW / 2, kWinXRaw)
          ).toFixed(2)
        );
        els.push(
          {
            id: mkId('el-dr-k'), type: 'door', name: 'Pintu Kos ' + lvlId + '-' + (k + 1), levelId: lvlId,
            position: [kDoorX, Number((baseY + kDoorH / 2).toFixed(3)), hW],
            dimensions: [kDoorW, kDoorH, 0.26], rotation: [0, 0, 0], material: 'wood', doorStyle: 'panel',
            hostId: wSouthId, offsetAlongWall: kDoorX, sillHeight: 0,
          },
          {
            id: mkId('el-wn-k'), type: 'window', name: 'Jendela Kos ' + lvlId + '-' + (k + 1), levelId: lvlId,
            position: [kWinX, Number((baseY + kWinSill + kWinH / 2).toFixed(3)), hW],
            dimensions: [kWinW, kWinH, 0.26], rotation: [0, 0, 0], material: 'glass', windowStyle: 'casement',
            hostId: wSouthId, offsetAlongWall: kWinX, sillHeight: kWinSill,
          },
          {
            id: mkId('el-bed-k'), type: 'family', familyId: 'fam-bed-queen', name: 'Tempat Tidur Kos ' + lvlId + '-' + (k + 1),
            levelId: lvlId, position: [Number((cx - 0.45).toFixed(2)), Number((baseY + 0.52).toFixed(2)), Number((-hW + 1.15).toFixed(2))],
            dimensions: [1.35, 0.95, 1.95], rotation: [0, 0, 0], material: 'wood', hostId: null,
          }
        );
      }

      // 5. Tiang Kolom Penyangga Selasar / Balkon Depan (L1 & L2)
      [-hL, -hL + unitW, 0, hL - unitW, hL, Number((hL + kosStairBayW).toFixed(2))].forEach((px, pIdx) => {
        els.push({
          id: mkId('el-col-sel'), type: 'column', name: 'Kolom Selasar ' + lvlId + '-' + (pIdx + 1),
          levelId: lvlId, position: [Number(px.toFixed(2)), midY, corrFrontZ],
          dimensions: [0.22, H, 0.22], rotation: [0, 0, 0], material: 'concrete', customColor: '#475569', hostId: null,
        });
      });

      // 6. Pagar Railing Pengaman Selasar & Balkon Lantai 2 (T=1.05m) + Pagar Samping Balkon
      if (!isGround) {
        const railH = 1.05;
        const railY = Number((baseY + railH / 2).toFixed(3));
        // Pagar railing depan sepanjang deret 4 kamar (menyisakan bukaan akses tangga di sisi kanan!)
        els.push(
          {
            id: mkId('el-rail-f'), type: 'family', familyId: 'fam-fence-hollow',
            name: 'Pagar Railing Balkon L2 Depan (T=1.05m)', levelId: lvlId,
            position: [0, railY, corrFrontZ],
            dimensions: [L, railH, 0.14], rotation: [0, 0, 0],
            material: 'steel', customColor: '#334155', hostId: null,
          },
          {
            id: mkId('el-rail-l'), type: 'family', familyId: 'fam-fence-hollow',
            name: 'Pagar Pengaman Balkon L2 Sisi Kiri', levelId: lvlId,
            position: [-hL, railY, Number((hW + kosCorridorD / 2).toFixed(2))],
            dimensions: [kosCorridorD, railH, 0.14], rotation: [0, Math.PI / 2, 0],
            material: 'steel', customColor: '#334155', hostId: null,
          },
          {
            id: mkId('el-rail-st'), type: 'family', familyId: 'fam-fence-hollow',
            name: 'Pagar Pengaman Bordes Tangga L2', levelId: lvlId,
            position: [Number((hL + kosStairBayW).toFixed(2)), railY, Number((hW + kosCorridorD / 2).toFixed(2))],
            dimensions: [kosCorridorD, railH, 0.14], rotation: [0, Math.PI / 2, 0],
            material: 'steel', customColor: '#334155', hostId: null,
          }
        );
      }
    }

    // Balok Ring & Plafon Drop LED
    els.push(
      {
        id: mkId('el-bm'), type: 'beam', name: 'Balok Ring ' + lvlId, levelId: lvlId,
        position: [0, Number((baseY + H - 0.15).toFixed(3)), hW],
        dimensions: [Number((L - 0.2).toFixed(2)), 0.3, 0.22], rotation: [0, 0, 0],
        material: 'concrete', hostId: null,
      },
      {
        id: mkId('el-cl'), type: 'ceiling', name: 'Plafon Gypsum ' + lvlId, levelId: lvlId,
        position: [0, Number((baseY + H - 0.06).toFixed(3)), 0],
        dimensions: [L, 0.12, W], rotation: [0, 0, 0], material: 'ceiling_gypsum',
        ceilingStyle: 'drop_led', hasDownlights: true, hasCornice: true, hasCoveLed: true, hostId: null,
      }
    );
  };

  // Bangun seluruh lantai (1, 2, atau 3 lantai)
  for (let s = 1; s <= stories; s++) {
    pushStoryShell('L' + s, (s - 1) * H, s === 1);
    if (s < stories) {
      // Pastikan tangga selalu punya jarak aman dari dinding luar (tidak menempel/menembus tembok)
      const wallClear = 0.28;
      const stairW = isKos ? 2.1 : Math.min(2.0, Math.max(1.5, L * 0.34));
      const stairD = isKos ? Math.min(3.2, Math.max(2.2, W - wallClear * 2)) : Math.min(2.7, Math.max(2.1, W - wallClear * 2));
      const rawStairX = isKos ? hL + kosStairBayW / 2 : hL - stairW / 2 - wallClear;
      const rawStairZ = isKos ? 0 : isRuko ? -hW + stairD / 2 + wallClear + 0.2 : -0.1;
      const minStX = isKos ? hL + stairW / 2 + 0.16 : -hL + stairW / 2 + wallClear;
      const maxStX = isKos ? hL + kosStairBayW - stairW / 2 - 0.16 : hL - stairW / 2 - wallClear;
      const minStZ = -hW + stairD / 2 + wallClear;
      const maxStZ = hW - stairD / 2 - wallClear;
      const stairX = Number(Math.max(minStX, Math.min(maxStX, rawStairX)).toFixed(2));
      const stairZ = Number(Math.max(minStZ, Math.min(maxStZ, rawStairZ)).toFixed(2));

      els.push({
        id: mkId('el-stair'),
        type: 'stair',
        name: (isKos ? 'Tangga Akses Kos L' : 'Tangga Utama L') + s + ' -> L' + (s + 1),
        levelId: 'L' + s,
        baseLevelId: 'L' + s,
        topLevelId: 'L' + (s + 1),
        stairStyle: 'u_shape',
        position: [stairX, Number(((s - 1) * H + H / 2).toFixed(3)), stairZ],
        dimensions: [stairW, H, stairD],
        rotation: [0, 0, 0],
        material: 'concrete',
        stairWidth: 1.0,
        autoVoidCutout: true,
        voidMargin: 0.1,
        hasVoidRailing: true,
        hostId: null,
      });

      // Dinding pengaman belakang & samping luar ruang tangga Kos-Kosan
      if (isKos) {
        const stMidY = Number(((s - 1) * H + H / 2).toFixed(3));
        els.push(
          {
            id: mkId('el-stw-r'), type: 'wall', name: 'Dinding Ruang Tangga Kanan L' + s, levelId: 'L' + s,
            position: [Number((hL + kosStairBayW).toFixed(2)), stMidY, 0],
            dimensions: [W, H, 0.18], rotation: [0, Math.PI / 2, 0],
            material: 'brick', customColor: tpl.preview?.wall || '#f1f5f9', hostId: null,
          },
          {
            id: mkId('el-stw-b'), type: 'wall', name: 'Dinding Belakang Tangga L' + s, levelId: 'L' + s,
            position: [Number((hL + kosStairBayW / 2).toFixed(2)), stMidY, -hW],
            dimensions: [kosStairBayW, H, 0.18], rotation: [0, 0, 0],
            material: 'brick', customColor: tpl.preview?.wall || '#f1f5f9', hostId: null,
          }
        );
      }
    }
  }

  // Interior Sekat, Furnitur & Sanitair Lantai 1 (untuk rumah tinggal)
  if (!isKos && !isRuko) {
    els.push(
      {
        id: mkId('el-part1'), type: 'wall', name: 'Sekat Kamar Utama Full Acian', levelId: 'L1',
        position: [Number((-hL * 0.22).toFixed(2)), H / 2, Number((-hW * 0.15).toFixed(2))],
        dimensions: [Number((W * 0.65).toFixed(2)), H, 0.15], rotation: [0, Math.PI / 2, 0],
        material: 'brick', customColor: tpl.preview?.wall || '#f8fafc', hostId: null,
      },
      {
        id: mkId('el-rm1'), type: 'room', name: 'Ruang Tamu & Keluarga', levelId: 'L1',
        position: [Number((hL * 0.3).toFixed(2)), 0.04, Number((hW * 0.2).toFixed(2))],
        dimensions: [Number((L * 0.45).toFixed(2)), 0.05, Number((W * 0.5).toFixed(2))],
        rotation: [0, 0, 0], material: 'room_granite', hostId: null,
      },
      {
        id: mkId('el-sofa'), type: 'family', familyId: 'fam-sofa-l', name: 'Sofa Ruang Tamu', levelId: 'L1',
        position: [
          Number(Math.min(hL - 1.25, Math.max(-hL + 1.25, hL * 0.35)).toFixed(2)),
          0.41,
          Number(Math.min(hW - 0.95, Math.max(-hW + 0.95, hW * 0.25)).toFixed(2)),
        ],
        dimensions: [2.1, 0.82, 1.45], rotation: [0, Math.PI, 0], material: 'wood', hostId: null,
      },
      {
        id: mkId('el-bed'), type: 'family', familyId: 'fam-bed-queen', name: 'Tempat Tidur Utama', levelId: 'L1',
        position: [
          Number(Math.min(hL - 1.22, Math.max(-hL + 1.22, -hL * 0.52)).toFixed(2)),
          0.5,
          Number(Math.min(hW - 1.18, Math.max(-hW + 1.18, -hW + 1.22)).toFixed(2)),
        ],
        dimensions: [2.0, 1.0, 1.95], rotation: [0, 0, 0], material: 'wood', hostId: null,
      },
      {
        id: mkId('el-kit'), type: 'family', familyId: 'fam-kitchen-lshape', name: 'Kitchen Set Dapur', levelId: 'L1',
        position: [
          Number(Math.min(hL - 1.32, Math.max(-hL + 1.32, hL * 0.32)).toFixed(2)),
          1.15,
          Number((-hW + 0.48).toFixed(2)),
        ],
        dimensions: [2.2, 2.3, 0.62], rotation: [0, 0, 0], material: 'wood', hostId: null,
      },
      {
        id: mkId('el-wc'), type: 'family', familyId: 'fam-san-toilet', name: 'Kloset Duduk KM', levelId: 'L1',
        position: [Number((-hL + 0.55).toFixed(2)), 0.39, Number((hW - 0.62).toFixed(2))],
        dimensions: [0.42, 0.78, 0.68], rotation: [0, Math.PI / 2, 0], material: 'concrete', hostId: null,
      },
      {
        id: mkId('el-wst'), type: 'family', familyId: 'fam-san-wastafel', name: 'Wastafel + Cermin LED', levelId: 'L1',
        position: [Number((-hL + 0.45).toFixed(2)), 0.9, Number((hW - 1.55).toFixed(2))],
        dimensions: [0.72, 1.8, 0.46], rotation: [0, Math.PI / 2, 0], material: 'wood', hostId: null,
      }
    );
  }

  // Kolam Renang Pribadi khusus Template Villa Tropis
  if (tpl.hasPool) {
    els.push({
      id: mkId('el-pool'),
      type: 'pool',
      name: 'Kolam Renang Pribadi Villa (6.5x3.2m)',
      levelId: 'L1',
      position: [1.8, 0.0, Number((hW + 2.8).toFixed(2))],
      dimensions: [6.5, 1.4, 3.2],
      rotation: [0, 0, 0],
      material: 'water',
      poolStyle: 'resort',
      hasLed: true,
      hasLadder: true,
      hasChairs: true,
      hostId: null,
    });
  }

  // =========================================================================
  // PAGAR KELILING FULL ACIAN + PILAR SUDUT + GERBANG MENYATU RAPI (SEPAKET!)
  // =========================================================================
  if (includeFenceAndGate) {
    const fSpec = tpl.fenceSpec || {};
    const fH = fSpec.heightM || 2.0;
    const fMidY = Number((fH / 2).toFixed(3));
    const fT = 0.18;
    const fWallColor = fSpec.wallColor || '#e2e8f0';
    const fPillarColor = fSpec.pillarColor || '#475569';
    const gateW = Math.min(actualLotW - 1.6, fSpec.gateWidthM || 3.2);
    const gateCenterX = Number((-actualLotW * 0.18).toFixed(2));
    const gateLeftX = Number(Math.max(lotLeftX + 0.55, gateCenterX - gateW / 2).toFixed(2));
    const gateRightX = Number(Math.min(lotRightX - 0.55, gateLeftX + gateW).toFixed(2));
    const actualGateW = Number((gateRightX - gateLeftX).toFixed(2));
    const actualGateCX = Number(((gateLeftX + gateRightX) / 2).toFixed(2));

    // 1. Pelat Carport & Lantai Halaman Depan (jarak bersih dari dinding rumah & pagar depan)
    const frontYardStartZ = Number((hW + kosCorridorD + 0.15).toFixed(2));
    const frontYardD = Number(Math.max(2.6, lotFrontZ - frontYardStartZ - 0.2).toFixed(2));
    els.push({
      id: mkId('el-carport'),
      type: 'floor',
      name: isKos ? 'Area Parkir Motor & Mobil Kos' : 'Carport & Halaman Depan Paving',
      levelId: 'L1',
      position: [actualGateCX, -0.06, Number((frontYardStartZ + frontYardD / 2).toFixed(2))],
      dimensions: [Number(Math.max(3.2, actualGateW + 0.6).toFixed(2)), 0.12, frontYardD],
      rotation: [0, 0, 0],
      material: 'concrete',
      floorTileType: 'paving_block',
      hostId: null,
    });

    // 2. Dinding Pagar Belakang, Kiri & Kanan (Full Acian Halus)
    els.push(
      {
        id: mkId('el-fence-b'),
        type: 'wall',
        name: 'Pagar Keliling Belakang (Full Acian)',
        levelId: 'L1',
        position: [0, fMidY, lotBackZ],
        dimensions: [actualLotW, fH, fT],
        rotation: [0, 0, 0],
        material: 'brick',
        customColor: fWallColor,
        hostId: null,
      },
      {
        id: mkId('el-fence-l'),
        type: 'wall',
        name: 'Pagar Keliling Kiri (Full Acian)',
        levelId: 'L1',
        position: [lotLeftX, fMidY, lotCenterZ],
        dimensions: [actualLotD, fH, fT],
        rotation: [0, Math.PI / 2, 0],
        material: 'brick',
        customColor: fWallColor,
        hostId: null,
      },
      {
        id: mkId('el-fence-r'),
        type: 'wall',
        name: 'Pagar Keliling Kanan (Full Acian)',
        levelId: 'L1',
        position: [lotRightX, fMidY, lotCenterZ],
        dimensions: [actualLotD, fH, fT],
        rotation: [0, Math.PI / 2, 0],
        material: 'brick',
        customColor: fWallColor,
        hostId: null,
      }
    );

    // 3. Pagar Depan Sisi Kiri & Kanan Gerbang (Menyatu ke Pilar Gerbang)
    const leftFrontSpan = Number((gateLeftX - lotLeftX).toFixed(2));
    if (leftFrontSpan >= 0.35) {
      els.push({
        id: mkId('el-fence-fl'),
        type: 'family',
        familyId: 'fam-fence-hollow',
        name: 'Pagar Depan Kiri (Tembok Acian + Hollow)',
        levelId: 'L1',
        position: [Number(((lotLeftX + gateLeftX) / 2).toFixed(2)), Number(((fH - 0.1) / 2).toFixed(3)), lotFrontZ],
        dimensions: [leftFrontSpan, Number((fH - 0.1).toFixed(2)), 0.22],
        rotation: [0, 0, 0],
        material: 'concrete',
        customColor: fWallColor,
        hostId: null,
      });
    }

    const rightFrontSpan = Number((lotRightX - gateRightX).toFixed(2));
    if (rightFrontSpan >= 0.35) {
      els.push({
        id: mkId('el-fence-fr'),
        type: 'family',
        familyId: 'fam-fence-hollow',
        name: 'Pagar Depan Kanan (Tembok Acian + Hollow)',
        levelId: 'L1',
        position: [Number(((gateRightX + lotRightX) / 2).toFixed(2)), Number(((fH - 0.1) / 2).toFixed(3)), lotFrontZ],
        dimensions: [rightFrontSpan, Number((fH - 0.1).toFixed(2)), 0.22],
        rotation: [0, 0, 0],
        material: 'concrete',
        customColor: fWallColor,
        hostId: null,
      });
    }

    // 4. 4 Pilar Sudut Pagar + 2 Pilar Gerbang Utama (Menyatu Tanpa Celah!)
    const pillarPoints = [
      { x: lotLeftX, z: lotBackZ, label: 'Pilar Sudut Belakang Kiri', s: 0.32, hAdd: 0.12 },
      { x: lotRightX, z: lotBackZ, label: 'Pilar Sudut Belakang Kanan', s: 0.32, hAdd: 0.12 },
      { x: lotLeftX, z: lotFrontZ, label: 'Pilar Sudut Depan Kiri', s: 0.34, hAdd: 0.15 },
      { x: lotRightX, z: lotFrontZ, label: 'Pilar Sudut Depan Kanan', s: 0.34, hAdd: 0.15 },
      { x: gateLeftX, z: lotFrontZ, label: 'Pilar Gerbang Utama Kiri', s: 0.36, hAdd: 0.22 },
      { x: gateRightX, z: lotFrontZ, label: 'Pilar Gerbang Utama Kanan', s: 0.36, hAdd: 0.22 },
    ];
    pillarPoints.forEach((pp) => {
      const pH = Number((fH + pp.hAdd).toFixed(2));
      els.push({
        id: mkId('el-fpil'),
        type: 'column',
        name: pp.label + ' (Full Acian)',
        levelId: 'L1',
        position: [pp.x, Number((pH / 2).toFixed(3)), pp.z],
        dimensions: [pp.s, pH, pp.s],
        rotation: [0, 0, 0],
        material: 'concrete',
        customColor: fPillarColor,
        hostId: null,
      });
    });

    // 5. Gerbang Utama Sliding / Lipat Menyatu Rapi di Antara 2 Pilar Gerbang
    const gateH = Number((fH - 0.08).toFixed(2));
    els.push({
      id: mkId('el-gate-main'),
      type: 'family',
      familyId: 'fam-sliding-gate',
      name: 'Gerbang Utama (' + (fSpec.gateStyle || 'Sliding Minimalis') + ')',
      levelId: 'L1',
      position: [actualGateCX, Number((gateH / 2).toFixed(3)), lotFrontZ],
      dimensions: [Number(Math.max(2.2, actualGateW - 0.18).toFixed(2)), gateH, 0.18],
      rotation: [0, 0, 0],
      material: 'steel',
      customColor: fSpec.gateColor || '#1e293b',
      hostId: null,
    });
  }

  // Utilitas PBG: Septic Tank Biofilter & Menara Toren Air 1000L
  els.push(
    {
      id: mkId('el-sep'),
      type: 'family',
      familyId: 'fam-util-septictank',
      name: 'Septic Tank Biofilter PBG',
      levelId: 'L1',
      position: [Number((lotRightX - 1.1).toFixed(2)), -0.55, Number((lotFrontZ - 1.2).toFixed(2))],
      dimensions: [1.3, 1.2, 1.3],
      rotation: [0, 0, 0],
      material: 'pvcPipe',
      hostId: null,
    },
    {
      id: mkId('el-tor'),
      type: 'family',
      familyId: 'fam-util-toren',
      name: 'Menara Toren Air 1000L',
      levelId: 'L1',
      position: [Number((lotRightX - 0.9).toFixed(2)), 1.8, Number((lotBackZ + 0.9).toFixed(2))],
      dimensions: [1.2, 3.6, 1.2],
      rotation: [0, 0, 0],
      material: 'pvcPipe',
      hostId: null,
    }
  );

  // Atap Utama (Genteng Susun 3D atau Seng Kaku) dengan overhang rapat menutup kotak bangunan, selasar & tangga
  const roofBaseY = stories * H;
  const isShed = tpl.roofStyle === 'shed';
  const roofH = isShed ? 1.25 : 2.05;
  const ov = 0.65;
  const roofSpanL = Number((L + kosStairBayW + ov * 2).toFixed(2));
  const roofSpanW = Number((W + kosCorridorD + ov * 2).toFixed(2));
  const roofCenterX = isKos ? Number((kosStairBayW / 2).toFixed(2)) : 0;
  const roofCenterZ = isKos ? Number((kosCorridorD / 2).toFixed(2)) : 0;
  els.push({
    id: mkId('el-roof'),
    type: 'roof',
    name: 'Atap Utama ' + tpl.name,
    levelId: 'L' + (stories + 1),
    position: [roofCenterX, Number((roofBaseY + roofH / 2 + 0.02).toFixed(3)), roofCenterZ],
    dimensions: [roofSpanL, roofH, roofSpanW],
    rotation: [0, 0, 0],
    material: 'roofTile',
    roofStyle: tpl.roofStyle || 'hip',
    roofCoveringType: tpl.roofCoveringType || 'tile',
    sengStyle: tpl.sengStyle || 'spandek_gelombang_5',
    tileStyle: tpl.tileStyle || 'genteng_morando',
    roofFinishMode: 'auto',
    roofTrussType: isRuko ? 'baja_wf' : tpl.id === 'tipe_85_168_joglo' ? 'kayu_kamper' : 'baja_ringan',
    roofInspectMode: 'solid',
    pitchDeg: isShed ? 14 : 26,
    overhang: ov,
    ridgeAxis: roofSpanL >= roofSpanW ? 'x' : 'z',
    hostId: null,
  });

  return {
    template: tpl,
    projectName: tpl.name + (includeFenceAndGate ? ' + Pagar & Gerbang' : ''),
    levels,
    elements: els,
  };
}
