// 레이아웃 덤프 — 브라우저 없이 레이아웃 좌표를 확인/미리보기 렌더링할 때 쓴다.
// 사용법:
//   node tools/dump-layout.cjs                                  전체 레이아웃×규격 → tmp/cm-layout/layouts.json
//   node tools/dump-layout.cjs --layout number --format og --scale 1 --stdout
const fs = require('fs');
const path = require('path');
const CM = require('../assets/core.js');

const args = process.argv.slice(2);
const stdout = args.includes('--stdout');
function flag(name, fallback) {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const layoutArg = flag('layout', null);
const formatArg = flag('format', null);
const layouts = layoutArg ? [layoutArg] : CM.LAYOUTS.map((l) => l.id);
const formats = formatArg ? [formatArg] : CM.FORMATS.map((f) => f.id);
const scale = Number(flag('scale', 0.5));

const out = [];
for (const layout of layouts) {
  for (const fid of formats) {
    const spec = CM.normalizeSpec({ ...CM.DEFAULT_SPEC, layout });
    const fmt = CM.format(fid);
    const L = CM.computeLayout(spec, fmt, CM.approxMeasure);
    out.push({ layout, format: fid, scale, spec, theme: CM.theme(spec.theme), L });
  }
}

if (stdout) {
  process.stdout.write(JSON.stringify(out));
} else {
  const dir = path.join(__dirname, '..', '..', '..', '..', 'tmp', 'cm-layout');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'layouts.json'), JSON.stringify(out));
  console.log('layouts:', out.length, '→', path.join(dir, 'layouts.json'));
}
