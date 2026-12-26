#!/usr/bin/env node
/* Sau khi tools/hoc.py học xong bảng vector:
 *   1. tính trọng số k của từng cách cục, sao cho điểm ra đúng ý sách (cách tốt thì khen, cách xấu thì chê), kéo về mức chung của hạng;
 *   2. tính các mốc phân vị từ lá số ngẫu nhiên;
 *   3. tính mốc phân vị riêng cho 40 bảng học lại trong dao.json;
 *   4. xuất bảng csv.
 * node tuvi/tools/hieuchuan.js [số lá, mặc định 60000] */
const fs = require('fs'), path = require('path'), T = require('../js/engine.js'), L = require('../js/luan.js');
const dir = path.join(__dirname, '../data/db'), db = {}; for (const t of L.TABLES) { const f = path.join(dir, t + '.json'); db[t] = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : null; }
const N = +process.argv[2] || 60000, luu = (t, o) => fs.writeFileSync(path.join(dir, t + '.json'), JSON.stringify(o));
const rnd = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const la = R => { const I = n => Math.floor(R() * n), y = I(60); return Object.assign(T.chart(y % 10, y % 12, 1 + I(12), 1 + I(30), I(12), R() < .5), { lunar: { year: 1984 + y } }); };
const lamtron = (x, k = 3) => +x.toFixed(k), q = (a, n) => { a = Float64Array.from(a).sort(); return Array.from({ length: n + 1 }, (_, i) => lamtron(a[Math.min(a.length - 1, Math.floor(i / n * a.length))])); };

/* 1. Trọng số cách cục. Chiều được chấm là chiều chính của cách (cách quý xem chiều Quý...). */
{
  for (const r of db.cachcuc.cach) delete r.k; db.diem.cach = { vet: .65, len: 1 };
  const R = rnd(11), K = L.heSo(db), D = new Map(), [t1, t2] = db.vector.nguong;
  for (let i = 0; i < N; i++) { const c = la(R), t = L.truong(c, db, K);
    for (const z of c._cc) { if (!z.r.v || z.r.cung[0] === 'Hạn') continue; const d = D.get(z.r) || D.set(z.r, []).get(z.r); if (d.length >= 800) continue;
      const A = [0, 1, 2, 3].filter(j => Math.abs(z.r.v[j]) === 1), s = K.b[c.cung[z.p]] + (A.length ? A.reduce((a, j) => a + t.F[z.p][j], 0) / A.length : t.F[z.p][0]);
      d.push([z.r.hang === 'hạ' ? t1 - s : s - t2, (z.muc === 'có tì vết' ? db.diem.cach.vet : 1)]); } }
  const goc = { 'thượng': 1.6, 'trung': 1, 'hạ': 1.1, 'hạ nặng': 1.7 }, mu = Object.assign({}, goc), hg = r => r.hang + (r.nang === 2 ? ' nặng' : ''), TAU2 = .6 ** 2, mat = (d, g) => d.reduce((a, [s, m]) => a + Math.log1p(Math.exp(-(s + g * m))), 0) / d.length, k = new Map();
  for (let v = 0; v < 12; v++) {
    for (const [r, d] of D) { let b = [1e9, 0]; for (let g = 0; g <= 5; g += .05) { const x = mat(d, g) + (g - mu[hg(r)]) ** 2 / (2 * TAU2); if (x < b[0]) b = [x, g]; } k.set(r, b[1]); }
    for (const h in mu) { const a = [...k].filter(([r]) => hg(r) === h).map(z => z[1]); mu[h] = (a.reduce((x, y) => x + y, 0) / TAU2 + goc[h] / .25) / (a.length / TAU2 + 1 / .25); }
  }
  for (const r of db.cachcuc.cach) if (r.v) r.k = lamtron(k.has(r) ? k.get(r) : mu[hg(r)], 2);
  db.diem.cach = { vet: .65, len: lamtron(mu['thượng'] / mu['trung'], 2), mucchung: Object.fromEntries(Object.entries(mu).map(([a, b]) => [a, lamtron(b, 2)])) };
  const dung = g => { const e = {}; for (const [r, d] of D) { const h = r.hang; (e[h] = e[h] || []).push(d.filter(([s, m]) => s + g(r) * m > 0).length / d.length); } return Object.fromEntries(Object.entries(e).map(([h, a]) => [h, Math.round(100 * a.reduce((x, y) => x + y, 0) / a.length)])); };
  db.diem.cach.kiemtra = { chiSao: dung(() => 0), coCach: dung(r => r.k) };
  console.log('mức chung theo hạng', db.diem.cach.mucchung, '| đúng ý sách: chỉ có sao', db.diem.cach.kiemtra.chiSao, ', thêm cách', db.diem.cach.kiemtra.coCach);
  luu('cachcuc', db.cachcuc); luu('diem', db.diem); delete db.vector._k;
}

