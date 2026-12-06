(function () {
  'use strict';

  // ───────────────────────── helpers
  const $ = (sel, root = document) => root.querySelector(sel);
  const view = $('#view');

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.appendChild(typeof kid === 'string' ? document.createTextNode(kid) : kid);
    }
    return el;
  }

  // replaceChildren() would print null/false as text: drop them first
  function setView(...kids) {
    view.replaceChildren(...kids.flat(Infinity).filter((k) => k != null && k !== false));
  }

  const cache = {};
  async function getJSON(path) {
    if (!cache[path]) {
      cache[path] = fetch(path).then((r) => {
        if (!r.ok) throw new Error(path);
        return r.json();
      });
      cache[path].catch(() => delete cache[path]);
    }
    return cache[path];
  }
  const getChapter = (id) => getJSON(`data/ch/${id}.json`);

  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('tuthu.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('tuthu.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
  };

  // reading marks: one "đã đọc đến đây" per book → { ch, a, t }
  const marks = {
    all() { return store.get('marks', {}); },
    get(bookId) { return this.all()[bookId] || null; },
    set(bookId, m) { const all = this.all(); if (m) all[bookId] = Object.assign({ t: Date.now() }, m); else delete all[bookId]; store.set('marks', all); },
  };
  // status of a chapter against its book's mark: 'read' | 'here' | null
  function chStatus(c) {
    const info = chIndex[c.id];
    const m = info && marks.get(info.book.id);
    const mi = m && chIndex[m.ch] ? chIndex[m.ch].i : -1;
    if (mi < 0) return null;
    if (info.i < mi || (info.i === mi && m.a === 'end')) return 'read';
    return info.i === mi ? 'here' : null;
  }
  function bookProgress(b) {
    const m = marks.get(b.id);
    if (!m || !chIndex[m.ch]) return null;
    const read = b.chapters.filter((c) => chStatus(c) === 'read').length;
    return { m, read, total: b.chapters.length };
  }
  const MARK_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z" fill="currentColor"/></svg>';

  // fold Vietnamese text for accent-insensitive search
  function fold(s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
  }

  // ───────────────────────── state
  let BOOKS = [];
  let STORIES = null;
  const chIndex = {};        // chapter id → { book, meta, i }
  let quizKeys = null;       // keyboard handler of the quiz page
  const storyByAnchor = {};  // "ch#anchor" → [story]
  const settings = Object.assign({ zh: true, hv: true, notes: true, fs: 17 }, store.get('settings', {}));

  function applySettings() {
    document.body.classList.toggle('hide-zh', !settings.zh);
    document.body.classList.toggle('hide-hv', !settings.hv);
    document.body.classList.toggle('hide-notes', !settings.notes);
    document.documentElement.style.setProperty('--fs', settings.fs + 'px');
    store.set('settings', settings);
  }

  const PARTIAL = new Set(['dai-hoc', 'trung-dung', 'manh-tu', 'kinh-thi', 'kinh-thu', 'xuan-thu']);

  async function boot() {
    applySettings();
    BOOKS = await getJSON('data/books.json');
    BOOKS.forEach((b) => b.chapters.forEach((c, i) => { chIndex[c.id] = { book: b, meta: c, i }; }));
    window.addEventListener('hashchange', route);
    route();
    stories().catch(() => null);
  }

  let storiesP = null;
  function stories() {
    if (!storiesP) {
      storiesP = getJSON('data/stories.json').then((s) => {
        STORIES = s;
        s.stories.forEach((st) => st.refs.forEach((r) => {
          const k = r.ch + '#' + r.a;
          if (!(storyByAnchor[k] = storyByAnchor[k] || []).includes(st)) storyByAnchor[k].push(st);
        }));
        return s;
      });
      storiesP.catch(() => { storiesP = null; });
    }
    return storiesP;
  }

  // ───────────────────────── router
  let scrollSaver = null;

  function setTab(name) {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
  }

  function setPager(cfg) {
    const pager = $('#pager');
    document.body.classList.toggle('has-pager', !!cfg);
    pager.hidden = !cfg;
    if (!cfg) return;
    const prev = $('#pg-prev'), next = $('#pg-next');
    prev.disabled = !cfg.prev; next.disabled = !cfg.next;
    $('#pg-prev-label').textContent = cfg.prev ? cfg.prev.title : 'Trước';
    $('#pg-next-label').textContent = cfg.next ? cfg.next.title : 'Sau';
    prev.onclick = cfg.prev ? () => (location.hash = `#/read/${cfg.prev.id}`) : null;
    next.onclick = cfg.next ? () => (location.hash = `#/read/${cfg.next.id}`) : null;
    $('#pg-pos').textContent = cfg.pos;
    $('#pg-toc').onclick = cfg.toc;
  }

  async function route() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    if (scrollSaver) { window.removeEventListener('scroll', scrollSaver); scrollSaver = null; }
    quizKeys = null;
    closeSheet();
    setPager(null);
    view.classList.remove('wide');
    try {
      switch (parts[0]) {
        case 'book': return await renderBook(parts[1]);
        case 'read': return await renderRead(parts[1], parts[2]);
        case 'stories': location.replace('#/quiz' + (parts[1] ? '/' + parts[1] : '')); return;
        case 'quiz': return await renderQuiz(parts[1]);
        case 'story': return await renderQuiz(null, parts[1]);
        case 'search': return await renderSearch(parts.slice(1).join('/'));
        default: return renderLibrary();
      }
    } catch (e) {
      console.error(e);
      setView(h('p', { class: 'loading' }, 'Không tải được nội dung. ', h('a', { href: '#/' }, 'Về trang sách')));
    }
  }

  function done(title) {
    document.title = title ? `${title} — Tứ Thư Ngũ Kinh` : 'Tứ Thư Ngũ Kinh — Đọc sách';
  }

  // ───────────────────────── library
  function bookHref(b) {
    return b.chapters.length > 1 ? `#/book/${b.id}` : `#/read/${b.chapters[0].id}`;
  }

  function bookMeta(b) {
    if (b.id === 'luan-ngu') return ['20 thiên', '512 bài'];
    if (b.id === 'kinh-dich') return ['64 quẻ'];
    if (b.id === 'trung-dung') return ['33 chương'];
    if (b.id === 'dai-hoc') return ['11 đoạn'];
    if (b.id === 'manh-tu' && b.full) return ['14 thiên', '260 chương'];
    if (b.id === 'kinh-thi' && b.full) return ['305 bài'];
    if (b.id === 'kinh-thu' && b.full) return ['58 thiên', '417 đoạn'];
    if (b.id === 'xuan-thu' && b.full) return ['12 công', '244 năm'];
    return [];
  }

  function renderLibrary() {
    setTab('library');
    view.classList.add('wide');
    const last = store.get('last', null);
    const lastInfo = last && chIndex[last.ch];
    const groups = ['Tứ Thư', 'Ngũ Kinh'];
    setView(
      h('div', { class: 'eyebrow' }, 'Nho học · Kinh điển'),
      h('h1', { class: 'page-title' }, 'Tứ Thư Ngũ Kinh', h('span', { class: 'zh' }, '四書五經')),
      h('p', { class: 'lede' }, 'Đọc từng thiên, từng bài; xem song song chữ Hán, âm Hán-Việt và bản dịch. Mục ',
        h('a', { href: '#/quiz' }, 'Quiz card'), ' biến những mẩu chuyện ngắn và điển tích rải rác trong sách thành thẻ hỏi đáp, kèm nguồn dẫn đến đúng bài.'),
      lastInfo ? h('a', { class: 'continue', href: `#/read/${last.ch}${last.a ? '/' + last.a : ''}` },
        h('span', null, h('small', null, 'Đọc tiếp'), h('strong', null, `${lastInfo.book.title} · ${lastInfo.meta.title}`),
          last.a && last.a.startsWith('b-') ? h('small', null, `Bài ${last.a.slice(2)}`) : null),
        h('span', { 'aria-hidden': 'true' }, '→')) : null,
      ...groups.map((g) => [
        h('h2', { class: 'section-title' }, g, h('span', { class: 'zh' }, g === 'Tứ Thư' ? '四書' : '五經')),
        h('div', { class: 'book-grid' }, BOOKS.filter((b) => b.group === g).map((b) =>
          h('a', { class: 'book', href: bookHref(b) },
            h('div', { class: 'book-zh' }, b.zh),
            h('div', { class: 'book-title' }, b.title),
            h('div', { class: 'book-desc' }, b.desc),
            (() => {
              const p = bookProgress(b);
              return p ? h('div', { class: 'book-prog' }, h('div', { class: 'pb-bar' }, h('span', { style: `width:${(100 * p.read / p.total).toFixed(1)}%` })),
                h('small', null, `Đánh dấu: ${markLabel(p.m)}`)) : null;
            })(),
            h('div', { class: 'book-meta' },
              bookMeta(b).map((m) => h('span', { class: 'badge green' }, m)),
              !b.full && PARTIAL.has(b.id) ? h('span', { class: 'badge' }, 'Tóm lược') : null,
              b.ai ? h('span', { class: 'badge ai' }, 'AI dịch') : null))
        )),
      ]).flat(),
      h('div', { class: 'note-box' },
        h('p', null, h('strong', null, 'Nguồn. '), 'Luận Ngữ (Phùng Hoài Ngọc biên dịch) và Kinh Dịch (bản Nguyễn Hiến Lê) cùng các phần giới thiệu lấy từ tệp PDF “Tứ Thư Ngũ Kinh” (',
          h('a', { href: 'https://vietnamclassical.wordpress.com/wp-content/uploads/2010/12/tu-thu-ngu-kinh.pdf', target: '_blank', rel: 'noopener' }, 'vietnamclassical.wordpress.com'),
          '). Phần Luận Ngữ đã được đối chiếu với nguyên văn chuẩn: 512 bài khớp đúng 20 thiên.'),
        h('p', null, 'Toàn văn Đại Học, Trung Dung, Mạnh Tử và các bài dịch Kinh Thi bổ sung từ ',
          h('a', { href: 'https://vi.wikisource.org/wiki/Biên_dịch:Mạnh_Tử', target: '_blank', rel: 'noopener' }, 'Wikisource tiếng Việt'),
          ' (bản dịch cộng đồng, giấy phép CC BY-SA 4.0); nguyên văn chữ Hán từ Wikisource tiếng Trung và kho chinese-poetry. Mỗi chương đều ghi nguồn ở đầu trang.'),
        h('p', null, h('strong', null, 'Bản dịch AI. '), 'Kinh Thư (58 thiên), Kinh Xuân Thu (12 công, 244 năm) và 279 bài Kinh Thi chưa có bản dịch trên Wikisource có phiên âm Hán-Việt và dịch nghĩa do Claude (mô hình AI của Anthropic) dịch trực tiếp từ chữ Hán, tháng 12/2026, đánh dấu “AI dịch” ở từng đoạn. Nguyên văn theo 《尚書注疏》, 《毛詩注疏》 và phần Kinh của 《春秋左傳注疏》 trong ',
          h('a', { href: 'https://github.com/mahavivo/13-Classics', target: '_blank', rel: 'noopener' }, '阮刻十三經注疏'),
          ' (Nguyễn Nguyên hiệu khắc, 1815; bản số hóa mahavivo/13-Classics). Bản dịch chưa qua hiệu đính của người, có thể còn sai sót; hãy đối chiếu với bản dịch đã xuất bản khi cần trích dẫn.'),
        h('p', null, h('strong', null, 'Đối chiếu ấn bản. '), 'Chữ Hán của ba kinh trên đã được so từng chữ với các bản Tống khắc in trong 四部叢刊 (Tứ bộ tùng san), bản số hóa của ',
          h('a', { href: 'https://www.kanripo.org/', target: '_blank', rel: 'noopener' }, 'Kanripo'),
          ': 《毛詩》 Trịnh Huyền tiên (KR1c0002), 《纂圖互註尚書》 (KR1b0002) và 《春秋經傳集解》 (KR1e0002). Những chữ bản số hóa chép sai, sót đã được sửa theo bản Tống khắc, có chú thích ở từng đoạn; các khác biệt chỉ là dị thể chữ thì giữ nguyên.'),
        h('p', null, 'Còn thiếu: Xuân Thu chưa có Tả truyện (chỉ có phần Kinh); chưa có Kinh Lễ.'))
    );
    done();
  }

  // ───────────────────────── book page
  async function renderBook(id) {
    setTab('library');
    const b = BOOKS.find((x) => x.id === id);
    if (!b) return renderLibrary();
    if (b.chapters.length === 1) { location.replace(`#/read/${b.chapters[0].id}`); return; }
    const isDich = b.id === 'kinh-dich';
    view.classList.toggle('wide', isDich);
    const extra = b.chapters.filter((c) => !c.num);
    const numbered = b.chapters.filter((c) => c.num);
    setView(
      h('div', { class: 'crumbs' }, h('a', { href: '#/' }, 'Sách'), h('span', null, '›'), h('span', null, b.group)),
      h('h1', { class: 'page-title' }, b.title, h('span', { class: 'zh' }, b.zh)),
      h('p', { class: 'lede' }, b.desc),
      progressBox(b),
      extra.length ? h('div', { class: 'tools' }, extra.map((c) => h('a', { class: 'chip', href: `#/read/${c.id}` }, c.title))) : null,
      isDich
        ? h('div', { class: 'hex-grid' }, numbered.map((c) =>
          h('a', { class: 'hex st-' + chStatus(c), href: `#/read/${c.id}` },
            h('span', { class: 'hex-sym', 'aria-hidden': 'true' }, c.symbol),
            h('span', { class: 'hex-n' }, `QUẺ ${c.num}`),
            h('span', { class: 'hex-name' }, c.title))))
        : chapterList(numbered)
    );
    done(b.title);
  }

  function progressBox(b) {
    const p = bookProgress(b);
    if (!p) return null;
    return h('div', { class: 'progress-box' },
      h('div', { class: 'pb-text' }, h('strong', null, `Đã đọc ${p.read} / ${p.total}`), h('span', null, ' · đánh dấu tại ' + markLabel(p.m))),
      h('div', { class: 'pb-bar' }, h('span', { style: `width:${(100 * p.read / p.total).toFixed(1)}%` })),
      h('div', { class: 'pb-actions' },
        h('a', { class: 'chip on', href: markHref(p.m) }, 'Đọc tiếp từ chỗ đánh dấu →'),
        h('button', { class: 'chip', onclick: (e) => { marks.set(b.id, null); e.currentTarget.closest('.progress-box').remove(); route(); } }, 'Xoá đánh dấu')));
  }

  function chapterList(chs, currentId) {
    return h('ul', { class: 'ch-list' }, chs.map((c) =>
      h('li', null, h('a', { href: `#/read/${c.id}`, class: [c.id === currentId ? 'current' : '', 'st-' + chStatus(c)].join(' ') },
        h('span', { class: 'ch-num' }, c.symbol || (c.num != null ? String(c.num) : '·')),
        h('span', null, h('span', { class: 'ch-name' }, c.title), c.zh ? h('span', { class: 'ch-zh' }, ' ' + c.zh) : null),
        c.subtitle && !c.symbol ? h('span', { class: 'ch-sub' }, c.subtitle.replace(/^Thiên \d+ · /, '')) : null,
        h('span', { class: 'ch-st', 'aria-label': chStatus(c) === 'read' ? 'đã đọc' : chStatus(c) === 'here' ? 'đang đọc' : null },
          chStatus(c) === 'read' ? '✓' : chStatus(c) === 'here' ? h('span', { html: MARK_ICON }) : null)))));
  }

  // ───────────────────────── reader
  function renderPart(p) {
    const out = [];
    if (p.zh) out.push(h('p', { class: 'zh zh-opt', lang: 'zh-Hant' }, p.zh));
    for (const [kind, paras] of p.seq) {
      for (const x of paras) out.push(h('p', { class: kind + (p.poem ? ' poem' : '') }, x));
    }
    if (p.notes.length) out.push(h('div', { class: 'note' }, p.notes.map((x) => h('p', null, x))));
    return out;
  }

  function renderBai(ch, b, opts = {}) {
    const anchor = 'b-' + b.id;
    const linked = (storyByAnchor[ch.id + '#' + anchor] || []);
    return h('article', { class: 'bai', id: opts.noId ? null : anchor },
      h('div', { class: 'bai-head' },
        h('a', { class: 'bai-id', href: `#/read/${ch.id}/${anchor}`, title: 'Liên kết tới bài này' }, b.id),
        b.title ? h('span', { class: 'bai-title' }, b.title, b.zhTitle ? h('span', { class: 'bai-zh', lang: 'zh-Hant' }, ' ' + b.zhTitle) : null) : null,
        b.ai ? h('span', { class: 'ai-badge', title: 'Phiên âm và dịch nghĩa do AI (Claude) dịch từ chữ Hán; chưa qua hiệu đính' }, 'AI dịch') : null,
        opts.noId ? null : markBtn(ch.id, anchor),
        opts.noStory ? null : linked.map((s) => h('a', { class: 'story-link', href: `#/story/${s.id}` }, '✦ ' + s.title))),
      b.parts.length > 1 ? b.parts.map((p) => h('div', { class: 'part' }, renderPart(p))) : renderPart(b.parts[0]));
  }

  function renderBlock(ch, bl, i, opts = {}) {
    const id = opts.noId ? null : `k-${i}`;
    switch (bl.t) {
      case 'bai': return renderBai(ch, bl, opts);
      case 'h': return h('h3', { id }, bl.x, opts.noId ? null : markBtn(ch.id, id));
      case 'zh': return h('p', { id, class: 'zh zh-opt', lang: 'zh-Hant' }, bl.x);
      case 'sep': return h('hr', { id });
      case 'src': return h('p', { id, class: 'src-note' }, bl.x, bl.url ? [' ', h('a', { href: bl.url, target: '_blank', rel: 'noopener' }, 'Xem nguồn ↗')] : null);
      default:
        if (bl.label) return h('p', { id, class: 'lbl-p' }, h('span', { class: 'lbl' }, bl.label + ':'), bl.x);
        return h('p', { id }, bl.x);
    }
  }

  function markBtn(chId, a) {
    return h('button', { class: 'mark-btn', 'data-a': a, title: 'Đánh dấu: đã đọc đến đây', 'aria-label': 'Đánh dấu đã đọc đến đây',
      html: MARK_ICON, onclick: (e) => { e.preventDefault(); toggleMark(chId, a); } });
  }
  function markHref(m) { return `#/read/${m.ch}${m.a && m.a !== 'end' ? '/' + m.a : ''}`; }
  function markLabel(m) {
    const info = chIndex[m.ch];
    if (!info) return '';
    const where = info.book.chapters.length > 1 ? info.meta.title : '';
    const at = m.a === 'end' ? 'xong chương' : m.a && m.a.startsWith('b-') ? 'bài ' + m.a.slice(2) : '';
    return [where, at].filter(Boolean).join(' · ') || info.book.title;
  }
  function setMark(book, m) {
    marks.set(book.id, m);
    paintMarks(book);
    toast(m ? 'Đã đánh dấu: ' + markLabel(marks.get(book.id)) : 'Đã bỏ đánh dấu');
  }
  function toggleMark(chId, a) {
    const book = chIndex[chId].book;
    const m = marks.get(book.id);
    setMark(book, m && m.ch === chId && m.a === a ? null : { ch: chId, a });
  }
  // highlight the marked spot on the current page
  function paintMarks(book) {
    const m = marks.get(book.id);
    view.querySelectorAll('.marked').forEach((el) => el.classList.remove('marked'));
    view.querySelectorAll('.mark-btn.on').forEach((el) => el.classList.remove('on'));
    if (!m) return;
    const cur = location.hash.split('/')[2];
    if (cur !== m.ch || !m.a || m.a === 'end') return;
    const el = document.getElementById(m.a);
    if (!el) return;
    el.classList.add('marked');
    const btn = el.querySelector('.mark-btn');
    if (btn) btn.classList.add('on');
  }
  let toastTimer = null;
  function toast(msg) {
    let t = $('#toast');
    if (!t) { t = h('div', { id: 'toast', class: 'toast', role: 'status' }); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }
  // the element at the top of the screen (what the reader is looking at)
  function topAnchor() {
    let cur = null;
    for (const el of view.querySelectorAll('.bai[id], .text > [id]')) {
      if (el.getBoundingClientRect().top > 110) break;
      cur = el.id;
    }
    return cur || (view.querySelector('.bai[id], .text > [id]') || {}).id || null;
  }

  function settingsBar() {
    const t = (key, label) => h('button', {
      class: 'chip', 'aria-pressed': String(settings[key]),
      onclick: (e) => { settings[key] = !settings[key]; e.currentTarget.setAttribute('aria-pressed', String(settings[key])); applySettings(); },
    }, label);
    return h('div', { class: 'settings tools' },
      t('zh', '漢 Chữ Hán'), t('hv', 'Âm Hán-Việt'), t('notes', 'Chú thích'),
      h('button', { class: 'chip mark-here', onclick: () => {
        const id = location.hash.split('/')[2];
        const a = topAnchor();
        if (id && chIndex[id]) setMark(chIndex[id].book, { ch: id, a });
      } }, h('span', { html: MARK_ICON }), 'Đánh dấu chỗ đang đọc'),
      h('span', { class: 'size-btns' },
        h('button', { 'aria-label': 'Chữ nhỏ hơn', onclick: () => { settings.fs = Math.max(14, settings.fs - 1); applySettings(); } }, 'A−'),
        h('button', { 'aria-label': 'Chữ lớn hơn', onclick: () => { settings.fs = Math.min(24, settings.fs + 1); applySettings(); } }, 'A+')));
  }

  function openSheet(title, body) {
    $('#sheet-title').textContent = title;
    $('#sheet-body').replaceChildren(body);
    $('#sheet').hidden = false;
    const cur = $('#sheet-body .current');
    if (cur) cur.scrollIntoView({ block: 'center' });
  }
  function closeSheet() { $('#sheet').hidden = true; }
  $('#sheet-close').addEventListener('click', closeSheet);
  $('#sheet').addEventListener('click', (e) => {
    const a = e.target.closest('.sheet-body a');
    if (e.target.id === 'sheet' || a) closeSheet();
    if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); route(); }
  });

  function scrollToAnchor(a) {
    const el = a && document.getElementById(a);
    if (!el) { window.scrollTo(0, 0); return; }
    el.scrollIntoView({ block: 'start' });
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  }

  async function renderRead(id, anchor) {
    setTab('library');
    const info = chIndex[id];
    if (!info) return renderLibrary();
    setView(h('p', { class: 'loading' }, 'Đang tải…'));
    await stories().catch(() => null);
    const ch = await getChapter(id);
    const { book, meta, i } = info;
    const multi = book.chapters.length > 1;
    const baiList = ch.blocks.filter((b) => b.t === 'bai');
    const heads = ch.blocks.map((b, k) => [b, k]).filter(([b]) => b.t === 'h');

    const head = h('header', { class: 'reader-head' },
      h('div', { class: 'crumbs' }, h('a', { href: '#/' }, 'Sách'), h('span', null, '›'),
        multi ? h('a', { href: `#/book/${book.id}` }, book.title) : h('span', null, book.group),
        meta.subtitle ? [h('span', null, '›'), h('span', null, meta.subtitle)] : null),
      meta.symbol ? h('span', { class: 'hex-sym', 'aria-hidden': 'true' }, meta.symbol) : null,
      h('h1', { class: 'page-title' }, multi ? meta.title : book.title, h('span', { class: 'zh' }, meta.zh || (multi ? '' : book.zh))),
      settingsBar(),
      (() => {
        const m = marks.get(book.id);
        if (!m || !chIndex[m.ch] || (m.ch === id && m.a !== 'end')) return null;
        return h('a', { class: 'mark-note', href: markHref(m) }, h('span', { html: MARK_ICON }), 'Bạn đã đánh dấu: ' + markLabel(m) + ' →');
      })(),
      baiList.length ? h('details', { class: 'jump-wrap' },
        h('summary', null, `Đi tới bài (${baiList.length})`),
        h('div', { class: 'jump' }, baiList.map((b) => h('a', {
          href: `#/read/${id}/b-${b.id}`,
          class: storyByAnchor[id + '#b-' + b.id] ? 'has-story' : null,
          title: storyByAnchor[id + '#b-' + b.id] ? 'Có truyện: ' + storyByAnchor[id + '#b-' + b.id].map((s) => s.title).join(', ') : null,
        }, b.id)))) : null);

    const body = h('div', { class: 'text' }, ch.blocks.map((bl, k) => renderBlock(ch, bl, k)));
    if (meta.id === 'kinh-dich-0') {
      body.appendChild(h('h3', null, 'Danh mục 64 quẻ'));
      body.appendChild(h('div', { class: 'hex-grid' }, book.chapters.filter((c) => c.num).map((c) =>
        h('a', { class: 'hex', href: `#/read/${c.id}` }, h('span', { class: 'hex-sym' }, c.symbol), h('span', { class: 'hex-n' }, `QUẺ ${c.num}`), h('span', { class: 'hex-name' }, c.title)))));
    }
    setView(head, body);

    const headList = heads.length ? h('ul', { class: 'ch-list toc-heads' }, heads.map(([b, k]) =>
      h('li', null, h('a', { href: `#/read/${id}/k-${k}` }, h('span', { class: 'ch-name' }, b.x))))) : null;
    const toc = () => {
      const m = marks.get(book.id);
      openSheet(book.title, h('div', { class: 'toc' },
        m && chIndex[m.ch] ? h('a', { class: 'toc-mark', href: markHref(m) }, h('span', { html: MARK_ICON }), 'Tới chỗ đã đánh dấu: ' + markLabel(m)) : null,
        multi ? chapterList(book.chapters, id) : headList || h('p', { class: 'muted' }, 'Chương này không có đề mục.'),
        h('a', { class: 'toc-back', href: '#/' }, '← Tất cả sách')));
    };
    const prevC = multi && i > 0 ? book.chapters[i - 1] : null;
    const nextC = multi && i < book.chapters.length - 1 ? book.chapters[i + 1] : null;
    setPager({ prev: prevC, next: nextC, pos: multi ? `${i + 1} / ${book.chapters.length}` : book.title, toc });

    // end of chapter: mark finished + next chapter of this book
    const finished = () => { const m = marks.get(book.id); return m && m.ch === id && m.a === 'end'; };
    const endBtn = h('button', { class: 'end-mark' + (finished() ? ' on' : '') });
    const paintEnd = () => {
      endBtn.className = 'end-mark' + (finished() ? ' on' : '');
      endBtn.replaceChildren(h('span', { html: MARK_ICON }), finished() ? 'Đã đọc xong chương này' : 'Đánh dấu: đã đọc xong chương này');
    };
    endBtn.addEventListener('click', () => { setMark(book, finished() ? null : { ch: id, a: 'end' }); paintEnd(); });
    paintEnd();
    body.appendChild(h('div', { class: 'chapter-end' }, endBtn,
      nextC ? h('a', { class: 'next-card', href: `#/read/${nextC.id}` },
        h('span', null, h('small', null, 'Chương tiếp'), h('strong', null, nextC.title)),
        h('span', { 'aria-hidden': 'true' }, '→')) : null));
    paintMarks(book);

    requestAnimationFrame(() => scrollToAnchor(anchor));

    // remember reading position
    let t = null;
    store.set('last', { ch: id, a: anchor || null });
    scrollSaver = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        store.set('last', { ch: id, a: topAnchor() });
      }, 300);
    };
    window.addEventListener('scroll', scrollSaver, { passive: true });
    done(multi ? `${meta.title} · ${book.title}` : book.title);
  }

  // ───────────────────────── quiz cards
  const quiz = { key: null, order: [], pos: 0, opts: {}, ans: {}, flipped: false };

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function buildDeck(S, cat, doShuffle) {
    const list = S.stories.filter((s) => !cat || s.cat === cat);
    quiz.key = cat || '';
    quiz.order = list.map((s) => s.id);
    if (doShuffle) shuffle(quiz.order);
    quiz.pos = 0; quiz.ans = {}; quiz.opts = {}; quiz.flipped = false;
    for (const s of list) {
      const same = shuffle(S.stories.filter((x) => x.id !== s.id && x.cat === s.cat));
      const other = shuffle(S.stories.filter((x) => x.id !== s.id && x.cat !== s.cat));
      quiz.opts[s.id] = shuffle([s, ...same.concat(other).slice(0, 3)].map((x) => x.id));
    }
  }

  async function renderQuiz(catId, openId) {
    setTab('stories');
    view.classList.add('wide');
    setView(h('p', { class: 'loading' }, 'Đang tải…'));
    const S = await stories();
    const byId = Object.fromEntries(S.stories.map((s) => [s.id, s]));
    const catOf = Object.fromEntries(S.categories.map((c) => [c.id, c]));
    let cur = catOf[catId] ? catId : null;
    if (openId && byId[openId] && cur && byId[openId].cat !== cur) cur = null;
    if (quiz.key !== (cur || '')) buildDeck(S, cur, false);
    if (openId && quiz.order.includes(openId)) { quiz.pos = quiz.order.indexOf(openId); quiz.flipped = true; }

    const stage = h('div', { class: 'qz-stage' });
    const dots = h('div', { class: 'qz-dots', 'aria-label': 'Tất cả thẻ' });
    const score = h('span', { class: 'qz-score' });
    const counter = h('span', { class: 'qz-count' });
    const bar = h('div', { class: 'qz-bar' }, h('span'));
    const prevBtn = h('button', { class: 'pg-btn', onclick: () => go(-1) }, h('span', { 'aria-hidden': 'true' }, '←'), h('span', { class: 'pg-label' }, 'Thẻ trước'));
    const nextBtn = h('button', { class: 'pg-btn pg-next', onclick: () => go(1) }, h('span', { class: 'pg-label' }, 'Thẻ sau'), h('span', { 'aria-hidden': 'true' }, '→'));

    function go(d) {
      const n = quiz.pos + d;
      if (n < 0 || n >= quiz.order.length) return;
      quiz.pos = n; quiz.flipped = !!quiz.ans[quiz.order[n]];
      draw(true);
    }

    function choose(id, pick) {
      if (quiz.ans[id]) return;
      quiz.ans[id] = { pick, ok: pick === id };
      draw(false);
      setTimeout(() => { quiz.flipped = true; draw(false); }, 650);
    }

    function front(s) {
      const a = quiz.ans[s.id];
      const hint = h('p', { class: 'qz-hint', hidden: true }, 'Nhân vật: ' + s.people.join(', '));
      return h('div', { class: 'qz-face qz-front' },
        h('div', { class: 'qz-top' }, h('span', { class: 'story-cat' }, catOf[s.cat].title), h('span', { class: 'qz-n' }, `#${quiz.pos + 1}`)),
        h('p', { class: 'qz-ask' }, s.quote ? 'Câu nói này nằm trong truyện nào?' : 'Đây là truyện nào?'),
        s.quote ? h('blockquote', { class: 'qz-quote' }, '“' + s.quote + '”') : h('p', { class: 'qz-sum' }, s.summary),
        h('div', { class: 'qz-opts' }, quiz.opts[s.id].map((oid, k) => h('button', {
          class: 'qz-opt' + (a ? (oid === s.id ? ' right' : oid === a.pick ? ' wrong' : ' dim') : ''),
          disabled: !!a, onclick: () => choose(s.id, oid),
        }, h('span', { class: 'qz-key' }, 'ABCD'[k]), byId[oid].title))),
        h('div', { class: 'qz-actions' },
          h('button', { class: 'chip', onclick: () => { hint.hidden = false; } }, 'Gợi ý'),
          h('button', { class: 'chip', onclick: () => { quiz.flipped = true; draw(false); } }, 'Lật thẻ ↻')),
        hint);
    }

    function back(s) {
      const a = quiz.ans[s.id];
      const srcBox = h('div', { class: 'src text', hidden: true });
      const srcBtn = h('button', { class: 'toggle-src' }, 'Xem nguyên văn ▾');
      srcBtn.addEventListener('click', async () => {
        if (!srcBox.hidden) { srcBox.hidden = true; srcBtn.textContent = 'Xem nguyên văn ▾'; return; }
        srcBox.hidden = false; srcBtn.textContent = 'Thu gọn ▴';
        if (!srcBox.childElementCount) await fillSource(srcBox, s);
      });
      return h('div', { class: 'qz-face qz-back' },
        h('div', { class: 'qz-top' }, h('span', { class: 'story-cat' }, catOf[s.cat].title),
          a ? h('span', { class: 'qz-verdict ' + (a.ok ? 'ok' : 'no') }, a.ok ? '✓ Chính xác' : '✗ Chưa đúng') : h('span', { class: 'qz-n' }, `#${quiz.pos + 1}`)),
        h('h3', null, s.title),
        h('div', { class: 'people' }, s.people.join(' · ')),
        h('p', { class: 'story-sum' }, s.summary),
        s.quote ? h('blockquote', null, '“' + s.quote + '”') : null,
        h('div', { class: 'story-foot' },
          s.refs.map((r) => h('a', { class: 'ref-chip', href: `#/read/${r.ch}/${r.a}` }, r.label)),
          srcBtn),
        srcBox,
        h('div', { class: 'qz-actions' },
          h('button', { class: 'chip', onclick: () => { quiz.flipped = false; draw(false); } }, '↻ Mặt trước'),
          quiz.pos < quiz.order.length - 1 ? h('button', { class: 'chip on', onclick: () => go(1) }, 'Thẻ tiếp →') : null));
    }

    function draw(scroll) {
      const s = byId[quiz.order[quiz.pos]];
      const card = h('article', { class: 'qz-card' + (quiz.flipped ? ' flipped' : ''), id: 's-' + s.id },
        h('div', { class: 'qz-inner' }, front(s), back(s)));
      stage.replaceChildren(card);
      const done_ = Object.values(quiz.ans);
      const right = done_.filter((x) => x.ok).length;
      score.textContent = done_.length ? `Đúng ${right} / ${done_.length}` : 'Chưa trả lời thẻ nào';
      counter.textContent = `${quiz.pos + 1} / ${quiz.order.length}`;
      bar.firstChild.style.width = (100 * done_.length / quiz.order.length) + '%';
      prevBtn.disabled = quiz.pos === 0;
      nextBtn.disabled = quiz.pos === quiz.order.length - 1;
      dots.replaceChildren(...quiz.order.map((id, k) => {
        const a = quiz.ans[id];
        return h('button', {
          class: 'qz-dot' + (k === quiz.pos ? ' cur' : '') + (a ? (a.ok ? ' ok' : ' no') : ''),
          title: a ? byId[id].title : `Thẻ ${k + 1}`, 'aria-label': `Thẻ ${k + 1}`,
          onclick: () => { quiz.pos = k; quiz.flipped = !!quiz.ans[id]; draw(true); },
        }, String(k + 1));
      }));
      history.replaceState(null, '', cur ? `#/quiz/${cur}` : '#/quiz');
      if (scroll) stage.scrollIntoView({ block: 'nearest' });
    }

    quizKeys = (e) => {
      const s = quiz.order[quiz.pos];
      if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === ' ' || e.key === 'Enter') { if (e.target.closest && e.target.closest('button,a')) return; e.preventDefault(); quiz.flipped = !quiz.flipped; draw(false); }
      else if (!quiz.flipped && /^[1-4a-dA-D]$/.test(e.key)) {
        const k = /\d/.test(e.key) ? +e.key - 1 : 'abcd'.indexOf(e.key.toLowerCase());
        const oid = quiz.opts[s][k];
        if (oid) choose(s, oid);
      }
    };

    setView(
      h('div', { class: 'eyebrow' }, `${S.stories.length} thẻ · truyện & điển tích`),
      h('h1', { class: 'page-title' }, 'Quiz card', h('span', { class: 'zh' }, '問答')),
      h('p', { class: 'lede' }, 'Mỗi thẻ là một truyện ngắn hoặc điển tích trong sách. Đọc câu hỏi, chọn đáp án, thẻ sẽ lật ra phần tóm tắt và nguồn dẫn đến đúng bài. Phím tắt: 1–4 chọn, Space lật thẻ, ← → chuyển thẻ.'),
      h('div', { class: 'filters' },
        h('a', { class: 'chip' + (cur ? '' : ' on'), href: '#/quiz' }, `Tất cả · ${S.stories.length}`),
        S.categories.map((c) => h('a', { class: 'chip' + (cur === c.id ? ' on' : ''), href: `#/quiz/${c.id}` },
          `${c.title} · ${S.stories.filter((s) => s.cat === c.id).length}`))),
      h('div', { class: 'qz-tools' }, score,
        h('span', { class: 'qz-tool-btns' },
          h('button', { class: 'chip', onclick: () => { buildDeck(S, cur, true); draw(true); } }, '⤨ Trộn thẻ'),
          h('button', { class: 'chip', onclick: () => { buildDeck(S, cur, false); draw(true); } }, '↺ Làm lại'))),
      bar,
      stage,
      h('div', { class: 'qz-nav' }, prevBtn, counter, nextBtn),
      dots);
    draw(false);
    if (openId) stage.scrollIntoView({ block: 'start' }); else window.scrollTo(0, 0);
    done('Quiz card');
  }

  async function fillSource(box, s) {
    box.replaceChildren(h('p', { class: 'loading' }, 'Đang tải…'));
    const pieces = [];
    for (const r of s.refs) {
      const ch = await getChapter(r.ch);
      let node;
      if (r.a.startsWith('b-')) {
        const b = ch.blocks.find((x) => x.t === 'bai' && 'b-' + x.id === r.a);
        node = b && renderBai(ch, b, { noId: true, noStory: true });
        if (node) node.querySelector('.bai-id').textContent = r.label;
      } else {
        const k = +r.a.slice(2);
        const blocks = ch.blocks.slice(k, k + 3).filter((b) => b.t !== 'h' || b === ch.blocks[k]);
        node = h('div', { class: 'src-k' },
          h('div', { class: 'bai-head' }, h('a', { class: 'bai-id', href: `#/read/${r.ch}/${r.a}` }, r.label)),
          blocks.map((b, j) => renderBlock(ch, b, k + j, { noId: true })));
      }
      if (node) pieces.push(node);
    }
    box.replaceChildren(...pieces,
      h('div', { class: 'story-foot' }, s.refs.map((r) => h('a', { class: 'chip', href: `#/read/${r.ch}/${r.a}` }, `Đọc trong sách: ${r.label} →`))));
  }

  // ───────────────────────── search
  let searchTimer = null;
  async function renderSearch(q0) {
    setTab('search');
    const input = h('input', { type: 'search', placeholder: 'Tìm chữ, tên người, câu nói… (gõ không dấu cũng được)', value: q0 || '', 'aria-label': 'Tìm kiếm' });
    const results = h('ul', { class: 'results' });
    const hint = h('p', { class: 'search-hint' }, 'Tìm trong toàn bộ văn bản và các truyện. Ví dụ: “quân tử”, “Tử Lộ”, “nhan hoi”, “rồng”.');
    setView(
      h('h1', { class: 'page-title' }, 'Tìm kiếm'),
      h('div', { class: 'search-box' },
        h('span', { html: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 20l-4.2-4.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' }),
        input),
      hint, results);
    done('Tìm kiếm');
    input.focus();
    const run = async () => {
      const q = input.value.trim();
      history.replaceState(null, '', '#/search' + (q ? '/' + encodeURIComponent(q) : ''));
      if (q.length < 2) { results.replaceChildren(); hint.hidden = false; return; }
      hint.hidden = false; hint.textContent = 'Đang tìm…';
      const [idx, S] = await Promise.all([getJSON('data/search.json'), stories()]);
      if (input.value.trim() !== q) return;
      const out = search(q, idx, S);
      hint.textContent = out.total ? `${out.total} kết quả${out.total > out.items.length ? ` (hiện ${out.items.length})` : ''}` : 'Không tìm thấy.';
      results.replaceChildren(...out.items);
    };
    input.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(run, 220); });
    if (q0) run();
  }

  function makeMatcher(q) {
    q = q.normalize('NFC');
    const exact = q !== fold(q);  // query has diacritics → match them
    const needle = exact ? q.toLowerCase() : fold(q);
    return (text) => {
      const hay = exact ? text.toLowerCase() : fold(text);
      // fold() keeps a 1:1 char mapping for precomposed Vietnamese text
      const pos = hay.indexOf(needle);
      return pos < 0 ? null : [pos, pos + needle.length];
    };
  }

  function snippet(text, range, width = 170) {
    const [a, b] = range;
    const start = Math.max(0, a - 60);
    const end = Math.min(text.length, Math.max(b + 80, start + width));
    return h('div', { class: 'res-snip' },
      start > 0 ? '…' : '', text.slice(start, a), h('mark', null, text.slice(a, b)), text.slice(b, end), end < text.length ? '…' : '');
  }

  function search(q, idx, S) {
    const match = makeMatcher(q);
    const items = [];
    let total = 0;
    for (const s of S.stories) {
      const text = `${s.title}. ${s.summary} ${s.quote || ''}`;
      const r = match(text);
      if (r) {
        total++;
        items.push(h('li', { class: 'res-story' }, h('a', { href: `#/story/${s.id}` },
          h('div', { class: 'res-label' }, '✦ Truyện · ' + s.title), snippet(text, r))));
      }
    }
    for (const [ch, a, label, text] of idx) {
      const r = match(text);
      if (!r) continue;
      total++;
      if (items.length < 150) {
        items.push(h('li', null, h('a', { href: `#/read/${ch}/${a}` }, h('div', { class: 'res-label' }, label), snippet(text, r))));
      }
    }
    return { total, items };
  }

  // keyboard: ← → between chapters on reader pages
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') closeSheet();
    if (!$('#sheet').hidden) return;
    if (quizKeys) return quizKeys(e);
    if ($('#pager').hidden) return;
    if (e.key === 'ArrowLeft' && !$('#pg-prev').disabled) $('#pg-prev').click();
    if (e.key === 'ArrowRight' && !$('#pg-next').disabled) $('#pg-next').click();
  });

  boot();
})();
