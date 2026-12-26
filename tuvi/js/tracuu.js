/* Trang Tra cứu và phần "Luận theo sách" trong Lập lá số. Cần engine.js, luan.js, hoso.js; nhận hàm dựng từ app.js. */
(function () {
  'use strict';
  const T = window.TuVi, L = window.Luan, H = window.HoSo, CHIEU = L.CHIEU;
  window.TraCuu = function ({ h, setView, setTab, setPager, load, fold, parseQuery }) {
    let P = null;
    const db = () => P || (P = Promise.all(L.TABLES.map(t => load(`db/${t}.json`))).then(a => Object.fromEntries(L.TABLES.map((t, i) => [t, a[i]]))));
    const src = r => {
      const m = /^(\d-\d+):(\d+)$/.exec(r || ''); if (!m) return r ? h('span', { class: 'src' }, r) : null;
      return h('a', { class: 'src', href: `#/read/toan-thu/toan-thu-${m[1]}?l=${m[2]}`, title: `Toàn Thư, chương ${m[1]}, dòng ${m[2]}` }, m[0]);
    };
    /* mức là chính; % và khoảng dao động để nhỏ. z lấy từ Luan.doChac */
    const VT = ['rất yếu', 'yếu', 'trung bình', 'khá', 'rất cao'];
    const muc = z => h('span', { class: 'mu', title: `Phân vị ${z.pv}. Khi cho hệ số dao động: ${z.tu}–${z.den}` },
      h('b', { class: 'mu-' + VT.indexOf(z.muc) }, z.muc), h('span', { class: 'mu-c' }, String(z.pv)));
    const chip = (t, on, f) => h('button', { type: 'button', class: 'chip' + (on ? ' on' : ''), onclick: f }, t);
    const LOAI = { 'quý': 'q', 'phú': 'p', 'phú quý': 'pq', 'hung': 'x', 'tạp': 't' };
    const lab = r => h('span', { class: 'lb lb-' + LOAI[r.loai] }, r.loai);
    const TEN = { co: 'Có', coMot: 'Có ít nhất một trong', coMot2: 'Và ít nhất một trong', khongCo: 'Không có', chi: 'Tại cung', giap: 'Kẹp hai bên', chieu: 'Ba cung chiếu về có đủ', hoi: 'Hội đủ', hoiMot: 'Hội ít nhất một', tamhop: 'Hai cung tam hợp có', xung: 'Cung đối diện có', nhihop: 'Cung nhị hợp có một trong', can: 'Người năm', toi: 'Ở đất hãm', truoc: 'Cung liền sau có', truocMot: 'Cung liền sau có một trong', chieuMot: 'Ba cung chiếu về có ít nhất một', menhThan: 'Chia nhau giữ Mệnh và Thân' };
    const BN = { M: 'miếu', V: 'vượng', MV: 'miếu, vượng', MVD: 'miếu, vượng, đắc' };
    function dk(o) {
      const out = [];
      for (const [k, v] of Object.entries(o || {})) {
        if (k === 'ly') continue;
        if (k === 'hoac') out.push(v.map(z => dk(z).join('; ')).join(', hoặc: '));
        else if (k === 'khong') out.push('Không được: ' + dk(v).join('; ').toLowerCase().replace(/hóa (lộc|quyền|khoa|kỵ)/g, (a, b) => 'Hóa ' + b[0].toUpperCase() + b.slice(1)));
        else if (k === 'cungTamHop') out.push('Một cung tam hợp có: ' + dk(v).join('; '));
        else if (k === 'giap') out.push(TEN[k] + ': ' + v.map(a => a.join(' và ')).join('; '));
        else if (k === 'vcd') out.push('Vô chính diệu'); else if (k === 'kv') out.push('Gặp Tuần hoặc Triệt');
        else if (k === 'o') out.push(Object.entries(v).map(([s, b]) => `${s} ở ${b}`).join(', '));
        else if (k === 'sang') out.push(Object.entries(v).map(([s, b]) => `${s} ${BN[b]}`).join(', '));
        else if (k === 'chinhSang') out.push('Chính tinh sáng'); else if (k === 'satHam') out.push(`Từ ${v} sát tinh hãm`); else if (k === 'satTai') out.push(`Từ ${v} sát tinh tại cung`);
        else if (k === 'nam') out.push(v ? 'Mệnh nam' : 'Mệnh nữ');
        else if (k === 'ngay') out.push(v ? 'Sinh ban ngày' : 'Sinh ban đêm');
        else out.push((TEN[k] || k) + ': ' + v.join(', '));
      }
      return out;
    }

    const so = (x, k = 1) => { const t = Math.abs(x).toFixed(k); return (+t === 0 ? '' : x > 0 ? '+' : '−') + t.replace('.', ','); }, HG = { 'thượng': 't', 'trung': 'r', 'hạ': 'h' };
    const hang = x => x ? h('span', { class: 'lb hg-' + HG[x] }, x + ' cách') : h('span', { class: 'lb lb-t' }, 'tạp cách');
    const mau = x => h('td', { class: x >= .3 ? 'cong' : x <= -.3 ? 'tru' : 'muted' }, so(x));
    const bang = (dau, hang_) => h('div', { class: 'tbl-wrap' }, h('table', { class: 'tv-table vt' }, h('thead', null, h('tr', null, ...dau.map(x => h('th', null, x)))), h('tbody', null, ...hang_)));

    const MUCS = [['cach', 'Cách cục'], ['saocung', 'Sao ở từng cung'], ['diem', 'Bảng điểm'], ['dosang', 'Độ sáng'], ['sao', 'Các sao'], ['thuatngu', 'Thuật ngữ'], ['quytrinh', 'Quy trình']];
    async function render(sub) {
      setTab('tracuu'); setPager(null);
      if (!MUCS.some(m => m[0] === sub)) sub = 'cach';
      const D = await db(), q0 = parseQuery(), box = h('div', { class: 'tc' }), ctl = h('div', { class: 'tc-ctl' });
      setView(h('div', { class: 'eyebrow' }, 'Cơ sở dữ liệu'), h('h1', { class: 'page-title' }, 'Tra cứu'),
        h('p', { class: 'lede' }, 'Mọi dòng đều dẫn về đúng câu trong Tử Vi Đẩu Số Toàn Thư. Bấm số chương để đọc nguyên văn.'),
        h('div', { class: 'chips' }, ...MUCS.map(m => h('a', { class: 'chip' + (m[0] === sub ? ' on' : ''), href: '#/tra-cuu/' + m[0] }, m[1]))), ctl, box);
      const sel = (ten, ds, v, f) => { const s = h('select', { 'aria-label': ten, onchange: () => f(s.value) }, h('option', { value: '' }, ten), ...ds.map(x => h('option', { value: x }, x))); s.value = v || ''; return s; };
      const inp = (ph, v, f) => { const i = h('input', { type: 'search', class: 'tv-search', placeholder: ph, value: v || '', oninput: () => f(i.value) }); return i; };

      if (sub === 'cach') {
        const F = { t: q0.q || '', c: '', l: '', g: '' }, dem = h('p', { class: 'muted' });
        const paint = () => {
          const t = fold(F.t.trim());
          const R = D.cachcuc.cach.filter(r => (!F.c || r.cung.includes(F.c)) && (!F.l || r.loai === F.l) && (!F.g || r.hang === F.g) && (!t || fold([r.ten, r.y, r.zh, JSON.stringify(r.dk)].join(' ')).includes(t)));
          dem.textContent = `${R.length} / ${D.cachcuc.cach.length} cách`;
          box.replaceChildren(dem, ...R.map(r => { const ts = D.phanvi.tanSuat[r.id];
            return h('details', { class: 'tc-row' }, h('summary', null, h('b', null, r.ten), hang(r.hang), lab(r), h('span', { class: 'tc-sub' }, r.cung.join(', '))),
              h('p', null, h('span', { class: 'zh' }, r.zh), ' · ', r.y), h('ul', null, ...dk(r.dk).map(x => h('li', null, x))),
              (r.pha || (r.can && r.can.pha)) ? h('p', null, h('b', null, 'Bị phá khi: '), [...(r.pha || []).map(f => f.ly), ...(r.can && r.can.pha ? ['người năm ' + r.can.pha.join(', ')] : [])].join('; ')) : null,
              r.can && r.can.tot ? h('p', null, h('b', null, 'Hợp người năm: '), r.can.tot.join(', ')) : null,
              r.thuong ? h('p', null, h('b', null, 'Lên thượng cách khi: '), dk(r.thuong).join('; ')) : null,
              r.v ? h('p', null, h('b', null, 'Điểm khi trọn: '), CHIEU.map((n, i) => r.v[i] ? `${n} ${so(r.v[i] * r.k)}` : '').filter(Boolean).join(', ')) : null,
              r.ghi ? h('p', { class: 'tv-hint' }, r.ghi) : null,
              h('p', { class: 'tv-hint' }, r.nghi ? 'Không dùng khi luận vì sách tự mâu thuẫn. ' : ts != null ? (ts === 0 ? 'Không lá số nào có. ' : `Khoảng ${String(ts).replace('.', ',')}% lá số có. `) : '', 'Nguồn: ', ...r.ref.flatMap((x, i) => [i ? ', ' : '', src(x)]))); }));
        };
        ctl.append(inp('Tìm tên cách, sao… (không dấu cũng được)', F.t, v => { F.t = v; paint(); }), h('div', { class: 'row' }, sel('Mọi cung', [...T.CUNG, 'Thân', 'Hạn'], '', v => { F.c = v; paint(); }), sel('Mọi loại', Object.keys(LOAI), '', v => { F.l = v; paint(); }), sel('Mọi hạng', ['thượng', 'trung', 'hạ'], '', v => { F.g = v; paint(); })));
        ctl.append(h('p', { class: 'tv-hint' }, D.cachcuc.phachung.ghichu)); paint();
      } else if (sub === 'saocung') {
        const F = { s: q0.sao || 'Tử Vi', c: q0.cung || '', n: false }, DS = [...new Set(D.sao_cung.flatMap(e => e.s))];
        const paint = () => {
          const G = T.CUNG.filter(c => !F.c || c === F.c), kids = [];
          for (const c of G) {
            const R = c === 'Mệnh' ? D.menh_chi.filter(e => !F.s || e.s === F.s) : D.sao_cung.filter(e => e.c === c && (!F.s || e.s.includes(F.s)));
            const V = R.filter(e => F.n || !e.n); if (!V.length) continue;
            kids.push(h('h2', { class: 'section-title' }, c), h('ul', { class: 'tc-list' }, ...V.map(e => h('li', { class: e.n ? 'nang' : null }, F.s ? null : h('b', null, (Array.isArray(e.s) ? e.s.join(', ') : e.s) + ': '), e.t, ' ', src(e.r)))));
          }
          box.replaceChildren(...(kids.length ? kids : [h('p', { class: 'muted' }, 'Sách không ghi.')]));
        };
        const cb = h('input', { type: 'checkbox', onchange: () => { F.n = cb.checked; paint(); } });
        const s1 = sel('Mọi sao', DS, F.s, v => { F.s = v; if (!v && !F.c) { F.c = 'Tài Bạch'; s2.value = F.c; } paint(); }), s2 = sel('Mọi cung', T.CUNG, F.c, v => { F.c = v; paint(); });
        ctl.append(h('div', { class: 'row' }, s1, s2), h('label', { class: 'tv-hint' }, cb, ' Hiện cả lời nặng của sách cổ (chết yểu, tàn tật…), chỉ để tham khảo'));
        paint();
      } else if (sub === 'diem') {
        const V = D.vector, kt = V.kiemtra, pt = x => Math.round(100 * x) + '%', cot = v => v.map(mau), tim = h('div'), al = V.al.map(x => x.toFixed(2).replace('.', ','));
        const veSao = t => { const q = fold(t.trim()); tim.replaceChildren(bang(['Sao', ...CHIEU, 'sáng', 'hãm'], Object.entries(V.sao).filter(([s]) => !q || fold(s).includes(q)).map(([s, z]) => h('tr', null, h('th', null, s, z.hoc ? '' : h('span', { class: 'muted' }, ' *')), ...cot(z.v), h('td', null, z.s ? so(z.s) : '·'), h('td', null, z.h ? so(-z.h) : '·'))))); };
        ctl.append(h('p', null, 'Mỗi sao là một vector bốn chiều: Quý (công danh), Phú (tiền của), Phúc (an vui, sức khỏe), Hòa (người với người). Điểm một cung là tổng vector các sao và cách chiếu tới cung ấy, nhân với vector của chính cung.'),
          h('p', { class: 'tv-hint' }, `Bảng được học từ ${kt.cau} câu khen chê ở quyển 2 và ${D.menh_chi.length} câu theo can năm ở Mệnh. Khi để riêng từng phần câu ra để thử, bảng đoán đúng khen hay chê ${pt(kt.khenChe)} số câu. Thang đặt tay trước đây: 81%. Đây là độ khớp với sách, không phải với đời thật.`));
        const mo = (ten, ...k) => h('details', { class: 'tc-row' }, h('summary', null, h('b', null, ten)), ...k);
        box.append(h('h3', null, 'Sao'), h('p', { class: 'tv-hint' }, 'Cột “sáng” cộng thêm khi sao miếu, “hãm” trừ đi khi sao hãm, tính từ mức trung bình của sao. Dấu * là phụ tinh sách ít nhắc, đặt nhỏ theo nghĩa Nam phái.'), inp('Tìm sao…', '', veSao), tim,
          mo('Hai chính tinh cùng cung', h('p', null, 'Cộng thêm ngoài điểm riêng của từng sao.'), bang(['Bộ đôi', ...CHIEU], Object.entries(V.doi).map(([k, v]) => h('tr', null, h('th', null, k.replace('|', ', ')), ...cot(v))))),
          mo('Cung hỏi về chiều nào', bang(['Cung', ...CHIEU], T.CUNG.map(n => h('tr', null, h('th', null, n), ...V.cung[n].u.map(x => h('td', { class: x ? '' : 'muted' }, x ? String(x).replace('.', ',') : '·')))))),
          mo('Xung chiếu, tam hợp, nhị hợp nặng bao nhiêu', h('p', null, `So với sao ngay tại cung: xung chiếu ${al[1]}, mỗi cung tam hợp ${al[2]}, nhị hợp ${al[3]}. Ba số này suy từ các câu theo can năm: can năm quyết định Lộc Tồn, Kình Đà, tứ hóa đứng ở đâu quanh Mệnh.`)),
          mo('Cách cục', h('p', null, `Mỗi cách có hạng theo lời sách: thượng, trung, hạ. Trọng số được chỉnh để khi cách trọn thì điểm ra đúng ý sách (chỉ có sao: đúng ${D.diem.cach.kiemtra.chiSao['thượng']}% với thượng cách; thêm trọng số cách: ${D.diem.cach.kiemtra.coCach['thượng']}%). Có tì vết thì còn ${pt(D.diem.cach.vet)}. `, h('a', { href: '#/tra-cuu/cach' }, 'Xem từng cách'))),
          mo('Tuần, Triệt, vô chính diệu, giáp', h('p', null, `Tuần giữ ${pt(D.diem.tuan)}, Triệt giữ ${pt(D.diem.triet)} điểm của cung bị đóng. Cung vô chính diệu mượn thêm chính tinh cung đối. Cặp sao kẹp hai bên tính ${String(D.diem.giap).replace('.', ',')} lần. Các số này sách chỉ cho thứ tự nặng nhẹ nên trang đặt.`)));
        veSao('');
      } else if (sub === 'dosang') {
        const cls = x => 'ds-' + (x === '-' || !x ? '0' : x.toUpperCase()), up = x => (!x || x === '-' ? '·' : x.toUpperCase()), sg = x => 'MVD'.includes(x.toUpperCase());
        ctl.append(h('p', { class: 'tv-hint' }, 'M miếu, V vượng, Đ đắc, B bình, H hãm. Dòng trên là bảng trang đang dùng, dòng dưới là Toàn Thư. Ô viền đỏ: một bảng xếp vào nhóm sáng (M, V, Đ), bảng kia thì không; cách cục cần sao sáng mà rơi vào ô này thì không được tính.'));
        box.append(h('div', { class: 'tbl-wrap' }, h('table', { class: 'tv-table ds' }, h('thead', null, h('tr', null, h('th', null, 'Sao'), ...T.BR.map(b => h('th', null, b)))),
          h('tbody', null, ...Object.entries(D.dosang).flatMap(([s, d]) => {
            const row = (v, ten, o) => h('tr', { class: o ? 'ds2' : null }, h('th', null, ten), ...[...v].map((x, i) => { const y = o || (d.trang && d.toanthu), le = d.trang && d.toanthu[i] !== '-' && sg(d.trang[i]) !== sg(d.toanthu[i]); return h('td', { class: cls(x) + (le ? ' lech' : '') }, up(x) === 'D' ? 'Đ' : up(x)); }));
            return d.trang ? [row(d.trang, s), row(d.toanthu, h('span', null, 'Toàn Thư ', src(d.nguon)), true)] : [row(d.toanthu, h('span', null, s, ' ', src(d.nguon)))];
          })))));
      } else if (sub === 'sao') {
        const paint = t => { const q = fold(t.trim()); box.replaceChildren(...D.sao.filter(s => !q || fold(s.ten + ' ' + s.nghia + ' ' + s.nhom).includes(q)).map(s => h('details', { class: 'tc-row' }, h('summary', null, h('b', null, s.ten), h('span', { class: 'tc-sub' }, s.nhom)),
          h('p', null, s.nghia), h('p', { class: 'tv-hint' }, [s.hanh && 'Hành ' + s.hanh, s.dau, s.hoa && 'hóa khí ' + s.hoa, s.chu && 'chủ ' + s.chu].filter(Boolean).join(' · '), ' ', src(s.nguon)),
          D.sao_cung.some(e => e.s.includes(s.ten)) ? h('a', { href: `#/tra-cuu/saocung?sao=${encodeURIComponent(s.ten)}` }, 'Xem sao này ở 12 cung →') : null))); };
        ctl.append(inp('Tìm sao…', q0.q, paint)); paint(q0.q || '');
      } else if (sub === 'thuatngu') box.append(h('dl', { class: 'tc-dl' }, ...D.thuatngu.flatMap(x => [h('dt', null, x.t), h('dd', null, x.x)])));
      else box.append(h('ol', { class: 'tc-qt' }, ...D.quytrinh.map(x => h('li', null, h('b', null, x.ten + '. '), x.lam, ' ', src(x.nguon)))),
        h('div', { class: 'callout debate' }, h('span', { class: 'callout-k' }, 'Đã thử, kết quả kém'), h('div', null, 'Chạy trên lá số vua Bảo Đại (22/10/1913, giờ Dần): tầm vóc ở mức rất cao, nhưng phần vận hạn không đánh dấu năm nào trong ba năm lớn nhất đời ông là 1926 (lên ngôi), 1945 (thoái vị) và 1955 (bị phế truất). Hãy đọc phần năm như lời sách, không phải dự báo.')),
        h('h3', null, 'Thang này đã được thử thế nào'),
        h('p', null, 'Thử xem lá số của người thật có khác lá xáo trộn ngày giờ, hoặc người có đời khác nhau thì lá có khác nhau không. Kết quả: chưa thấy khác hơn mức may rủi.'),
        h('div', { class: 'tbl-wrap' }, h('table', { class: 'tv-table' }, h('thead', null, h('tr', null, ...['Nhóm', 'So sánh', 'Tầm vóc trung bình'].map(x => h('th', null, x)))),
          h('tbody', null, ...[['21.367 người có tiếng, đa số người Âu', 'người thật và lá xáo trộn', '49,9 và 49,8'], ['1.582 người Mỹ có tiếng', 'người thật và lá xáo trộn', '50,6 và 49,9'], ['211 người châu Á có tiếng', 'người thật và lá xáo trộn', '50,1 và 51,4'], ['243 người, hầu hết là hoàng tộc nhà Thanh, giờ sinh theo gia phả', 'sống tới 16 tuổi và mất sớm', '49,6 và 50,7']].map(x => h('tr', null, ...x.map(y => h('td', null, y))))))),
        h('p', null, 'Vì vậy bảng điểm được chỉnh cho khớp với lời sách, không phải với đời người: nó giúp đọc sách nhất quán, không giúp đoán đúng hơn. Dữ liệu: ', h('a', { href: 'https://github.com/tig12/g5', target: '_blank', rel: 'noopener' }, 'Gauquelin'), ', ', h('a', { href: 'https://github.com/AstrologyAi-Data/dati', target: '_blank', rel: 'noopener' }, 'Astro-Seek ẩn danh'), ', gia phả nhà Thanh trích trên Wikipedia tiếng Trung.'),
        h('p', null, 'Dữ liệu gốc dạng bảng: ', h('a', { href: 'https://github.com/DatTrongNg/DatTrongNg.github.io/tree/main/tuvi/data/db', target: '_blank', rel: 'noopener' }, 'xem trên GitHub'), '.'));
    }

    /* ---------- trong Lập lá số ---------- */
    const chep = async (nut, t) => { const cu = nut.textContent; try { await navigator.clipboard.writeText(t); nut.textContent = 'Đã chép'; setTimeout(() => { nut.textContent = cu; }, 2000); } catch (e) { const a = h('textarea', { class: 'tc-ta', readonly: true }, t); nut.after(a); a.select(); } };
    // vạch: dải là khoảng dao động, chấm là phân vị
    const vach = z => h('span', { class: 'vach', role: 'img', 'aria-label': `phân vị ${z.pv}, dao động ${z.tu} tới ${z.den}` }, h('i', { style: `left:${z.tu}%;width:${Math.max(2, z.den - z.tu)}%` }), h('b', { class: 'v' + VT.indexOf(z.muc), style: `left:${z.pv}%` }));
    async function luan(c) {
      const D = await db(), nam = new Date().getFullYear(), mk = g => Object.assign(T.chart(c.ys, c.yb, c.m, c.d, g, c.male), { lunar: c.lunar });
      const o = { mk, tuNam: nam, denNam: nam + 12 }, k = H.chay(c, D, o), dong = (ten, z) => h('div', { class: 'dg' }, h('span', null, ten), vach(z), muc(z));
      const phu = q => h('blockquote', { class: 'phu' }, q.zh ? h('span', { class: 'phu-h', lang: 'zh' }, q.zh) : null, h('span', null, q.vi, ' ', src(q.r)), q.chu ? h('span', { class: 'phu-c' }, h('b', null, 'Chú: '), q.chu) : null);
      const cach = k.cach.length ? k.cach.map(z => { const P = H.phuCach(z, D); return h('div', { class: 'cc' }, h('div', null, h('b', null, z.r.ten), hang(z.hang), h('span', { class: 'tc-sub' }, z.ten + (z.muc ? ' · ' + z.muc : ''))), ...P.map(phu), h('div', { class: 'tv-card-d' }, h('b', null, 'Giải: '), z.r.y, z.note && z.note.length ? ` Ở lá này: ${z.note.join('; ')}.` : '', P.length ? null : h('span', null, ' ', src(z.r.ref[0])))); }) : [h('p', { class: 'muted' }, 'Không có cách nào đủ điều kiện.')];
      const hong = L.cachCuc(c, D, { tatCa: true }).filter(z => !z.dat);
      const sao = z => { const a = [...(z.chinh.length ? z.chinh : ['vô chính diệu']), ...z.phu, ...z.kv]; return a.join(', '); };
      const qh = (ten, z) => h('div', { class: 'qh' }, h('span', { class: 'muted' }, ten), h('span', null, h('b', null, z.cung), ` (${z.chi}): `, sao(z)));
      const cung = n => {
        const t = n.hoi, [len, xuong] = H.keo(n, 4), kg = a => a.length ? a.map(z => z.s + (z.o === 'tại cung' || z.o === 'cách cục' ? '' : ` (${z.o === 'giáp' ? 'kẹp' : z.o})`)).join(', ') : 'không có gì đáng kể';
        const sach = H.locCau(n), tinh = n.cau.filter(q => q.r === 'sao'), an = (n.cau.an || 0) + n.cau.length - sach.length - tinh.length, han = [...new Set(sach.map(q => q.r))].filter(r => D.phu[r]), laThan = c.cung[c.than] === n.ten;
        return h('details', { class: 'tc-row', open: n.ten === 'Mệnh' }, h('summary', null, h('b', null, n.ten + (laThan ? ' (Thân)' : '')), h('span', { class: 'tc-sub' }, n.sao.chinh.map(s => s.replace(/\(.*?\)/, '').replace(/·.*/, '')).join(', ') || 'vô chính diệu')),
          h('p', { class: 'tv-hint' }, D.cung.find(x => x.ten === n.ten).hoi),
          sach.length ? h('div', null, ...sach.map(q => h('blockquote', { class: 'phu' }, h('span', null, n.ten === 'Mệnh' && !q.tinh ? '' : h('b', null, q.s + ': '), q.t, '. ', src(q.r)), h('span', { class: 'phu-c' }, h('b', null, 'Ứng: '), q.muon ? 'cung không có chính tinh, mượn cung đối: ' : '', q.u, q.hop ? (q.hop > 0 ? ', hợp can năm' : ', kém can năm') : '')))) : h('p', { class: 'muted' }, an ? 'Câu sách ứng với cung này đều thuộc loại không dẫn (xem cuối mục).' : 'Sách không có câu nào khớp.'),
          han.length ? h('details', { class: 'phu-n' }, h('summary', null, 'Nguyên văn chữ Hán'), ...han.map(r => h('p', { class: 'phu-h', lang: 'zh' }, D.phu[r][0], ' ', src(r)))) : null,
          tinh.length ? h('p', null, ...tinh.flatMap((q, j) => [j ? ' ' : '', q.t + '.'])) : null,
          h('div', { class: 'hc' }, qh('Bản cung', t.ban), qh('Xung chiếu', t.xung), ...t.tam.map(z => qh('Tam hợp', z)), qh('Nhị hợp', t.nhi), t.giap.cap.length ? h('div', { class: 'qh' }, h('span', { class: 'muted' }, 'Kẹp hai bên'), h('span', null, t.giap.cap.map(a => a.join(' và ')).join('; '))) : null),
          t.bo.length ? h('p', null, h('b', null, 'Bộ đủ sao: '), ...t.bo.flatMap((b, j) => [j ? ', ' : '', h('span', { class: b.loai === 'sát' ? 'tru' : b.loai === 'cát' ? 'cong' : null, title: b.nghia }, b.ten), ` (${b.kieu})`])) : null,
          h('p', null, h('b', null, 'Được đỡ bởi: '), kg(len)), h('p', null, h('b', null, 'Bị vướng bởi: '), kg(xuong)),
          an ? h('p', { class: 'tv-hint' }, `${an} câu về số con, số anh em hoặc lời nặng của sách cổ đã ẩn.`) : null);
      };
      const theo = Object.fromEntries(k.cung.map(n => [n.ten, n])), nb = k.van.nams.filter(y => Math.abs(y.nhan) === 2);
      // bước cuối: AI
      const dan = h('textarea', { class: 'tc-ta', placeholder: 'Dán câu trả lời của AI vào đây', 'aria-label': 'Câu trả lời của AI' }), kq = h('div', { class: 'ai' });
      const soat = () => { const r = H.soat(c, D, dan.value, o); let j = null; try { j = JSON.parse((dan.value.match(/\{[\s\S]*\}/) || ['x'])[0]); } catch (e) { /* báo lỗi ở dưới */ }
        kq.replaceChildren(r.dat ? h('p', { class: 'cong' }, 'Đã soát: sao, mức và câu trích đều khớp hồ sơ.') : h('div', null, h('p', { class: 'tru' }, `Có ${r.loi.length} chỗ sai. Gửi lại cho AI để sửa:`), h('ul', { class: 'tc-list' }, ...r.loi.map(x => h('li', null, x)))),
          ...(j && r.dat ? [h('p', null, j.tongquan), ...T.CUNG.map(n => h('p', null, h('b', null, n + '. '), j.cung[n])), ...Object.entries(j.daivan || {}).map(([a, b]) => h('p', null, h('b', null, `${a} tuổi. `), b)), j.xephang ? h('p', null, j.xephang) : null].filter(Boolean) : [])); };
      const n1 = h('button', { class: 'tv-btn', type: 'button', onclick: () => chep(n1, H.choAI(c, D, o)) }, 'Chép hồ sơ cho AI'), n2 = h('button', { class: 'tv-btn ghost', type: 'button', onclick: soat }, 'Soát lời AI');
      return h('section', { class: 'luan' }, h('h2', { class: 'section-title' }, 'Luận theo sách'),
        h('p', { class: 'tv-hint' }, 'Đọc theo thứ tự sách dặn: rõ cách cục trước ', src('1-9:1'), ', rồi Mệnh, Thân, tam phương, Phúc Đức ', src('3-0:1'), ', sau mới tới các cung khác. Mỗi chỗ dẫn lời phú rồi giải vì sao ứng vào lá này. Xếp hạng để sau cùng. ', h('a', { href: '#/tra-cuu/quytrinh' }, 'Quy trình và các phép thử')),
        h('h3', null, '1. Cách cục'), ...cach,
        hong.length ? h('details', { class: 'tc-row' }, h('summary', null, `Cách không được tính (${hong.length})`), h('ul', null, ...hong.map(z => h('li', null, `${z.r.ten} ở ${z.ten}: ${z.r.nghi ? 'sách tự mâu thuẫn' : z.ly}`)))) : null,
        h('h3', null, '2. Mệnh' + (c.than === c.menh ? ' và Thân' : '')),
        h('p', null, 'Bậc của Mệnh theo sách: ', h('b', null, k.bac.bac), k.bac.vet.length ? `, có vết (${k.bac.vet.join(', ')})` : '', `. ${k.bac.ly[0].toUpperCase()}${k.bac.ly.slice(1)}. `, ...k.bac.nguon.flatMap(z => [src(z), ' '])), cung(theo['Mệnh']),
        c.than === c.menh ? null : h('p', { class: 'tv-hint' }, `Thân cư ${c.cung[c.than]}: sách dặn xem Thân ngay sau Mệnh, nên đọc cung ấy trước. `, src('3-0:2')),
        h('h3', null, '3. Tam phương: Thiên Di, Tài Bạch, Quan Lộc'), ...H.THUTU.slice(1, 4).map(n => cung(theo[n])),
        h('h3', null, '4. Phúc Đức'), cung(theo['Phúc Đức']),
        h('h3', null, '5. Các cung còn lại'), ...H.THUTU.slice(5).map(n => cung(theo[n])),
        h('h3', null, '6. Đại vận'), ...k.van.van.map(v => h('div', { class: 'cc' }, h('div', null, h('b', null, `${v.tu}–${v.den} tuổi: ${v.cung}`), h('span', { class: 'tc-sub' }, c.chinh[v.p].join(', ') || 'vô chính diệu')),
          ...L.phuTinh(c, D, v.p, 'van').map(q => h('blockquote', { class: 'phu' }, h('span', null, q.t, '. ', src(q.r)), h('span', { class: 'phu-c' }, h('b', null, 'Ứng: '), q.muon ? 'mượn cung đối, ' : '', q.u))),
          h('div', { class: 'tv-card-d' }, `Trong mười năm này ${v.loc} Hóa Lộc, ${v.ky} Hóa Kỵ.`, v.cach.length ? ' ' + v.cach.map(r => r.ten).join(', ') + '.' : ''))),
        h('p', null, `Năm có cả ba lớp cùng chiều, ${nam}–${nam + 12}: `, nb.length ? nb.map(y => `${y.y} (${y.nhan > 0 ? 'thuận' : 'nghịch'}, Thái Tuế ở ${y.thaitue})`).join('; ') : 'không có', `. Lá ngẫu nhiên cũng có khoảng ${D.phanvi.nam.ba}% số năm như vậy.`),
        h('h3', null, '7. Giờ sinh có chắc không?'), h('p', { class: 'tv-hint' }, 'Lệch một giờ là ra lá số khác. Nếu giờ sinh chỉ nhớ áng chừng, hãy tìm giấy khai sinh; đừng chọn lá đẹp hơn, cũng đừng dò theo chuyện đã qua.'),
        h('div', { class: 'tbl-wrap' }, h('table', { class: 'tv-table' }, h('thead', null, h('tr', null, ...['Giờ', 'Mệnh', 'Thân cư'].map(x => h('th', null, x)))), h('tbody', null, ...k.gio.map((g, i) => h('tr', { class: i === 1 ? 'now' : null }, h('td', null, g.gio), h('td', null, `${g.menh}: ${g.sao}`), h('td', null, g.than)))))),
        h('h3', null, '8. Xếp hạng'), h('p', { class: 'tv-hint' }, 'Phần này là tính toán của trang, không phải lời sách. Số là phân vị so với 60.000 lá ngẫu nhiên: sách khen tới đâu, không phải dự báo đời thật. Dải mờ là khoảng dao động khi học lại bảng 40 lần. ', h('a', { href: '#/tra-cuu/diem' }, 'Bảng điểm')),
        h('div', { class: 'tm' }, dong('Tầm vóc', k.chac.tamvoc), ...CHIEU.map(n => dong(n, k.chac.chieu[n]))),
        h('p', { class: 'tv-hint' }, 'Tầm vóc xét Mệnh, Thân, tam phương và Phúc Đức; bậc của Mệnh chỉ xét Mệnh và ba cung chiếu, nên hai thứ có thể lệch nhau.'),
        h('h4', null, 'Mười hai cung'), h('div', { class: 'tm' }, ...k.hang.map((z, i) => dong(`${i + 1}. ${z.ten}`, theo[z.ten].muc))),
        h('h4', null, 'Đại vận'), h('div', { class: 'tm' }, ...k.van.van.map((v, i) => dong(`${v.tu}–${v.den}`, k.chac.van[i]))),
        h('h3', null, 'Bước cuối: nhờ AI bình'), h('p', { class: 'tv-hint' }, 'Hồ sơ gồm sao, cách, lời phú, bộ chiếu và xếp hạng ở trên, kèm lời dặn dẫn phú trước, không thêm sao, không đổi mức. Đưa cho AI nào cũng được, rồi dán câu trả lời vào ô dưới để máy soát lại.'), h('div', { class: 'row' }, n1), dan, h('div', { class: 'row' }, n2), kq);
    }
    return { render, luan };
  };
})();
