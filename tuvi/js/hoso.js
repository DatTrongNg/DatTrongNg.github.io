/* Hội chiếu, xếp hạng, hồ sơ cho AI và bộ soát lời AI. Tất cả đều tính bằng bảng; AI chỉ vào sau khi hồ sơ này đã xong.
 * Dùng được trong trình duyệt (window.HoSo) và Node (module.exports). */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports, T = node ? require('./engine.js') : root.TuVi, L = node ? require('./luan.js') : root.Luan;
  const BR = T.BR, ST = T.ST, w = x => ((x % 12) + 12) % 12, CHINH = new Set(T.CHINH);
  const KIEU = ['tại cung', 'xung chiếu', 'tam hợp', 'hội chiếu'];

  /* Bước 5. Mọi quan hệ của một cung: bản cung, xung chiếu, hai cung tam hợp, nhị hợp, hai cung kẹp, và các bộ sao đủ sao. */
  function hoiChieu(c, db, p) {
    const x = L.boc(c, db), o = q => Object.assign({ p: q, chi: BR[q], cung: c.cung[q] }, L.saoGon(c, q, db));
    const X = w(p + 6), t1 = w(p + 4), t2 = w(p + 8), nh = L.nhihop(p), bo = [];
    const cho = s => { const q = x.pos[s]; return q === p ? 0 : q === X ? 1 : q === t1 || q === t2 ? 2 : -1; };
    for (const b of db.bosao.bo) {
      const S = b.sao.map(s => Array.isArray(s) ? s.map(z => [z, cho(z)]).filter(z => z[1] >= 0).sort((a, b) => a[1] - b[1])[0] : [s, cho(s)]);
      if (S.some(z => !z || z[1] < 0)) continue;
      const k = new Set(S.map(z => z[1])); k.delete(0);
      bo.push({ ten: b.ten, loai: b.loai, nghia: b.nghia, kieu: KIEU[k.size === 0 ? 0 : k.size === 1 ? [...k][0] : 3], o: S.map(([s]) => [s, c.cung[x.pos[s]]]) });
    }
    // bộ chia đôi giữa bản cung và cung nhị hợp
    const am = [['Tả Phù', 'Hữu Bật'], ['Văn Xương', 'Văn Khúc'], ['Thiên Khôi', 'Thiên Việt'], ['Lộc Tồn', 'Hóa Lộc'], ['Hóa Khoa', 'Hóa Lộc'], ['Hóa Khoa', 'Lộc Tồn']].filter(([a, b]) => (x.pos[a] === p && x.pos[b] === nh) || (x.pos[b] === p && x.pos[a] === nh));
    return { ban: o(p), xung: o(X), tam: [o(t1), o(t2)], nhi: o(nh), giap: { ke: [o(w(p - 1)), o(w(p + 1))], cap: L.giapTai(c, p, db) }, bo, am };
  }

  /* Chạy hết các bước cho một lá. */
  function chay(c, db, o = {}) {
    const k = L.luan(c, db, o), x = L.boc(c, db);
    for (const n of k.cung) { n.hoi = hoiChieu(c, db, n.p); n.diem = L.tachDiem(c, n.p, db); n.muc = k.chac.cung[n.ten]; }
    k.hang = k.cung.map(n => ({ ten: n.ten, pv: n.muc.pv, muc: n.muc.muc, chac: n.muc.chac })).sort((a, b) => b.pv - a.pv);
    return k;
  }

  /* Bước 8. So nhiều lá: [{ten, c}]. Hai lá coi là ngang nhau khi khoảng dao động của lá này chứa điểm của lá kia. */
  function xepHang(ds, db) {
    const R = ds.map(({ ten, c }) => { const k = L.doChac(c, db), b = L.bacSach(c, db); return { ten, tamvoc: k.tamvoc, chieu: k.chieu, bac: bacChu(b), cung: Object.entries(k.cung).map(([n, z]) => [n, z.pv]).sort((a, b) => b[1] - a[1]) }; }).sort((a, b) => b.tamvoc.pv - a.tamvoc.pv);
    R.forEach((r, i) => { const t = R[i - 1]; r.hang = t && r.tamvoc.den >= t.tamvoc.pv && t.tamvoc.tu <= r.tamvoc.pv ? t.hang : i + 1; }); return R;
  }

  const bacChu = b => b.bac + (b.vet.length ? `, có vết (${b.vet.join(', ')})` : '');
  const so = d => (d > 0 ? '+' : '−') + Math.abs(d).toFixed(1).replace('.', ','), sao = z => [z.chinh.join(' ') || 'VCĐ', z.phu.join(', '), z.kv.length ? '[' + z.kv.join(',') + ']' : ''].filter(Boolean).join(' + ').replace(' + [', ' [');
  const muc = z => `${z.muc} ${z.pv} (${z.tu}–${z.den}${z.chac === 'chắc' ? '' : ', ' + z.chac})`;
  function keo(n, tru) {       // sao kéo lên, kéo xuống mạnh nhất
    const g = {}; for (const z of n.diem.sao) { const k = z.s + '@' + z.q + z.o; g[k] = g[k] || { s: z.s, o: z.o, q: z.q, d: 0 }; g[k].d += z.d; }
    const A = Object.values(g).filter(z => Math.abs(z.d) >= .25); return [A.filter(z => z.d > 0).sort((a, b) => b.d - a.d).slice(0, tru), A.filter(z => z.d < 0).sort((a, b) => a.d - b.d).slice(0, tru)];
  }

  /* Bước 9. Hồ sơ gọn cho AI: chỉ gồm điều máy đã tính. */
  function hoSo(c, db, o = {}, k = chay(c, db, o)) {
    const O = [], tru = o.cau || 2, l = c.lunar, ref = z => ` [${z}]`;
    O.push(`LÁ SỐ: ${c.male ? 'Nam' : 'Nữ'} ${ST[c.ys]} ${BR[c.yb]}, ${l && l.day ? `${l.day}/${l.month}${l.leap ? ' nhuận' : ''}` : `${c.d}/${c.m}`} âm, giờ ${BR[c.h]}. ${c.banMenh}, ${c.cucName}. Thân cư ${c.cung[c.than]}. Tuần ${c.tuan.map(i => BR[i]).join('-')}, Triệt ${c.triet.map(i => BR[i]).join('-')}.`);
    O.push('Mức = phân vị so với 60.000 lá ngẫu nhiên, tính bằng bảng học từ Toàn Thư; trong ngoặc là khoảng dao động. Đây là ý của sách, không phải dự báo đời thật.');
    O.push('', 'TỔNG', `Tầm vóc: ${muc(k.chac.tamvoc)}. ` + L.CHIEU.map(n => `${n}: ${muc(k.chac.chieu[n])}`).join('. ') + '.');
    O.push(`Bậc của Mệnh theo sách (chỉ xét Mệnh và ba cung chiếu; tầm vóc xét thêm Thân, Phúc Đức): ${bacChu(k.bac)}: ${k.bac.ly}${k.bac.nguon.map(ref).join('')}.`);
    O.push('Xếp hạng cung: ' + k.hang.map(z => `${z.ten} ${z.pv}`).join(' > ') + '.');
    O.push('Cách cục: ' + (k.cach.map(z => `${z.r.ten} ở ${z.ten} (${z.hang ? z.hang + ' cách' : 'tạp cách'}${z.muc ? ', ' + z.muc : ''}): ${z.r.y}${ref(z.r.ref[0])}`).join(' | ') || 'không có cách nào đủ điều kiện.'));
    O.push('', 'TỪNG CUNG (M miếu, V vượng, D đắc, B bình, H hãm)');
    for (const n of k.cung) {
      const h = n.hoi, [len, xuong] = keo(n, 3), f = z => `${z.s}${z.o === 'tại cung' || z.o === 'cách cục' ? '' : ` (${z.o}${z.o === 'giáp' ? '' : ' ' + c.cung[z.q]})`} ${so(z.d)}`, cau = n.cau.slice().sort((a, b) => b.w - a.w).filter(q => q.r !== 'sao' && !q.dem).slice(0, tru);
      O.push(`- ${n.ten} ${n.chi}: ${sao(n.sao)}. Mức ${muc(n.muc)}.`);
      O.push(`  Xung ${h.xung.cung}, tam hợp ${h.tam.map(z => z.cung).join(' và ')}, nhị hợp ${h.nhi.cung}.${h.bo.length ? ' Bộ đủ: ' + h.bo.filter(b => b.loai !== 'phụ').map(b => `${b.ten} (${b.kieu})`).join(', ') + '.' : ''}${h.giap.cap.length ? ' Kẹp: ' + h.giap.cap.map(a => a.join('–')).join(', ') + '.' : ''}`.replace(' Bộ đủ: .', ''));
      O.push(`  Kéo lên: ${len.map(f).join(', ') || 'không có gì đáng kể'}. Kéo xuống: ${xuong.map(f).join(', ') || 'không có gì đáng kể'}.`);
      if (cau.length) O.push('  Sách: ' + cau.map(q => (q.muon ? '(mượn cung đối) ' : '') + (q.hop ? (q.hop > 0 ? '(hợp can năm) ' : '(kém can năm) ') : '') + (n.ten === 'Mệnh' ? '' : q.s + ': ') + q.t + ref(q.r)).join(' | '));
    }
    O.push('', 'ĐẠI VẬN'); k.van.van.forEach((v, i) => O.push(`- ${v.tu}–${v.den} tuổi, cung ${v.cung}: ${sao(k.cung.find(n => n.p === v.p).sao)}. Hóa Lộc ${v.loc}, Hóa Kỵ ${v.ky}. Mức ${muc(k.chac.van[i])}.${v.cach.length ? ' ' + v.cach.map(r => r.ten).join(', ') + '.' : ''}`));
    return O.join('\n');
  }

  /* Bước 10. Lời dặn AI. Bản trả về là JSON để soát được bằng máy. */
  const LOI = `Bạn viết lời bình cho một lá số tử vi. Mọi việc an sao, xét cách, tính điểm, xếp hạng đã xong ở HỒ SƠ bên dưới. Việc của bạn chỉ là diễn đạt lại cho dễ hiểu.
Quy tắc:
1. Chỉ dùng sao, cách, mức, câu sách có trong hồ sơ. Không an thêm sao, không đổi mức, không thêm cách.
2. Mỗi cung 2–3 câu: nói mức, rồi nói vì đâu (dựa vào "Kéo lên", "Kéo xuống", bộ sao, câu sách), rồi một gợi ý thực tế.
3. Cung ghi "chưa rõ" hoặc "hơi dao động" thì nói nhẹ tay.
4. Không nói chuyện chết chóc, bệnh cụ thể, số con, khắc vợ khắc chồng, tai họa. Không khẳng định tương lai.
5. Trả về đúng một JSON: {"tongquan": "...", "xephang": "...", "cung": {"Mệnh": "...", "Phụ Mẫu": "...", ...đủ 12 cung}, "daivan": {"<tuổi đầu>–<tuổi cuối>": "...", ...}}`;
  const choAI = (c, db, o) => LOI + '\n\nHỒ SƠ\n' + hoSo(c, db, o);

  /* Bước 11. Soát lời AI bằng máy: sao phải có mặt và đúng chỗ, mức phải khớp, câu trong ngoặc kép phải có trong hồ sơ, không có lời kiêng. */
  const KIENG = /chết|qua đời|mất mạng|yểu|tử vong|đoản thọ|ung thư|tàn tật|khắc (vợ|chồng|cha|mẹ|con)|sát (vợ|chồng|phu|thê)|tuyệt tự|vô sinh|chắc chắn sẽ|nhất định sẽ/i;
  function soat(c, db, j, o = {}) {
    if (typeof j === 'string') { const m = j.match(/\{[\s\S]*\}/); try { j = JSON.parse(m ? m[0] : j); } catch (e) { return { dat: false, loi: ['Không đọc được JSON: ' + e.message] }; } }
    const k = chay(c, db, o), x = L.boc(c, db), loi = [], hs = hoSo(c, db, o, k), TEN = Object.keys(x.pos).sort((a, b) => b.length - a.length), chuan = s => s.normalize('NFC');
    const xet = (nhan, t, thay, m) => {
      if (typeof t !== 'string' || !t.trim()) { loi.push(`${nhan}: thiếu lời`); return; } t = chuan(t);
      let r = t.replace(/Phúc Đức/g, '#'); for (const s of TEN) { if (s === 'Phúc Đức' || !r.includes(s)) continue;
        for (const g of r.matchAll(new RegExp(s + '(?:\\([MVDBH≠]+\\))? (?:ở|tại|đóng ở|nằm ở) (?:cung )?(' + [...T.CUNG, ...BR].join('|') + ')', 'g'))) if (c.cung[x.pos[s]] !== g[1].replace('#', 'Phúc Đức') && BR[x.pos[s]] !== g[1]) loi.push(`${nhan}: ${s} không ở ${g[1]} mà ở ${c.cung[x.pos[s]]} (${BR[x.pos[s]]})`);
        if (thay && !thay.has(x.pos[s])) loi.push(`${nhan}: ${s} ở ${c.cung[x.pos[s]]}, không chiếu tới cung này`); r = r.split(s).join('#'); }
      if (m) for (const g of t.matchAll(/mức (rất cao|khá|trung bình|rất yếu|yếu)/gi)) if (g[1].toLowerCase() !== m.muc && g[1].toLowerCase() !== m.hoac) loi.push(`${nhan}: ghi mức ${g[1]}, hồ sơ là ${m.muc}`);
      for (const g of t.matchAll(/[“"]([^”"]{12,})[”"]/g)) if (!chuan(hs).toLowerCase().includes(g[1].toLowerCase().replace(/[.,;]$/, ''))) loi.push(`${nhan}: câu trích không có trong hồ sơ: “${g[1].slice(0, 60)}”`);
      const g = t.match(KIENG); if (g) loi.push(`${nhan}: có lời kiêng “${g[0]}”`);
    };
    xet('Tổng quan', j.tongquan, null, k.chac.tamvoc);
    for (const n of k.cung) { const p = n.p; xet(n.ten, (j.cung || {})[n.ten], new Set([p, w(p + 6), w(p + 4), w(p + 8), L.nhihop(p), w(p - 1), w(p + 1)]), n.muc); }
    k.van.van.forEach((v, i) => { const t = (j.daivan || {})[`${v.tu}–${v.den}`] || (j.daivan || {})[`${v.tu}-${v.den}`]; if (t) xet(`Vận ${v.tu}–${v.den}`, t, new Set([v.p, w(v.p + 6), w(v.p + 4), w(v.p + 8), L.nhihop(v.p)]), k.chac.van[i]); });
    const ten = new Set(k.cach.map(z => z.r.ten)), het = JSON.stringify(j); for (const r of db.cachcuc.cach) if (r.ten.length > 9 && !ten.has(r.ten) && ![...ten].some(t => t.includes(r.ten)) && chuan(het).includes(r.ten)) loi.push(`Nhắc cách không đạt: ${r.ten}`);
    return { dat: !loi.length, loi: [...new Set(loi)] };
  }

  const api = { hoiChieu, chay, xepHang, hoSo, choAI, soat, keo, LOI };
  if (node) module.exports = api; else root.HoSo = api;
})(typeof window !== 'undefined' ? window : this);
