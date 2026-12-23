/* Tử Vi Đẩu Số — ứng dụng một trang. Dữ liệu ở data/, engine ở js/engine.js. */
(function () {
  'use strict';
  const T = window.TuVi;
  const $ = (s, el = document) => el.querySelector(s);
  const VER = '13';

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
  const PLACES = [
    { id: 'hn', name: 'Hà Nội', tz: 7, lon: 105.85 },
    { id: 'hue', name: 'Huế', tz: 7, lon: 107.58 },
    { id: 'dn', name: 'Đà Nẵng', tz: 7, lon: 108.22 },
    { id: 'hcm', name: 'TP. Hồ Chí Minh', tz: 7, lon: 106.70 },
    { id: 'paris', name: 'Paris', tz: 1, lon: 2.35 },
    { id: 'other', name: 'Nơi khác (tự nhập)', tz: null, lon: null },
  ];
  const GRID = [[5, 6, 7, 8], [4, null, null, 9], [3, null, null, 10], [2, 1, 0, 11]];
  const LUC_CAT = new Set(['Tả Phù', 'Hữu Bật', 'Văn Xương', 'Văn Khúc', 'Thiên Khôi', 'Thiên Việt', 'Lộc Tồn', 'Thiên Mã']);
  const LUC_SAT = new Set(['Kình Dương', 'Đà La', 'Hỏa Tinh', 'Linh Tinh', 'Địa Không', 'Địa Kiếp']);
  const TS = new Set(['Trường Sinh', 'Mộc Dục', 'Quan Đới', 'Lâm Quan', 'Đế Vượng', 'Suy', 'Bệnh', 'Tử', 'Mộ', 'Tuyệt', 'Thai', 'Dưỡng']);

  function parseQuery() {
    const q = location.hash.split('?')[1] || '';
    return Object.fromEntries(q.split('&').filter(Boolean).map(kv => kv.split('=').map(decodeURIComponent)));
  }

  async function renderLaso() {
    setTab('laso'); setPager(null);
    const starsDb = await load('stars.json');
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
    f.place = h('select', null, ...PLACES.map(p => h('option', { value: p.id }, p.name)));
    f.tz = h('input', { type: 'number', step: '0.5', value: q.tz || '7' });
    f.lon = h('input', { type: 'number', step: '0.01', value: q.lon || '105.85' });
    f.dst = h('input', { type: 'checkbox' });
    if (q.g) f.g.value = q.g; if (q.hb) f.hb.value = q.hb; if (q.dst === '1') f.dst.checked = true;
    if (q.p) f.place.value = q.p;
    const solarBox = field('Ngày sinh (dương lịch)', f.date);
    const lunarBox = h('label', { class: 'full' }, 'Ngày sinh (âm lịch)', h('div', { class: 'row' }, f.ad, f.am, f.ay, h('label', null, f.leap, 'tháng nhuận')));
    lunarBox.style.display = 'none';
    const timeBox = field('Giờ sinh (đồng hồ)', f.time);
    const tzBox = field('Múi giờ (UTC+)', f.tz), lonBox = field('Kinh độ (°Đông)', f.lon);
    const err = h('div', { class: 'tv-err' });
    const out = h('div');
    const syncPlace = () => {
      const p = PLACES.find(x => x.id === f.place.value);
      if (p && p.tz != null) { f.tz.value = p.tz; f.lon.value = p.lon; }
    };
    f.place.onchange = syncPlace;
    f.tz.oninput = f.lon.oninput = () => { f.place.value = 'other'; };
    f.mode.onchange = () => {
      const al = f.mode.value === 'al';
      lunarBox.style.display = al ? '' : 'none'; solarBox.style.display = al ? 'none' : '';
      if (al && f.hb.value === '') f.hb.value = '0';
    };
    const form = h('form', { class: 'tv-form', onsubmit: e => { e.preventDefault(); go(true); } },
      field('Lịch', f.mode), solarBox, lunarBox, timeBox, field('Hoặc chọn thẳng giờ chi', f.hb), field('Giới tính', f.g),
      field('Nơi sinh', f.place), tzBox, lonBox,
      h('div', { class: 'row full' }, h('label', null, f.dst, 'Lúc đó nơi sinh đang dùng giờ mùa hè'),
        h('button', { class: 'tv-btn', type: 'submit' }, 'Lập lá số')),
      h('div', { class: 'tv-hint full' }, 'Mọi tính toán chạy trên trình duyệt của bạn; không có dữ liệu nào được gửi đi. Giờ chi được tính theo giờ mặt trời tại nơi sinh (xem mục ', h('a', { href: '#/doc/am-lich-gio' }, 'Âm lịch và giờ sinh'), ').'),
      err);
    setView(
      h('div', { class: 'eyebrow' }, 'Công cụ'),
      h('h1', { class: 'page-title' }, 'Lập lá số'),
      h('p', { class: 'lede' }, 'An sao theo đúng các quy ước ghi trong mục ', h('a', { href: '#/doc/quy-uoc' }, 'Quy ước của trang'), '. Bấm vào một cung để xem tam phương tứ chính và ý nghĩa các sao.'),
      form, out);
    view().classList.add('wide');

    function go(scroll) {
      err.textContent = '';
      const male = f.g.value === 'nam';
      let c;
      try {
        const hb = f.hb.value === '' ? null : +f.hb.value;
        if (f.mode.value === 'al') {
          const s = T.lunar2solar(+f.ad.value, +f.am.value, +f.ay.value, f.leap.checked);
          if (!s) throw new Error('Ngày âm lịch không hợp lệ (năm đó có thể không có tháng nhuận này).');
          c = T.fromSolar({ d: s[0], m: s[1], y: s[2], hourBranch: hb == null ? 0 : hb, male });
          c.inputSolar = s;
        } else {
          if (!f.date.value) throw new Error('Chưa nhập ngày sinh.');
          const [y, m, d] = f.date.value.split('-').map(Number);
          if (hb == null) {
            if (!f.time.value) throw new Error('Chưa nhập giờ sinh, hoặc hãy chọn thẳng giờ chi.');
            const [hh, mi] = f.time.value.split(':').map(Number);
            c = T.fromSolar({ d, m, y, hh: hh - (f.dst.checked ? 1 : 0), mi, tz: +f.tz.value, lon: +f.lon.value, male });
          } else c = T.fromSolar({ d, m, y, hourBranch: hb, male });
          c.inputSolar = [d, m, y];
        }
      } catch (e) { err.textContent = e.message; out.replaceChildren(); return; }
      const qs = new URLSearchParams({ d: f.date.value, t: f.time.value, g: f.g.value, tz: f.tz.value, lon: f.lon.value, p: f.place.value, dst: f.dst.checked ? 1 : 0, ...(f.hb.value !== '' ? { hb: f.hb.value } : {}) });
      if (f.mode.value === 'dl') history.replaceState(null, '', `#/laso?${qs}`);
      const lz = h('div');
      out.replaceChildren(renderChart(c, starsDb), lz);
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
      c.solarMinutes != null ? h('div', { class: 'c-sub' }, `Giờ mặt trời ≈ ${String(Math.floor(c.solarMinutes / 60)).padStart(2, '0')}:${String(Math.round(c.solarMinutes % 60)).padStart(2, '0')}${c.tyNextDay ? ' (giờ Tý đầu, đã tính sang ngày sau)' : ''}`) : null,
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
      h('p', { class: 'lede' }, 'Nguyên văn chữ Hán theo bản Wikisource, kèm phiên âm Hán Việt tự động và bản dịch tiếng Việt do AI dịch. Bản dịch đang được làm dần; chương nào chưa dịch thì chỉ có nguyên văn và phiên âm.'),
      h('div', { class: 'callout' }, h('span', { class: 'callout-k' }, 'Lưu ý'),
        h('div', null, 'Phiên âm được tạo tự động nên có thể sai ở chữ đa âm. Bản dịch là bản dịch máy, chưa qua người hiệu đính; khi cần trích dẫn nên đối chiếu nguyên văn. Các sách tiếng Việt còn bản quyền không được đưa lên đây.')),
      ...books.map(b => h('a', { class: 'tv-card', href: `#/sach/${b.id}`, style: 'margin-top:1rem' },
        h('div', { class: 'tv-card-t' }, b.title, ' ', h('span', { class: 'zh', style: 'font-family:var(--zh);color:var(--gold);font-size:.8em' }, b.zh)),
        h('div', { class: 'tv-card-d' }, b.desc),
        h('div', { class: 'tv-card-d', style: 'margin-top:.4rem' }, `${b.chapters.length} chương · đã dịch ${b.done}/${b.total} đoạn`))));
  }
  async function renderBook(id) {
    setTab('books'); setPager(null);
    const books = await load('books/books.json');
    const b = books.find(x => x.id === id); if (!b) return renderBooks();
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
  const readPref = { hv: true, vi: true };
  try { Object.assign(readPref, JSON.parse(localStorage.getItem('tuvi-read') || '{}')); } catch (e) {}
  async function renderRead(bid, cid) {
    setTab('books');
    const books = await load('books/books.json');
    const b = books.find(x => x.id === bid); if (!b) return renderBooks();
    const i = b.chapters.findIndex(c => c.id === cid); if (i < 0) return renderBook(bid);
    const ch = await load(`books/${bid}/${cid}.json`);
    const body = h('div', { class: 'reader' });
    const paint = () => {
      body.classList.toggle('no-hv', !readPref.hv); body.classList.toggle('no-vi', !readPref.vi);
      try { localStorage.setItem('tuvi-read', JSON.stringify(readPref)); } catch (e) {}
    };
    const tog = (k, label) => { const cb = h('input', { type: 'checkbox' }); cb.checked = readPref[k]; cb.onchange = () => { readPref[k] = cb.checked; paint(); }; return h('label', null, cb, label); };
    const meta = b.chapters[i];
    ch.lines.forEach((l, li) => {
      if (l.pre) body.append(h('pre', { class: 'r-pre' }, l.pre));
      else if (l.h) body.append(h('div', { class: 'r-h', 'data-l': li }, h('div', { class: 'r-zh' }, l.h), h('div', { class: 'r-hv' }, l.hv), l.vi ? h('div', { class: 'r-vi' }, l.vi) : null));
      else body.append(h('div', { class: 'r-line', 'data-l': li }, h('div', { class: 'r-zh' }, l.zh), h('div', { class: 'r-hv' }, l.hv), h('div', { class: 'r-vi' + (l.vi ? '' : ' pending') }, l.vi || 'Chưa dịch')));
    });
    paint();
    setView(h('div', { class: 'crumbs' }, h('a', { href: '#/sach' }, 'Sách cổ'), ' · ', h('a', { href: `#/sach/${bid}` }, b.title), ' · ', ch.quyen),
      h('h1', { class: 'page-title' }, ch.title, h('span', { class: 'zh' }, ch.zh)),
      h('div', { class: 'r-tools' }, tog('hv', 'Phiên âm'), tog('vi', 'Bản dịch'),
        h('span', { class: 'tv-hint' }, meta.done >= meta.n ? 'Bản dịch AI' : meta.done ? `Đã dịch ${meta.done}/${meta.n} đoạn (AI)` : 'Chương này chưa dịch')),
      body);
    const at = parseQuery().l, hit = at != null && body.querySelector(`[data-l="${+at}"]`);
    if (hit) { hit.classList.add('hl'); hit.scrollIntoView({ block: 'center' }); }
    const prev = b.chapters[i - 1], next = b.chapters[i + 1];
    const p = $('#pager'); p.hidden = false; document.body.classList.add('has-pager');
    $('#pg-prev').disabled = !prev; $('#pg-next').disabled = !next;
    $('#pg-prev-label').textContent = prev ? prev.title : 'Trước'; $('#pg-next-label').textContent = next ? next.title : 'Sau';
    $('#pg-pos').textContent = `${i + 1} / ${b.chapters.length}`;
    $('#pg-prev').onclick = () => prev && (location.hash = `#/read/${bid}/${prev.id}`);
    $('#pg-next').onclick = () => next && (location.hash = `#/read/${bid}/${next.id}`);
    $('#pg-toc').onclick = () => (location.hash = `#/sach/${bid}`);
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
      else if (parts[0] === 'read' && parts[2]) await renderRead(parts[1], parts[2]);
      else await renderLibrary();
    } catch (e) { setView(h('p', { class: 'loading' }, 'Không tải được nội dung. Thử tải lại trang.')); console.error(e); }
  }
  window.addEventListener('hashchange', route);
  route();
})();
