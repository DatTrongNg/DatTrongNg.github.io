#!/usr/bin/env node
/* Gom nguyên văn, lời dịch và lời chú của mọi dòng Toàn Thư mà các bảng dẫn tới → data/db/phu.json: {"3-19:166": [chữ Hán, lời dịch, chú]}.
 * Chạy lại sau khi sửa bản dịch hoặc thêm nguồn: node tuvi/tools/phu.js */
const fs = require('fs'), path = require('path'), D = path.join(__dirname, '../data'), doc = f => JSON.parse(fs.readFileSync(path.join(D, f)));
const sach = {}, R = new Set(), o = {};
doc('db/cachcuc.json').cach.forEach(c => c.ref.forEach(r => R.add(r))); [...doc('db/sao_cung.json'), ...doc('db/menh_chi.json')].forEach(e => R.add(e.r)); const pt = doc('db/phutinh.json'); [...pt.menh, ...pt.van].forEach(e => R.add(e.r));
for (const r of [...R].filter(r => /^\d-\d+:\d+$/.test(r)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
  const [a, i] = r.split(':'), l = (sach[a] = sach[a] || doc(`books/toan-thu/toan-thu-${a}.json`).lines)[+i], [vi, chu] = l.vi.split(/\s*—\s*Chú:\s*/);
  o[r] = [(l.zh || l.h).trim(), vi.trim(), ...(chu ? [chu.trim()] : [])];
}
fs.writeFileSync(path.join(D, 'db/phu.json'), JSON.stringify(o)); console.log(Object.keys(o).length, 'dòng');
