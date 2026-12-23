#!/usr/bin/env node
/* Tính bảng phân vị và tần suất cách cục từ lá số ngẫu nhiên → data/db/phanvi.json, cachcuc.csv
 * node tuvi/tools/thongke.js [số lá, mặc định 60000] */
const fs = require('fs'), path = require('path'), T = require('../js/engine.js'), L = require('../js/luan.js');
const dir = path.join(__dirname, '../data/db'), db = {};
for (const t of L.TABLES) { const f = path.join(dir, t + '.json'); db[t] = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : null; }
const N = +process.argv[2] || 60000;
let seed = 20261223; const R = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, I = n => Math.floor(R() * n);
const cung = new Float64Array(N * 12), menh = new Float64Array(N), tv = new Float64Array(N), n1 = {}, bac = {}; let co = 0; const nam = { tong: 0, hai: 0, ba: 0 }, NM = 8000, tam = [];
const C = []; for (let i = 0; i < N; i++) {
  const y = I(60), c = T.chart(y % 10, y % 12, 1 + I(12), 1 + I(30), I(12), R() < .5);
  for (let p = 0; p < 12; p++) cung[i * 12 + p] = L.diem(c, p, db);
  menh[i] = cung[i * 12 + c.menh]; tv[i] = L.tamVocTho(c, db);
  const b = L.bacSach(c, db).bac; bac[b] = (bac[b] || 0) + 1;
  const k = L.cachCuc(c, db); const seen = new Set(k.map(z => z.r.id)); for (const s of seen) n1[s] = (n1[s] || 0) + 1;
  if (i < NM) { c.lunar = { year: 1984 + y }; tam.push(c); }
  if (k.some(z => z.r.loai !== 'hung' && z.r.loai !== 'tạp' && z.p === c.menh)) co++;
}
const q = a => { a.sort(); return Array.from({ length: 101 }, (_, i) => +a[Math.min(a.length - 1, Math.floor(i / 100 * a.length))].toFixed(3)); };
const tanSuat = {}; for (const r of db.cachcuc.cach) if (r.cung[0] !== 'Hạn' && !r.nghi) tanSuat[r.id] = +(100 * (n1[r.id] || 0) / N).toFixed(2);
const Qc = q(cung.slice()); const vs = []; for (const c of tam) for (const v of c.van.slice(0, 9)) vs.push(L.diemVan(c, v, db)); const Qv = q(Float64Array.from(vs)); db.phanvi = { cung: Qc, van: Qv };
for (const c of tam) for (const z of L.vanHan(c, db, c.lunar.year, c.lunar.year + 79).nams) { nam.tong++; if (z.nhan) nam.hai++; if (Math.abs(z.nhan) === 2) nam.ba++; }
const out = { n: N, nam: { hai: Math.round(100 * nam.hai / nam.tong), ba: Math.round(100 * nam.ba / nam.tong) }, cung: q(cung), menh: q(menh), van: Qv, tamvoc: q(tv), tanSuat, bac: Object.fromEntries(Object.entries(bac).map(([k, v]) => [k, +(100 * v / N).toFixed(1)])), coCachTotTaiMenh: +(100 * co / N).toFixed(1) };
fs.writeFileSync(path.join(dir, 'phanvi.json'), JSON.stringify(out));
const e = s => /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
const J = o => { if (!o) return ''; const N = { co: 'có', coMot: 'có một trong', coMot2: 'và có một trong', khongCo: 'không có', chi: 'ở', vcd: 'vô chính diệu', sang: 'độ sáng', giap: 'kẹp bởi', cungTamHop: 'một cung tam hợp có', chieu: 'chiếu đủ', chieuMot: 'chiếu một trong', hoi: 'hội đủ', hoiMot: 'hội một trong', tamhop: 'tam hợp có', xung: 'đối cung có', nhihop: 'nhị hợp có một trong', kv: 'Tuần/Triệt', o: 'vị trí', satTai: 'số sát tại cung từ', satHam: 'số sát hãm từ', can: 'năm', ngay: 'sinh ban ngày', chinhSang: 'chính tinh sáng', toi: 'hãm', menhThan: 'chia giữ Mệnh và Thân', hoac: 'hoặc', khong: 'không được', ly: '' };
  return Object.entries(o).filter(([k]) => k !== 'ly').map(([k, v]) => k === 'hoac' ? '(' + v.map(J).join(' HOẶC ') + ')' : k === 'khong' ? 'KHÔNG (' + J(v) + ')' : N[k] + ' ' + (k === 'cungTamHop' ? J(v) : k === 'giap' ? v.map(a => a.join(' – ')).join(' hoặc ') : Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? Object.entries(v).map(a => a.join(' ')).join(', ') : v === true ? '' : v === false ? '(không)' : v)).join('; ').replace(/ ;/g, ';').trim(); };
fs.writeFileSync(path.join(dir, 'csv/cachcuc.csv'), [['Cách', 'Chữ Hán', 'Loại', 'Cung áp dụng', 'Điều kiện', 'Bị phá khi', 'Can năm hợp', 'Ý nghĩa', '% lá số có', 'Nguồn (chương:dòng)'],
  ...db.cachcuc.cach.map(r => [r.ten, r.zh, r.loai, r.cung.join(', '), J(r.dk), (r.pha || []).map(f => f.ly).join('; ') + (r.can && r.can.pha ? ' | năm ' + r.can.pha.join(', ') : ''), r.can && r.can.tot ? r.can.tot.join(', ') : '', r.y, r.nghi ? 'sách mâu thuẫn' : r.cung[0] === 'Hạn' ? '' : String(tanSuat[r.id]), r.ref.join(' ')])].map(a => a.map(e).join(',')).join('\n') + '\n');
console.log('năm:', out.nam);
console.log(JSON.stringify({ bac: out.bac, co: out.coCachTotTaiMenh, menh: [5, 25, 50, 75, 95].map(i => out.menh[i]), tv: [5, 25, 50, 75, 95].map(i => out.tamvoc[i]) }));
console.log(Object.entries(tanSuat).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(' | '));