/* 2. Mốc phân vị, tần suất. */
{
  const R = rnd(20261226), K = L.heSo(db), Q = { cung: {}, nen: [], van: [], tamvoc: [], chieu: {} }, n1 = {}, bac = {}, nam = { tong: 0, hai: 0, ba: 0 }, tam = [], tvBac = {}; let co = 0;
  T.CUNG.forEach(n => { Q.cung[n] = []; }); L.CHIEU.forEach(n => { Q.chieu[n] = []; });
  for (let i = 0; i < N; i++) { const c = la(R);
    for (let p = 0; p < 12; p++) { Q.cung[c.cung[p]].push(L.diem(c, p, db, K)); if (p % 4 === i % 4) Q.nen.push(L.nenVan(c, p, db, K)); }
    const tv = L.tamVocTho(c, db, K); Q.tamvoc.push(tv); L.bonChieu(c, db, K).forEach((v, j) => Q.chieu[L.CHIEU[j]].push(v)); if (i % 4 === 0) for (const v of c.van.slice(0, 9)) Q.van.push(L.diemVan(c, v, db, K));
    const b = L.bacSach(c, db).bac; bac[b] = (bac[b] || 0) + 1; (tvBac[b] = tvBac[b] || []).push(L.diem(c, c.menh, db, K));
    for (const s of new Set(c._cc.map(z => z.r.id))) n1[s] = (n1[s] || 0) + 1; if (c._cc.some(z => (z.hang === 'thượng' || z.hang === 'trung') && z.p === c.menh)) co++;
    if (i < 8000) tam.push(c); }
  const P = { n: N, cung: {}, chieu: {} }; for (const k in Q.cung) P.cung[k] = q(Q.cung[k], 100); for (const k in Q.chieu) P.chieu[k] = q(Q.chieu[k], 100); for (const k of ['nen', 'van', 'tamvoc']) P[k] = q(Q[k], 100);
  P.tanSuat = {}; for (const r of db.cachcuc.cach) if (r.cung[0] !== 'Hạn' && !r.nghi) P.tanSuat[r.id] = lamtron(100 * (n1[r.id] || 0) / N, 2);
  P.bac = Object.fromEntries(Object.entries(bac).map(([k, v]) => [k, lamtron(100 * v / N, 1)])); P.coCachTotTaiMenh = lamtron(100 * co / N, 1);
  P.menhTheoBac = Object.fromEntries(Object.entries(tvBac).map(([k, a]) => [k, L.phanVi(q(a, 2)[1], P.cung['Mệnh'])]));
  db.phanvi = P; for (const c of tam) for (const z of L.vanHan(c, db, c.lunar.year, c.lunar.year + 79).nams) { nam.tong++; if (z.nhan) nam.hai++; if (Math.abs(z.nhan) === 2) nam.ba++; }
  P.nam = { hai: Math.round(100 * nam.hai / nam.tong), ba: Math.round(100 * nam.ba / nam.tong) }; luu('phanvi', P);
  console.log('bậc 3-0 (% lá):', P.bac, '| phân vị giữa của Mệnh theo bậc:', P.menhTheoBac, '| có cách tốt ở Mệnh', P.coCachTotTaiMenh + '% | năm', P.nam);
}

/* 3. Mốc của các bảng học lại. */
{
  const R = rnd(777), C = Array.from({ length: 4000 }, () => la(R));
  const G = rnd(31), g = () => Math.sqrt(-2 * Math.log(1 - G())) * Math.cos(2 * Math.PI * G()), xe = v => lamtron(v * Math.exp(.3 * g())), xeo = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, xe(v)])), d = db.diem;
  for (const b of db.dao.bo) { const [tr, tu] = [Math.max(.2, 1 - xe(1 - d.triet)), Math.max(.4, 1 - xe(1 - d.tuan))].map(v => lamtron(v)); b.qu = { triet: Math.min(tr, tu), tuan: Math.max(tr, tu), vcd: xe(d.vcd), giap: xe(d.giap), phutoida: xe(d.phutoida), van: xe(d.van), tamvoc: xeo(d.tamvoc), chieu: d.chieu.map(xeo) };
    delete b._k; const K = L.heSo(db, b), cung = T.CUNG.map(() => []), van = [], tv = [], ch = [[], [], [], []];
    for (const c of C) { const x = L.boc(c, db); T.CUNG.forEach((n, i) => cung[i].push(L.diem(c, x.inv[n], db, K))); for (const v of c.van.slice(0, 8)) van.push(L.diemVan(c, v, db, K)); tv.push(L.tamVocTho(c, db, K)); L.bonChieu(c, db, K).forEach((v, i) => ch[i].push(v)); }
    b.q = { cung: cung.map(a => q(a, 20)), van: q(van, 20), tamvoc: q(tv, 20), chieu: ch.map(a => q(a, 20)) }; for (const k of ['cung', 'chieu']) b.q[k] = b.q[k].map(a => a.map(z => lamtron(z, 2))); for (const k of ['van', 'tamvoc']) b.q[k] = b.q[k].map(z => lamtron(z, 2)); }
  luu('dao', db.dao);
  const dem = { 'chắc': 0, 'hơi dao động': 0, 'chưa rõ': 0 }; let n = 0; for (const c of C.slice(0, 400)) for (const z of Object.values(L.doChac(c, db).cung)) { dem[z.chac]++; n++; }
  console.log('độ chắc của các cung', Object.fromEntries(Object.entries(dem).map(([k, v]) => [k, Math.round(100 * v / n) + '%'])));
}

