#!/usr/bin/env node
/* Chạy cả quy trình cho một lá số, không cần AI.
 *   node tuvi/tools/luan.js --ngay 1/1/2000 --gio Dần --phai nam                      → hồ sơ gọn
 *   node tuvi/tools/luan.js --ngay 1/1/2000 --luc 04:30 --noi "Đà Nẵng" --phai nam --ai   → hồ sơ kèm lời dặn, đưa thẳng cho AI
 *   node tuvi/tools/luan.js --ngay 1/1/2000 --gio Dần --phai nam --soat loi.json      → soát lời AI trả về
 * Dò giờ sinh theo điều còn nhớ:
 *   node tuvi/tools/luan.js --ngay 1/1/2000 --phai nam --do --than "Tài Bạch" --sao "Tử Vi,Thiên Phủ"
 * Nơi sinh: --noi tên tỉnh hoặc thành phố (mặc định Hà Nội), hoặc tự ghi --mui 7 --kinh 105.85. Múi giờ đúng ngày ấy, giờ mùa hè, lịch miền Nam tự tra.
 * Khác: --am (ngày âm lịch), --nhuan, --lich 7 hoặc 8 (ép âm lịch theo UTC+7, UTC+8), --cau N (số câu sách mỗi cung), --json (toàn bộ số liệu) */
const fs = require('fs'), path = require('path'), T = require('../js/engine.js'), L = require('../js/luan.js'), H = require('../js/hoso.js'), N = require('../js/noisinh.js');
const A = {}; process.argv.slice(2).forEach((x, i, a) => { if (x.startsWith('--')) A[x.slice(2)] = a[i + 1] && !a[i + 1].startsWith('--') ? a[i + 1] : true; });
if (!A.ngay || !A.phai) { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^.*\n\/\* /, '').replace(/^ \* ?/gm, '')); process.exit(1); }
const db = {}; for (const t of L.TABLES) db[t] = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/db', t + '.json')));
let [d, m, y] = A.ngay.split(/[\/.-]/).map(Number);
const ds = N.nap(JSON.parse(fs.readFileSync(path.join(__dirname, '../data/noisinh.json')))), noi = A.mui && A.kinh ? N.tuNhap(+A.mui, +A.kinh) : A.noi ? N.tim(ds, String(A.noi), 1)[0] : ds[0];
if (!noi) throw new Error(`Không thấy nơi sinh "${A.noi}": hãy ghi tỉnh hoặc thành phố lớn gần đó nhất`);
const calTz = A.lich ? +A.lich : N.lich(noi, y) || undefined;
if (A.am) { const s = T.lunar2solar(d, m, y, !!A.nhuan, calTz); if (!s) throw new Error('Ngày âm không hợp lệ'); [d, m, y] = s; }
const male = /^nam/i.test(A.phai), mk = h => T.fromSolar({ d, m, y, hourBranch: h, male, calTz });
if (A.do) {
  const R = L.locGio(mk, db, { than: A.than, sao: A.sao && A.sao.split(',').map(s => s.trim()), menhChi: A.menh }), k = R.filter(r => r.du).length;
  R.forEach(r => console.log(`${r.du ? '✓' : ' '} giờ ${r.gio}: Mệnh ${r.menh} ${r.sao}, Thân cư ${r.than}`));
  console.log(k ? `${k}/12 giờ khớp. Riêng dấu hiệu này đoán bừa cũng trúng ${Math.round(k / 12 * 100)}%.` : 'Không giờ nào khớp đủ: xem lại ngày sinh hoặc điều đã nhớ.');
  process.exit(0);
}
let c;
if (A.gio) { const h = T.BR.findIndex(b => b.toLowerCase() === String(A.gio).toLowerCase()); if (h < 0) throw new Error('Giờ phải là Tý, Sửu, ...'); c = mk(h); }
else { const [hh, mi] = String(A.luc).split(':').map(Number); const lech = N.lech(noi, y, m, d, hh, mi); c = T.fromSolar({ d, m, y, hh, mi, tz: lech / 60, lon: noi.kinh, male, calTz });
  console.error(`${N.nhan(noi)} ${d}/${m}/${y}: đồng hồ ${N.chuMui(lech)}, ${A.luc} là ${Math.floor(c.solarMinutes / 60)}:${String(Math.floor(c.solarMinutes % 60)).padStart(2, '0')} giờ mặt trời, giờ ${T.BR[c.h]}`); }
const o = { mk, cau: +(A.cau || 2), tuNam: A.tu && +A.tu, denNam: A.den && +A.den };
if (A.soat) { const r = H.soat(c, db, fs.readFileSync(A.soat, 'utf8'), o); console.log(r.dat ? 'Đạt: không có lỗi.' : r.loi.join('\n')); process.exit(r.dat ? 0 : 1); }
console.log(A.json ? JSON.stringify(H.chay(c, db, o)) : A.ai ? H.choAI(c, db, o) : H.hoSo(c, db, o));
