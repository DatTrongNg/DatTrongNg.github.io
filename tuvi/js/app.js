/* Tử Vi Đẩu Số — ứng dụng một trang. Dữ liệu ở data/, engine ở js/engine.js. */
(function () {
  'use strict';
  const T = window.TuVi;
  const $ = (s, el = document) => el.querySelector(s);
  const VER = '19';

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
    return el;
  }
  const view = () => $('#view');
  function setView(...kids) { const v = view(); v.className = 'view'; v.replaceChildren(...kids); window.scrollTo(0, 0); }
  function setTab(name) { document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name)); }

  const cache = {};
  async function load(path) {
    if (!cache[path]) cache[path] = fetch(`data/${path}?v=${VER}`).then(r => { if (!r.ok) throw new Error(path); return r.json(); });
    return cache[path];
  }

  /* ---------- pager ---------- */
  function setPager(cfg) {
    const p = $('#pager');
    if (!cfg) { p.hidden = true; document.body.classList.remove('has-pager'); return; }
    p.hidden = false; document.body.classList.add('has-pager');
    const prev = $('#pg-prev'), next = $('#pg-next');
    prev.disabled = !cfg.prev; next.disabled = !cfg.next;
    $('#pg-prev-label').textContent = cfg.prev ? cfg.prev.title : 'Trước';
    $('#pg-next-label').textContent = cfg.next ? cfg.next.title : 'Sau';
    $('#pg-pos').textContent = cfg.pos;
    prev.onclick = () => cfg.prev && (location.hash = `#/doc/${cfg.prev.id}`);
    next.onclick = () => cfg.next && (location.hash = `#/doc/${cfg.next.id}`);
    $('#pg-toc').onclick = () => (location.hash = '#/');
  }

  /* ---------- thư viện ---------- */
  async function renderLibrary() {
    setTab('library'); setPager(null);
    const chs = await load('chapters.json');
    const groups = [];
    for (const c of chs) { let g = groups.find(x => x.name === c.group); if (!g) groups.push(g = { name: c.group, items: [] }); g.items.push(c); }
    setView(
      h('div', { class: 'tv-hero' },
        h('div', { class: 'eyebrow' }, 'Nam phái · ghi rõ các chỗ tranh luận'),
        h('h1', { class: 'page-title' }, 'Tử Vi Đẩu Số', h('span', { class: 'zh' }, '紫微斗數')),
        h('p', { class: 'lede' }, 'Cách lập lá số, ý nghĩa các sao, cách cục và vận hạn, kèm một công cụ lập lá số chạy ngay trên trình duyệt. Ở những chỗ các sách nói khác nhau, trang ghi rõ thay vì chọn ngầm một bên.'),
        h('a', { class: 'tv-cta', href: '#/laso' }, 'Lập lá số →')),
      ...groups.map(g => h('section', { class: 'tv-group' },
        h('h2', { class: 'section-title' }, g.name),
        h('div', { class: 'tv-cards' }, ...g.items.map(c => h('a', { class: 'tv-card', href: `#/doc/${c.id}` },
          h('div', { class: 'tv-card-t' }, c.title), h('div', { class: 'tv-card-d' }, c.desc))))))
    );
  }

  /* ---------- đọc mục ---------- */
  function renderBlock(b) {
    switch (b.t) {
      case 'h': return h('h2', { html: b.x });
      case 'p': return h('p', { html: b.x });
      case 'ul': return h('ul', null, ...b.x.map(x => h('li', { html: x })));
      case 'note': return h('div', { class: 'callout' }, h('span', { class: 'callout-k' }, 'Ghi chú'), h('div', { html: b.x }));
      case 'debate': return h('div', { class: 'callout debate' }, h('span', { class: 'callout-k' }, 'Tranh luận'), h('div', { html: b.x }));
      case 'table': {
        const compact = b.head.length > 8;
        return h('div', { class: 'tbl-wrap' }, h('table', { class: compact ? 'compact' : null },
          b.cap ? h('caption', null, b.cap) : null,
          h('thead', null, h('tr', null, ...b.head.map(x => h('th', { html: x })))),
          h('tbody', null, ...b.rows.map(r => h('tr', null, ...r.map(x => h('td', { html: String(x) })))))));
      }
    }
    return null;
  }
  async function renderDoc(id) {
    setTab('library');
    const chs = await load('chapters.json');
    const i = chs.findIndex(c => c.id === id);
    if (i < 0) return renderLibrary();
    const c = await load(`ch/${id}.json`);
    setView(
      h('div', { class: 'crumbs' }, h('a', { href: '#/' }, 'Kiến thức'), ' · ', c.group),
      h('h1', { class: 'page-title' }, c.title),
      h('p', { class: 'lede' }, c.desc),
      h('article', { class: 'doc' }, ...c.blocks.map(renderBlock)));
    setPager({ prev: chs[i - 1], next: chs[i + 1], pos: `${i + 1} / ${chs.length}` });
  }

  /* ---------- lập lá số ---------- */
  const GRID = [[5, 6, 7, 8], [4, null, null, 9], [3, null, null, 10], [2, 1, 0, 11]];
  const LUC_CAT = new Set(['Tả Phù', 'Hữu Bật', 'Văn Xương', 'Văn Khúc', 'Thiên Khôi', 'Thiên Việt', 'Lộc Tồn', 'Thiên Mã']);
  const LUC_SAT = new Set(['Kình Dương', 'Đà La', 'Hỏa Tinh', 'Linh Tinh', 'Địa Không', 'Địa Kiếp']);
  const TS = new Set(['Trường Sinh', 'Mộc Dục', 'Quan Đới', 'Lâm Quan', 'Đế Vượng', 'Suy', 'Bệnh', 'Tử', 'Mộ', 'Tuyệt', 'Thai', 'Dưỡng']);

  function parseQuery() {
    const q = location.hash.split('?')[1] || '';
    return Object.fromEntries(q.split('&').filter(Boolean).map(kv => kv.split('=').map(decodeURIComponent)));
  }

  /* Ô nơi sinh: gõ tên có dấu hay không dấu, chọn trong gợi ý. o.chon là nơi đang chọn, null khi chữ gõ vào không có trong danh sách. */
  function oNoiSinh(ds, dau, khiDoi) {
    const N = window.NoiSinh, inp = h('input', { type: 'text', role: 'combobox', 'aria-expanded': 'false', 'aria-autocomplete': 'list', 'aria-controls': 'noi-ds', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', placeholder: 'Gõ tỉnh hoặc thành phố' });
    const hop = h('div', { class: 'noi-ds', id: 'noi-ds', role: 'listbox', 'aria-label': 'Gợi ý nơi sinh' }), o = { chon: dau, el: h('div', { class: 'noi' }, h('label', null, 'Nơi sinh', inp), hop), chu: () => inp.value.trim() };
    let hien = [], tro = -1;
    const dong = () => { hop.hidden = true; tro = -1; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
    const lay = p => { const doi = p !== o.chon; o.chon = p; inp.value = N.nhan(p); dong(); if (doi && khiDoi) khiDoi(); };
    const toDam = () => { [...hop.children].forEach((x, i) => x.setAttribute('aria-selected', i === tro)); if (tro >= 0) inp.setAttribute('aria-activedescendant', `noi-${tro}`); };
    const ve = () => {
      hien = N.tim(ds, inp.value); tro = -1;
      hop.replaceChildren(...(hien.length ? hien.map((p, i) => h('div', { class: 'noi-d', id: `noi-${i}`, role: 'option', onclick: () => { lay(p); inp.blur(); } }, p.ten, h('small', null, [p.phu, p.mien ? '' : p.nuoc].filter(Boolean).join(' · '))))
        : [h('div', { class: 'noi-d noi-0' }, 'Không thấy tên này. Hãy gõ thành phố lớn gần đó nhất.')]));
      hop.hidden = false; inp.setAttribute('aria-expanded', 'true');
    };
    o.chot = () => { const t = o.chu(); if (o.chon && t === N.nhan(o.chon)) return dong(); if (!t && o.chon) return lay(o.chon); const p = N.tim(ds, t, 1)[0]; if (p && t) lay(p); else { o.chon = null; dong(); } };
    hop.addEventListener('mousedown', e => e.preventDefault());      // giữ con trỏ trong ô để chạm là chọn
    // chạm vào là ô trống sẵn để gõ, tên đang chọn hiện mờ; bỏ đi không gõ gì thì tên cũ trở lại
    inp.onfocus = () => { if (o.chon) { inp.placeholder = N.nhan(o.chon); inp.value = ''; } ve(); };
    inp.onclick = () => { if (hop.hidden) inp.onfocus(); };
    inp.oninput = () => ve();
    inp.onblur = () => o.chot();
    inp.onkeydown = e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hop.hidden) ve(); if (hien.length) { tro = (tro + (e.key === 'ArrowDown' ? 1 : tro < 0 ? 0 : -1) + hien.length) % hien.length; toDam(); } }
      else if (e.key === 'Enter' && !hop.hidden && (tro >= 0 || !o.chon || o.chu() !== N.nhan(o.chon))) { e.preventDefault(); if (hien.length && (tro >= 0 || o.chu())) lay(hien[Math.max(tro, 0)]); else o.chot(); inp.select(); }
      else if (e.key === 'Escape' && o.chon) lay(o.chon);
    };
    if (dau) inp.value = N.nhan(dau); dong();
    return o;
  }

  async function renderLaso() {
    setTab('laso'); setPager(null);
    const N = window.NoiSinh, [starsDb, noi] = await Promise.all([load('stars.json'), load('noisinh.json').then(N.nap)]);
    const q = parseQuery();
    const f = {};
    const field = (label, el, cls) => h('label', { class: cls }, label, el);
    f.mode = h('select', null, h('option', { value: 'dl' }, 'Dương lịch'), h('option', { value: 'al' }, 'Âm lịch'));
    f.date = h('input', { type: 'date', value: q.d || '', min: '1900-01-01', max: '2100-12-31' });
    f.ad = h('input', { type: 'number', min: 1, max: 30, placeholder: 'Ngày' });
    f.am = h('input', { type: 'number', min: 1, max: 12, placeholder: 'Tháng' });
    f.ay = h('input', { type: 'number', min: 1900, max: 2100, placeholder: 'Năm' });
    f.leap = h('input', { type: 'checkbox' });
    f.time = h('input', { type: 'time', value: q.t || '' });
    f.hb = h('select', null, h('option', { value: '' }, 'Tính từ giờ đồng hồ'), ...T.BR.map((b, i) => h('option', { value: i }, `Giờ ${b}`)));
    f.g = h('select', null, h('option', { value: 'nam' }, 'Nam'), h('option', { value: 'nu' }, 'Nữ'));
    if (q.g) f.g.value = q.g; if (q.hb) f.hb.value = q.hb;
    let lich = q.l ? +q.l : null, giuBay = q.k === '1';      // lich: 7 hoặc 8 khi tự chọn âm lịch miền Bắc, miền Nam; giuBay: nơi ấy dùng giờ Hà Nội dù giờ chính thức là UTC+8
    const xoaChon = () => { lich = null; giuBay = false; };
    // liên kết cũ: p là mã cũ, hoặc chỉ có múi giờ và kinh độ nhập tay
    const noiCu = (q.p && N.theoMa(noi, q.p)) || (q.tz && q.lon ? N.tuNhap(+q.tz + (q.dst === '1' ? 1 : 0), +q.lon) : noi[0]);
    f.noi = oNoiSinh(noi, noiCu, xoaChon);
    const solarBox = field('Ngày sinh (dương lịch)', f.date);
    const lunarBox = h('label', { class: 'full' }, 'Ngày sinh (âm lịch)', h('div', { class: 'row' }, f.ad, f.am, f.ay, h('label', null, f.leap, 'tháng nhuận')));
    lunarBox.style.display = 'none';
    const timeBox = field('Giờ sinh (đồng hồ)', f.time);
    const err = h('div', { class: 'tv-err', role: 'alert' });
    const out = h('div');
    f.date.onchange = f.ay.onchange = xoaChon;
    f.mode.onchange = () => { const al = f.mode.value === 'al'; lunarBox.style.display = al ? '' : 'none'; solarBox.style.display = al ? 'none' : ''; };
    const form = h('form', { class: 'tv-form', onsubmit: e => { e.preventDefault(); go(true); } },
      field('Lịch', f.mode), solarBox, lunarBox, timeBox, field('Hoặc chọn thẳng giờ chi', f.hb), field('Giới tính', f.g),
      f.noi.el,
      h('div', { class: 'tv-hint full' }, 'Nơi sinh: chọn tỉnh hoặc thành phố gần nhất là đủ, cách 100 km cũng chỉ lệch chừng 4–5 phút. Múi giờ, giờ mùa hè của đúng ngày ấy trang tự tra (xem mục ', h('a', { href: '#/doc/am-lich-gio' }, 'Âm lịch và giờ sinh'), ').'),
      h('div', { class: 'row full' }, h('button', { class: 'tv-btn', type: 'submit' }, 'Lập lá số')),
      h('div', { class: 'tv-hint full' }, 'Mọi tính toán chạy trên trình duyệt của bạn; không có dữ liệu nào được gửi đi.'),
      err);
    setView(
      h('div', { class: 'eyebrow' }, 'Công cụ'),
      h('h1', { class: 'page-title' }, 'Lập lá số'),
      h('p', { class: 'lede' }, 'An sao theo đúng các quy ước ghi trong mục ', h('a', { href: '#/doc/quy-uoc' }, 'Quy ước của trang'), '. Bấm vào một cung để xem tam phương tứ chính và ý nghĩa các sao.'),
      form, out);
    view().classList.add('wide');

    const hai = n => String(n).padStart(2, '0'), gio = t => `${hai(Math.floor(t / 60) % 24)}:${hai(Math.floor(t % 60))}`;
    /* Dời giờ đồng hồ đi vài phút, có thể sang ngày khác. */
    const doi = (y, m, d, t, them) => { const x = new Date(Date.UTC(2000, 0, 1)); x.setUTCFullYear(y, m - 1, d); x.setUTCMinutes(t + them); const o = { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate(), hh: x.getUTCHours(), mi: x.getUTCMinutes() }; return Object.assign(o, { ngay: `${o.y}-${hai(o.m)}-${hai(o.d)}`, gio: `${hai(o.hh)}:${hai(o.mi)}` }); };
    const nut = (chu, lam) => h('button', { type: 'button', class: 'chip', onclick: () => { lam(); go(false); } }, chu);

    function go(scroll) {
      err.textContent = ''; f.noi.chot();
      const male = f.g.value === 'nam', al = f.mode.value === 'al', hb = f.hb.value === '' ? null : +f.hb.value, p = f.noi.chon, dau = [];
      let c, d, m, y;
      try {
        if (!p) throw new Error(`Không thấy “${f.noi.chu()}” trong danh sách nơi sinh. Hãy gõ tỉnh hoặc thành phố lớn gần đó nhất.`);
        if (al) {
          const s = T.lunar2solar(+f.ad.value, +f.am.value, +f.ay.value, f.leap.checked, lich || N.lich(p, +f.ay.value) || undefined);
          if (!s) throw new Error('Ngày âm lịch không hợp lệ (năm đó có thể không có tháng nhuận này).');
          [d, m, y] = s;
        } else {
          if (!f.date.value) throw new Error('Chưa nhập ngày sinh.');
          [y, m, d] = f.date.value.split('-').map(Number);
        }
        const calTz = lich || N.lich(p, y);
        if (hb != null) c = T.fromSolar({ d, m, y, hourBranch: hb, male, calTz });
        else {
          if (!f.time.value) throw new Error('Chưa nhập giờ sinh, hoặc hãy chọn thẳng giờ chi.');
          const [hh, mi] = f.time.value.split(':').map(Number), t = hh * 60 + mi, hai8 = N.haiGio(p, y, m, d, hh, mi), lech = hai8 && giuBay ? 420 : N.lech(p, y, m, d, hh, mi);
          const lap = (tz, x = { d, m, y, hh, mi }) => T.fromSolar({ d: x.d, m: x.m, y: x.y, hh: x.hh, mi: x.mi, tz: tz / 60, lon: p.kinh, male, calTz }); c = lap(lech);
          // giờ đồng hồ ra giờ mặt trời, và ranh giới giờ chi gần nhất
          dau.push([`${N.nhan(p)}, ngày ${d}/${m}/${y}: đồng hồ chạy theo ${N.chuMui(lech)}${N.muaHe(p, y, m, d, hh, mi) ? ' (giờ mùa hè)' : ''}. ${f.time.value} trên đồng hồ là ${gio(c.solarMinutes)} giờ mặt trời, thuộc `, h('b', null, `giờ ${T.BR[c.h]}`), '.']);
          const k = (c.solarMinutes + 60) % 120, sau = Math.ceil(120 - k), truoc = Math.floor(k); let gan = sau <= 10 ? sau : truoc < 10 ? -truoc - 1 : 0;
          if (gan) { let x = doi(y, m, d, t, gan); while (lap(lech, x).h === c.h) x = doi(y, m, d, t, gan += Math.sign(gan)); const ben = T.BR[(c.h + (gan > 0 ? 1 : 11)) % 12]; dau.push([gan > 0 ? `Sát ranh giới: từ ${x.gio} theo đồng hồ đã là giờ ${ben}. ` : `Sát ranh giới: tới ${x.gio} theo đồng hồ vẫn là giờ ${ben}. `, 'Giấy tờ thường làm tròn giờ, nên xem cả hai lá. ', nut(`Xem lá giờ ${ben}`, () => { f.mode.value = 'dl'; f.mode.onchange(); f.date.value = x.ngay; f.time.value = x.gio; })]); }
          if (hai8 && (giuBay || lap(420).h !== c.h)) dau.push([giuBay ? 'Đang tính theo UTC+7; giờ chính thức ở đây khi ấy là UTC+8. ' : y < 1956 ? `Vùng kháng chiến khi ấy giữ giờ UTC+7: sinh ở đó thì là giờ ${T.BR[lap(420).h]}. ` : `Nếu sinh ở vùng dùng giờ Hà Nội (UTC+7) thì là giờ ${T.BR[lap(420).h]}. `, nut(giuBay ? 'Tính theo UTC+8' : 'Tính theo UTC+7', () => { giuBay = !giuBay; })]);
        }
        c.inputSolar = [d, m, y];
      } catch (e) { err.textContent = e.message; out.replaceChildren(); return; }
      const cu = p.id === 'other' ? { tz: p.mui, lon: p.kinh } : {};
      history.replaceState(null, '', `#/laso?${new URLSearchParams({ d: `${y}-${hai(m)}-${hai(d)}`, t: f.time.value, g: f.g.value, p: p.id, ...cu, ...(hb != null ? { hb } : {}), ...(lich ? { l: lich } : {}), ...(giuBay ? { k: 1 } : {}) })}`);
      const lz = h('div'), ghi = [], l7 = T.solar2lunar(d, m, y, 7), l8 = T.solar2lunar(d, m, y, 8), le = l7.day !== l8.day || l7.month !== l8.month, nam8 = (lich || N.lich(p, y)) === 8;
      if (le && y < 1968) ghi.push(['Trước năm 1968 âm lịch ở Việt Nam đi theo UTC+8, nên ngày âm ở đây có thể lệch một ngày so với các trang chỉ dùng UTC+7.']);
      if (le && y >= 1968 && y <= 1975) ghi.push([nam8 ? 'Đang dùng âm lịch miền Nam (1968–1975), quanh ngày này lệch một ngày so với miền Bắc. ' : 'Quanh ngày này âm lịch miền Nam (1968–1975) lệch một ngày so với miền Bắc. ', nut(nam8 ? 'Dùng lịch miền Bắc' : 'Dùng lịch miền Nam', () => { lich = nam8 ? 7 : 8; })]);
      if (c.lunar.leap) ghi.push([`Sinh tháng ${c.lunar.month} nhuận: an sao theo tháng ${c.m}, như Toàn Thư 2-0:3.`]);
      if (c.ys === 6) ghi.push(['Tuổi Canh: Khôi ở Sửu, Việt ở Mùi theo Toàn Thư 2-0:28. Nhiều phần mềm Việt đặt ở Ngọ, Dần.']);
      const dong = (L, cls) => L.map(x => h('p', { class: cls }, ...x));
      out.replaceChildren(h('div', { class: 'tv-dau' }, ...dong(dau)), renderChart(c, starsDb), ...dong(ghi, 'tv-hint'), lz);
      TC.luan(c).then(x => lz.replaceChildren(x), e => console.error(e));
      if (scroll) out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (q.d) go(false);
  }

  function renderChart(c, db) {
    const BR = T.BR, ST = T.ST;
    const yearName = `${ST[c.ys]} ${BR[c.yb]}`;
    const lunar = c.lunar;
    const hoa = c.hoa;
    const vanOf = {}; c.van.forEach((v, i) => { vanOf[v.palace] = v; });
    const nowYear = new Date().getFullYear();
    const tuoi = nowYear - lunar.year + 1;
    const curVan = c.van.find(v => tuoi >= v.from && tuoi <= v.to);
    const ttNow = ((nowYear - 4) % 12 + 12) % 12;
    let selected = c.menh;

    const cells = {};
    const chart = h('div', { class: 'chart' });
    function starSpan(s, br) {
      const isMain = T.CHINH.includes(s);
      const hz = hoa[s] ? h('span', { class: `hoa hoa-${hoa[s]}` }, hoa[s]) : null;
      if (isMain) {
        const b = T.BRIGHT[s][br];
        return h('span', { class: 'st-main' + (b === 'H' ? ' dim' : ''), title: (db.stars[s] || {}).x || '' }, s, ' ', h('span', { class: 'st-br' }, `(${T.BNAME[b]})`), hz);
      }
      const cls = LUC_CAT.has(s) ? 'st-good st-luc' : LUC_SAT.has(s) ? 'st-sat' : (db.bad.includes(s) ? 'st-bad' : 'st-good');
      return h('span', { class: cls, title: (db.stars[s] || {}).x || '' }, s, hz);
    }
    for (let br = 0; br < 12; br++) {
      const all = c.stars[br];
      const main = all.filter(s => T.CHINH.includes(s));
      const minor = all.filter(s => !T.CHINH.includes(s));
      const good = minor.filter(s => !(db.bad.includes(s) || LUC_SAT.has(s)));
      const bad = minor.filter(s => db.bad.includes(s) || LUC_SAT.has(s));
      const v = vanOf[br];
      const cell = h('div', { class: 'cell', 'data-br': br, onclick: () => select(br) },
        h('div', { class: 'cell-h' },
          h('span', { class: 'cell-cc' }, `${ST[c.stemOf[br]]} ${BR[br]}`),
          h('span', { class: 'cell-van', title: 'Đại vận (tuổi mụ)' }, v ? `${v.from}` : '')),
        h('div', null, h('span', { class: 'cell-name' }, c.cung[br]), c.than === br ? h('span', { class: 'cell-than' }, 'THÂN') : null),
        h('div', { class: 'cell-main' }, main.length ? main.map(s => starSpan(s, br)) : h('span', { class: 'st-main dim' }, 'Vô chính diệu')),
        h('div', { class: 'cell-minor' },
          h('div', null, ...good.map(s => h('div', null, starSpan(s, br)))),
          h('div', null, ...bad.map(s => h('div', null, starSpan(s, br))))),
        h('div', { class: 'cell-f' },
          h('span', null, c.trangsinh[br]),
          h('span', null, c.tuan.includes(br) ? h('span', { class: 'tt-badge' }, 'Tuần') : null, c.triet.includes(br) ? h('span', { class: 'tt-badge triet' }, 'Triệt') : null)));
      cells[br] = cell;
    }
    const dp = c.dayPillar;
    const solarStr = c.inputSolar ? c.inputSolar.join('/') : '';
    const center = h('div', { class: 'center' },
      h('div', { class: 'c-title' }, 'Lá số tử vi'),
      h('div', { class: 'c-row' }, `${c.male ? 'Nam' : 'Nữ'} · dương lịch ${solarStr}`),
      h('div', { class: 'c-row' }, `Âm lịch: ${lunar.day}/${lunar.month}${lunar.leap ? ' (nhuận)' : ''} năm ${yearName}, giờ ${BR[c.h]}`),
      c.solarMinutes != null ? h('div', { class: 'c-sub' }, `Giờ mặt trời ≈ ${String(Math.floor(c.solarMinutes / 60)).padStart(2, '0')}:${String(Math.floor(c.solarMinutes % 60)).padStart(2, '0')}${c.tyNextDay ? ' (giờ Tý đầu, đã tính sang ngày sau)' : ''}`) : null,
      h('div', { class: 'c-sub' }, `Ngày ${ST[dp[0]]} ${BR[dp[1]]}`),
      h('div', { class: 'c-row' }, `${(c.ys % 2 === 0) ? 'Dương' : 'Âm'} ${c.male ? 'nam' : 'nữ'} · ${c.forward ? 'đi thuận' : 'đi nghịch'}`),
      h('div', { class: 'c-row' }, `Bản mệnh: ${c.banMenh} · ${c.cucName}`),
      h('div', { class: 'c-row' }, `Mệnh ở ${BR[c.menh]} · Thân cư ${c.cung[c.than]}`),
      h('div', { class: 'c-sub' }, `Mệnh chủ ${c.menhChu} · Thân chủ ${c.thanChu}`),
      h('div', { class: 'c-sub' }, `Tuần ${c.tuan.map(x => BR[x]).join('–')} · Triệt ${c.triet.map(x => BR[x]).join('–')}`),
      h('div', { class: 'c-sub' }, 'Tứ hóa: ' + T.TUHOA[c.ys].map((s, i) => `${s} ${T.HOA_KIND[i]}`).join(', ')));
    GRID.forEach((row, r) => row.forEach((br, col) => {
      if (br == null) { if (r === 1 && col === 1) chart.append(center); return; }
      cells[br].style.gridRow = r + 1; cells[br].style.gridColumn = col + 1; chart.append(cells[br]);
    }));
    center.style.gridRow = '2 / 4'; center.style.gridColumn = '2 / 4';

    const detail = h('div', { class: 'detail' });
    function select(br) {
      selected = br;
      for (let i = 0; i < 12; i++) cells[i].classList.remove('sel', 'tp', 'xc');
      cells[br].classList.add('sel');
      cells[(br + 4) % 12].classList.add('tp'); cells[(br + 8) % 12].classList.add('tp'); cells[(br + 6) % 12].classList.add('xc');
      const list = (p) => c.stars[p];
      const desc = s => (db.stars[s] || {}).x;
      const main = list(br).filter(s => T.CHINH.includes(s));
      const borrow = main.length ? null : list((br + 6) % 12).filter(s => T.CHINH.includes(s));
      detail.replaceChildren(...[
        h('h3', null, `${c.cung[br]} · ${ST[c.stemOf[br]]} ${BR[br]}`),
        h('p', { class: 'tv-hint' }, `Tam hợp: ${c.cung[(br + 4) % 12]} (${BR[(br + 4) % 12]}), ${c.cung[(br + 8) % 12]} (${BR[(br + 8) % 12]}) · Xung chiếu: ${c.cung[(br + 6) % 12]} (${BR[(br + 6) % 12]})` +
          (vanOf[br] ? ` · Đại vận ${vanOf[br].from}–${vanOf[br].to} tuổi, can ${ST[vanOf[br].stem]}` : '')),
        borrow ? h('p', null, `Vô chính diệu, mượn ${borrow.join(', ') || '(cung đối diện cũng trống)'} từ cung ${c.cung[(br + 6) % 12]}.`) : null,
        h('dl', null, ...list(br).flatMap(s => [h('dt', null, s + (hoa[s] ? ` (Hóa ${hoa[s]})` : '') + (T.CHINH.includes(s) ? ` · ${T.BNAME[T.BRIGHT[s][br]]}` : '')), h('dd', null, desc(s) || '')])),
        h('p', { class: 'tv-hint' }, 'Ý nghĩa ghi ở đây là ý nghĩa chung của từng sao; khi luận phải xét cả độ sáng, các cung chiếu về và sao đi cùng (xem mục ', h('a', { href: '#/doc/hoi-chieu' }, 'Tam hợp, xung chiếu'), ').')].filter(Boolean));
    }

    const vanRows = c.van.slice(0, 9).map((v, i) => h('tr', { class: curVan === v ? 'now' : null },
      h('td', null, `${i + 1}`), h('td', null, `${v.from}–${v.to}`),
      h('td', null, `${lunar.year + v.from - 1}–${lunar.year + v.to - 1}`),
      h('td', null, `${BR[v.palace]} (${c.cung[v.palace]})`), h('td', null, ST[v.stem]),
      h('td', null, T.TUHOA[v.stem][0]), h('td', null, T.TUHOA[v.stem][3])));
    const wrap = h('div', null,
      h('div', { class: 'chart-wrap' }, chart),
      h('div', { class: 'legend' },
        h('span', null, h('b', null, 'Số góc trên phải'), ': tuổi mụ bắt đầu đại vận'),
        h('span', null, h('span', { class: 'hoa hoa-Lộc' }, 'Lộc'), h('span', { class: 'hoa hoa-Quyền' }, 'Quyền'), h('span', { class: 'hoa hoa-Khoa' }, 'Khoa'), h('span', { class: 'hoa hoa-Kỵ' }, 'Kỵ'), ' tứ hóa năm sinh'),
        h('span', null, 'Cột trái: sao tốt · cột phải: sao xấu'),
        h('span', null, 'Ô xanh: tam hợp · ô vàng: xung chiếu của cung đang chọn')),
      detail,
      h('h2', { class: 'section-title' }, 'Đại vận'),
      h('div', { class: 'tbl-wrap' }, h('table', { class: 'tv-table' },
        h('thead', null, h('tr', null, ...['#', 'Tuổi mụ', 'Năm (âm lịch)', 'Cung', 'Can', 'Hóa Lộc vận', 'Hóa Kỵ vận'].map(x => h('th', null, x)))),
        h('tbody', null, ...vanRows))),
      h('p', { class: 'tv-hint' }, `Năm ${nowYear} (${ST[((nowYear - 4) % 10 + 10) % 10]} ${BR[ttNow]}): ${tuoi > 0 ? `${tuoi} tuổi mụ, ` : ''}lưu Thái Tuế ở cung ${BR[ttNow]} (${c.cung[ttNow]}). Năm âm lịch tính từ Tết.`));
    select(c.menh);
    return wrap;
  }

  /* ---------- quiz ---------- */
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  async function renderQuiz() {
    setTab('quiz'); setPager(null);
    const all = await load('quiz.json');
    const deck = shuffle(all).slice(0, 15);
    let i = 0, score = 0;
    const box = h('div');
    function show() {
      if (i >= deck.length) {
        box.replaceChildren(h('div', { class: 'q-card' },
          h('div', { class: 'q-ask' }, `Đúng ${score} / ${deck.length}`),
          h('p', null, 'Mỗi lượt lấy ngẫu nhiên 15 câu trong ', String(all.length), ' câu.'),
          h('div', { class: 'q-nav' }, h('button', { class: 'tv-btn', onclick: renderQuiz }, 'Làm lượt mới'))));
        return;
      }
      const q = deck[i];
      const order = shuffle(q.opts.map((o, k) => k));
      const why = h('div', { class: 'q-why' });
      const nextBtn = h('button', { class: 'tv-btn', disabled: true, onclick: () => { i++; show(); } }, i === deck.length - 1 ? 'Xem kết quả' : 'Câu tiếp');
      const btns = order.map(k => h('button', { class: 'q-opt', onclick: () => pick(k) }, q.opts[k]));
      function pick(k) {
        btns.forEach((b, j) => { b.disabled = true; if (order[j] === q.a) b.classList.add('right'); else if (order[j] === k) b.classList.add('wrong'); });
        if (k === q.a) score++;
        why.replaceChildren(h('b', null, k === q.a ? 'Đúng. ' : 'Chưa đúng. '), q.why, ' ', h('a', { href: `#/doc/${q.ch}` }, 'Đọc mục liên quan'));
        nextBtn.disabled = false;
      }
      box.replaceChildren(h('div', { class: 'q-card' },
        h('div', { class: 'q-meta' }, h('span', null, `Câu ${i + 1} / ${deck.length}`), h('span', null, `Đúng ${score}`)),
        h('div', { class: 'q-ask' }, q.q),
        h('div', { class: 'q-opts' }, ...btns), why,
        h('div', { class: 'q-nav' }, h('span'), nextBtn)));
    }
    setView(h('div', { class: 'eyebrow' }, 'Ôn tập'), h('h1', { class: 'page-title' }, 'Quiz'),
      h('p', { class: 'lede' }, 'Câu hỏi về cách an sao, tứ hóa, miếu hãm và cách cục, theo quy ước của trang.'), box);
    show();
  }

  /* ---------- tìm kiếm ---------- */
  const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const strip = s => s.replace(/<[^>]+>/g, '');
  async function renderSearch() {
    setTab('search'); setPager(null);
    const chs = await load('chapters.json');
    const docs = await Promise.all(chs.map(c => load(`ch/${c.id}.json`)));
    const entries = [];
    docs.forEach(d => d.blocks.forEach(b => {
      const texts = b.t === 'ul' ? b.x : b.t === 'table' ? b.rows.map(r => r.join(' · ')) : [b.x];
      texts.forEach(t => entries.push({ id: d.id, title: d.title, text: strip(String(t)) }));
    }));
    const input = h('input', { class: 'tv-search', type: 'search', placeholder: 'Tìm sao, cách cục, quy tắc… (gõ không dấu cũng được)', autofocus: true });
    const res = h('div', { class: 'results' });
    input.oninput = () => {
      const q = fold(input.value.trim());
      if (q.length < 2) { res.replaceChildren(); return; }
      const hits = entries.filter(e => fold(e.text).includes(q) || fold(e.title).includes(q)).slice(0, 60);
      res.replaceChildren(h('p', { class: 'muted' }, `${hits.length}${hits.length === 60 ? '+' : ''} kết quả`),
        ...hits.map(e => {
          const ft = fold(e.text), at = ft.indexOf(q), st = Math.max(0, at - 70);
          const snip = (st > 0 ? '…' : '') + e.text.slice(st, st + 220) + (e.text.length > st + 220 ? '…' : '');
          return h('a', { class: 'tv-card', href: `#/doc/${e.id}`, style: 'margin-top:.6rem' }, h('div', { class: 'tv-card-t', style: 'font-size:1.05rem' }, e.title), h('div', { class: 'tv-card-d' }, snip));
        }));
    };
    setView(h('div', { class: 'eyebrow' }, 'Tìm kiếm'), h('h1', { class: 'page-title' }, 'Tìm trong trang'), input, res);
    input.focus();
  }


  /* ---------- sách ---------- */
  async function renderBooks() {
    setTab('books'); setPager(null);
    const books = await load('books/books.json');
    setView(
      h('div', { class: 'eyebrow' }, 'Thư viện'),
      h('h1', { class: 'page-title' }, 'Sách cổ', h('span', { class: 'zh' }, '古籍')),
      h('p', { class: 'lede' }, 'Chữ Hán theo bản Wikisource, kèm phiên âm Hán Việt và bản dịch tiếng Việt.'),
      h('div', { class: 'callout' }, h('span', { class: 'callout-k' }, 'Lưu ý'),
        h('div', null, 'Bản dịch do AI làm từ chữ Hán. Riêng Tử Vi Đẩu Số Toàn Thư đã đối chiếu một phần (khoảng một phần ba số câu, cùng chín chương về các cung) với một bản dịch in của người Việt; các sách khác chưa đối chiếu. Phiên âm có thể còn sai ở chữ nhiều âm. Sách tiếng Việt còn bản quyền không được đưa lên đây.')),
      ...books.map(b => h('a', { class: 'tv-card', href: `#/sach/${b.id}`, style: 'margin-top:1rem' },
        h('div', { class: 'tv-card-t' }, b.title, ' ', h('span', { class: 'zh', style: 'font-family:var(--zh);color:var(--gold);font-size:.8em' }, b.zh)),
        h('div', { class: 'tv-card-d' }, b.desc),
        h('div', { class: 'tv-card-d', style: 'margin-top:.4rem' }, `${b.chapters.length} chương · đã dịch ${b.done}/${b.total} đoạn`))));
  }
  async function renderBook(id) {
    setTab('books'); setPager(null);
    const books = await load('books/books.json');
    const b = books.find(x => x.id === id); if (!b) return renderBooks();
    if (id === 'toan-thu') return renderToanThu(b, parseQuery().x || '');
    let lastQ = null;
    const list = [];
    b.chapters.forEach((c, i) => {
      if (c.quyen !== lastQ) { list.push(h('h2', { class: 'section-title' }, c.quyen)); lastQ = c.quyen; }
      const st = c.done >= c.n ? 'Đã dịch' : c.done ? `Dịch ${c.done}/${c.n}` : 'Chưa dịch';
      list.push(h('a', { class: 'tv-card', href: `#/read/${b.id}/${c.id}`, style: 'margin-top:.5rem;display:flex;justify-content:space-between;gap:1rem;align-items:baseline' },
        h('span', null, h('span', { class: 'tv-card-t', style: 'font-size:1.1rem' }, c.title), ' ', h('span', { style: 'font-family:var(--zh);color:var(--gold);font-size:.85rem' }, c.zh)),
        h('span', { class: 'tv-card-d', style: 'white-space:nowrap' }, st)));
    });
    setView(h('div', { class: 'crumbs' }, h('a', { href: '#/sach' }, 'Sách cổ')),
      h('h1', { class: 'page-title' }, b.title, h('span', { class: 'zh' }, b.zh)),
      h('p', { class: 'lede' }, b.desc), h('p', { class: 'tv-hint' }, 'Nguồn nguyên văn: ', h('a', { href: b.src, target: '_blank', rel: 'noopener' }, 'Wikisource'), ' (giấy phép CC BY-SA).'),
      ...list);
  }
  /* Một dòng sách: tiếng Việt là chính; bấm vào dòng để xem phiên âm, chữ Hán, nguồn. Câu phú ngắn thì phiên âm hiện sẵn. */
  const readPref = { hv: false, zh: false };
  try { Object.assign(readPref, JSON.parse(localStorage.getItem('tuvi-read2') || '{}')); } catch (e) {}
  const hoaDau = s => s.replace(/^\s*(\S)/, (m, c) => c.toUpperCase());
  function tach(v) {
    let p = v.split(/;\s+/);
    if (p.length < 3 || v.length < 130) p = v.length > 340 ? v.split(/(?<=[.?!])\s+(?=\S)/) : [v];
    return p.map(x => hoaDau(x.trim())).filter(Boolean);
  }
  const demHan = s => (s.match(/[\u4e00-\u9fff]/g) || []).length;
  function chiaHv(hv, n) { let k = 0; const re = /[^\s.,:;?!—()“”"'\d-]+/g; let m; while ((m = re.exec(hv))) if (++k === n) return [hv.slice(0, re.lastIndex), hv.slice(re.lastIndex).replace(/^[\s—.,:]+/, '')]; return [hv, '']; }
  function dong(l, ch, i, o = {}) {
    if (l.pre) return h('pre', { class: 'r-pre' }, l.pre);
    const zh = l.zh || l.h, [vi, chu] = (l.vi || 'Chưa dịch').split(' — Chú: ');
    const zp = zh.split(/\s{2,}/), coChu = chu && zp.length > 1, [hv, hvc] = coChu ? chiaHv(l.hv, demHan(zp[0])) : [l.hv, ''];
    const dau = /[诀訣]：?$/.test(zh) || l.h || /^[歌又].{0,2}[曰]?$/.test(zh.replace(/[：:]/g, '')) && zh.length < 5 || demHan(zh) <= 5 && !/[。，]/.test(zh);
    if (dau && o.bodau) return null;
    const cau = !dau && demHan(zp[0]) <= 34 && !o.xuoi;
    const p = tach(vi.replace(/^Đáp: /, '')), src = `#/read/toan-thu/toan-thu-${ch}?l=${i}`;
    const el = h('div', { class: 'l' + (dau ? ' l-dau' : cau ? ' l-cau' : ''), 'data-l': i },
      cau ? h('div', { class: 'l-hv' }, hv) : null,
      p.length > 1 ? h('ul', { class: 'l-vi' }, ...p.map(x => h('li', null, x.replace(/;$/, '')))) : h('div', { class: 'l-vi' }, p[0]),
      chu ? h('div', { class: 'l-chu' }, h('b', null, 'Chú'), hoaDau(chu)) : null,
      h('div', { class: 'l-them' },
        cau ? null : h('div', { class: 'l-hv' }, hv), hvc ? h('div', { class: 'l-hv' }, hvc) : null, h('div', { class: 'l-zh' }, zh),
        ...(l.sua || []).map(x => h('div', { class: 'l-sua' }, 'Đã sửa chữ: ', h('span', { class: 'zh' }, x[0]), ' → ', h('span', { class: 'zh' }, x[1]), '. ' + x[2])),
        o.src === false ? null : h('a', { class: 'l-src', href: src, onclick: e => e.stopPropagation() }, `chương ${ch}, dòng ${i}`)));
    if (l.sua) el.classList.add('l-dasua');
    if (!dau) el.addEventListener('click', e => { if (!e.target.closest('a') && !String(getSelection())) el.classList.toggle('mo'); });
    return el;
  }
  function docTools(box) {
    const paint = () => { box.classList.toggle('co-hv', readPref.hv); box.classList.toggle('co-zh', readPref.zh); try { localStorage.setItem('tuvi-read2', JSON.stringify(readPref)); } catch (e) {} };
    const tog = (k, t) => { const b = h('button', { type: 'button', class: 'chip' + (readPref[k] ? ' on' : ''), 'aria-pressed': String(readPref[k]), onclick: () => { readPref[k] = !readPref[k]; b.classList.toggle('on', readPref[k]); b.setAttribute('aria-pressed', String(readPref[k])); paint(); } }, t); return b; };
    paint();
    return h('div', { class: 'r-tools' }, tog('hv', 'Hiện phiên âm'), tog('zh', 'Hiện chữ Hán'), h('span', { class: 'tv-hint' }, 'hoặc bấm vào từng dòng'));
  }
  const chuong = c => load(`books/toan-thu/toan-thu-${c}.json`);
  const chude = () => load('books/toan-thu-chude.json');
  function lat(prev, next, pos, len) {   /* thanh lật trang: prev, next = {t, href} */
    const p = $('#pager'); p.hidden = false; document.body.classList.add('has-pager');
    $('#pg-prev').disabled = !prev; $('#pg-next').disabled = !next;
    $('#pg-prev-label').textContent = prev ? prev.t : 'Trước'; $('#pg-next-label').textContent = next ? next.t : 'Sau'; $('#pg-pos').textContent = pos;
    $('#pg-prev').onclick = () => prev && (location.hash = prev.href); $('#pg-next').onclick = () => next && (location.hash = next.href); $('#pg-toc').onclick = () => (location.hash = len);
  }

  async function renderRead(bid, cid) {
    setTab('books');
    const books = await load('books/books.json');
    const b = books.find(x => x.id === bid); if (!b) return renderBooks();
    const i = b.chapters.findIndex(c => c.id === cid); if (i < 0) return renderBook(bid);
    const ch = await load(`books/${bid}/${cid}.json`), c = cid.replace(/^toan-thu-/, '');
    const body = h('div', { class: 'reader' }, ...ch.lines.map((l, li) => dong(l, c, li, { src: false })).filter(Boolean));
    setView(h('div', { class: 'crumbs' }, h('a', { href: '#/sach' }, 'Sách'), ' · ', h('a', { href: `#/sach/${bid}` }, b.title), ' · ', ch.quyen),
      h('h1', { class: 'page-title' }, ch.title, h('span', { class: 'zh' }, ch.zh)), docTools(body), body);
    const at = parseQuery().l, hit = at != null && body.querySelector(`[data-l="${+at}"]`);
    if (hit) { hit.classList.add('hl', 'mo'); hit.scrollIntoView({ block: 'center' }); }
    const n = x => x && { t: x.title, href: `#/read/${bid}/${x.id}` };
    lat(n(b.chapters[i - 1]), n(b.chapters[i + 1]), `${i + 1} / ${b.chapters.length}`, `#/sach/${bid}`);
  }

  /* ---------- Toàn Thư xếp theo sao, theo cung, theo chủ đề ---------- */
  const CHI12 = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
  const SANG = { M: 'miếu', V: 'vượng', D: 'đắc', L: 'lợi', B: 'bình', H: 'hãm' };
  async function renderToanThu(b, kieu) {
    const C = await chude(), ten = Object.fromEntries(b.chapters.map(c => [c.id.replace(/^toan-thu-/, ''), c]));
    const nh = []; C.sao.forEach(s => { let g = nh.find(x => x[0] === s.nhom); if (!g) nh.push(g = [s.nhom, []]); g[1].push(s); });
    const muc = (t, d, ...k) => h('section', { class: 'tt-sec' }, h('h2', { class: 'section-title' }, t), d ? h('p', { class: 'muted' }, d) : null, ...k);
    const hang = c => h('a', { class: 'tt-row', href: `#/read/toan-thu/toan-thu-${c}` }, h('span', null, ten[c].title.replace(/ \((.*)\)$/, '')), h('span', { class: 'tt-n' }, `${ten[c].n} đoạn`));
    const theo = [
      muc('Theo sao', 'Mỗi trang gom mọi chỗ sách nói về một sao: bản chất, ở Mệnh, vào hạn, câu phú, ở từng cung.',
        ...nh.map(([t, v]) => h('div', { class: 'tt-nhom' }, h('div', { class: 'tt-k' }, t), h('div', { class: 'tt-grid' }, ...v.map(s => h('a', { class: 'tt-o', href: '#/sao/' + s.slug }, h('span', { class: 'zh' }, s.zh), s.ten)))))),
      muc('Theo cung', 'Từng sao đóng ở cung đó thì sao. Cung Mệnh xem ở trang của từng sao.', h('div', { class: 'tt-grid' }, ...C.cung.map(c => h('a', { class: 'tt-o', href: '#/cung/' + c.slug }, c.ten)))),
      ...C.de.map(d => muc(d.ten, d.d, h('div', { class: 'tt-list' }, ...d.ch.map(hang)))),
    ];
    const sua = muc('Chỗ đã sửa', null, h('a', { class: 'tt-row', href: '#/sua-chu' }, h('span', null, 'Các chữ Hán chép lầm đã sửa, kèm lý do'), h('span', { class: 'tt-n' }, `${C.sua.length} chỗ`)));
    const thu = []; let q = null;
    b.chapters.forEach(c => { if (c.quyen !== q) thu.push(h('h2', { class: 'section-title' }, q = c.quyen)); thu.push(hang(c.id.replace(/^toan-thu-/, ''))); });
    const chip = (k, t) => h('a', { class: 'chip' + (kieu === k ? ' on' : ''), href: '#/sach/toan-thu' + (k ? '?x=' + k : '') }, t);
    setView(h('div', { class: 'crumbs' }, h('a', { href: '#/sach' }, 'Sách')), h('h1', { class: 'page-title' }, b.title, h('span', { class: 'zh' }, b.zh)),
      h('p', { class: 'lede' }, 'Sách gốc của cách xem trên trang này. Nguyên bản viết rải rác, một sao nằm ở bốn năm chương; ở đây đã xếp lại theo sao, cung và chủ đề.'),
      h('div', { class: 'chips' }, chip('', 'Xếp lại'), chip('goc', 'Thứ tự gốc')), ...(kieu === 'goc' ? thu : [...theo, sua]),
      h('p', { class: 'tv-hint', style: 'margin-top:2rem' }, 'Chữ Hán: ', h('a', { href: b.src, target: '_blank', rel: 'noopener' }, 'Wikisource'), ' (CC BY-SA). Bản dịch do AI làm từ chữ Hán, mới đối chiếu một phần với bản dịch của Vũ Tài Lục.'));
  }
  async function renderSao(sl) {
    setTab('books');
    const C = await chude(), k = C.sao.findIndex(s => s.slug === sl); if (k < 0) return renderBook('toan-thu');
    const s = C.sao[k], T = [['goc', 'Bản chất'], ['menh', 'Ở Mệnh'], ['han', 'Vào hạn'], ['phu', 'Câu phú'], ['cung', 'Ở cung khác']].filter(([t]) => t === 'cung' ? s.cung.length : s.muc[t]);
    let on = parseQuery().m; if (!T.some(t => t[0] === on)) on = T[0][0];
    const body = h('div', { class: 'reader' });
    const lay = async (rs, o) => (await Promise.all((rs || []).map(async ([c, a, z]) => { const ch = await chuong(c); return ch.lines.slice(a, z + 1).map((l, i) => dong(l, c, a + i, o)); }))).flat().filter(Boolean);
    const khoi = (t, ds) => ds.length ? h('section', null, h('h2', { class: 'l-h2' }, t), ...ds) : null;
    let kids;
    if (on === 'menh') kids = [khoi('Chung', await lay(s.muc.menh, { xuoi: true })), khoi('Mệnh nam', await lay(s.muc.nam)), khoi('Mệnh nữ', await lay(s.muc.nu))];
    else if (on === 'cung') kids = await Promise.all(s.cung.map(async ([c, ds]) => { const u = C.cung.find(x => x.slug === c), ch = await chuong(u.ch); return h('section', null, h('h2', { class: 'l-h2' }, h('a', { href: '#/cung/' + c }, u.ten)), ...ds.map(i => dong(ch.lines[i], u.ch, i, { xuoi: true }))); }));
    else kids = await lay(s.muc[on], { bodau: on !== 'phu' });
    if (on === 'phu') kids = kids.filter(e => { const t = e.querySelector('.l-vi').textContent; return !(/miếu:/.test(t) || t.length < 26 && t === t.toUpperCase()); });
    body.append(...kids.filter(Boolean));
    setView(h('div', { class: 'crumbs' }, h('a', { href: '#/sach/toan-thu' }, 'Toàn Thư'), ' · ', s.nhom),
      h('h1', { class: 'page-title' }, s.ten, h('span', { class: 'zh' }, s.zh)),
      s.hanh ? h('p', { class: 'sao-info' }, ...[['Hành', s.hanh], ['Hóa khí', s.hoa], ['Chủ', s.chu]].filter(x => x[1]).map(x => h('span', null, h('b', null, x[0]), ' ' + x[1]))) : null,
      s.sang ? h('div', { class: 'sg', role: 'list', 'aria-label': 'Độ sáng ở 12 cung' }, ...[...s.sang].map((x, i) => h('div', { role: 'listitem', class: 'sg-' + (x === '-' ? 'x' : x.toUpperCase()) }, h('b', null, CHI12[i]), h('span', null, SANG[x.toUpperCase()] || '–')))) : null,
      s.sang && /[a-z]/.test(s.sang) ? h('p', { class: 'tv-hint' }, 'Chữ nghiêng: mục của sao này không nói, lấy từ bảng ở chương an sao.') : null,
      h('div', { class: 'chips dinh' }, ...T.map(([t, n]) => h('a', { class: 'chip' + (t === on ? ' on' : ''), href: `#/sao/${sl}?m=${t}` }, n))), docTools(body), body);
    document.querySelectorAll('.sg > div').forEach((e, i) => { if (/[a-z]/.test(s.sang[i])) e.classList.add('sg-i'); });
    const n = x => x && { t: x.ten, href: `#/sao/${x.slug}?m=${on}` }; lat(n(C.sao[k - 1]), n(C.sao[k + 1]), `${k + 1} / ${C.sao.length}`, '#/sach/toan-thu');
  }
  async function renderCung(sl) {
    setTab('books');
    const C = await chude(), k = C.cung.findIndex(s => s.slug === sl); if (k < 0) return renderBook('toan-thu');
    const u = C.cung[k], ch = await chuong(u.ch), G = [];
    u.m.forEach(([t, i]) => { const key = t.join(', '), g = G[G.length - 1]; g && g[0] === key ? g[2].push(i) : G.push([key, t, [i]]); });
    G.sort((a, b) => (b[0] === 'Chung') - (a[0] === 'Chung'));
    const id = i => 'g' + i, body = h('div', { class: 'reader' }, ...G.map(([key, t, ds], gi) => { const s = C.sao.find(x => x.ten === t[0]);
      return h('section', { id: id(gi) }, h('h2', { class: 'l-h2' }, s && t.length === 1 ? h('a', { href: '#/sao/' + s.slug }, key) : key === 'Chung' ? 'Cách xem chung' : key), ...ds.map(i => dong(ch.lines[i], u.ch, i, { xuoi: key !== 'Chung' }))); }));
    const sel = h('select', { 'aria-label': 'Tới sao', onchange: () => { const e = document.getElementById(sel.value); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, h('option', { value: '' }, 'Tới sao…'), ...G.map((g, i) => h('option', { value: id(i) }, g[0])));
    const tools = docTools(body); tools.prepend(sel);
    setView(h('div', { class: 'crumbs' }, h('a', { href: '#/sach/toan-thu' }, 'Toàn Thư'), ' · Theo cung'), h('h1', { class: 'page-title' }, 'Cung ' + u.ten), tools, body);
    const n = x => x && { t: x.ten, href: '#/cung/' + x.slug }; lat(n(C.cung[k - 1]), n(C.cung[k + 1]), `${k + 1} / ${C.cung.length}`, '#/sach/toan-thu');
  }
  async function renderSua() {
    setTab('books'); setPager(null);
    const C = await chude();
    setView(h('div', { class: 'crumbs' }, h('a', { href: '#/sach/toan-thu' }, 'Toàn Thư')), h('h1', { class: 'page-title' }, 'Chữ Hán đã sửa'),
      h('p', { class: 'lede' }, 'Bản số hóa có chỗ chép lầm sang chữ gần giống. Chỉ sửa khi một dòng khác trong sách, hoặc quy tắc an sao, cho thấy rõ chữ đúng.'),
      h('div', { class: 'reader' }, ...C.sua.map(([c, i, a, b, ly]) => h('a', { class: 'sua-row', href: `#/read/toan-thu/toan-thu-${c}?l=${i}` },
        h('span', { class: 'zh' }, a, ' → ', b), h('span', null, ly), h('span', { class: 'src' }, `${c}:${i}`)))));
  }

  const TC = window.TraCuu({ h, setView, setTab, setPager, load, fold, parseQuery });

  /* ---------- router ---------- */
  async function route() {
    const hash = location.hash.replace(/^#/, '') || '/';
    const [path] = hash.split('?');
    const parts = path.split('/').filter(Boolean);
    try {
      if (parts[0] === 'doc' && parts[1]) await renderDoc(parts[1]);
      else if (parts[0] === 'laso') await renderLaso();
      else if (parts[0] === 'tra-cuu') await TC.render(parts[1]);
      else if (parts[0] === 'quiz') await renderQuiz();
      else if (parts[0] === 'search') await renderSearch();
      else if (parts[0] === 'sach' && parts[1]) await renderBook(parts[1]);
      else if (parts[0] === 'sach') await renderBooks();
      else if (parts[0] === 'sao' && parts[1]) await renderSao(parts[1]);
      else if (parts[0] === 'cung' && parts[1]) await renderCung(parts[1]);
      else if (parts[0] === 'sua-chu') await renderSua();
      else if (parts[0] === 'read' && parts[2]) await renderRead(parts[1], parts[2]);
      else await renderLibrary();
    } catch (e) { setView(h('p', { class: 'loading' }, 'Không tải được nội dung. Thử tải lại trang.')); console.error(e); }
  }
  window.addEventListener('hashchange', route);
  route();
})();
