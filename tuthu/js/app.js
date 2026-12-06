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

  // fold Vietnamese text for accent-insensitive search
  function fold(s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
  }

  // ───────────────────────── state
  let BOOKS = [];
  let STORIES = null;
  const chIndex = {};        // chapter id → { book, meta, i }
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
    getJSON('data/stories.json').then((s) => {
      STORIES = s;
      s.stories.forEach((st) => st.refs.forEach((r) => {
        (storyByAnchor[r.ch + '#' + r.a] = storyByAnchor[r.ch + '#' + r.a] || []).push(st);
      }));
    });
  }

  async function stories() {
    if (!STORIES) {
      STORIES = await getJSON('data/stories.json');
      STORIES.stories.forEach((st) => st.refs.forEach((r) => {
        (storyByAnchor[r.ch + '#' + r.a] = storyByAnchor[r.ch + '#' + r.a] || []).push(st);
      }));
    }
    return STORIES;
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
    closeSheet();
    setPager(null);
    view.classList.remove('wide');
    try {
      switch (parts[0]) {
        case 'book': return await renderBook(parts[1]);
        case 'read': return await renderRead(parts[1], parts[2]);
        case 'stories': return await renderStories(parts[1]);
        case 'story': return await renderStories(null, parts[1]);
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
        h('a', { href: '#/stories' }, 'Truyện & Điển tích'), ' gom lại những mẩu chuyện ngắn và thành ngữ rải rác trong sách, kèm nguồn dẫn đến đúng bài.'),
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
            h('div', { class: 'book-meta' },
              bookMeta(b).map((m) => h('span', { class: 'badge green' }, m)),
              PARTIAL.has(b.id) ? h('span', { class: 'badge' }, 'Tóm lược') : null))
        )),
      ]).flat(),
      h('div', { class: 'note-box' },
        h('p', null, h('strong', null, 'Về bản này. '), 'Nội dung chuyển từ tệp PDF “Tứ Thư Ngũ Kinh” (',
          h('a', { href: 'https://vietnamclassical.wordpress.com/wp-content/uploads/2010/12/tu-thu-ngu-kinh.pdf', target: '_blank', rel: 'noopener' }, 'vietnamclassical.wordpress.com'),
          '). Luận Ngữ do Phùng Hoài Ngọc biên dịch (Đại học An Giang, 2010–2011); Kinh Dịch theo bản Nguyễn Hiến Lê, Giang Nam lãng tử biên tập.'),
        h('p', null, 'Bản PDF gốc chỉ có trọn vẹn Luận Ngữ và Kinh Dịch. Đại Học, Trung Dung, Mạnh Tử, Kinh Thư, Xuân Thu chỉ có phần giới thiệu; Kinh Thi thiếu vài trang đầu; không có Kinh Lễ.'))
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
      h('div', { class: 'crumbs' }, h('a', { href: '#/' }, 'Sách'), '›', b.group),
      h('h1', { class: 'page-title' }, b.title, h('span', { class: 'zh' }, b.zh)),
      h('p', { class: 'lede' }, b.desc),
      extra.length ? h('div', { class: 'tools' }, extra.map((c) => h('a', { class: 'chip', href: `#/read/${c.id}` }, c.title))) : null,
      isDich
        ? h('div', { class: 'hex-grid' }, numbered.map((c) =>
          h('a', { class: 'hex', href: `#/read/${c.id}` },
            h('span', { class: 'hex-sym', 'aria-hidden': 'true' }, c.symbol),
            h('span', { class: 'hex-n' }, `QUẺ ${c.num}`),
            h('span', { class: 'hex-name' }, c.title))))
        : chapterList(numbered)
    );
    done(b.title);
  }

  function chapterList(chs, currentId) {
    return h('ul', { class: 'ch-list' }, chs.map((c) =>
      h('li', null, h('a', { href: `#/read/${c.id}`, class: c.id === currentId ? 'current' : null },
        h('span', { class: 'ch-num' }, c.symbol || (c.num != null ? String(c.num) : '·')),
        h('span', null, h('span', { class: 'ch-name' }, c.title), c.zh ? h('span', { class: 'ch-zh' }, ' ' + c.zh) : null),
        c.subtitle && !c.symbol ? h('span', { class: 'ch-sub' }, c.subtitle.replace(/^Thiên \d+ · /, '')) : null))));
  }

  // ───────────────────────── reader
  function renderPart(p) {
    const out = [];
    if (p.zh) out.push(h('p', { class: 'zh zh-opt', lang: 'zh-Hant' }, p.zh));
    for (const [kind, paras] of p.seq) {
      for (const x of paras) out.push(h('p', { class: kind }, x));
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
        opts.noStory ? null : linked.map((s) => h('a', { class: 'story-link', href: `#/story/${s.id}` }, '✦ ' + s.title))),
      b.parts.length > 1 ? b.parts.map((p) => h('div', { class: 'part' }, renderPart(p))) : renderPart(b.parts[0]));
  }

  function renderBlock(ch, bl, i, opts = {}) {
    const id = opts.noId ? null : `k-${i}`;
    switch (bl.t) {
      case 'bai': return renderBai(ch, bl, opts);
      case 'h': return h('h3', { id }, bl.x);
      case 'zh': return h('p', { id, class: 'zh zh-opt', lang: 'zh-Hant' }, bl.x);
      case 'sep': return h('hr', { id });
      default:
        if (bl.label) return h('p', { id, class: 'lbl-p' }, h('span', { class: 'lbl' }, bl.label + ':'), bl.x);
        return h('p', { id }, bl.x);
    }
  }

  function settingsBar() {
    const t = (key, label) => h('button', {
      class: 'chip', 'aria-pressed': String(settings[key]),
      onclick: (e) => { settings[key] = !settings[key]; e.currentTarget.setAttribute('aria-pressed', String(settings[key])); applySettings(); },
    }, label);
    return h('div', { class: 'settings tools' },
      t('zh', '漢 Chữ Hán'), t('hv', 'Âm Hán-Việt'), t('notes', 'Chú thích'),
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
  $('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet' || e.target.closest('.sheet-body a')) closeSheet(); });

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
      h('div', { class: 'crumbs' }, h('a', { href: '#/' }, 'Sách'), '›',
        multi ? h('a', { href: `#/book/${book.id}` }, book.title) : book.group,
        meta.subtitle ? [h('span', null, '›'), h('span', null, meta.subtitle)] : null),
      meta.symbol ? h('span', { class: 'hex-sym', 'aria-hidden': 'true' }, meta.symbol) : null,
      h('h1', { class: 'page-title' }, multi ? meta.title : book.title, h('span', { class: 'zh' }, meta.zh || (multi ? '' : book.zh))),
      settingsBar(),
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

    const toc = () => {
      if (multi) openSheet(book.title, chapterList(book.chapters, id));
      else openSheet(book.title, h('ul', { class: 'ch-list' }, heads.map(([b, k]) =>
        h('li', null, h('a', { href: `#/read/${id}/k-${k}` }, h('span', { class: 'ch-name' }, b.x))))));
    };
    setPager({
      prev: multi && i > 0 ? book.chapters[i - 1] : null,
      next: multi && i < book.chapters.length - 1 ? book.chapters[i + 1] : null,
      pos: multi ? `${i + 1} / ${book.chapters.length}` : book.title,
      toc,
    });

    requestAnimationFrame(() => scrollToAnchor(anchor));

    // remember reading position
    let t = null;
    store.set('last', { ch: id, a: anchor || null });
    scrollSaver = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const items = view.querySelectorAll('.bai[id], .text > [id]');
        let cur = null;
        for (const el of items) {
          if (el.getBoundingClientRect().top > 90) break;
          cur = el.id;
        }
        store.set('last', { ch: id, a: cur });
      }, 300);
    };
    window.addEventListener('scroll', scrollSaver, { passive: true });
    done(multi ? `${meta.title} · ${book.title}` : book.title);
  }

  // ───────────────────────── stories
  async function renderStories(catId, openId) {
    setTab('stories');
    view.classList.add('wide');
    setView(h('p', { class: 'loading' }, 'Đang tải…'));
    const S = await stories();
    const cats = S.categories;
    const catOf = Object.fromEntries(cats.map((c) => [c.id, c]));
    if (openId) {
      const st = S.stories.find((s) => s.id === openId);
      if (st) catId = null;
    }
    const cur = catOf[catId] ? catId : null;
    const list = S.stories.filter((s) => !cur || s.cat === cur);

    const grid = h('div', { class: 'story-grid' }, list.map((s) => storyCard(s, catOf)));
    setView(
      h('div', { class: 'eyebrow' }, `${S.stories.length} mẩu chuyện`),
      h('h1', { class: 'page-title' }, 'Truyện & Điển tích', h('span', { class: 'zh' }, '故事')),
      h('p', { class: 'lede' }, 'Những câu chuyện ngắn trong Luận Ngữ và những câu nói đã thành điển tích. Mỗi truyện có nguồn dẫn: bấm “Xem nguyên văn” để đọc bản gốc ngay tại chỗ, hoặc bấm vào mã bài để mở trong sách.'),
      h('div', { class: 'filters' },
        h('a', { class: 'chip' + (cur ? '' : ' on'), href: '#/stories' }, `Tất cả · ${S.stories.length}`),
        cats.map((c) => h('a', { class: 'chip' + (cur === c.id ? ' on' : ''), href: `#/stories/${c.id}` },
          `${c.title} · ${S.stories.filter((s) => s.cat === c.id).length}`))),
      h('p', { class: 'cat-desc' }, cur ? catOf[cur].desc : ''),
      grid
    );
    done('Truyện & Điển tích');
    if (openId) {
      const card = document.getElementById('s-' + openId);
      if (card) {
        await toggleSource(card, S.stories.find((s) => s.id === openId), true);
        card.scrollIntoView({ block: 'start' });
      }
    } else {
      window.scrollTo(0, 0);
    }
  }

  function storyCard(s, catOf) {
    const btn = h('button', { class: 'toggle-src', 'aria-expanded': 'false' }, 'Xem nguyên văn ▾');
    const card = h('article', { class: 'story', id: 's-' + s.id },
      h('div', { class: 'story-cat' }, catOf[s.cat].title),
      h('h3', null, h('a', { href: `#/story/${s.id}` }, s.title)),
      h('div', { class: 'people' }, s.people.join(' · ')),
      h('p', { class: 'story-sum' }, s.summary),
      s.quote ? h('blockquote', null, '“' + s.quote + '”') : null,
      h('div', { class: 'story-foot' },
        s.refs.map((r) => h('a', { class: 'ref-chip', href: `#/read/${r.ch}/${r.a}` }, r.label)),
        btn));
    btn.addEventListener('click', () => toggleSource(card, s));
    return card;
  }

  async function toggleSource(card, s, forceOpen) {
    const btn = card.querySelector('.toggle-src');
    let src = card.querySelector('.src');
    if (src && !forceOpen) {
      src.remove(); card.classList.remove('open');
      btn.textContent = 'Xem nguyên văn ▾'; btn.setAttribute('aria-expanded', 'false');
      return;
    }
    if (src) return;
    src = h('div', { class: 'src text' }, h('p', { class: 'loading' }, 'Đang tải…'));
    card.appendChild(src);
    card.classList.add('open');
    btn.textContent = 'Thu gọn ▴'; btn.setAttribute('aria-expanded', 'true');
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
        // show the matched block plus a little context after it
        const blocks = ch.blocks.slice(k, k + 3).filter((b) => b.t !== 'h' || b === ch.blocks[k]);
        node = h('div', { class: 'src-k' },
          h('div', { class: 'bai-head' }, h('a', { class: 'bai-id', href: `#/read/${r.ch}/${r.a}` }, r.label)),
          blocks.map((b, j) => renderBlock(ch, b, k + j, { noId: true })));
      }
      if (node) pieces.push(node);
    }
    src.replaceChildren(...pieces.filter(Boolean),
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
    if ($('#pager').hidden) return;
    if (e.key === 'ArrowLeft' && !$('#pg-prev').disabled) $('#pg-prev').click();
    if (e.key === 'ArrowRight' && !$('#pg-next').disabled) $('#pg-next').click();
  });

  boot();
})();
