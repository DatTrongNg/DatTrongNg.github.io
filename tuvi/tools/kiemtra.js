#!/usr/bin/env node
/* Kiểm tra nhanh toàn hệ thống trên lá số ngẫu nhiên: node tuvi/tools/kiemtra.js [số lá, mặc định 1500] */
const fs = require('fs'), path = require('path'), T = require('../js/engine.js'), L = require('../js/luan.js'), H = require('../js/hoso.js');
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
let s = 4321; const R = n => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return Math.floor(s / 65536) % n; };
for (let i = 0; i < (+process.argv[2] || 1500); i++) {
  const g = { d: 1 + R(28), m: 1 + R(12), y: 1901 + R(142), hourBranch: R(12), male: !!R(2) }, ten = JSON.stringify(g);
  try {
    const c = T.fromSolar(g), l = c.lunar, b = T.lunar2solar(l.day, l.month, l.year, l.leap, T.lichTz(g.y)); sai(b && b.join() === [g.d, g.m, g.y].join(), `${ten}: đổi lịch không về chỗ cũ`);
    sai(l.day >= 1 && l.day <= 30, `${ten}: ngày âm ${l.day}`);
    const k = H.chay(c, db, { tuNam: 2026, denNam: 2030 }), hs = H.hoSo(c, db, {}, k);
    for (const n of k.cung) { const d = n.diem, t = d.nen + d.ban + d.xung + d.tam + d.nhi + d.giap + d.cach + d.bu; sai(Math.abs(t - L.diem(c, n.p, db)) < 1e-9, `${ten} ${n.ten}: tổng các phần khác điểm`); sai(n.muc.tu <= n.muc.pv && n.muc.pv <= n.muc.den, `${ten} ${n.ten}: khoảng dao động`); }
    sai(!/undefined|NaN|null/.test(hs), `${ten}: hồ sơ có chỗ trống`);
  } catch (e) { loi.push(`${ten}: ${e.message}`); }
}
console.log(loi.length ? `${loi.length} lỗi\n` + loi.slice(0, 20).join('\n') : 'Không có lỗi.'); process.exit(loi.length ? 1 : 0);
