import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(join(root, 'src', 'timing.ts'), 'utf8');
const block = source.slice(source.indexOf('export const CAPTIONS'), source.indexOf('export const CURSORS'));
const captions = [...block.matchAll(/\{ from: (\d+), duration: (\d+), text: '((?:\\'|[^'])*)' \}/g)].map((match) => ({
  from: Number(match[1]),
  duration: Number(match[2]),
  text: match[3].replaceAll("\\'", "'"),
}));

if (captions.length === 0) {
  throw new Error('No captions found in src/timing.ts');
}

function stamp(frame) {
  const totalMs = Math.round((frame / 30) * 1000);
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
  const seconds = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  const pad = (value, size = 2) => String(value).padStart(size, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)},${pad(ms, 3)}`;
}

const body = captions
  .map((caption, index) => `${index + 1}\n${stamp(caption.from)} --> ${stamp(caption.from + caption.duration)}\n${caption.text}\n`)
  .join('\n');

mkdirSync(join(root, 'out'), { recursive: true });
const target = join(root, 'out', 'pitstop-explainer-draft.srt');
writeFileSync(target, `${body}\n`);
console.log(`${target} (${captions.length} cues, draft timing)`);