/* 4. CSV. */
{
  const e = s => { s = String(s == null ? '' : s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }, csv = (f, a) => fs.writeFileSync(path.join(dir, 'csv', f + '.csv'), a.map(r => r.map(e).join(',')).join('\n') + '\n');
  const N1 = { co: 'có', coMot: 'có một trong', coMot2: 'và có một trong', khongCo: 'không có', chi: 'ở', vcd: 'vô chính diệu', sang: 'độ sáng', giap: 'kẹp bởi', cungTamHop: 'một cung tam hợp có', chieu: 'chiếu đủ', chieuMot: 'chiếu một trong', hoi: 'hội đủ', hoiMot: 'hội một trong', tamhop: 'tam hợp có', xung: 'đối cung có', nhihop: 'nhị hợp có một trong', kv: 'Tuần/Triệt', o: 'vị trí', satTai: 'số sát tại cung từ', satHam: 'số sát hãm từ', can: 'năm', ngay: 'sinh ban ngày', chinhSang: 'chính tinh sáng', toi: 'hãm', menhThan: 'chia giữ Mệnh và Thân', hoac: 'hoặc', khong: 'không được', nam: 'mệnh nam', truoc: 'cung trước có', truocMot: 'cung trước có một trong' };
  const J = o => !o ? '' : Object.entries(o).filter(([k]) => k !== 'ly').map(([k, v]) => k === 'hoac' ? '(' + v.map(J).join(' HOẶC ') + ')' : k === 'khong' ? 'KHÔNG (' + J(v) + ')' : N1[k] + ' ' + (k === 'cungTamHop' ? J(v) : k === 'giap' ? v.map(a => a.join(' – ')).join(' hoặc ') : Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? Object.entries(v).map(a => a.join(' ')).join(', ') : v === true ? '' : v === false ? '(không)' : v)).join('; ').replace(/ ;/g, ';').trim();
  csv('cachcuc', [['Cách', 'Chữ Hán', 'Loại', 'Hạng', 'Lên thượng khi', 'Trọng số', 'Quý', 'Phú', 'Phúc', 'Hòa', 'Cung áp dụng', 'Điều kiện', 'Bị phá khi', 'Can năm hợp', 'Ý nghĩa', '% lá số có', 'Nguồn (chương:dòng)'],
    ...db.cachcuc.cach.map(r => [r.ten, r.zh, r.loai, r.hang, J(r.thuong), r.k, ...(r.v ? r.v.map(x => lamtron(x * r.k, 2)) : ['', '', '', '']), r.cung.join(', '), J(r.dk), (r.pha || []).map(f => f.ly).join('; ') + (r.can && r.can.pha ? ' | năm ' + r.can.pha.join(', ') : ''), r.can && r.can.tot ? r.can.tot.join(', ') : '', r.y, r.nghi ? 'sách mâu thuẫn' : r.cung[0] === 'Hạn' ? '' : db.phanvi.tanSuat[r.id], r.ref.join(' ')])]);
  csv('vector_sao', [['Sao', 'Quý', 'Phú', 'Phúc', 'Hòa', 'Cộng khi sáng', 'Trừ khi hãm', 'Nguồn'], ...Object.entries(db.vector.sao).map(([s, z]) => [s, ...z.v, z.s, z.h, z.hoc ? 'học từ sách' : 'đặt theo Nam phái']), ...Object.entries(db.vector.doi).map(([s, v]) => [s.replace('|', ' cùng '), ...v, '', '', 'học từ sách'])]);
  csv('sao_cung', [['Sao', 'Cung', 'Cùng sao', 'Sát', 'Cát', 'Độ sáng', 'Lời sách', 'Khen (1), chê (-1), nửa nọ nửa kia (0)', 'Phần bù', 'Nguồn'], ...db.sao_cung.map(x => [x.s.join(' '), x.c, (x.dong || []).join(' '), (x.sat || []).join(' '), (x.cat || []).flat().join(' '), x.sang, x.t, x.v, x.b, x.r])]);
}
