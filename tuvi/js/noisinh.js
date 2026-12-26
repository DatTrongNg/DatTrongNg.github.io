/* Nơi sinh. Người dùng chỉ chọn tỉnh hoặc thành phố; kinh độ, múi giờ đồng hồ vào đúng ngày ấy, giờ mùa hè và lịch Bắc hay Nam do trang tự tra.
 * Dữ liệu: data/noisinh.json. Dùng được trong trình duyệt (window.NoiSinh) và Node (module.exports). */
(function (root) {
  'use strict';
  const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/ł/gi, 'l').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), lien = s => fold(s).replace(/ /g, '');

  /* Đồng hồ ở Việt Nam: [dùng tới lúc, lệch UTC bao nhiêu phút]. B: miền Bắc; H: Hải Phòng, Quảng Ninh; N: miền Nam.
   * Nguồn: cơ sở dữ liệu tz (Asia/Hanoi, Asia/Ho_Chi_Minh), dựa trên Trần Tiến Bình, "Lịch Việt Nam thế kỷ XX–XXI", 2005.
   * Nguồn chỉ ghi Hà Nội đổi trong tháng 10/1954, Hải Phòng trong tháng 5/1955; ở đây lấy ngày tiếp quản (10/10/1954, 13/5/1955). */
  const CHUNG = [['1911-05-01 00:00', 426.5], ['1942-12-31 23:00', 420], ['1945-03-14 23:00', 480], ['1945-09-02 00:00', 540], ['1947-04-01 00:00', 420]], NAY = ['9999', 420];
  const VN = {
    B: [...CHUNG, ['1954-10-10 00:00', 480], NAY],
    H: [...CHUNG, ['1955-05-13 00:00', 480], NAY],
    N: [...CHUNG, ['1955-07-01 01:00', 480], ['1959-12-31 23:00', 420], ['1975-06-13 00:00', 480], NAY],
    LA: [...CHUNG, ['1955-04-15 00:00', 480], NAY], KH: [...CHUNG.slice(0, 4), NAY] };
  const DONG_DUONG = { 'Asia/Vientiane': 'LA', 'Asia/Phnom_Penh': 'KH' };   // trình duyệt thường gộp hai múi này vào Bangkok
  const CU = { hn: 'ha-noi', hue: 'thua-thien-hue', dn: 'da-nang', hcm: 'tp-ho-chi-minh', paris: 'paris-fr' };   // mã trong liên kết cũ
  const hai = n => String(n).padStart(2, '0'), luc = (y, m, d, hh, mi) => `${y}-${hai(m)}-${hai(d)} ${hai(hh)}:${hai(mi)}`;

  /* Đọc bảng thành danh sách nơi: {id, ten, nuoc, kinh, mien | vung}. */
  function nap(D) {
    const co = new Set(), ma = s => { let k = fold(s).replace(/ /g, '-'); while (co.has(k)) k += '-2'; co.add(k); return k; };
    return [...D.vn.map(([ten, kinh, mien, phu]) => ({ id: ma(ten), ten, nuoc: 'Việt Nam', kinh, mien, phu: phu || '' })),
      ...D.tg.map(([ten, cc, kinh, m, bang, phu]) => ({ id: ma(`${ten} ${bang || ''} ${cc}`), ten: bang ? `${ten}, ${bang}` : ten, nuoc: D.nuoc[cc], kinh, vung: D.mz[m], phu: phu || '' }))]
      .map(p => Object.assign(p, { tim: ' ' + fold(`${p.ten} ${p.phu} ${p.nuoc}`), cac: [p.ten, ...p.phu.split(',')].filter(Boolean).map(lien) }));
  }
  const nhan = p => p.mien || !p.nuoc ? p.ten : `${p.ten} (${p.nuoc})`;
  const theoMa = (ds, id) => ds.find(p => p.id === (CU[id] || id));
  /* Nơi nhập tay trong liên kết cũ (múi giờ, kinh độ). */
  const tuNhap = (tz, lon) => ({ id: 'other', ten: `Kinh độ ${lon}°, ${chuMui(tz * 60)}`, kinh: +lon, mui: +tz, phu: '' });

  /* Tìm theo tên có dấu hay không dấu, tên tỉnh cũ, tên nước. */
  function tim(ds, chu, so = 6) {
    const w = fold(chu).split(' ').filter(Boolean), l = w.join(''); if (!l) return ds.slice(0, so);
    const diem = p => { const c = p.cac.findIndex(x => x.startsWith(l)), t = w.every(x => p.tim.includes(' ' + x)); if (c < 0 && !t) return 0; return (p.cac.includes(l) ? 8 : c === 0 ? 5 : c > 0 ? 4 : 1) + (p.mien ? 2 : 0); };
    return ds.map((p, i) => [diem(p), i, p]).filter(x => x[0]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, so).map(x => x[2]);
  }

  /* Đồng hồ nơi ấy lúc ấy lệch UTC bao nhiêu phút, đã gồm giờ mùa hè. */
  function lech(p, y, m, d, hh = 12, mi = 0) {
    const v = VN[p.mien || DONG_DUONG[p.vung]]; if (v) { const t = luc(y, m, d, hh, mi); return v.find(x => t < x[0])[1]; }
    if (!p.vung) return p.mui * 60;
    try {
      const f = new Intl.DateTimeFormat('en-US', { timeZone: p.vung, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
      const o = t => { const x = {}; f.formatToParts(new Date(t)).forEach(z => { x[z.type] = +z.value; }); return (Date.UTC(x.year, x.month - 1, x.day, x.hour, x.minute, x.second) - t) / 60000; };
      const g = Date.UTC(y, m - 1, d, hh, mi); return o(g - o(g - o(g) * 60000) * 60000);
    } catch (e) { return Math.round(p.kinh / 15) * 60; }
  }
  const muaHe = (p, y, m, d, hh, mi) => !!p.vung && lech(p, y, m, d, hh, mi) > Math.min(lech(p, y, 1, 1), lech(p, y, 7, 1));
  /* Có vùng dùng giờ khác giờ chính thức: 1947–1955 vùng kháng chiến giữ UTC+7; miền Nam 1960–1975 dùng UTC+8 trong khi Hà Nội UTC+7. */
  const haiGio = (p, y, m, d, hh, mi) => !!p.mien && y >= 1947 && lech(p, y, m, d, hh, mi) === 480;
  /* Âm lịch: miền Nam 1968–1975 theo UTC+8, còn lại để engine tự chọn. */
  const lich = (p, y) => p && p.mien === 'N' && y >= 1968 && y <= 1975 ? 8 : null;
  const chuMui = o => { const a = Math.abs(o), g = Math.floor(a / 60), k = Math.round(a % 60); return `UTC${o < 0 ? '−' : '+'}${g}${k ? ':' + hai(k) : ''}`; };

  const api = { nap, nhan, theoMa, tuNhap, tim, lech, muaHe, haiGio, lich, chuMui };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NoiSinh = api;
})(typeof window !== 'undefined' ? window : this);
