import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'out', 'stills');
mkdirSync(out, { recursive: true });

const frames = (process.argv[2] || '20,140,220,360,520,640,780,860,900,980,1040,1090,1120,1210,1280,1500,1760,1960,2140,2280,2320,2400,2580')
  .split(',')
  .map((value) => Number(value.trim()));

const serveUrl = await bundle({
  entryPoint: join(root, 'src', 'index.ts'),
  publicDir: join(root, 'public'),
});

const composition = await selectComposition({
  serveUrl,
  id: 'PitStopFilm',
});

for (const frame of frames) {
  const output = join(out, `f${frame}.png`);
  await renderStill({
    composition,
    serveUrl,
    output,
    frame,
  });
  console.log(output);
}
