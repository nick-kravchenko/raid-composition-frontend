// Writes the lists scripts/forever-bis.js copies, read from stdin, to public/bis/<game>/<spec>.json.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const game = process.argv[2];
if (!/^[a-z]+$/.test(game ?? ''))
  throw new Error('usage: node scripts/write-bis.mjs <game folder>');
const lists = JSON.parse(readFileSync(0, 'utf8'));
mkdirSync(`public/bis/${game}`, { recursive: true });
for (const [spec, entries] of Object.entries(lists)) {
  if (!/^[a-z-]+$/.test(spec) || !Array.isArray(entries)) throw new Error(`bad list ${spec}`);
  writeFileSync(`public/bis/${game}/${spec}.json`, JSON.stringify(entries));
}
console.log(`wrote ${Object.keys(lists).length} lists to public/bis/${game}`);
