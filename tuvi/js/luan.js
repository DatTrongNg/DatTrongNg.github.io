/* Bộ máy luận: cách cục, lời sách, điểm vector, vận hạn, chạy hoàn toàn bằng bảng ở data/db. Không dùng AI.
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
      const hang = !r.hang ? '' : tot && r.thuong && dat(r.thuong, c, p, x) ? 'thượng' : r.hang;
      let muc = '';
      if (tot) { const tv = satHoi + (x.kv(p) ? 1 : 0); muc = tv === 0 ? 'trọn' : 'có tì vết'; if (tv) note.push([satHoi ? `${satHoi} sát/Kỵ chiếu` : '', x.kv(p) ? 'gặp Tuần/Triệt' : ''].filter(Boolean).join(', ')); }
      out.push({ r, p, ten, dat: true, hang, muc, note });
    }
    return out;
  }

  /* ---------- Điểm vector ----------
   * Mỗi sao, mỗi cách là một vector 4 chiều: Quý, Phú, Phúc, Hòa. Cung p cộng vector của bản cung, xung chiếu, tam hợp, nhị hợp, giáp
   * và cách cục, rồi nhân với vector của cung (cung ấy hỏi về chiều nào).
   * db.vector: sao, bộ đôi, cung, hệ số quan hệ (học từ lời sách). db.diem: các quy ước còn lại. db.cachcuc: hạng và vector của cách. */
  const Z4 = () => [0, 0, 0, 0], them = (a, b, k) => { a[0] += k * b[0]; a[1] += k * b[1]; a[2] += k * b[2]; a[3] += k * b[3]; return a; };
  const cham = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2] + u[3] * v[3], deu = k => [k, k, k, k];
  /* Độ sáng: phần sáng (miếu 1, vượng 0,75, đắc 0,4) và phần hãm, trung bình hai bảng, tính từ mức trung bình 12 cung của chính sao ấy. */
  const SANG = { M: [1, 0], V: [.75, 0], D: [.4, 0], B: [0, 0], H: [0, 1] };
  function doSang(s, p, db) {
    const D = db.dosang, G = D._g || (Object.defineProperty(D, '_g', { value: {}, enumerable: false }), D._g);
    if (!(s in G)) {
      const a = D[s] ? Array.from({ length: 12 }, (_, i) => { const L = ['trang', 'toanthu'].map(k => D[s][k] && D[s][k][i] !== '-' ? SANG[D[s][k][i].toUpperCase()] : null).filter(Boolean); return L.length ? [0, 1].map(j => L.reduce((t, z) => t + z[j], 0) / L.length) : [0, 0]; }) : null;
      G[s] = a && a.map(z => [0, 1].map(j => z[j] - a.reduce((t, y) => t + y[j], 0) / 12));
    }
    return G[s] ? G[s][p] : [0, 0];
  }
  /* Bảng hệ số đang dùng; bo: một bộ lấy mẫu lại trong db.dao (chỉ thay phần học từ sách). */
  function heSo(db, bo) {
    const g = db.vector, giu = bo || g; if (giu._k && giu._k.goc === db.diem) return giu._k;
    const ten = Object.keys(g.sao).filter(s => g.sao[s].hoc), doi = Object.keys(g.doi), K = { sao: Object.assign({}, g.sao), doi: g.doi, hl: g.hl, al: g.al, u: {}, b: {}, d: bo && bo.qu ? Object.assign({}, db.diem, bo.qu) : db.diem, goc: db.diem };
    if (bo) { bo.sao.forEach((r, i) => { K.sao[ten[i]] = { v: r.slice(0, 4), s: r[4], h: r[5], hoc: 1 }; }); K.doi = Object.fromEntries(bo.doi.map((r, i) => [doi[i], r])); K.hl = bo.hl; K.al = bo.al; }
    Object.keys(g.cung).forEach((n, i) => { K.u[n] = g.cung[n].u; K.b[n] = bo ? bo.b[i] : g.cung[n].b; });
    Object.defineProperty(giu, '_k', { value: K, enumerable: false, configurable: true, writable: true }); return K;
  }
  const heKV = (c, q, d) => (c.tuan.includes(q) ? d.tuan : 1) * (c.triet.includes(q) ? d.triet : 1);
  /* Phần riêng của từng sao tại cung p: [tên sao, vector]. */
  function gop(c, p, db, K) {
    const out = [], S = c.stars[p], cs = c.chinh[p], hoa = c.hoa, d = K.d;
    const mot = s => { const z = K.sao[s], g = doSang(s, p, db); return them(them(Z4(), z.v, 1), deu(1), (z.s || 0) * g[0] - (z.h || 0) * g[1]); };
    for (const s of cs) out.push([s, mot(s), 1]);
    if (cs.length === 2) { const [a, b] = cs.slice().sort((x, y) => T.CHINH_TT.indexOf(x) - T.CHINH_TT.indexOf(y)), v = K.doi[a + '|' + b]; if (v) out.push([`${a} cùng ${b}`, v.slice(), 1]); }
    const phu = Z4(); let np = 0;
    for (const s of S) {
      if (hoa[s]) out.push(['Hóa ' + hoa[s], K.sao['Hóa ' + hoa[s]].v.slice(), 0]);
      const z = K.sao[s]; if (!z || CHINH.has(s)) continue;
      if (z.hoc) out.push([s, mot(s), 0]); else { them(phu, z.v, 1); np++; }
    }
    if (np) out.push(['phụ tinh', phu.map(x => Math.max(-d.phutoida, Math.min(d.phutoida, x))), 0]);
    const hl = ['Hỏa Tinh', 'Linh Tinh'].filter(s => S.includes(s)).length;
    if (hl) { const k = Math.max(cs.includes('Tham Lang') ? K.hl[0] : 0, cs.includes('Vũ Khúc') ? K.hl[1] : 0); if (k) out.push([`${cs.includes('Tham Lang') ? 'Tham Lang' : 'Vũ Khúc'} gặp Hỏa, Linh`, [k * hl, k * hl, k * hl, 0], 0]); }
    return out;
  }
  const CAPDOI = [['Tử Vi', 'Thiên Phủ'], ['Thái Dương', 'Thái Âm'], ['Tả Phù', 'Hữu Bật'], ['Văn Xương', 'Văn Khúc'], ['Thiên Khôi', 'Thiên Việt'], ['Kình Dương', 'Đà La'], ['Hỏa Tinh', 'Linh Tinh'], ['Địa Không', 'Địa Kiếp']];
  /* Cặp sao kẹp hai bên. Kình Đà lúc nào cũng kẹp Lộc Tồn nên chỉ kể khi có Hóa Kỵ, hoặc Lộc Tồn đứng trơ trọi. */
  function giapTai(c, p, db) {
    const x = boc(c, db), L = w(p - 1), R = w(p + 1), out = CAPDOI.filter(([a, b]) => (x.pos[a] === L && x.pos[b] === R) || (x.pos[a] === R && x.pos[b] === L))
      .filter(([a]) => a !== 'Kình Dương' || x.pos['Hóa Kỵ'] === p || (!c.chinh[p].length && !x.dem(CATDS, [p])));
    const hl = [L, R].map(q => [...HOATOT, 'Lộc Tồn'].filter(s => x.pos[s] === q)); if (hl[0].length && hl[1].length && hl.flat().some(s => s !== 'Lộc Tồn')) out.push([hl[0][0], hl[1][0]]);
    return out;
  }
  /* Vector cách cục theo cung. */
  function vecCach(c, db, K) {
    if (!c._cc) Object.defineProperty(c, '_cc', { value: cachCuc(c, db), enumerable: false });
    const d = K.d.cach, o = Array.from({ length: 12 }, () => ({ v: Z4(), giap: false, ds: [] }));
    for (const z of c._cc) { if (!z.r.v || !z.hang) continue; const m = (z.r.k || 0) * (z.hang !== z.r.hang ? d.len : 1) * (z.muc === 'có tì vết' ? d.vet : 1); them(o[z.p].v, z.r.v, m); o[z.p].ds.push([z.r.ten, z.r.v.map(a => a * m)]); if (z.r.dk.giap || z.r.dk.hoac) o[z.p].giap = true; }
    return o;
  }
  /* Vector đầy đủ của 12 cung. */
  function truong(c, db, K) {
    if (c._t && c._t.K === K) return c._t;
    const d = K.d, O = [], M = [], kv = []; for (let p = 0; p < 12; p++) { const v = Z4(), m = Z4(); kv.push(heKV(c, p, d)); for (const [, z, ch] of gop(c, p, db, K)) { them(v, z, kv[p]); if (ch) them(m, z, kv[p]); } O.push(v); M.push(m); }
    const C = vecCach(c, db, K), G = [], F = O.map((v, p) => {
      const f = v.slice(), X = w(p + 6); if (!c.chinh[p].length) them(f, M[X], d.vcd * kv[p]);
      them(f, O[X], K.al[1]); them(f, O[w(p + 4)], K.al[2]); them(f, O[w(p + 8)], K.al[2]); them(f, O[nhihop(p)], K.al[3]);
      const g = Z4(); if (!C[p].giap) for (const [a, b] of giapTai(c, p, db)) { them(g, K.sao[a].v, d.giap); them(g, K.sao[b].v, d.giap); } G.push(g);
      them(f, g, 1); return them(f, C[p].v, 1); });
    const t = { K, O, M, F, C, G, kv }; Object.defineProperty(c, '_t', { value: t, enumerable: false, configurable: true }); return t;
  }
  /* Phần bù: câu sách nào mà bảng vector đoán chưa đúng thì được cộng đúng phần lệch (tính sẵn trong bảng, cột b). */
  function buSach(c, db, ten) {
    if (!c._bu) Object.defineProperty(c, '_bu', { value: {}, enumerable: false }); if (ten in c._bu) return c._bu[ten];
    const x = boc(c, db), nh = {}; let t = 0;
    if (ten === 'Mệnh') { const q = c.chinh[c.menh].length ? c.menh : w(c.menh + 6); for (const e of db.menh_chi) if (e.b && e.b[BR[q]] && c.chinh[q].includes(e.s)) (nh.C = nh.C || []).push(e.b[BR[q]][c.ys] * (q === c.menh ? 1 : db.diem.muon)); }
    else for (const z of cauSach(c, db, ten, { nang: true })) if (z.b) { const k = CHINH.has(z.s) ? 'C' : z.s; (nh[k] = nh[k] || []).push(z.b * (z.muon ? db.diem.muon : 1)); }
    for (const a of Object.values(nh)) t += a.reduce((p, q) => p + q, 0) / a.length;
    return (c._bu[ten] = t);
  }
  const diem = (c, p, db, K = heSo(db)) => K.b[c.cung[p]] + cham(K.u[c.cung[p]], truong(c, db, K).F[p]) + buSach(c, db, c.cung[p]);
  const nenVan = (c, p, db, K = heSo(db)) => cham(K.u['Mệnh'], truong(c, db, K).F[p]);   // cung làm Mệnh tạm của mười năm, hoặc Thân
  function tamVocTho(c, db, K = heSo(db)) {
    const W = K.d.tamvoc, x = boc(c, db); let a = 0, b = 0;
    for (const [n, k] of Object.entries(W)) { a += k * (n === 'Thân' ? nenVan(c, c.than, db, K) : diem(c, x.inv[n], db, K) - K.b[n]); b += k; }
    return a / b;
  }
  /* Bốn chiều của cả lá: Quý, Phú, Phúc, Hòa. */
  function bonChieu(c, db, K = heSo(db)) {
    const x = boc(c, db), F = truong(c, db, K).F;
    return K.d.chieu.map((W, i) => { let a = 0, b = 0; for (const [n, k] of Object.entries(W)) { a += k * F[n === 'Thân' ? c.than : x.inv[n]][i]; b += k; } return a / b; });
  }
  /* Đại vận: cung của vận làm Mệnh tạm, cộng tứ hóa theo can của vận. */
  function diemVan(c, v, db, K = heSo(db)) {
    const x = boc(c, db), p = v.palace; let t = nenVan(c, p, db, K);
    T.TUHOA[v.stem].forEach((s, i) => { const q = x.pos[s], k = q === p ? 1 : q === w(p + 6) ? K.al[1] : q === w(p + 4) || q === w(p + 8) ? K.al[2] : 0;
      if (k) t += K.d.van * k * cham(K.u['Mệnh'], K.sao['Hóa ' + T.HOA_KIND[i]].v) * heKV(c, q, K.d); });
    return t;
  }
  /* Điểm của một cung tách theo nguồn, và từng sao kéo lên hay kéo xuống bao nhiêu. */
  function tachDiem(c, p, db, ten) {
    const K = heSo(db), t = truong(c, db, K), n = ten || c.cung[p], u = K.u[n], X = w(p + 6), vcd = !c.chinh[p].length, sao = [];
    const NOI = [[p, 1, 'tại cung'], [X, K.al[1], 'xung chiếu'], [w(p + 4), K.al[2], 'tam hợp'], [w(p + 8), K.al[2], 'tam hợp'], [nhihop(p), K.al[3], 'nhị hợp']];
    for (const [q, k, o] of NOI) for (const [s, v, ch] of gop(c, q, db, K)) sao.push({ s, o, q, d: cham(u, v) * t.kv[q] * (k + (vcd && q === X && ch ? K.d.vcd * t.kv[p] : 0)) });
    for (const [s, v] of t.C[p].ds) sao.push({ s, o: 'cách cục', q: p, d: cham(u, v) });
    if (!t.C[p].giap) for (const cap of giapTai(c, p, db)) sao.push({ s: cap.join(', '), o: 'giáp', q: p, d: K.d.giap * cap.reduce((a, s) => a + cham(u, K.sao[s].v), 0) });
    const tg = f => sao.filter(f).reduce((a, z) => a + z.d, 0);
    return { nen: K.b[n], ban: tg(z => z.o === 'tại cung'), xung: tg(z => z.o === 'xung chiếu'), tam: tg(z => z.o === 'tam hợp'), nhi: tg(z => z.o === 'nhị hợp'), giap: tg(z => z.o === 'giáp'), cach: tg(z => z.o === 'cách cục'), bu: buSach(c, db, c.cung[p]), sao: sao.sort((a, b) => Math.abs(b.d) - Math.abs(a.d)) };
  }
  // bảng 101 mốc → phân vị 0..100
  function phanVi(v, Q) { let lo = 0; while (lo < 100 && Q[lo + 1] <= v) lo++; if (lo >= 100) return 100; const a = Q[lo], b = Q[lo + 1]; return Math.round(lo + (b > a ? Math.max(0, (v - a) / (b - a)) : 0)); }
  const MUC = p => p >= 90 ? 'rất cao' : p >= 70 ? 'khá' : p >= 30 ? 'trung bình' : p >= 10 ? 'yếu' : 'rất yếu';

  /* Độ chắc: bảng vector học từ khoảng 870 câu sách. Lấy mẫu lại các câu ấy 40 lần, mỗi lần học ra một bảng và cho các quy ước xê dịch, rồi xem mức có đổi không.
     db.dao.bo: các bảng ấy và mốc phân vị riêng của từng bảng, do tools/hieuchuan.js tạo. */
  const TENMUC = ['rất yếu', 'yếu', 'trung bình', 'khá', 'rất cao'], bacMuc = p => p >= 90 ? 4 : p >= 70 ? 3 : p >= 30 ? 2 : p >= 10 ? 1 : 0, CHIEU = ['Quý', 'Phú', 'Phúc', 'Hòa'];
  function moc(v, Q) { const n = Q.length - 1; if (v <= Q[0]) return 0; if (v >= Q[n]) return 100; let i = 0; while (Q[i + 1] <= v) i++; return 100 / n * (i + (v - Q[i]) / (Q[i + 1] - Q[i])); }
  function tongHop(a, pv) {
    const n = a.length, dem = [0, 0, 0, 0, 0]; a.forEach(x => dem[bacMuc(x)]++);
    const s = a.slice().sort((x, y) => x - y), m = bacMuc(pv), tu = Math.min(pv, Math.round(s[Math.floor(.1 * n)])), den = Math.max(pv, Math.round(s[Math.min(n - 1, Math.floor(.9 * n))]));
    const ke = dem.map((k, i) => [i === m ? -1 : k, i]).sort((x, y) => y[0] - x[0])[0], hoac = ke[0] >= .2 * n ? TENMUC[ke[1]] : null, r = den - tu;
    // chắc: học lại mà chỉ xê dịch ít; chưa rõ: xê dịch hơn một phần ba thang
    return { pv, muc: TENMUC[m], hoac, tu, den, chac: r <= 20 ? 'chắc' : r <= 35 ? 'hơi dao động' : 'chưa rõ', chu: TENMUC[m] + (hoac ? ` (có thể ${hoac})` : '') };
  }
  function doChac(c, db) {
    const x = boc(c, db), P = db.phanvi, cung = {}, van = [], tv = [], ch = [[], [], [], []], V = c.van.slice(0, 9); T.CUNG.forEach(n => { cung[n] = []; }); V.forEach(() => van.push([]));
    for (const b of db.dao ? db.dao.bo : []) {
      const K = heSo(db, b);
      T.CUNG.forEach((n, i) => cung[n].push(moc(diem(c, x.inv[n], db, K), b.q.cung[i]))); V.forEach((v, i) => van[i].push(moc(diemVan(c, v, db, K), b.q.van))); tv.push(moc(tamVocTho(c, db, K), b.q.tamvoc)); bonChieu(c, db, K).forEach((v, i) => ch[i].push(moc(v, b.q.chieu[i])));
    }
    const o = { cung: {}, van: V.map((v, i) => tongHop(van[i], phanVi(diemVan(c, v, db), P.van))), tamvoc: tongHop(tv, phanVi(tamVocTho(c, db), P.tamvoc)), chieu: Object.fromEntries(bonChieu(c, db).map((v, i) => [CHIEU[i], tongHop(ch[i], phanVi(v, P.chieu[CHIEU[i]]))])) };
    T.CUNG.forEach(n => { o.cung[n] = tongHop(cung[n], phanVi(diem(c, x.inv[n], db), P.cung[n])); }); return o;
  }

  /* Bậc của cung Mệnh theo Toàn Thư 3-0:10–17 và 3-1:0–3. Chỉ hỏi Mệnh và ba cung chiếu có đủ điều kiện hay không, không cộng điểm.
     Cát: lục cát, Lộc Tồn, Thiên Mã (2-0:139) và Khoa Quyền Lộc (3-1:0). Hung: lục sát, Hóa Kỵ. Lộc, Mã gặp Triệt thì không kể (3-0:0).
     Cát hung lẫn lộn thì theo bên nhiều hơn (3-19:271); bậc trên mà còn hung chen vào là có vết (1-9:5). Sáng, hãm theo bảng của Toàn Thư. */
  function bacSach(c, db) {
    const x = boc(c, db), M = c.menh, tp = chieu(M), cs = c.chinh[M], muc = s => { const g = x.sang(s, M); return g.b || g.a; };
    const o = (D, P) => D.filter(s => P.includes(x.pos[s])), locMa = o(['Hóa Lộc', 'Lộc Tồn', 'Thiên Mã'], [M, ...tp]), mat = locMa.filter(s => c.triet.includes(x.pos[s])), nhe = locMa.filter(s => !mat.includes(s) && c.tuan.includes(x.pos[s]));
    const CAT = [...HOATOT, 'Lộc Tồn', 'Thiên Mã', ...CATDS].filter(s => !mat.includes(s)), HUNG = [...SATDS, 'Hóa Kỵ'];
    const cm = o(CAT, [M]), hm = o(HUNG, [M]), ct = o(CAT, tp), ht = o(HUNG, tp), hoa = cm.filter(s => HOATOT.includes(s));
    const ham = cs.some(s => muc(s) === 'H'), sang = cs.length > 0 && !ham && cs.some(s => 'MV'.includes(muc(s))), hoi = ct.length >= 2 && ct.length > ht.length;
    const sao = !cs.length ? 'Mệnh không có chính tinh' : ham ? 'sao Mệnh hãm' : sang ? 'sao Mệnh miếu vượng' : 'sao Mệnh không tới miếu vượng';
    const R = (bac, ly, ...nguon) => ({ bac, ly, nguon, vet: bac.startsWith('thượng') ? [...hm, ...ht, ...nhe.map(s => s + ' gặp Tuần'), ...mat.map(s => s + ' gặp Triệt')] : [] });
    if (hm.length && (ham || (!cs.length && !cm.length))) {
      if (cm.includes('Lộc Tồn') || cm.includes('Hóa Lộc')) return R('trung', `${sao}, có ${hm.join(', ')}, nhưng được Lộc giữ`, '3-0:14');
      if (ct.length > ht.length) return R('trung', `${sao}, lại có ${hm.join(', ')}, nhờ tam phương nhiều cát: trước nhỏ sau lớn, khó bền`, '3-0:16');
      return R('hạ cách', `${sao}, lại có ${hm.join(', ')}, tam phương không đỡ được`, ht.length ? '3-0:17' : '3-0:15');
    }
    if (ht.length > ct.length) return sang ? R('phá cách', `${sao} nhưng tam phương sát nhiều hơn cát (${ht.join(', ')})`, '3-0:13') : ct.length || cm.length ? R('trung', `${sao}, tam phương sát nhiều hơn cát`, '3-2:3') : R('hạ cách', `${sao}, tam phương chỉ có sát`, '3-2:4');
    if (hm.length && hm.length >= cm.length) return R('trung', `${sao}, tại cung cát hung lẫn lộn (có ${hm.join(', ')})`, '3-0:12');
    if (sang && hoa.length && hoi) return R('thượng thượng', `${sao}, có ${hoa.join(', ')} tại cung, tam phương nhiều cát`, '3-0:10', '3-1:0');
    if (hoa.length) return sang ? R('thượng thứ', `${sao}, có ${hoa.join(', ')} tại cung; chưa tới thượng thượng vì tam phương ít cát`, '3-0:10', '3-0:11') : R('thượng thứ', `${sao} nhưng có ${hoa.join(', ')} tại cung`, '3-1:1');
    if (hoi && !ham) return sang ? R('thượng thứ', `${sao}, tam phương nhiều cát; chưa tới thượng thượng vì tại cung không có Khoa, Quyền, Lộc`, '3-0:10', '3-0:11') : R('thượng thứ', `${sao} nhưng tam phương nhiều cát`, '3-0:11');
    if (ct.length === ht.length && ht.length) return R('trung', `${sao}, tam phương cát hung ngang nhau`, '3-2:3');
    return cm.length || ct.length ? R('trung', ham ? `${sao}, không có sát, tam phương có cát` : `${sao}, tam phương ít cát`, '3-0:12') : R('trung', `${sao}, không có cát đi kèm`, sang ? '3-1:3' : '3-1:2');
  }

  /* Bước 5. Lấy câu sách đúng với sao đang có tại cung. */
  function cauSach(c, db, ten, opts = {}) {
    const x = boc(c, db), p = ten === 'Mệnh' ? c.menh : x.inv[ten];
    if (ten === 'Mệnh') return menhChi(c, db);
    const muon = c.chinh[p].length === 0, q = muon ? w(p + 6) : p, out = [];
    const o = (s, P) => P.some(z => x.at(s, z)), BN = { M: 'miếu', V: 'vượng', D: 'đắc', B: 'bình', H: 'hãm' };
    // câu ứng vào lá này nhờ điều kiện nào
    const ung = (e, s, ps) => { const g = x.sang(s, ps), co = (L, P) => (L || []).filter(z => o(z, P));
      return [`${s} ở ${c.cung[ps]} (${BR[ps]})${e.sang && (g.a || g.b) ? ' ' + BN[g.a || g.b] : ''}`, co(e.dong, [ps]).length ? 'cùng ' + co(e.dong, [ps]).join(', ') : '', co(e.cat, e.hoi ? tam(p) : [p]).length ? 'có ' + co(e.cat, e.hoi ? tam(p) : [p]).join(', ') : '', co(e.sat, [p]).length ? 'có ' + co(e.sat, [p]).join(', ') : ''].filter(Boolean).join(', '); };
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
      out.push({ s, t: e.t, r: e.r, n: !!e.n, v: e.v || 0, dem: e.v === null, b: e.b || 0, w: (e.dong ? 3 : 0) + (e.chi ? 2 : 0) + (e.sat ? 2 : 0) + (e.cat ? 2 : 0) + (e.sang ? 1 : 0) + (CHINH.has(s) ? 1 : 0), muon: muon && CHINH.has(s), u: ung(e, s, ps) });
    }
    return out;
  }
  /* Lời sách về tính sao khi giữ Mệnh ('menh') hoặc khi vào hạn ('van') tại cung p; cung không có chính tinh thì mượn cung đối. */
  function phuTinh(c, db, p, loai) {
    const x = boc(c, db), q = c.chinh[p].length ? p : w(p + 6), BN = { M: 'miếu', V: 'vượng', D: 'đắc', B: 'bình', H: 'hãm' }, muc = s => { const g = x.sang(s, q); return g.b || g.a; };
    return db.phutinh[loai].filter(e => { const m = muc(e.s), sg = { S: 'MV', KS: 'DBH', H: 'H', KH: 'MVDB' }[e.sang];
      return c.chinh[q].includes(e.s) && (!sg || sg.includes(m)) && (!e.tai || c.hoa[e.s] === e.tai) && (!e.hoi || e.hoi.some(s => s !== e.s && tam(p).includes(x.pos[s]))); })
      .map(e => ({ s: e.s, t: e.t, r: e.r, muon: q !== p, u: `${e.s} ${BN[muc(e.s)] || ''} ở ${BR[q]}${e.tai ? ', Hóa ' + e.tai : ''}${e.hoi ? ', hội ' + e.hoi.filter(s => s !== e.s && tam(p).includes(x.pos[s])).join(', ') : ''}`.replace('  ', ' ') }));
  }
  function menhChi(c, db) {
    const p = c.menh, q = c.chinh[p].length ? p : w(p + 6), can = ST[c.ys];
    const out = c.chinh[q].map(s => { const z = db.sao.find(y => y.ten === s); return { s, t: `${s}: ${z.nghia}`.replace(/\.$/, ''), r: 'sao', muon: q !== p, hop: 0, w: 5 }; });
    phuTinh(c, db, p, 'menh').forEach(e => out.push({ s: e.s, t: e.t, r: e.r, muon: q !== p, hop: 0, w: 4, u: e.u, tinh: true }));
    for (const e of db.menh_chi) {
      if (!e.chi.includes(BR[q]) || !(CHINH.has(e.s) ? c.stars[q] : c.stars[p]).includes(e.s)) continue;
      const hop = e.tot.includes(can) ? 1 : e.xau.includes(can) ? -1 : 0;
      if (!hop && (e.tot.length || e.xau.length)) continue;           // câu chỉ nói về can năm khác
      const t = e.t.replace(/\.$/, '').split(/;\s*/).filter(z => !/năm|tuổi/.test(z) || new RegExp(can + '(?![a-zà-ỹ])').test(z)).join('; ');
      out.push({ s: e.s, t, r: e.r, muon: q !== p, hop, w: 3, u: `${e.s} ở ${BR[CHINH.has(e.s) ? q : p]}, sinh năm ${can}` });
    }
    return out;
  }

  /* Bước 6. Ba lớp: gốc cung đại vận, tứ hóa đại vận, năm (sao gặp Thái Tuế theo 3-18 + tứ hóa năm). */
  function hoaTai(c, stem, p) {
    const x = c._x, P = tam(p), l = P.includes(x.pos[T.TUHOA[stem][0]]), k = P.includes(x.pos[T.TUHOA[stem][3]]);
    return l === k ? 0 : l ? 1 : -1;
  }
  function vanHan(c, db, namTu, namDen) {
    const x = boc(c, db), Q = db.phanvi.nen, out = [], nams = [];
    const dau = v => v > 0 ? '+' : v < 0 ? '−' : '0';
    for (const v of c.van.slice(0, 9)) {
      const pv = Q ? phanVi(nenVan(c, v.palace, db), Q) : 50, a = pv >= 70 ? 1 : pv <= 30 ? -1 : 0, b = hoaTai(c, v.stem, v.palace);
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
    const cung = T.CUNG.map(n => { const p = x.inv[n]; return { ten: n, p, chi: BR[p], sao: saoGon(c, p, db), pv: phanVi(diem(c, p, db), db.phanvi.cung[n]), cau: cauSach(c, db, n, o) }; });
    return { cung, bac: bacSach(c, db), cach: cachCuc(c, db), chac: doChac(c, db), tamvoc: phanVi(tamVocTho(c, db), db.phanvi.tamvoc),
      van: vanHan(c, db, o.tuNam || nam, o.denNam || nam + 12), gio: o.mk ? soGio(o.mk, c.h, db) : null };
  }

  const api = { heSo, gop, giapTai, truong, buSach, tachDiem, bonChieu, nenVan, CHIEU, doSang, chieu, tam, nhihop, luan, cachCuc, cauSach, phuTinh, diem, diemVan, tamVocTho, phanVi, bacSach, vanHan, soGio, locGio, saoGon, boc, dat, MUC, doChac,
    TABLES: ['cung', 'sao', 'dosang', 'sao_cung', 'menh_chi', 'cachcuc', 'bosao', 'thaitue', 'vector', 'diem', 'phanvi', 'dao', 'quytrinh', 'thuatngu', 'phu', 'phutinh'] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Luan = api;
})(typeof window !== 'undefined' ? window : this);
