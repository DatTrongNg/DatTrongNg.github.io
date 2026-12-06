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
  const chIndex = {};        // chapter id → { book, meta, i, g }
  const ALL = [];            // every chapter of every book, in reading order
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
    BOOKS.forEach((b) => b.chapters.forEach((c, i) => { chIndex[c.id] = { book: b, meta: c, i, g: ALL.length }; ALL.push(c); }));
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
      h('div', { class: 'crumbs' }, h('a', { href: '#/' }, 'Sách'), h('span', null, '›'), h('span', null, b.group)),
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
    const toc = () => openSheet('Mục lục', h('div', { class: 'toc' }, BOOKS.map((b) => {
      const here = b === book;
      const n = b.chapters.length;
      return h('details', { class: 'toc-book' + (here ? ' here' : ''), open: here },
        h('summary', null,
          h('span', { class: 'toc-zh' }, b.zh),
          h('span', { class: 'toc-title' }, b.title),
          h('span', { class: 'toc-n' }, n > 1 ? `${n} chương` : b.group)),
        n > 1 ? chapterList(b.chapters, id)
          : here && headList ? headList
            : h('ul', { class: 'ch-list' }, h('li', null, h('a', { href: `#/read/${b.chapters[0].id}`, class: here ? 'current' : null },
              h('span', { class: 'ch-name' }, 'Đọc ' + b.title)))));
    })));
    const near = (c) => {
      if (!c) return null;
      const cb = chIndex[c.id].book;
      return { id: c.id, title: cb === book && multi ? c.title : cb.chapters.length > 1 ? `${cb.title} · ${c.title}` : cb.title };
    };
    const prevC = near(ALL[info.g - 1]), nextC = near(ALL[info.g + 1]);
    setPager({
      prev: prevC,
      next: nextC,
      pos: multi ? `${i + 1} / ${book.chapters.length}` : book.title,
      toc,
    });
    if (nextC) body.appendChild(h('a', { class: 'next-card', href: `#/read/${nextC.id}` },
      h('span', null, h('small', null, chIndex[nextC.id].book === book ? 'Chương tiếp' : 'Sách tiếp theo'), h('strong', null, nextC.title)),
      h('span', { 'aria-hidden': 'true' }, '→')));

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
