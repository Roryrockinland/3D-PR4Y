import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const MODELS_DIR = path.join(ROOT, 'public', 'models');
const OUT_FILE = path.join(MODELS_DIR, 'catalog.json');

const CATEGORY_DIRS = {
  door: 'doors',
  window: 'windows',
  furniture: 'furniture',
  sanitair: 'sanitair',
};

const IMG_EXTS = ['png', 'jpg', 'jpeg', 'webp'];

const categories = {};
let totalModels = 0;

for (const [cat, dirName] of Object.entries(CATEGORY_DIRS)) {
  const fullDir = path.join(MODELS_DIR, dirName);
  if (!fs.existsSync(fullDir)) {
    categories[cat] = [];
    continue;
  }

  const entries = fs.readdirSync(fullDir, { withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => d.name);
  const fileSet = new Set(entries);

  const findPreview = (stem, mode) => {
    const match = IMG_EXTS.map((ext) => `${stem}.${mode}.${ext}`).find((n) => fileSet.has(n));
    return match ? `public/models/${dirName}/${match}` : '';
  };

  const items = entries
    .filter((name) => /\.glb$/i.test(name))
    .sort((a, b) => a.localeCompare(b))
    .map((fileName) => {
      const stem = fileName.replace(/\.glb$/i, '');
      const stat = fs.statSync(path.join(fullDir, fileName));
      return {
        fileName,
        name: stem.replace(/[-_]+/g, ' '),
        relPath: `public/models/${dirName}/${fileName}`,
        sizeBytes: stat.size,
        preview2d: findPreview(stem, '2d'),
        preview3d: findPreview(stem, '3d'),
      };
    });

  categories[cat] = items;
  totalModels += items.length;
}

const manifest = {
  version: 1,
  generatedAt: new Date().toISOString(),
  categories,
};

fs.writeFileSync(OUT_FILE, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(`catalog.json diperbarui: ${totalModels} model ditemukan.`);
