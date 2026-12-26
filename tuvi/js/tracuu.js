/* Trang Tra cứu và phần "Luận theo sách" trong Lập lá số. Cần engine.js, luan.js; nhận hàm dựng từ app.js. */
(function () {
  'use strict';
  const T = window.TuVi, L = window.Luan;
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
      h('b', { class: 'mu-' + VT.indexOf(z.muc) }, z.muc), h('span', { class: 'mu-c' }, `${z.chac === 'chắc' ? '' : z.chac + ' · '}${z.pv}%`));
    const chip = (t, on, f) => h('button', { type: 'button', class: 'chip' + (on ? ' on' : ''), onclick: f }, t);
    const LOAI = { 'quý': 'q', 'phú': 'p', 'phú quý': 'pq', 'hung': 'x', 'tạp': 't' };
    const lab = r => h('span', { class: 'lb lb-' + LOAI[r.loai] }, r.loai);
    const TEN = { co: 'Có', coMot: 'Có ít nhất một trong', coMot2: 'Và ít nhất một trong', khongCo: 'Không có', chi: 'Tại cung', giap: 'Kẹp hai bên', chieu: 'Ba cung chiếu về có đủ', hoi: 'Hội đủ', hoiMot: 'Hội ít nhất một', tamhop: 'Hai cung tam hợp có', xung: 'Cung đối diện có', nhihop: 'Cung nhị hợp có một trong', can: 'Người năm', toi: 'Ở đất hãm', menhThan: 'Chia nhau giữ Mệnh và Thân' };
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

    const MUCS = [['cach', 'Cách cục'], ['saocung', 'Sao ở từng cung'], ['dosang', 'Độ sáng'], ['sao', 'Các sao'], ['thuatngu', 'Thuật ngữ'], ['quytrinh', 'Quy trình']];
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
        const F = { t: q0.q || '', c: '', l: '' }, dem = h('p', { class: 'muted' });
        const paint = () => {
          const t = fold(F.t.trim());
          const R = D.cachcuc.cach.filter(r => (!F.c || r.cung.includes(F.c)) && (!F.l || r.loai === F.l) && (!t || fold([r.ten, r.y, r.zh, JSON.stringify(r.dk)].join(' ')).includes(t)));
          dem.textContent = `${R.length} / ${D.cachcuc.cach.length} cách`;
          box.replaceChildren(dem, ...R.map(r => { const ts = D.phanvi.tanSuat[r.id];
            return h('details', { class: 'tc-row' }, h('summary', null, h('b', null, r.ten), lab(r), h('span', { class: 'tc-sub' }, r.cung.join(', '))),
              h('p', null, h('span', { class: 'zh' }, r.zh), ' · ', r.y), h('ul', null, ...dk(r.dk).map(x => h('li', null, x))),
              (r.pha || (r.can && r.can.pha)) ? h('p', null, h('b', null, 'Bị phá khi: '), [...(r.pha || []).map(f => f.ly), ...(r.can && r.can.pha ? ['người năm ' + r.can.pha.join(', ')] : [])].join('; ')) : null,
              r.can && r.can.tot ? h('p', null, h('b', null, 'Hợp người năm: '), r.can.tot.join(', ')) : null,
              r.ghi ? h('p', { class: 'tv-hint' }, r.ghi) : null,
              h('p', { class: 'tv-hint' }, r.nghi ? 'Không dùng khi luận vì sách tự mâu thuẫn. ' : ts != null ? (ts === 0 ? 'Không lá số nào có. ' : `Khoảng ${String(ts).replace('.', ',')}% lá số có. `) : '', 'Nguồn: ', ...r.ref.flatMap((x, i) => [i ? ', ' : '', src(x)]))); }));
        };
        ctl.append(inp('Tìm tên cách, sao… (không dấu cũng được)', F.t, v => { F.t = v; paint(); }), h('div', { class: 'row' }, sel('Mọi cung', [...T.CUNG, 'Thân', 'Hạn'], '', v => { F.c = v; paint(); }), sel('Mọi loại', Object.keys(LOAI), '', v => { F.l = v; paint(); })));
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
          h('tbody', null, ...[['21.367 người có tiếng, đa số người Âu', 'người thật và lá xáo trộn', '50,5 và 50,0'], ['1.582 người Mỹ có tiếng', 'người thật và lá xáo trộn', '50,7 và 49,9'], ['211 người châu Á có tiếng', 'người thật và lá xáo trộn', '53,9 và 51,7'], ['243 người, hầu hết là hoàng tộc nhà Thanh, giờ sinh theo gia phả', 'sống tới 16 tuổi và mất sớm', '48,6 và 53,6']].map(x => h('tr', null, ...x.map(y => h('td', null, y))))))),
        h('p', null, 'Trang cũng thử giữ dấu cộng trừ của sách và để dữ liệu quyết định độ lớn từng hệ số: thang mới không đoán tốt hơn trên người chưa dùng để học. Vì vậy các hệ số được giữ như một quy ước để đọc sách cho nhất quán. Dữ liệu: ', h('a', { href: 'https://github.com/tig12/g5', target: '_blank', rel: 'noopener' }, 'Gauquelin'), ', ', h('a', { href: 'https://github.com/AstrologyAi-Data/dati', target: '_blank', rel: 'noopener' }, 'Astro-Seek ẩn danh'), ', gia phả nhà Thanh trích trên Wikipedia tiếng Trung.'),
        h('p', null, 'Dữ liệu gốc dạng bảng: ', h('a', { href: 'https://github.com/DatTrongNg/DatTrongNg.github.io/tree/main/tuvi/data/db', target: '_blank', rel: 'noopener' }, 'xem trên GitHub'), '.'));
    }

    /* ---------- trong Lập lá số ---------- */
    async function luan(c) {
      const D = await db(), nam = new Date().getFullYear();
      const mk = g => Object.assign(T.chart(c.ys, c.yb, c.m, c.d, g, c.male), { lunar: c.lunar });
      const o = { mk, tuNam: nam, denNam: nam + 12 }, k = L.luan(c, D, o);
      const hon = k.cach.length ? k.cach.map(z => h('div', { class: 'cc' }, h('div', null, h('b', null, z.r.ten), lab(z.r), h('span', { class: 'tc-sub' }, z.ten + (z.muc ? ' · ' + z.muc : ''))), h('div', { class: 'tv-card-d' }, z.r.y, z.note && z.note.length ? ` (${z.note.join('; ')})` : '', ' ', ...z.r.ref.flatMap((x, i) => [i ? ' ' : '', src(x)])))) : [h('p', { class: 'muted' }, 'Không có cách nào đủ điều kiện. Khoảng một nửa số lá cũng không có cách tốt nào ở Mệnh.')];
      const hong = L.cachCuc(c, D, { tatCa: true }).filter(z => !z.dat);
      const nut = h('button', { class: 'tv-btn ghost', type: 'button', onclick: async () => { const t = L.tomTat(c, D, o); try { await navigator.clipboard.writeText(t); nut.textContent = 'Đã chép'; } catch (e) { const a = h('textarea', { class: 'tc-ta', readonly: true }, t); nut.replaceWith(a); a.select(); } } }, 'Chép bản tóm tắt');
      const ds = v => h('span', { class: v > 0 ? 'cong' : v < 0 ? 'tru' : 'muted' }, v > 0 ? 'thuận' : v < 0 ? 'nghịch' : '–');
      const nb = k.van.nams.filter(y => Math.abs(y.nhan) === 2);
      return h('section', { class: 'luan' }, h('h2', { class: 'section-title' }, 'Luận theo sách'),
        h('p', { class: 'tv-hint' }, 'Mức cho biết sách khen lá số tới đâu so với 60.000 lá ngẫu nhiên, không phải dự báo đời thật. Các hệ số do trang đặt, nên máy tính lại với 60 bộ hệ số khác: ít đổi thì chắc, đổi nhiều thì ghi “hơi dao động” hoặc “chưa rõ”. ', h('a', { href: '#/tra-cuu/quytrinh' }, 'Trang đã thử thang này thế nào')),
        h('div', { class: 'tm' }, h('div', null, 'Tầm vóc: ', muc(k.chac.tamvoc)), h('div', null, 'Bậc theo sách: ', h('b', null, k.bac.bac), `, ${k.bac.ly} `, src(k.bac.nguon))), nut,
        h('h3', null, 'Cách cục'), ...hon,
        hong.length ? h('details', { class: 'tc-row' }, h('summary', null, `Cách không được tính (${hong.length})`), h('ul', null, ...hong.map(z => h('li', null, `${z.r.ten} ở ${z.ten}: ${z.r.nghi ? 'sách tự mâu thuẫn' : z.ly}`)))) : null,
        h('h3', null, 'Từng cung'), ...k.cung.map(n => h('details', { class: 'tc-row' }, h('summary', null, h('b', null, n.ten), h('span', { class: 'tc-sub' }, n.sao.chinh.map(s => s.replace(/\(.*?\)/, '')).join(', ') || 'Vô chính diệu'), muc(k.chac.cung[n.ten])),
          h('p', { class: 'tv-hint' }, `Sách khen mức ${k.chac.cung[n.ten].chu}, ${k.chac.cung[n.ten].chac}. Phân vị ${n.pv}, dao động ${k.chac.cung[n.ten].tu}–${k.chac.cung[n.ten].den}.`),
          h('p', { class: 'tv-hint' }, D.cung.find(x => x.ten === n.ten).hoi), n.cau.length ? h('ul', { class: 'tc-list' }, ...n.cau.slice().sort((a, b) => b.w - a.w).map(q => h('li', null, q.muon ? h('span', { class: 'muted' }, 'Mượn cung đối: ') : null, q.hop ? h('span', { class: q.hop > 0 ? 'cong' : 'tru' }, q.hop > 0 ? 'Hợp can năm: ' : 'Kém can năm: ') : null, h('span', { class: 'muted' }, n.ten === 'Mệnh' ? '' : q.s + ': '), q.t, ' ', q.r === 'sao' ? null : src(q.r)))) : h('p', { class: 'muted' }, 'Sách không có câu nào khớp.'),
          n.cau.an ? h('p', { class: 'tv-hint' }, `${n.cau.an} lời nặng của sách cổ đã ẩn.`) : null)),
        h('h3', null, 'Giờ sinh có chắc không?'), h('p', { class: 'tv-hint' }, 'Lệch một giờ là ra lá số khác. Nếu giờ sinh chỉ nhớ áng chừng, hãy tìm giấy khai sinh; đừng chọn lá đẹp hơn, cũng đừng dò theo chuyện đã qua.'),
        h('div', { class: 'tbl-wrap' }, h('table', { class: 'tv-table' }, h('thead', null, h('tr', null, ...['Giờ', 'Mệnh', 'Thân cư', 'Tầm vóc'].map(x => h('th', null, x)))), h('tbody', null, ...k.gio.map((g, i) => h('tr', { class: i === 1 ? 'now' : null }, h('td', null, g.gio), h('td', null, `${g.menh}: ${g.sao}`), h('td', null, g.than), h('td', null, `${L.MUC(g.pv)} `, h('span', { class: 'mu-c' }, `${g.pv}%`))))))),
        h('h3', null, 'Vận hạn'), h('div', { class: 'tbl-wrap' }, h('table', { class: 'tv-table' }, h('thead', null, h('tr', null, ...['Tuổi', 'Cung', 'Cả vận', 'Tứ hóa'].map(x => h('th', null, x)))), h('tbody', null, ...k.van.van.map((v, i) => h('tr', null, h('td', null, `${v.tu}–${v.den}`), h('td', null, v.cung), h('td', null, muc(k.chac.van[i])), h('td', null, ds(v.b))))))),
        h('p', null, `Năm có cả ba lớp cùng chiều, ${nam}–${nam + 12}: `, nb.length ? nb.map(y => `${y.y} (${y.nhan > 0 ? 'thuận' : 'nghịch'}, Thái Tuế ở ${y.thaitue})`).join('; ') : 'không có', `. Lá ngẫu nhiên cũng có khoảng ${D.phanvi.nam.ba}% số năm như vậy.`));
    }
    return { render, luan };
  };
})();
