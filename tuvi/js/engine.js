/* Tử Vi engine (Nam phái, quy ước ghi trong mục "Quy ước").
 * Âm lịch: thuật toán thiên văn của Hồ Ngọc Đức (múi giờ tham số, mặc định UTC+7).
 * Không có thư viện ngoài. Dùng được cả trong trình duyệt (window.TuVi) và Node (module.exports). */
(function (root) {
  'use strict';
  const BR = ["Tý","Sửu","Dần","Mão","Thìn","Tỵ","Ngọ","Mùi","Thân","Dậu","Tuất","Hợi"];
  const ST = ["Giáp","Ất","Bính","Đinh","Mậu","Kỷ","Canh","Tân","Nhâm","Quý"];
  const CUNG = ["Mệnh","Phụ Mẫu","Phúc Đức","Điền Trạch","Quan Lộc","Nô Bộc","Thiên Di","Tật Ách","Tài Bạch","Tử Tức","Phu Thê","Huynh Đệ"];
  const w = x => ((x % 12) + 12) % 12;

  /* ---------- Âm lịch (Hồ Ngọc Đức) ---------- */
  const INT = Math.floor;
  function jdFromDate(dd, mm, yy) {
    const a = INT((14 - mm) / 12), y = yy + 4800 - a, m = mm + 12 * a - 3;
    let jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - INT(y / 100) + INT(y / 400) - 32045;
    if (jd < 2299161) jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
    return jd;
  }
  function jdToDate(jd) {
    let a, b, c;
    if (jd > 2299160) { a = jd + 32044; b = INT((4 * a + 3) / 146097); c = a - INT((b * 146097) / 4); }
    else { b = 0; c = jd + 32082; }
    const d = INT((4 * c + 3) / 1461), e = c - INT((1461 * d) / 4), m = INT((5 * e + 2) / 153);
    return [e - INT((153 * m + 2) / 5) + 1, m + 3 - 12 * INT(m / 10), b * 100 + d - 4800 + INT(m / 10)];
  }
  function newMoon(k) {
    const T = k / 1236.85, T2 = T * T, T3 = T2 * T, dr = Math.PI / 180;
    let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
    Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
    const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
    const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
    const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
    let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
    C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
    C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr);
    C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
    C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
    C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
    C1 = C1 + 0.0010 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
    let deltat;
    if (T < -11) deltat = 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3;
    else deltat = -0.000278 + 0.000265 * T + 0.000262 * T2;
    return Jd1 + C1 - deltat;
  }
  function sunLongitude(jdn) {
    const T = (jdn - 2451545.0) / 36525, T2 = T * T, dr = Math.PI / 180;
    const M = 357.52910 + 35999.05030 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
    const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
    let DL = (1.914600 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
    DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.000290 * Math.sin(dr * 3 * M);
    let L = (L0 + DL) * dr;
    L = L - Math.PI * 2 * INT(L / (Math.PI * 2));
    return L;
  }
  const getNewMoonDay = (k, tz) => INT(newMoon(k) + 0.5 + tz / 24);
  const getSunLongitude = (dayNumber, tz) => INT(sunLongitude(dayNumber - 0.5 - tz / 24) / Math.PI * 6);
  function getLunarMonth11(yy, tz) {
    const off = jdFromDate(31, 12, yy) - 2415021;
    const k = INT(off / 29.530588853);
    let nm = getNewMoonDay(k, tz);
    if (getSunLongitude(nm, tz) >= 9) nm = getNewMoonDay(k - 1, tz);
    return nm;
  }
  function getLeapMonthOffset(a11, tz) {
    const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
    let last, i = 1, arc = getSunLongitude(getNewMoonDay(k + i, tz), tz);
    do { last = arc; i++; arc = getSunLongitude(getNewMoonDay(k + i, tz), tz); } while (arc !== last && i < 14);
    return i - 1;
  }
  // Múi giờ tính âm lịch: Việt Nam dùng lịch theo UTC+8 tới hết 1967, từ 1/1/1968 theo UTC+7 (Quyết định 121-CP).
  // Miền Nam 1968–1975 vẫn theo UTC+8: truyền tz = 8.
  const lichTz = y => y < 1968 ? 8 : 7;
  function solar2lunar(dd, mm, yy, tz = lichTz(yy)) {
    const dayNumber = jdFromDate(dd, mm, yy);
    let k = INT((dayNumber - 2415021.076998695) / 29.530588853) + 1;
    let monthStart = getNewMoonDay(k, tz);
    while (monthStart > dayNumber) monthStart = getNewMoonDay(--k, tz);
    let a11 = getLunarMonth11(yy, tz), b11 = a11, lunarYear;
    if (a11 >= monthStart) { lunarYear = yy; a11 = getLunarMonth11(yy - 1, tz); }
    else { lunarYear = yy + 1; b11 = getLunarMonth11(yy + 1, tz); }
    const lunarDay = dayNumber - monthStart + 1;
    const diff = INT((monthStart - a11) / 29);
    let lunarLeap = false, lunarMonth = diff + 11;
    if (b11 - a11 > 365) {
      const leapMonthDiff = getLeapMonthOffset(a11, tz);
      if (diff >= leapMonthDiff) { lunarMonth = diff + 10; if (diff === leapMonthDiff) lunarLeap = true; }
    }
    if (lunarMonth > 12) lunarMonth -= 12;
    if (lunarMonth >= 11 && diff < 4) lunarYear -= 1;
    return { day: lunarDay, month: lunarMonth, year: lunarYear, leap: lunarLeap, jd: dayNumber };
  }
  function lunar2solar(lDay, lMonth, lYear, lLeap, tz = lichTz(lYear)) {
    let a11, b11;
    if (lMonth < 11) { a11 = getLunarMonth11(lYear - 1, tz); b11 = getLunarMonth11(lYear, tz); }
    else { a11 = getLunarMonth11(lYear, tz); b11 = getLunarMonth11(lYear + 1, tz); }
    const k = INT(0.5 + (a11 - 2415021.076998695) / 29.530588853);
    let off = lMonth - 11; if (off < 0) off += 12;
    if (b11 - a11 > 365) {
      const leapOff = getLeapMonthOffset(a11, tz);
      let leapMonth = leapOff - 2; if (leapMonth < 0) leapMonth += 12;
      if (lLeap && lMonth !== leapMonth) return null;
      if (lLeap || off >= leapOff) off += 1;
    } else if (lLeap) return null;
    const monthStart = getNewMoonDay(k + off, tz);
    return jdToDate(monthStart + lDay - 1);
  }

  /* ---------- Giờ mặt trời ---------- */
  // Phương trình thời gian (phút), công thức gần đúng NOAA.
  function equationOfTime(dd, mm, yy) {
    const N = jdFromDate(dd, mm, yy) - jdFromDate(1, 1, yy) + 1;
    const g = 2 * Math.PI / 365 * (N - 1);
    return 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  }
  // Trả về {minutes, dayShift}: giờ mặt trời thật (phút trong ngày) tại kinh độ lon, từ giờ đồng hồ ở múi tz.
  function solarTime(dd, mm, yy, hh, mi, tz, lon) {
    let t = hh * 60 + mi - tz * 60 + lon * 4 + equationOfTime(dd, mm, yy);
    let shift = 0;
    while (t < 0) { t += 1440; shift -= 1; }
    while (t >= 1440) { t -= 1440; shift += 1; }
    return { minutes: t, dayShift: shift };
  }
  // Giờ chi từ phút giờ mặt trời; giờ Tý 23:00–01:00. Giờ Tý đầu (23–24h) tính sang ngày hôm sau.
  function hourBranch(minutes) {
    const h = INT(((minutes + 60) % 1440) / 120);
    return { branch: h, nextDay: minutes >= 23 * 60 };
  }

  /* ---------- Nạp âm, cục ---------- */
  const NAPAM_EL = ["Kim","Hỏa","Mộc","Thổ","Kim","Hỏa","Thủy","Thổ","Kim","Mộc","Thủy","Thổ","Hỏa","Mộc","Thủy","Kim","Hỏa","Mộc","Thổ","Kim","Hỏa","Thủy","Thổ","Kim","Mộc","Thủy","Thổ","Hỏa","Mộc","Thủy"];
  const NAPAM_NAME = ["Hải Trung Kim","Lư Trung Hỏa","Đại Lâm Mộc","Lộ Bàng Thổ","Kiếm Phong Kim","Sơn Đầu Hỏa","Giản Hạ Thủy","Thành Đầu Thổ","Bạch Lạp Kim","Dương Liễu Mộc","Tuyền Trung Thủy","Ốc Thượng Thổ","Tích Lịch Hỏa","Tùng Bách Mộc","Trường Lưu Thủy","Sa Trung Kim","Sơn Hạ Hỏa","Bình Địa Mộc","Bích Thượng Thổ","Kim Bạch Kim","Phú Đăng Hỏa","Thiên Hà Thủy","Đại Trạch Thổ","Thoa Xuyến Kim","Tang Đố Mộc","Đại Khê Thủy","Sa Trung Thổ","Thiên Thượng Hỏa","Thạch Lựu Mộc","Đại Hải Thủy"];
  function sexagenary(s, b) { for (let i = 0; i < 60; i++) if (i % 10 === s && i % 12 === b) return i; return -1; }
  const napam = (s, b) => NAPAM_EL[INT(sexagenary(s, b) / 2)];
  const napamName = (s, b) => NAPAM_NAME[INT(sexagenary(s, b) / 2)];
  const CUC = { "Thủy": 2, "Mộc": 3, "Kim": 4, "Thổ": 5, "Hỏa": 6 };
  const CUC_NAME = { 2: "Thủy Nhị Cục", 3: "Mộc Tam Cục", 4: "Kim Tứ Cục", 5: "Thổ Ngũ Cục", 6: "Hỏa Lục Cục" };

  const TUHOA = [
    ["Liêm Trinh","Phá Quân","Vũ Khúc","Thái Dương"],
    ["Thiên Cơ","Thiên Lương","Tử Vi","Thái Âm"],
    ["Thiên Đồng","Thiên Cơ","Văn Xương","Liêm Trinh"],
    ["Thái Âm","Thiên Đồng","Thiên Cơ","Cự Môn"],
    ["Tham Lang","Thái Âm","Hữu Bật","Thiên Cơ"],
    ["Vũ Khúc","Tham Lang","Thiên Lương","Văn Khúc"],
    ["Thái Dương","Vũ Khúc","Thái Âm","Thiên Đồng"],
    ["Cự Môn","Thái Dương","Văn Khúc","Văn Xương"],
    ["Thiên Lương","Tử Vi","Thiên Phủ","Vũ Khúc"],
    ["Phá Quân","Cự Môn","Thái Âm","Tham Lang"],
  ];
  const HOA_KIND = ["Lộc","Quyền","Khoa","Kỵ"];

  // Miếu (M), vượng (V), đắc (D), bình (B), hãm (H) theo cung Tý → Hợi.
  const BRIGHT = {
    "Tử Vi": "BDMBVMMDMBVB", "Thiên Cơ": "DDHMMVDDVMMH", "Thái Dương": "HDVVVMMDBHHH", "Vũ Khúc": "VMVDMHVMVDMH",
    "Thiên Đồng": "VHMDHDHHMHHD", "Liêm Trinh": "VDVHMHVDVHMH", "Thiên Phủ": "MBMBVDMDMBVD", "Thái Âm": "VDHHHHHDVMMM",
    "Tham Lang": "HMDHVHHMDHVH", "Cự Môn": "MHVMHHMHDMHD", "Thiên Tướng": "VDMHVDVDMHVD", "Thiên Lương": "VDVVMHMDVHMH",
    "Thất Sát": "MDMHHVMDMHHV", "Phá Quân": "MVHHDHMVHHDH",
  };
  const BNAME = { M: "miếu", V: "vượng", D: "đắc", B: "bình", H: "hãm" };
  const CHINH = Object.keys(BRIGHT);
  const CHINH_TT = ["Tử Vi","Thiên Cơ","Thái Dương","Vũ Khúc","Thiên Đồng","Liêm Trinh","Thiên Phủ","Thái Âm","Tham Lang","Cự Môn","Thiên Tướng","Thiên Lương","Thất Sát","Phá Quân"];

  /* ---------- An sao ----------
   * ys: can năm (0 = Giáp), yb: chi năm (0 = Tý), m: tháng âm (1–12), d: ngày âm, h: giờ chi (0 = Tý), male: bool */
  function chart(ys, yb, m, d, h, male) {
    const yang = ys % 2 === 0;
    const forward = (yang && male) || (!yang && !male);
    const menh = w(2 + (m - 1) - h), than = w(2 + (m - 1) + h);
    const cung = {}; for (let i = 0; i < 12; i++) cung[w(menh + i)] = CUNG[i];
    const canDan = { 0: 2, 5: 2, 1: 4, 6: 4, 2: 6, 7: 6, 3: 8, 8: 8, 4: 0, 9: 0 }[ys];
    const stemOf = {}; for (let i = 0; i < 12; i++) stemOf[w(2 + i)] = (canDan + i) % 10;
    const cucel = napam(stemOf[menh], menh), cuc = CUC[cucel];
    const q = Math.ceil(d / cuc), diff = q * cuc - d;
    const tv = w(2 + q - 1 + (diff % 2 ? -diff : diff));
    const S = {}; for (let i = 0; i < 12; i++) S[i] = [];
    const put = (p, n) => S[w(p)].push(n);
    [[0,"Tử Vi"],[-1,"Thiên Cơ"],[-3,"Thái Dương"],[-4,"Vũ Khúc"],[-5,"Thiên Đồng"],[-8,"Liêm Trinh"]].forEach(([o, n]) => put(tv + o, n));
    const tp = w(4 - tv);
    [[0,"Thiên Phủ"],[1,"Thái Âm"],[2,"Tham Lang"],[3,"Cự Môn"],[4,"Thiên Tướng"],[5,"Thiên Lương"],[6,"Thất Sát"],[10,"Phá Quân"]].forEach(([o, n]) => put(tp + o, n));
    const chinh = {}; for (let i = 0; i < 12; i++) chinh[i] = S[i].slice();
    const lt = [2,3,5,6,5,6,8,9,11,0][ys];
    put(lt, "Lộc Tồn"); put(lt + 1, "Kình Dương"); put(lt - 1, "Đà La");
    ["Bác Sĩ","Lực Sĩ","Thanh Long","Tiểu Hao","Tướng Quân","Tấu Thư","Phi Liêm","Hỷ Thần","Bệnh Phù","Đại Hao","Phục Binh","Quan Phủ"]
      .forEach((n, i) => put(lt + (forward ? i : -i), n));
    ["Thái Tuế","Thiếu Dương","Tang Môn","Thiếu Âm","Quan Phù","Tử Phù","Tuế Phá","Long Đức","Bạch Hổ","Phúc Đức","Điếu Khách","Trực Phù"]
      .forEach((n, i) => put(yb + i, n));
    put(yb + 1, "Thiên Không");
    const ts0 = { 2: 8, 5: 8, 3: 11, 4: 5, 6: 2 }[cuc];
    const trangsinh = {};
    ["Trường Sinh","Mộc Dục","Quan Đới","Lâm Quan","Đế Vượng","Suy","Bệnh","Tử","Mộ","Tuyệt","Thai","Dưỡng"]
      .forEach((n, i) => { trangsinh[w(ts0 + (forward ? i : -i))] = n; });
    const kv = { 0: [1,7], 4: [1,7], 6: [1,7], 1: [0,8], 5: [0,8], 2: [11,9], 3: [11,9], 7: [6,2], 8: [3,5], 9: [3,5] }[ys];   // Toàn Thư 2-0:28
    put(kv[0], "Thiên Khôi"); put(kv[1], "Thiên Việt");
    put(4 + (m - 1), "Tả Phù"); put(10 - (m - 1), "Hữu Bật");
    put(9 + (m - 1), "Thiên Hình"); put(1 + (m - 1), "Thiên Riêu"); put(1 + (m - 1), "Thiên Y");
    put(8 + (m - 1), "Thiên Giải"); put(7 + (m - 1), "Địa Giải");
    const xuong = w(10 - h), khuc = w(4 + h);
    put(xuong, "Văn Xương"); put(khuc, "Văn Khúc");
    put(11 - h, "Địa Không"); put(11 + h, "Địa Kiếp");
    put(khuc + 2, "Thai Phụ"); put(khuc - 2, "Phong Cáo");
    const tri = yb % 4;
    const [hoa0, linh0] = { 0: [2,10], 1: [3,10], 2: [1,3], 3: [9,10] }[tri];
    if (forward) { put(hoa0 + h, "Hỏa Tinh"); put(linh0 - h, "Linh Tinh"); }
    else { put(hoa0 - h, "Hỏa Tinh"); put(linh0 + h, "Linh Tinh"); }
    const ta = w(4 + (m - 1)), huu = w(10 - (m - 1));
    put(ta + (d - 1), "Tam Thai"); put(huu - (d - 1), "Bát Tọa");
    put(xuong + (d - 1) - 1, "Ân Quang"); put(khuc - (d - 1) + 1, "Thiên Quý");
    put({ 0: 2, 1: 11, 2: 8, 3: 5 }[tri], "Thiên Mã");
    put({ 0: 9, 1: 6, 2: 3, 3: 0 }[tri], "Đào Hoa");
    put({ 0: 4, 1: 1, 2: 10, 3: 7 }[tri], "Hoa Cái");
    put({ 0: 5, 1: 2, 2: 11, 3: 8 }[tri], "Kiếp Sát");
    put({ 0: 5, 1: 1, 2: 9 }[yb % 3], "Phá Toái");
    const cq = { 0:[2,10], 1:[2,10], 11:[2,10], 2:[5,1], 3:[5,1], 4:[5,1], 5:[8,4], 6:[8,4], 7:[8,4], 8:[11,7], 9:[11,7], 10:[11,7] }[yb];
    put(cq[0], "Cô Thần"); put(cq[1], "Quả Tú");
    put(6 - yb, "Thiên Khốc"); put(6 + yb, "Thiên Hư");
    const hl = w(3 - yb); put(hl, "Hồng Loan"); put(hl + 6, "Thiên Hỷ");
    put(4 + yb, "Long Trì"); put(10 - yb, "Phượng Các"); put(10 - yb, "Giải Thần");
    put(9 + yb, "Thiên Đức"); put(5 + yb, "Nguyệt Đức");
    put(menh + yb, "Thiên Tài"); put(than + yb, "Thiên Thọ");
    put(yb - (m - 1) + h, "Đẩu Quân");
    put([7,4,5,2,3,9,11,9,10,6][ys], "Thiên Quan");
    put([9,8,0,11,3,2,6,5,6,5][ys], "Thiên Phúc");
    put([9,10,7,8,5,6,4,3,11,2][ys], "Lưu Hà");
    put(4, "Thiên La"); put(10, "Địa Võng");
    put(menh + 5, "Thiên Thương"); put(menh + 7, "Thiên Sứ");
    const hoa = {}; TUHOA[ys].forEach((s, i) => { hoa[s] = HOA_KIND[i]; });
    const triet = { 0:[8,9], 5:[8,9], 1:[6,7], 6:[6,7], 2:[4,5], 7:[4,5], 3:[2,3], 8:[2,3], 4:[0,1], 9:[0,1] }[ys];
    const sx = sexagenary(ys, yb), tStart = w(yb - (sx % 10));
    const tuan = [w(tStart + 10), w(tStart + 11)];
    const startAge = cuc;
    const van = [];
    for (let k = 0; k < 12; k++) {
      const p = w(menh + (forward ? k : -k));
      van.push({ palace: p, from: startAge + 10 * k, to: startAge + 10 * k + 9, stem: stemOf[p] });
    }
    return { ys, yb, m, d, h, male, menh, than, cung, stemOf, cuc, cucel, cucName: CUC_NAME[cuc], stars: S, chinh, trangsinh,
             hoa, triet, tuan, forward, banMenh: napamName(ys, yb), banMenhEl: napam(ys, yb), van,
             menhChu: ["Tham Lang","Cự Môn","Lộc Tồn","Văn Khúc","Liêm Trinh","Vũ Khúc","Phá Quân","Vũ Khúc","Liêm Trinh","Văn Khúc","Lộc Tồn","Cự Môn"][menh],
             thanChu: ["Hỏa Tinh","Thiên Tướng","Thiên Lương","Thiên Đồng","Văn Xương","Thiên Cơ","Hỏa Tinh","Thiên Tướng","Thiên Lương","Thiên Đồng","Văn Xương","Thiên Cơ"][yb] };
  }

  // Tiện ích: từ ngày dương + giờ đồng hồ → dữ liệu âm lịch và lá số.
  function fromSolar(o) {
    // o: {d, m, y, hh, mi, tz, lon, male, hourBranch (tùy chọn, ghi đè)}
    let { d, m, y } = o;
    let hb, nextDay = false, solar = null;
    if (o.hourBranch != null) { hb = o.hourBranch; nextDay = !!o.tyNextDay; }
    else {
      solar = solarTime(d, m, y, o.hh, o.mi, o.tz, o.lon);
      const r = hourBranch(solar.minutes); hb = r.branch; nextDay = r.nextDay;
      if (solar.dayShift) { const t = jdToDate(jdFromDate(d, m, y) + solar.dayShift); [d, m, y] = t; }
    }
    const ctz = o.calTz != null ? o.calTz : lichTz(y);
    let ld = solar2lunar(d, m, y, ctz);
    if (nextDay) { const t = jdToDate(ld.jd + 1); ld = solar2lunar(t[0], t[1], t[2], ctz); }
    const ys = ((ld.year - 4) % 10 + 10) % 10, yb = ((ld.year - 4) % 12 + 12) % 12;
    // Tháng nhuận an theo tháng sau (Toàn Thư 2-0:3)
    const c = chart(ys, yb, ld.leap ? ld.month % 12 + 1 : ld.month, ld.day, hb, o.male);
    c.lunar = ld; c.solarMinutes = solar ? solar.minutes : null; c.tyNextDay = nextDay;
    c.dayPillar = (() => { const x = (ld.jd + 49) % 60; return [x % 10, x % 12]; })();
    return c;
  }

  const api = { BR, ST, CUNG, TUHOA, HOA_KIND, BRIGHT, BNAME, CHINH, CHINH_TT, chart, fromSolar, solar2lunar, lunar2solar, lichTz,
                jdFromDate, jdToDate, solarTime, hourBranch, equationOfTime, napamName, sexagenary };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TuVi = api;
})(typeof window !== 'undefined' ? window : this);
