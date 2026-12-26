#!/usr/bin/env node
/* Kiểm tra nhanh toàn hệ thống trên lá số ngẫu nhiên: node tuvi/tools/kiemtra.js [số lá, mặc định 1500] */
const fs = require('fs'), path = require('path'), T = require('../js/engine.js'), L = require('../js/luan.js'), H = require('../js/hoso.js'), N = require('../js/noisinh.js');
const db = {}; for (const t of L.TABLES) db[t] = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/db', t + '.json')));
const loi = [], sai = (dk, t) => { if (!dk) loi.push(t); };
// bảng: mọi nguồn chương:dòng đều có thật, mọi sao trong luật đều có vector hoặc là sao đã biết
const dong = {}; for (const f of fs.readdirSync(path.join(__dirname, '../data/books/toan-thu'))) { const d = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/books/toan-thu', f))); dong[d.id.replace('toan-thu-', '')] = d.lines.length; }
const ref = r => { const m = /^(\d-\d+):(\d+)$/.exec(r); return m && +m[2] < dong[m[1]]; };
for (const r of db.cachcuc.cach) { r.ref.forEach(x => sai(ref(x), `cách ${r.ten}: nguồn ${x}`)); sai(!r.v === !r.hang, `cách ${r.ten}: thiếu hạng hoặc vector`); if (r.v) sai(r.k > 0 && (r.hang === 'hạ') === (Math.min(...r.v) < 0), `cách ${r.ten}: dấu`); }
for (const e of [...db.sao_cung, ...db.menh_chi]) sai(ref(e.r), `câu ${e.t.slice(0, 30)}: nguồn ${e.r}`);
// lịch: đi rồi về, các mốc đã biết
for (const [d, m, y, k] of [[17, 2, 2026, '1/1'], [29, 1, 2025, '1/1'], [10, 2, 2024, '1/1'], [29, 1, 1968, '1/1'], [19, 4, 1939, '30/2']]) { const l = T.solar2lunar(d, m, y); sai(`${l.day}/${l.month}` === k, `lịch ${d}/${m}/${y}: ${l.day}/${l.month}, đúng là ${k}`); }
{ const l = T.solar2lunar(29, 1, 1968, 8); sai(l.day === 30 && l.month === 12, 'Tết Mậu Thân theo lịch miền Nam'); }
// lời phú: bảng phu.json khớp với sách, cách nào cũng dẫn được lời
{ for (const [r, [zh]] of Object.entries(db.phu)) { const [a, i] = r.split(':'), l = JSON.parse(fs.readFileSync(path.join(__dirname, `../data/books/toan-thu/toan-thu-${a}.json`))).lines[+i], q = l.vi.split(/\s*—\s*Chú:\s*/); sai((l.zh || l.h).trim() === zh && q[0].trim() === db.phu[r][1], `phu.json cũ ở ${r}: chạy lại tools/phu.js`); }
  for (const e of [...db.sao_cung, ...db.menh_chi]) sai(db.phu[e.r], `phu.json thiếu ${e.r}`);
  for (const e of [...db.phutinh.menh, ...db.phutinh.van]) sai(db.phu[e.r] && db.phu[e.r][1].includes(e.t), `phutinh.json: “${e.t}” không đúng chữ ở ${e.r}`); }
// nơi sinh: mã không trùng, múi giờ nào cũng tra được, các lần đổi giờ ở Việt Nam, giờ mùa hè, tìm không dấu
{ const ds = N.nap(JSON.parse(fs.readFileSync(path.join(__dirname, '../data/noisinh.json')))), noi = t => N.tim(ds, t, 1)[0]; sai(new Set(ds.map(p => p.id)).size === ds.length, 'nơi sinh: trùng mã');
  for (const p of ds) { const o = N.lech(p, 1990, 1, 15); sai(Number.isFinite(o) && Math.abs(o / 60 - p.kinh / 15) < 4 || Math.abs(Math.abs(o / 60 - p.kinh / 15) - 24) < 4, `nơi sinh ${N.nhan(p)}: kinh độ ${p.kinh} mà múi giờ ${o / 60}`); sai(N.theoMa(ds, p.id) === p, `nơi sinh ${p.id}: tra mã sai`); }
  for (const [t, y, m, d, k] of [['ha noi', 1920, 1, 1, 7], ['ha noi', 1943, 1, 1, 8], ['sai gon', 1945, 6, 1, 9], ['ha noi', 1946, 1, 1, 7], ['ha noi', 1950, 1, 1, 8], ['ha noi', 1955, 1, 1, 7], ['hai phong', 1955, 1, 1, 8], ['sai gon', 1955, 1, 1, 8], ['sai gon', 1957, 1, 1, 7], ['sai gon', 1960, 1, 1, 8], ['da lat', 1975, 6, 12, 8], ['da lat', 1975, 6, 13, 7], ['vinh linh', 1970, 1, 1, 7], ['paris', 2026, 2, 18, 1], ['paris', 2026, 7, 1, 2], ['praha', 1985, 7, 1, 2]]) { const p = noi(t), o = N.lech(p, y, m, d, 12, 0) / 60; sai(o === k, `giờ ở ${t} ${d}/${m}/${y}: UTC+${o}, đúng ra +${k}`); }
  for (const [t, k] of [['nghe an', 'Nghệ An'], ['Sài Gòn', 'TP. Hồ Chí Minh'], ['quy nhon', 'Bình Định'], ['hue', 'Thừa Thiên Huế'], ['ban me thuot', 'Đắk Lắk'], ['berlin', 'Berlin (Đức)']]) sai(noi(t) && N.nhan(noi(t)) === k, `tìm "${t}" ra ${noi(t) && N.nhan(noi(t))}`); sai(!noi('xyzt'), 'tìm chữ lạ vẫn ra'); }
let s = 4321; const R = n => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return Math.floor(s / 65536) % n; };
for (let i = 0; i < (+process.argv[2] || 1500); i++) {
  const g = { d: 1 + R(28), m: 1 + R(12), y: 1901 + R(142), hourBranch: R(12), male: !!R(2) }, ten = JSON.stringify(g);
  try {
    const c = T.fromSolar(g), l = c.lunar, b = T.lunar2solar(l.day, l.month, l.year, l.leap, T.lichTz(g.y)); sai(b && b.join() === [g.d, g.m, g.y].join(), `${ten}: đổi lịch không về chỗ cũ`);
    sai(l.day >= 1 && l.day <= 30, `${ten}: ngày âm ${l.day}`);
    const k = H.chay(c, db, { tuNam: 2026, denNam: 2030 }), hs = H.hoSo(c, db, {}, k);
    for (const n of k.cung) { const d = n.diem, t = d.nen + d.ban + d.xung + d.tam + d.nhi + d.giap + d.cach + d.bu; sai(Math.abs(t - L.diem(c, n.p, db)) < 1e-9, `${ten} ${n.ten}: tổng các phần khác điểm`); sai(n.muc.tu <= n.muc.pv && n.muc.pv <= n.muc.den, `${ten} ${n.ten}: khoảng dao động`); }
    const bc = k.bac, hoa = Object.keys(c.hoa).some(t => c.hoa[t] !== 'Kỵ' && c.stars[c.menh].includes(t)); bc.nguon.forEach(x => sai(ref(x), `${ten}: bậc, nguồn ${x}`)); sai(bc.bac !== 'thượng thượng' || hoa, `${ten}: thượng thượng mà Mệnh không có Khoa, Quyền, Lộc`);
    sai(!/undefined|NaN|null/.test(hs), `${ten}: hồ sơ có chỗ trống`);
  } catch (e) { loi.push(`${ten}: ${e.message}`); }
}
// bậc của Mệnh, đúng ví dụ sách ghi ở 3-19:166: Cự Môn ở Tý Ngọ, can Tân, Quý thượng cách; Đinh, Kỷ thứ nhì; Bính, Mậu kém
{ const D = {}; for (let i = 0; i < 40000; i++) { const y = R(60), c = T.chart(y % 10, y % 12, 1 + R(12), 1 + R(30), R(12), !!R(2)); if (c.chinh[c.menh].join() !== 'Cự Môn' || c.menh % 6) continue; const a = D[y % 10] = D[y % 10] || []; a.push({ 'hạ cách': 0, 'phá cách': 1, 'trung': 2, 'thượng thứ': 3, 'thượng thượng': 4 }[L.bacSach(c, db).bac]); }
  const tb = K => { const a = K.flatMap(k => D[k] || []); return a.reduce((x, z) => x + z, 0) / a.length; }, cao = tb([7, 9]), nhi = tb([3, 5]), kem = tb([2, 4]); sai(cao > nhi && nhi > kem, `Cự Môn Tý Ngọ: bậc theo can ${[cao, nhi, kem].map(z => z.toFixed(2))}, sách xếp Tân Quý, Đinh Kỷ, Bính Mậu`); sai(![3, 5].some(k => (D[k] || []).includes(4)), 'Cự Môn Tý Ngọ can Đinh, Kỷ không thể thượng thượng'); }
console.log(loi.length ? `${loi.length} lỗi\n` + loi.slice(0, 20).join('\n') : 'Không có lỗi.'); process.exit(loi.length ? 1 : 0);
