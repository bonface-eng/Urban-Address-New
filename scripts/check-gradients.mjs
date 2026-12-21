import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd(), 'src');
const re = /(linear-gradient|radial-gradient|conic-gradient|bg-gradient-to-|bg-clip-text|<linearGradient|<radialGradient)/g;
const hits = [];

function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (/\.(ts|tsx|js|jsx|css)$/.test(e.name)) {
      const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (/^\s*(\/\/|\*|import\b)/.test(line)) return;
        const m = line.match(re);
        if (m) hits.push(`${path.relative(root, full)}:${idx + 1} | ${m.join(', ')} | ${line.trim()}`);
      });
    }
  }
}

walk(root);
if (hits.length > 0) {
  console.error(`Found ${hits.length} gradient occurrence(s):`);
  for (const h of hits) console.error(' ', h);
  process.exit(1);
}
console.log('Gradient check PASSED: 0 gradients found in src/.');
