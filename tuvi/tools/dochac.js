#!/usr/bin/env node
/* Tạo data/db/dao.json: nhiều bộ hệ số dao động quanh bộ đang dùng, mỗi bộ có bảng phân vị riêng.
 * Dấu cộng trừ và thứ tự nặng nhẹ mà sách nêu được giữ nguyên; chỉ độ lớn thay đổi.
 * node tuvi/tools/dochac.js [số bộ, mặc định 60] [số lá mỗi bộ, mặc định 6000] */
const fs = require('fs'), path = require('path'), T = require('../js/engine.js'), L = require('../js/luan.js');
const dir = path.join(__dirname, '../data/db'), db = {};
for (const t of L.TABLES) { const f = path.join(dir, t + '.json'); db[t] = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : null; }
const K = +process.argv[2] || 60, N = +process.argv[3] || 6000, d = db.diem;
let seed = 777; const R = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, I = n => Math.floor(R() * n);
const g = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(2 * Math.PI * R());
const x = v => +(v * Math.min(2, Math.max(.5, Math.exp(.35 * g())))).toFixed(3);           // phần lớn trong khoảng 0,7–1,4 lần; không quá 2 lần
const giam = a => a.slice().sort((p, q) => q - p);
function bo() {
  const [M, V, D] = giam([x(d.sang.M), x(d.sang.V), x(d.sang.D)]), [xung, tamhop, nhihop] = giam([x(d.xung), x(d.tamhop), x(d.nhihop)]);
  const tu = +(1 - Math.min(.6, x(1 - d.tuan))).toFixed(3), tr = +(1 - Math.min(.8, x(1 - d.triet))).toFixed(3), W = {}; for (const k in d.tamvoc) W[k] = x(d.tamvoc[k]);
  const [m, t] = giam([W['Mệnh'], W['Thân']]); W['Mệnh'] = m; W['Thân'] = t;
  const hoa = {}; for (const k in d.hoa) hoa[k] = x(d.hoa[k]);
  const [tron, vet] = giam([x(d.cach.tron), x(d.cach.vet)]);
  return { bang: +R().toFixed(2), sang: { M, V, D, B: 0, H: x(d.sang.H) }, haisao: Math.min(1, x(d.haisao)), hoa, luccat: x(d.luccat), lucsat: x(d.lucsat), locton: x(d.locton), phutot: x(d.phutot), phuxau: x(d.phuxau), locma: x(d.locma),
    tuan: Math.max(tu, tr), triet: Math.min(tu, tr), loisach: x(d.loisach), cach: { tron, vet, hung: x(d.cach.hung), toida: x(d.cach.toida) }, vcd: { heso: x(d.vcd.heso), tru: x(d.vcd.tru) }, xung, tamhop, nhihop,
    giap: { tuphu: x(d.giap.tuphu), satcap: x(d.giap.satcap), hoacat: x(d.giap.hoacat) }, van: x(d.van), min: -99, max: 99, tamvoc: W };
}
const C = []; for (let i = 0; i < N; i++) { const y = I(60); C.push(T.chart(y % 10, y % 12, 1 + I(12), 1 + I(30), I(12), R() < .5)); }
const q = a => { a = Float64Array.from(a).sort(); return Array.from({ length: 41 }, (_, i) => +a[Math.min(a.length - 1, Math.floor(i / 40 * a.length))].toFixed(2)); };
const out = []; for (let k = 0; k < K; k++) {
  const w = bo(), e = Object.assign({}, db, { diem: Object.assign({}, d, w) }), a = [], v = [], t = [];
  for (const c of C) { for (let p = 0; p < 12; p++) a.push(L.diem(c, p, e)); for (const z of c.van.slice(0, 8)) v.push(L.diemVan(c, z, e)); t.push(L.tamVocTho(c, e)); }
  out.push({ diem: w, cung: q(a), van: q(v), tamvoc: q(t) });
}
fs.writeFileSync(path.join(dir, 'dao.json'), JSON.stringify({ ghichu: 'Các bộ hệ số dao động quanh bộ đang dùng, giữ dấu và thứ tự của sách. Dùng để xem mức của một cung có đổi khi hệ số đổi không.', soLa: N, bo: out }));
let dem = { 'chắc': 0, 'hơi dao động': 0, 'chưa rõ': 0 }, n = 0; db.dao = JSON.parse(fs.readFileSync(path.join(dir, 'dao.json')));
for (const c of C.slice(0, 400)) for (const z of Object.values(L.doChac(c, db).cung)) { dem[z.chac]++; n++; }
console.log('tỉ lệ cung', Object.fromEntries(Object.entries(dem).map(([k, v]) => [k, Math.round(100 * v / n) + '%'])));
