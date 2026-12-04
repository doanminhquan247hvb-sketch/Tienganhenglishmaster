import { build } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

const TARGETS = [
  {
    key: 'K1846',
    folder: 'K1846-BETA',
    code: 'K1846',
    versionTag: '3.7',
    label: 'K1846 (BETA · 3.7)',
  },
  {
    key: 'K1999.5678',
    folder: 'K1999.5678-RTM',
    code: 'K1999.5678',
    versionTag: '4.0',
    label: 'K1999.5678 (RTM · 4.0)',
  },
  {
    key: 'K2000',
    folder: 'K2000-Official',
    code: 'K2000',
    versionTag: '4.0',
    label: 'K2000 (Chính thức · 4.0)',
  },
  {
    key: 'K2000-Update-1',
    folder: 'K2000-Update-1',
    code: 'K2000 (Update 1)',
    versionTag: '4.0',
    label: 'K2000 (Update 1 · 4.0)',
  },
  {
    key: 'K2000-Update-2',
    folder: 'K2000-Update-2',
    code: 'K2000 (Update 2)',
    versionTag: '4.0',
    label: 'K2000 (Update 2 · 4.0)',
  },
];

const requestedKey = (process.argv[2] || '').trim();
const selectedTargets = requestedKey
  ? TARGETS.filter(
      (t) =>
        t.key.toLowerCase() === requestedKey.toLowerCase() ||
        t.folder.toLowerCase() === requestedKey.toLowerCase() ||
        t.code.toLowerCase() === requestedKey.toLowerCase()
    )
  : TARGETS;

if (selectedTargets.length === 0) {
  console.error(
    `Không tìm thấy phần build K "${requestedKey}". Các phần hợp lệ: ${TARGETS.map((t) => t.key).join(', ')}`
  );
  process.exit(1);
}

const rootDir = process.cwd();
const splitRoot = path.resolve(rootDir, 'dist-k');
fs.mkdirSync(splitRoot, { recursive: true });

const manifestEntries = [];

for (const target of selectedTargets) {
  const outDir = path.join('dist-k', target.folder);
  console.log(`\n==> Đang build tách phần ${target.label} -> ${outDir}`);
  process.env.VITE_BUILD_K_CODE = target.code;
  process.env.BUILD_OUT_DIR = outDir;

  await build({
    configFile: path.resolve(rootDir, 'vite.config.ts'),
    mode: 'production',
    build: {
      outDir,
      emptyOutDir: true,
    },
  });

  manifestEntries.push({
    key: target.key,
    folder: outDir,
    code: target.code,
    versionTag: target.versionTag,
    label: target.label,
    builtAt: new Date().toISOString(),
  });
}

fs.writeFileSync(
  path.join(splitRoot, 'manifest.json'),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      builds: manifestEntries,
    },
    null,
    2
  ),
  'utf8'
);

console.log(`\nHoàn tất chia phần build K (${manifestEntries.length} gói trong dist-k/)!`);
