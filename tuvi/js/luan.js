/* Bộ máy luận: chạy quy trình 7 bước trên dữ liệu ở data/db.
 * Dùng được trong trình duyệt (window.Luan) và Node (module.exports).
 * Không có câu luận nào viết sẵn trong mã: mọi lời đều lấy từ DB, kèm nguồn chương:dòng. */
(function (root) {
  'use strict';
  const T = (typeof module !== 'undefined' && module.exports) ? require('./engine.js') : root.TuVi;
  const BR = T.BR, ST = T.ST, CHINH = new Set(T.CHINH), w = x => ((x % 12) + 12) % 12;
  const CATDS = ['Tả Phù', 'Hữu Bật', 'Văn Xương', 'Văn Khúc', 'Thiên Khôi', 'Thiên Việt'];
  const SATDS = ['Kình Dương', 'Đà La', 'Hỏa Tinh', 'Linh Tinh', 'Địa Không', 'Địa Kiếp'];
  const HOATOT = ['Hóa Lộc', 'Hóa Quyền', 'Hóa Khoa'];
  const chieu = p => [w(p + 4), w(p + 8), w(p + 6)], tam = p => [p, ...chieu(p)];
  const nhihop = p => w(1 - p);

  /* Bọc lá số: tra vị trí sao, kể cả "Hóa Lộc", "Tuần"... */
  function boc(c, db) {
    if (c._x) return c._x;
    const pos = {}; for (let i = 0; i < 12; i++) for (const s of c.stars[i]) pos[s] = i;
    for (const [s, k] of Object.entries(c.hoa)) pos['Hóa ' + k] = pos[s];
    const inv = {}; for (const [b, n] of Object.entries(c.cung)) inv[n] = +b;
    const kv = p => c.tuan.includes(p) || c.triet.includes(p);
    const at = (s, p) => s === 'Tuần' ? c.tuan.includes(p) : s === 'Triệt' ? c.triet.includes(p) : pos[s] === p;
    const ds = db.dosang;
    const sang = (s, p) => { const d = ds[s]; return { a: d && d.trang ? d.trang[p] : null, b: d && d.toanthu[p] !== '-' ? d.toanthu[p].toUpperCase() : null }; };
    const x = { pos, inv, kv, at, sang,
      dem: (L, P) => L.filter(s => P.includes(pos[s])).length,
      ngay: c.h >= 2 && c.h <= 7 };
    Object.defineProperty(c, '_x', { value: x, enumerable: false });
    return x;
  }

  /* Xét một điều kiện tại cung p. Trả true/false; nếu hai bảng sáng trái nhau thì ghi vào env.lech. */
  function dat(k, c, p, x, env) {
    const A = (L, P) => L.every(s => P.some(q => x.at(s, q))), M = (L, P) => L.some(s => P.some(q => x.at(s, q)));
    for (const [op, v] of Object.entries(k)) {
      let ok = true;
      switch (op) {
        case 'co': ok = A(v, [p]); break;
        case 'coMot': case 'coMot2': ok = M(v, [p]); break;
        case 'khongCo': ok = !M(v, [p]); break;
        case 'nam': ok = !!c.male === v; break;
        case 'truoc': ok = A(v, [w(p + 1)]); break;
        case 'truocMot': ok = M(v, [w(p + 1)]); break;
        case 'chi': ok = v.includes(BR[p]); break;
        case 'vcd': ok = (c.chinh[p].length === 0) === v; break;
        case 'giap': ok = v.some(([a, b]) => (x.pos[a] === w(p - 1) && x.pos[b] === w(p + 1)) || (x.pos[b] === w(p - 1) && x.pos[a] === w(p + 1))); break;
        case 'cungTamHop': ok = [w(p + 4), w(p + 8)].some(q => dat(v, c, q, x, null)); break;
        case 'chieu': ok = A(v, chieu(p)); break;
        case 'chieuMot': ok = M(v, chieu(p)); break;
        case 'hoi': ok = A(v, tam(p)); break;
        case 'hoiMot': ok = M(v, tam(p)); break;
        case 'tamhop': ok = A(v, [w(p + 4), w(p + 8)]); break;
        case 'xung': ok = A(v, [w(p + 6)]); break;
        case 'nhihop': ok = M(v, [nhihop(p)]); break;
        case 'kv': ok = x.kv(p) === v; break;
        case 'o': ok = Object.entries(v).every(([s, b]) => x.pos[s] === BR.indexOf(b)); break;
        case 'satTai': ok = x.dem(SATDS, [p]) >= v; break;
        case 'satHam': ok = SATDS.slice(0, 4).filter(s => x.pos[s] === p && x.sang(s, p).b === 'H').length >= v; break;
        case 'can': ok = v.includes(ST[c.ys]); break;
        case 'ngay': ok = x.ngay === v; break;
        case 'chinhSang': ok = c.chinh[p].length > 0 && c.chinh[p].some(s => 'MV'.includes(x.sang(s, p).a)) && !c.chinh[p].some(s => x.sang(s, p).a === 'H'); break;
        case 'toi': ok = v.every(s => { const q = x.sang(s, x.pos[s]); return q.a === 'H' && (q.b == null || q.b === 'H'); }); break;
        case 'sang': ok = Object.entries(v).every(([s, m]) => {
          const q = x.sang(s, p), a = m.includes(q.a), b = q.b == null ? a : (m.includes(q.b) || (a && 'MVD'.includes(q.b) && !m.includes('D') && m !== 'M'));
          if (a !== b && env) env.lech = s; return a && b; }); break;
        case 'menhThan': ok = c.menh !== c.than && ((x.pos[v[0]] === c.menh && x.pos[v[1]] === c.than) || (x.pos[v[1]] === c.menh && x.pos[v[0]] === c.than)); break;
        case 'hoac': ok = v.some(z => dat(z, c, p, x, env)); break;
        case 'khong': ok = !dat(v, c, p, x, null); break;
        case 'ly': break;
        default: throw new Error('Không hiểu điều kiện: ' + op);
      }
      if (!ok) return false;
    }
    return true;
  }

  /* Bước 3. Trả danh sách cách đạt. opts.tatCa: kèm cả cách bị phá và lý do (chỉ để tra cứu). */
  function cachCuc(c, db, opts = {}) {
    const x = boc(c, db), pc = db.cachcuc.phachung, out = [];
    const noi = n => n === 'Mệnh' ? [[c.menh, 'Mệnh']] : n === 'Thân' ? (c.than === c.menh ? [] : [[c.than, `Thân (${c.cung[c.than]})`]]) : n === 'Hạn' ? [] : [[x.inv[n], n]];
    for (const r of db.cachcuc.cach) for (const n of r.cung) for (const [p, ten] of noi(n)) {
      const env = {};
      if (r.nghi && !opts.tatCa) continue;
      if (!dat(r.dk, c, p, x, env)) { if (opts.tatCa && env.lech) out.push({ r, p, ten, dat: false, ly: `hai bảng độ sáng trái nhau về ${env.lech}` }); continue; }
      let ly = null, note = [];
      for (const f of r.pha || []) if (!ly && dat(f, c, p, x)) ly = f.ly;
      if (!ly && r.can && r.can.pha && r.can.pha.includes(ST[c.ys])) ly = `người năm ${ST[c.ys]} không hợp cách này`;
      const tot = r.loai !== 'hung' && r.loai !== 'tạp';
      const bq = new Set(r.boqua || []), sat = SATDS.filter(s => !bq.has(s));
      const satTai = x.dem(sat, [p]), ky = x.pos['Hóa Kỵ'] === p, satHoi = x.dem([...sat, 'Hóa Kỵ'], tam(p));
      if (tot && !ly) {
        if (pc.ky && ky) ly = 'có Hóa Kỵ tại cung';
        else if (satTai >= pc.satTai) ly = `có ${satTai} sát tinh tại cung`;
        else if (satHoi >= pc.satHoi) ly = `tam phương tứ chính có ${satHoi} sát, Kỵ`;
      }
      if (r.loai === 'hung' && !ly) {
        const cs = c.chinh[p].length && !c.chinh[p].some(s => x.sang(s, p).a === 'H');
        if (cs && x.dem([...CATDS, 'Lộc Tồn', ...HOATOT], tam(p)) >= pc.cat) ly = 'được cát tinh giải';
      }
      if (ly) { if (opts.tatCa) out.push({ r, p, ten, dat: false, ly }); continue; }
      if (r.them && dat(r.them, c, p, x)) note.push(r.them.ly);
      if (r.can && r.can.tot && r.can.tot.includes(ST[c.ys])) note.push(`hợp người năm ${ST[c.ys]}`);
      let muc = '';
      if (tot) { const tv = satHoi + (x.kv(p) ? 1 : 0); muc = tv === 0 ? 'trọn' : 'có tì vết'; if (tv) note.push([satHoi ? `${satHoi} sát/Kỵ chiếu` : '', x.kv(p) ? 'gặp Tuần/Triệt' : ''].filter(Boolean).join(', ')); }
      out.push({ r, p, ten, dat: true, muc, note });
    }
    return out;
  }

  /* Điểm của trang: chỉ dùng để đổi ra phân vị. */
  /* Độ sáng: trung bình bảng Nam phái và bảng Toàn Thư. */
  function sangTB(s, p, d) { const a = d.sang[T.BRIGHT[s][p]], g = d._ds && d._ds[s], b = g && g.toanthu[p] !== '-' ? d.sang[g.toanthu[p].toUpperCase()] : null, k = d.bang == null ? .5 : d.bang; return b == null ? a : a * (1 - k) + b * k; }
  const heKV = (c, q, d) => (c.tuan.includes(q) ? d.tuan : 1) * (c.triet.includes(q) ? d.triet : 1);
  /* Sách khen hay chê các sao tại đúng cung này: −1..1. */
  function loiSach(c, db, ten) {
    if (!c._ls) Object.defineProperty(c, '_ls', { value: {}, enumerable: false });
    return ten in c._ls ? c._ls[ten] : (c._ls[ten] = loiSach0(c, db, ten));
  }
  function loiSach0(c, db, ten) {
    if (ten === 'Mệnh') { const m = menhChi(c, db).filter(z => z.hop); return m.length ? Math.sign(m.reduce((a, z) => a + z.hop, 0)) : 0; }
    const v = cauSach(c, db, ten, { nang: true }).map(z => z.v).filter(Boolean); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
  }
  /* Điểm cách cục theo cung, có trần: sách xếp sao nặng hơn cách (3-2). */
  function diemCach(c, db) {
    if (c._cd && c._cd.d === db.diem) return c._cd.v;
    if (!c._cc) Object.defineProperty(c, '_cc', { value: cachCuc(c, db), enumerable: false });
    const o = Array(12).fill(0), k = db.diem.cach;
    for (const z of c._cc) if (z.r.loai !== 'tạp') o[z.p] += z.r.loai === 'hung' ? k.hung : z.muc === 'trọn' ? k.tron : k.vet;
    const v = o.map(x => Math.max(-k.toida, Math.min(k.toida, x))); Object.defineProperty(c, '_cd', { value: { d: db.diem, v }, enumerable: false, configurable: true }); return v;
  }
  function loi(c, p, d, hoa) {
    let v = 0; const cs = c.chinh[p];
    if (cs.length) v += cs.reduce((a, s) => a + sangTB(s, p, d), 0) * (cs.length === 2 ? d.haisao : 1);
    for (const s of c.stars[p]) {
      if (hoa[s]) v += d.hoa[hoa[s]];
      if (d._cat.has(s)) v += d.luccat; if (d._sat.has(s)) v += d.lucsat; if (s === 'Lộc Tồn') v += d.locton;
    }
    return v;
  }
  function diem(c, p, db) {
    const d = db.diem, hoa = c.hoa;
    if (!d._cat) { d._cat = new Set(d.luccatDS); d._sat = new Set(d.lucsatDS); d._pt = new Set(d.phutotDS); d._px = new Set(d.phuxauDS); }
    d._ds = db.dosang; const S = c.stars, kv = q => heKV(c, q, d);
    let own = loi(c, p, d, hoa);
    const X = w(p + 6);
    if (!c.chinh[p].length) own += d.vcd.heso * c.chinh[X].reduce((a, s) => a + sangTB(s, X, d), 0) + d.vcd.tru;
    let mn = 0; for (const s of S[p]) { if (d._pt.has(s)) mn += d.phutot; if (d._px.has(s)) mn += d.phuxau; }
    own += Math.max(-d.phutoida, Math.min(d.phutoida, mn));
    if (S[p].includes('Thiên Mã') && (S[p].includes('Lộc Tồn') || S[p].some(s => hoa[s] === 'Lộc'))) own += d.locma;
    own += d.loisach * loiSach(c, db, c.cung[p]);
    own *= kv(p);
    const L = w(p - 1), R = w(p + 1), cap = (a, b) => (S[L].includes(a) && S[R].includes(b)) || (S[L].includes(b) && S[R].includes(a));
    let g = 0;
    if (cap('Tử Vi', 'Thiên Phủ')) g += d.giap.tuphu;
    for (const [a, b] of [['Kình Dương', 'Đà La'], ['Hỏa Tinh', 'Linh Tinh'], ['Địa Không', 'Địa Kiếp']]) if (cap(a, b)) g += d.giap.satcap;
    const ht = q => S[q].some(s => hoa[s] && hoa[s] !== 'Kỵ');
    if (ht(L) && ht(R)) g += d.giap.hoacat;
    const t = d.goc + own + d.xung * loi(c, X, d, hoa) * kv(X) + d.tamhop * (loi(c, w(p + 4), d, hoa) * kv(w(p + 4)) + loi(c, w(p + 8), d, hoa) * kv(w(p + 8))) + d.nhihop * loi(c, nhihop(p), d, hoa) + g + diemCach(c, db)[p];
    return Math.max(d.min, Math.min(d.max, t));
  }
  function tamVocTho(c, db) {
    const W = db.diem.tamvoc, x = boc(c, db); let a = 0, b = 0;
    for (const [n, k] of Object.entries(W)) { a += k * diem(c, n === 'Mệnh' ? c.menh : n === 'Thân' ? c.than : x.inv[n], db); b += k; }
    return a / b;
  }
  /* Đại vận: nền của cung cộng tứ hóa theo can của vận. */
  function diemVan(c, v, db) {
    const d = db.diem, x = boc(c, db), p = v.palace; let t = diem(c, p, db);
    T.TUHOA[v.stem].forEach((s, i) => { const q = x.pos[s], k = q === p ? 1 : q === w(p + 6) ? d.xung : q === w(p + 4) || q === w(p + 8) ? d.tamhop : 0;
      if (k) t += d.van * k * d.hoa[T.HOA_KIND[i]] * heKV(c, q, d); });
    return t;
  }
  // bảng 101 mốc → phân vị 0..100
  function phanVi(v, Q) { let lo = 0; while (lo < 100 && Q[lo + 1] <= v) lo++; if (lo >= 100) return 100; const a = Q[lo], b = Q[lo + 1]; return Math.round(lo + (b > a ? Math.max(0, (v - a) / (b - a)) : 0)); }
  const MUC = p => p >= 90 ? 'rất cao' : p >= 70 ? 'khá' : p >= 30 ? 'trung bình' : p >= 10 ? 'yếu' : 'rất yếu';

  /* Độ chắc: các hệ số là do trang đặt, nên cho chúng dao động (giữ dấu và thứ tự của sách) rồi xem mức có đổi không.
     db.dao.bo: các bộ hệ số và mốc phân vị riêng của từng bộ, do tools/dochac.js tạo. */
  const TENMUC = ['rất yếu', 'yếu', 'trung bình', 'khá', 'rất cao'], bacMuc = p => p >= 90 ? 4 : p >= 70 ? 3 : p >= 30 ? 2 : p >= 10 ? 1 : 0;
  function moc(v, Q) { const n = Q.length - 1; if (v <= Q[0]) return 0; if (v >= Q[n]) return 100; let i = 0; while (Q[i + 1] <= v) i++; return 100 / n * (i + (v - Q[i]) / (Q[i + 1] - Q[i])); }
  function tongHop(a, pv) {
    const n = a.length, dem = [0, 0, 0, 0, 0]; a.forEach(x => dem[bacMuc(x)]++);
    const s = a.slice().sort((x, y) => x - y), m = bacMuc(pv), tu = Math.round(s[Math.floor(.1 * n)]), den = Math.round(s[Math.min(n - 1, Math.floor(.9 * n))]);
    const ke = dem.map((k, i) => [i === m ? -1 : k, i]).sort((x, y) => y[0] - x[0])[0], hoac = ke[0] >= .2 * n ? TENMUC[ke[1]] : null, r = den - tu;
    // chắc: đổi hệ số mà chỉ xê dịch ít; chưa rõ: xê dịch hơn một phần ba thang
    return { pv, muc: TENMUC[m], hoac, tu, den, chac: r <= 20 ? 'chắc' : r <= 35 ? 'hơi dao động' : 'chưa rõ', chu: TENMUC[m] + (hoac ? ` (có thể ${hoac})` : '') };
  }
  function doChac(c, db) {
    const x = boc(c, db), cung = {}, van = [], tv = [], V = c.van.slice(0, 9); T.CUNG.forEach(n => { cung[n] = []; }); V.forEach(() => van.push([]));
    for (const b of db.dao.bo) {
      const e = b._db || (b._db = Object.assign({}, db, { diem: Object.assign({}, db.diem, b.diem, { _cat: null }) }));
      T.CUNG.forEach(n => cung[n].push(moc(diem(c, x.inv[n], e), b.cung))); V.forEach((v, i) => van[i].push(moc(diemVan(c, v, e), b.van))); tv.push(moc(tamVocTho(c, e), b.tamvoc));
    }
    const o = { cung: {}, van: V.map((v, i) => tongHop(van[i], phanVi(diemVan(c, v, db), db.phanvi.van))), tamvoc: tongHop(tv, phanVi(tamVocTho(c, db), db.phanvi.tamvoc)) };
    T.CUNG.forEach(n => { o.cung[n] = tongHop(cung[n], phanVi(diem(c, x.inv[n], db), db.phanvi.cung)); }); return o;
  }

  /* Bậc theo Toàn Thư quyển 3, chương 3-0 dòng 10–17. */
  function bacSach(c, db) {
    const x = boc(c, db), M = c.menh, tp = chieu(M);
    const cs = c.chinh[M], ham = cs.some(s => x.sang(s, M).a === 'H'), sang = cs.length > 0 && !ham && cs.some(s => 'MV'.includes(x.sang(s, M).a));
    const catM = x.dem([...CATDS, 'Lộc Tồn', ...HOATOT], [M]), catT = x.dem([...CATDS, 'Lộc Tồn', ...HOATOT], tp);
    const satM = x.dem([...SATDS, 'Hóa Kỵ'], [M]), satT = x.dem([...SATDS, 'Hóa Kỵ'], tp);
    const loc = x.pos['Lộc Tồn'] === M || x.pos['Hóa Lộc'] === M;
    const R = (bac, ly, r) => ({ bac, ly, nguon: '3-0:' + r });
    if (ham && satM && satT >= 3 && !loc) return R('hạ cách', 'sao Mệnh hãm, có sát, tam phương lại hội sát', 17);
    if (ham && satM && loc) return R('trung', 'sao Mệnh hãm, có sát nhưng được Lộc giữ', 14);
    if (ham && satM) return catT >= 2 ? R('trung', 'sao Mệnh hãm, có sát, nhưng tam phương có cát: trước nhỏ sau lớn, khó bền', 16) : R('hạ cách', 'sao Mệnh hãm, có sát, không có Lộc', 15);
    if (sang && satT >= 3 && satT > catT) return R('phá cách', 'sao Mệnh sáng nhưng tam phương nhiều sát', 13);
    if (sang && catM && catT >= 2 && !satM) return R('thượng thượng', 'sao Mệnh sáng, có cát, tam phương có cát', 10);
    if (!cs.length && catT >= 3 && satT <= 1) return R('thượng thứ', 'Mệnh không có chính tinh nhưng tam phương nhiều cát', 11);
    return R('trung', 'cát hung lẫn lộn', 12);
  }

  /* Bước 5. Lấy câu sách đúng với sao đang có tại cung. */
  function cauSach(c, db, ten, opts = {}) {
    const x = boc(c, db), p = ten === 'Mệnh' ? c.menh : x.inv[ten];
    if (ten === 'Mệnh') return menhChi(c, db);
    const muon = c.chinh[p].length === 0, q = muon ? w(p + 6) : p, out = [];
    const o = (s, P) => P.some(z => x.at(s, z));
    for (const e of db.sao_cung) {
      if (e.c !== ten || e.s[0] === 'Đẩu Quân') continue;
      const s = e.s.find(s => CHINH.has(s) ? x.pos[s] === q : x.pos[s] === p); if (!s) continue;
      const ps = CHINH.has(s) ? q : p;
      if (e.nu && c.male) continue;
      if (e.don && (CHINH.has(s) ? c.chinh[ps].length !== 1 : c.chinh[p].length !== 0)) continue;
      if (e.dong && !e.dong.some(z => x.pos[z] === ps)) continue;
      if (e.chi && !e.chi.includes(BR[ps])) continue;
      if (e.sat && !e.sat.some(z => o(z, [p]))) continue;
      if (e.kosat && e.kosat.some(z => o(z, [p]))) continue;
      if (e.cat && !e.cat.some(z => o(z, e.hoi ? tam(p) : [p]))) continue;
      if (e.kocat && e.kocat.some(z => o(z, [p]))) continue;
      if (e.sang) { const g = x.sang(s, ps), a = g.a || g.b; if (!a || !(e.sang === 'H' ? a === 'H' && (g.b == null || g.b === 'H') : 'MVD'.includes(a) && g.b !== 'H')) continue; }
      if (e.n && !opts.nang) { out.an = (out.an || 0) + 1; continue; }
      // câu càng nhiều điều kiện càng riêng cho lá này
      out.push({ s, t: e.t, r: e.r, n: !!e.n, v: e.v || 0, w: (e.dong ? 3 : 0) + (e.chi ? 2 : 0) + (e.sat ? 2 : 0) + (e.cat ? 2 : 0) + (e.sang ? 1 : 0) + (CHINH.has(s) ? 1 : 0), muon: muon && CHINH.has(s) });
    }
    return out;
  }
  function menhChi(c, db) {
    const p = c.menh, q = c.chinh[p].length ? p : w(p + 6), can = ST[c.ys];
    const out = c.chinh[q].map(s => { const z = db.sao.find(y => y.ten === s); return { s, t: `${s}: ${z.nghia}`.replace(/\.$/, ''), r: 'sao', muon: q !== p, hop: 0, w: 5 }; });
    for (const e of db.menh_chi) {
      if (!e.chi.includes(BR[q]) || !(CHINH.has(e.s) ? c.stars[q] : c.stars[p]).includes(e.s)) continue;
      const hop = e.tot.includes(can) ? 1 : e.xau.includes(can) ? -1 : 0;
      if (!hop && (e.tot.length || e.xau.length)) continue;           // câu chỉ nói về can năm khác
      const t = e.t.replace(/\.$/, '').split(/;\s*/).filter(z => !/năm|tuổi/.test(z) || new RegExp(can + '(?![a-zà-ỹ])').test(z)).join('; ');
      out.push({ s: e.s, t, r: e.r, muon: q !== p, hop, w: 3 });
    }
    return out;
  }

  /* Bước 6. Ba lớp: gốc cung đại vận, tứ hóa đại vận, năm (sao gặp Thái Tuế theo 3-18 + tứ hóa năm). */
  function hoaTai(c, stem, p) {
    const x = c._x, P = tam(p), l = P.includes(x.pos[T.TUHOA[stem][0]]), k = P.includes(x.pos[T.TUHOA[stem][3]]);
    return l === k ? 0 : l ? 1 : -1;
  }
  function vanHan(c, db, namTu, namDen) {
    const x = boc(c, db), Q = db.phanvi.cung, out = [], nams = [];
    const dau = v => v > 0 ? '+' : v < 0 ? '−' : '0';
    for (const v of c.van.slice(0, 9)) {
      const pv = phanVi(diem(c, v.palace, db), Q), a = pv >= 70 ? 1 : pv <= 30 ? -1 : 0, b = hoaTai(c, v.stem, v.palace);
      const cach = db.cachcuc.cach.filter(r => r.cung[0] === 'Hạn' && dat(r.dk, c, v.palace, x) && !(r.loai !== 'hung' && (x.kv(v.palace) || x.pos['Hóa Kỵ'] === v.palace)));
      out.push({ tu: v.from, den: v.to, cung: c.cung[v.palace], p: v.palace, can: ST[v.stem], pv, pvv: db.phanvi.van ? phanVi(diemVan(c, v, db), db.phanvi.van) : null, a, b, loc: T.TUHOA[v.stem][0], ky: T.TUHOA[v.stem][3], cach });
    }
    if (c.lunar && namTu != null) for (let y = namTu; y <= namDen; y++) {
      const tuoi = y - c.lunar.year + 1, v = out.find(z => tuoi >= z.tu && tuoi <= z.den); if (!v) continue;
      const yb = w(y - 4), ys = (((y - 4) % 10) + 10) % 10, tt = db.thaitue[BR[yb]];
      const co = s => x.pos[s] === yb, n1 = tt.cat.filter(co).length, n2 = tt.hung.filter(co).length;
      const s1 = Math.sign(n1 - n2), s2 = hoaTai(c, ys, yb), nam = s1 * s2 < 0 ? 0 : Math.sign(s1 + s2);
      const L = [v.a, v.b, nam], cong = L.filter(z => z > 0).length, tru = L.filter(z => z < 0).length;
      nams.push({ y, tuoi, can: ST[ys], chi: BR[yb], thaitue: c.cung[yb], lop: L.map(dau).join(''), nhan: nam > 0 && cong >= 2 && !tru ? cong - 1 : nam < 0 && tru >= 2 && !cong ? 1 - tru : 0, r: tt.r });
    }
    return { van: out, nams };
  }

  /* Bước 1. So ba giờ kề nhau. mk(h) trả lá số ở giờ chi h. */
  function soGio(mk, h, db) {
    return [-1, 0, 1].map(k => { const c = mk(w(h + k)); const x = boc(c, db);
      return { gio: BR[w(h + k)], menh: BR[c.menh], sao: c.chinh[c.menh].join(' ') || 'VCĐ', than: c.cung[c.than], pv: phanVi(tamVocTho(c, db), db.phanvi.tamvoc), cach: cachCuc(c, db).filter(z => z.p === c.menh && z.r.loai !== 'tạp').map(z => z.r.ten) }; });
  }
  /* Lọc giờ theo điều đã nhớ: {than, sao:[...], menhChi}. Kèm xác suất trùng ngẫu nhiên. */
  function locGio(mk, db, nho) {
    const D = []; for (let h = 0; h < 12; h++) { const c = mk(h), x = boc(c, db);
      const ok = { than: !nho.than || c.cung[c.than] === nho.than, sao: !nho.sao || nho.sao.every(s => c.stars[c.menh].includes(s)), chi: !nho.menhChi || BR[c.menh] === nho.menhChi };
      D.push({ gio: BR[h], menh: BR[c.menh], sao: c.chinh[c.menh].join(' ') || 'VCĐ', than: c.cung[c.than], ok, du: Object.values(ok).every(Boolean) }); }
    return D;
  }

  function saoGon(c, p, db) {
    const x = boc(c, db), h = s => c.hoa[s] ? '·' + c.hoa[s] : '';
    const cs = c.chinh[p].map(s => { const g = x.sang(s, p); return s + '(' + g.a + (g.b && ('MVD'.includes(g.a) !== 'MVD'.includes(g.b)) ? '≠' + g.b : '') + ')' + h(s); });
    const ph = c.stars[p].filter(s => !CHINH.has(s) && (CATDS.includes(s) || SATDS.includes(s) || s === 'Lộc Tồn' || s === 'Thiên Mã' || c.hoa[s])).map(s => s + h(s));
    const kv = [c.tuan.includes(p) ? 'Tuần' : '', c.triet.includes(p) ? 'Triệt' : ''].filter(Boolean);
    return { chinh: cs, phu: ph, kv };
  }

  /* Chạy cả quy trình. */
  function luan(c, db, o = {}) {
    const x = boc(c, db), nam = o.nam || new Date().getFullYear();
    const cung = T.CUNG.map(n => { const p = x.inv[n]; return { ten: n, p, chi: BR[p], sao: saoGon(c, p, db), pv: phanVi(diem(c, p, db), db.phanvi.cung), cau: cauSach(c, db, n, o) }; });
    return { cung, bac: bacSach(c, db), cach: cachCuc(c, db), chac: db.dao ? doChac(c, db) : null, tamvoc: phanVi(tamVocTho(c, db), db.phanvi.tamvoc),
      van: vanHan(c, db, o.tuNam || nam, o.denNam || nam + 12), gio: o.mk ? soGio(o.mk, c.h, db) : null };
  }

  /* Bản tóm tắt gọn, để đọc hoặc đưa cho AI luận tiếp mà không tốn nhiều chữ. */
  function tomTat(c, db, o = {}) {
    const k = luan(c, db, o), L = [], tru = o.cau || 4;
    L.push(`${c.male ? 'Nam' : 'Nữ'} ${ST[c.ys]} ${BR[c.yb]}, ${c.d}/${c.m} âm, giờ ${BR[c.h]} | ${c.banMenh}, ${c.cucName} | Mệnh ${BR[c.menh]}, Thân cư ${c.cung[c.than]} | Tuần ${c.tuan.map(i => BR[i]).join('-')}, Triệt ${c.triet.map(i => BR[i]).join('-')}`);
    if (k.gio) L.push('1 GIỜ: ' + k.gio.map(g => `${g.gio}: Mệnh ${g.menh} ${g.sao}, Thân ${g.than}, tầm vóc ${g.pv}`).join(' | '));
    L.push(`2 BẬC (sách): ${k.bac.bac} – ${k.bac.ly} [${k.bac.nguon}]`);
    L.push('3 CÁCH: ' + (k.cach.map(z => `${z.r.ten} @${z.ten} (${z.r.loai}${z.muc ? ', ' + z.muc : ''}${z.note && z.note.length ? ': ' + z.note.join('; ') : ''}) [${z.r.ref[0]}]`).join(' | ') || 'không có cách nào đạt'));
    const ch = z => `${z.chu}, ${z.chac} (phân vị ${z.pv}, dao động ${z.tu}–${z.den})`;
    L.push('  Mức = sách khen tới đâu so với lá ngẫu nhiên, không phải dự báo. Độ chắc = mức có giữ nguyên khi đổi hệ số không.');
    L.push(`4 TẦM VÓC: ${ch(k.chac.tamvoc)}`);
    L.push('5 CUNG (sao; mức; lời sách):');
    for (const n of k.cung) {
      const s = n.sao, cau = n.cau.slice().sort((a, b) => b.w - a.w).slice(0, tru);
      L.push(`- ${n.ten} ${n.chi}: ${s.chinh.join(' ') || 'VCĐ'}${s.phu.length ? ' + ' + s.phu.join(', ') : ''}${s.kv.length ? ' [' + s.kv.join(',') + ']' : ''}; ${ch(k.chac.cung[n.ten])}; ${cau.map(q => (q.muon ? '(mượn) ' : '') + (q.hop ? (q.hop > 0 ? '(hợp can năm) ' : '(kém can năm) ') : '') + q.t + ` [${q.r}]`).join('. ')}${n.cau.an ? ` (${n.cau.an} lời nặng đã ẩn)` : ''}`);
    }
    L.push('6 ĐẠI VẬN (mức cả vận; dấu gốc, dấu hóa vận): ' + k.van.van.map((v, i) => `${v.tu}-${v.den} ${v.cung} ${k.chac.van[i].chu}, ${k.chac.van[i].chac}; ${v.a > 0 ? '+' : v.a < 0 ? '−' : '0'}${v.b > 0 ? '+' : v.b < 0 ? '−' : '0'}${v.cach.length ? ' ' + v.cach.map(r => r.ten).join(',') : ''}`).join(' | '));
    const N = k.van.nams, f = (z, d) => N.filter(y => y.nhan === z).map(y => `${y.y}${d} (Thái Tuế ở ${y.thaitue})`), nb = db.phanvi.nam || {};
    if (N.length) L.push(`  Năm cả ba lớp cùng chiều, ${N[0].y}–${N[N.length - 1].y}: ${[...f(2, '+'), ...f(-2, '−')].join(', ') || 'không có'} (lá ngẫu nhiên: ${nb.ba}% số năm)`);
    L.push('7 KIỂM CHỨNG: viết trước dự đoán cụ thể có mốc thời gian, ghi cả lần sai.');
    return L.join('\n');
  }

  const api = { sangTB, heKV, loiSach, diemCach, luan, tomTat, cachCuc, cauSach, diem, diemVan, tamVocTho, phanVi, bacSach, vanHan, soGio, locGio, saoGon, boc, dat, MUC, doChac,
    TABLES: ['cung', 'sao', 'dosang', 'sao_cung', 'menh_chi', 'cachcuc', 'thaitue', 'diem', 'phanvi', 'dao', 'quytrinh', 'thuatngu'] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Luan = api;
})(typeof window !== 'undefined' ? window : this);
