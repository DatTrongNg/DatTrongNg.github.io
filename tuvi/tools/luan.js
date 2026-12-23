#!/usr/bin/env node
/* Luận một lá số từ dòng lệnh, in bản tóm tắt gọn (khoảng 1.500–2.500 token).
 *   node tuvi/tools/luan.js --ngay 1/1/2000 --gio Dần --phai nam
 *   node tuvi/tools/luan.js --ngay 1/1/2000 --luc 04:30 --mui 7 --kinh 105.85 --phai nam --tu 2026 --den 2036
 * Dò giờ sinh theo điều còn nhớ:
 *   node tuvi/tools/luan.js --ngay 1/1/2000 --phai nam --do --than "Tài Bạch" --sao "Tử Vi,Thiên Phủ"
 * Khác: --am (ngày âm lịch), --nhuan, --cau N (số câu mỗi cung), --nang (kèm lời nặng), --json */
const fs = require('fs'), path = require('path'), T = require('../js/engine.js'), L = require('../js/luan.js');
const A = {}; process.argv.slice(2).forEach((x, i, a) => { if (x.startsWith('--')) A[x.slice(2)] = a[i + 1] && !a[i + 1].startsWith('--') ? a[i + 1] : true; });
if (!A.ngay || !A.phai) { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^.*\n\/\* /, '').replace(/^ \* ?/gm, '')); process.exit(1); }
const db = {}; for (const t of L.TABLES) db[t] = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/db', t + '.json')));
let [d, m, y] = A.ngay.split(/[\/.-]/).map(Number);
if (A.am) { const s = T.lunar2solar(d, m, y, !!A.nhuan); if (!s) throw new Error('Ngày âm không hợp lệ'); [d, m, y] = s; }
const male = /^nam/i.test(A.phai), mk = h => T.fromSolar({ d, m, y, hourBranch: h, male });
if (A.do) {
  const R = L.locGio(mk, db, { than: A.than, sao: A.sao && A.sao.split(',').map(s => s.trim()), menhChi: A.menh });
  const k = R.filter(r => r.du).length;
  R.forEach(r => console.log(`${r.du ? '✓' : ' '} giờ ${r.gio}: Mệnh ${r.menh} ${r.sao}, Thân cư ${r.than}`));
  console.log(k ? `${k}/12 giờ khớp. Riêng dấu hiệu này đoán bừa cũng trúng ${Math.round(k / 12 * 100)}%.` : 'Không giờ nào khớp đủ: xem lại ngày sinh hoặc điều đã nhớ.');
  process.exit(0);
}
let c;
if (A.gio) { const h = T.BR.findIndex(b => b.toLowerCase() === String(A.gio).toLowerCase()); if (h < 0) throw new Error('Giờ phải là Tý, Sửu, ...'); c = mk(h); }
else { const [hh, mi] = String(A.luc).split(':').map(Number); c = T.fromSolar({ d, m, y, hh, mi, tz: +(A.mui || 7), lon: +(A.kinh || 105.85), male }); }
const o = { mk, cau: +(A.cau || 4), nang: !!A.nang, tuNam: A.tu && +A.tu, denNam: A.den && +A.den };
if (A.json) console.log(JSON.stringify(L.luan(c, db, o))); else console.log(L.tomTat(c, db, o));
