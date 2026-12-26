#!/usr/bin/env python3
"""Hiệu đính Tử Vi Đẩu Số Toàn Thư: sửa chữ Hán chép lầm (có ghi vết), chuẩn hóa âm Hán Việt, viết hoa tên sao/cung/can chi.
Chạy lại nhiều lần cho cùng kết quả. Dùng: python3 tools/hieudinh.py"""
import json, glob, re, os, collections
G = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'books', 'toan-thu')
HAN = re.compile('[\u4e00-\u9fff]'); SYL = re.compile(r'[^\W\d_]+')

# (chương, dòng, chữ cũ, chữ mới, âm Hán Việt cũ, mới, lý do)
SUA = [
 ('1-1', 14, '諸星凶，逢凶也凶', '諸星凶，逢吉也凶', None, None, 'Chương 1-6, dòng đầu, chép cùng câu này là “gặp cát cũng hung”.'),
 ('1-9', 67, '机梁酉上', '巨机酉上', 'cơ lương dậu', 'cự cơ dậu', 'Cơ và Lương không thể cùng ở Dậu; quyển 3 chép là Cự Cơ.'),
 ('1-12', 1, '丙戍生人', '丙戊生人', None, None, 'Chỗ này là hai hàng can Bính, Mậu.'),
 ('2-1', 448, '若逢四杀同身命', '若逢四吉同身命', 'tứ sát', 'tứ cát', 'Vế sau nói được hưởng phúc, chỉ hợp với cát tinh.'),
 ('2-8', 5, '天同同多奴多婢', '天府同多奴多婢', None, None, 'Liêm Trinh không bao giờ đồng cung với Thiên Đồng; đồng cung với Thiên Phủ.'),
 ('2-10', 9, '也去中未自有置', '也去中末自有置', None, None, 'Chữ Mùi và chữ mạt gần giống nhau; “trung mạt” là giữa và cuối đời.'),
 ('2-0', 14, '戊戌已亥', '戊戌己亥', None, None, 'Hàng can Kỷ, chép lầm sang chữ gần giống.'),
 ('3-19', 6, '享幅终身', '享福终身', None, None, 'Chữ “phúc” chép lầm.'),
 ('3-19', 13, '反作桢梓', '反作祯祥', 'trinh tử', 'trinh tường', 'Chữ “trinh tường” (điềm lành) chép lầm.'),
 ('3-19', 23, '安乐山', '安禄山', None, None, 'Tên người: An Lộc Sơn.'),
 ('3-19', 36, '丑末亥宫', '丑未亥宫', None, None, 'Chi Mùi, chép lầm sang chữ gần giống.'),
 ('3-19', 46, '月居已是也', '月居巳是也', None, None, 'Chi Tỵ, chép lầm sang chữ gần giống.'),
 ('3-19', 83, '居丑末', '居丑未', None, None, 'Chi Mùi, chép lầm sang chữ gần giống.'),
 ('3-19', 97, '文正兼备', '文武兼备', None, None, 'Hai sao một văn một võ, lại dẫn Tôn Tẫn.'),
 ('3-19', 100, '丑末宫', '丑未宫', None, None, 'Chi Mùi, chép lầm sang chữ gần giống.'),
 ('3-19', 133, '亥卯末人', '亥卯未人', None, None, 'Chi Mùi, chép lầm sang chữ gần giống.'),
 ('3-19', 151, '廉贞暗臣', '廉贞暗巨', 'ám thần', 'ám cự', '“Ám” là hóa khí của Cự Môn; dòng Phá Quân cùng chương cũng viết “ám cự”.'),
 ('3-19', 166, '丙戊主男', '丙戊主困', None, None, 'Các chương khác đều viết người Bính, Mậu “chủ khốn”.'),
 ('3-19', 195, '单居幅德', '单居福德', None, None, 'Cung Phúc Đức, chữ “phúc” chép lầm.'),
 ('3-19', 197, '丁巳生人', '丁己生人', None, None, 'Hàng can Đinh, Kỷ.'),
 ('3-19', 197, '丙戌生人', '丙戊生人', None, None, 'Hàng can Bính, Mậu.'),
 ('3-19', 51, '丙戌', '丙戊', None, None, 'Hàng can Bính, Mậu.'),
 ('3-19', 244, '双禄重返', '双禄重逢', None, None, 'Hai chữ “phản”, “phùng” chép lầm; cả câu nói Lộc Tồn gặp Hóa Lộc.'),
 ('3-19', 267, '财幅之乡', '财福之乡', None, None, 'Hai cung Tài Bạch, Phúc Đức; dòng 298 chép đúng.'),
 ('2-0', 54, '蜚廉主弧', '蜚廉主孤', None, None, 'Phi Liêm chủ cô, như dòng 160 cùng chương.'),
 ('2-0', 55, '伏兵宫府', '伏兵官府', None, None, 'Tên sao Quan Phủ.'),
 ('1-14', 5, '化吉祸尤兴', '化吉福尤兴', None, None, 'Câu đang nói hóa cát nên phải là chữ “phúc”.'),
 ('2-1', 394, '擎羊入男命吉凶诀', '擎羊入限吉凶诀', 'nhập nam mệnh', 'nhập hạn', 'Tên mục chép lặp; hai câu dưới đều nói về hạn.'),
 ('2-5', 3, '中未充盈', '中末充盈', None, None, '“Trung mạt” là giữa và cuối đời; chữ Mùi gần giống chữ mạt.'),
 ('2-7', 7, '太阴同欠宁静', '天机同欠宁静', None, None, 'Mục Thái Âm không thể viết “cùng Thái Âm”; sao còn thiếu là Thiên Cơ.'),
 ('2-10', 2, '初旺未平', '初旺末平', None, None, 'Đầu vượng, cuối bình; chữ Mùi gần giống chữ mạt.'),
 ('3-19', 134, '彭租', '彭祖', None, None, 'Tên người: Bành Tổ.'),
]
VI = {  # câu dịch viết lại sau khi đối chiếu
 ('1-1', 14): 'Các sao tốt thì gặp hung cũng vẫn tốt; các sao xấu thì gặp cát cũng vẫn hung.',
 ('1-9', 67): 'Cự Môn, Thiên Cơ ở Dậu mà hóa cát, dù gặp tài quan cũng không vinh.',
 ('2-1', 448): 'Mệnh ngồi Thiên Không định xuất gia; có Văn Xương, Thiên Tướng thì thật đáng khen; nếu gặp bốn cát tinh cùng Thân Mệnh thì nhờ ấm mà được ơn, phúc tốt.',
 ('3-19', 13): 'Tử Vi, Thất Sát mà Hóa Quyền thì lại thành điềm lành.',
 ('3-19', 151): 'Liêm Trinh gặp ám tinh Cự Môn thì là hạng thư lại tham lam.',
}
VI_THAY = {
 ('2-1', 394): (' (nguyên bản ghi nhầm là “vào mệnh nam”)', ''),
 ('2-5', 3): (' (nguyên văn ghi 中未, có lẽ là 中末)', ''),
 ('1-14', 5): (' (nguyên văn ghi 祸 “họa”, có lẽ là 福 “phúc” chép lầm)', ''),
 ('2-7', 7): (' (nguyên văn lặp lại chữ 太阴, có lẽ chép nhầm)', ''),
 ('2-10', 2): (' (nguyên văn ghi 初旺未平, có lẽ là 末平)', ''),
 ('3-19', 54): ('người năm Tý (?) mệnh', 'người năm Tý mệnh'),
 ('3-19', 66): ('đất Tý (?) Thìn Mão — sinh', 'ở Tý, Thìn, Mão (chữ Tý đáng ngờ, vì Tý là đất hãm của Thái Dương) — sinh'),
 ('3-19', 77): ('người năm Tý (?) sinh', 'người năm Tý sinh'),
 ('3-19', 220): ('ở Dần (?), Hỏa', 'ở Dần, Hỏa'),
 ('3-19', 234): ('Mão Hợi (?) thì', 'Mão Hợi thì'),
 ('3-13', 0): ('năm Quý (?), gặp', 'năm Quý, gặp'),
 ('2-8', 5): ('Thiên Đồng (có lẽ là Thiên Phủ)', 'Thiên Phủ'),
 ('2-10', 9): (' (nguyên văn 中未, có lẽ là 中末)', ''),
 ('3-19', 166): ('chủ (khốn?)', 'chủ khốn'),
}

BR = '丑寅卯辰巳午未申酉戌亥'
LOP = lambda s, i: s[i] if 0 <= i < len(s) else '□'
def am(z, i, r):
    if z[max(0, i-2):i+2] == '左右相佐': return 'tương'
    """Âm đúng của chữ z[i] (z là chuỗi chỉ gồm chữ Hán); r là âm đang ghi."""
    c, p, n = z[i], LOP(z, i-1), LOP(z, i+1); pp, nn = z[max(0, i-2):i], z[i+1:i+3]; w = z[max(0, i-4):i+5]
    if c == '丑': return 'sửu'
    if c == '空': return 'không'
    if c == '蜚': return 'phi'
    if c == '扶': return 'phù'
    if c == '孤': return 'cô'
    if c == '官': return 'quan'
    if c in '参參' and n == '差': return 'sâm'
    if c == '差' and p in '参參': return 'si'
    if c == '哭' and n == '逆': return 'khốc'
    if c == '分' and p in '无無有' and n not in '别別南': return 'phận'
    if c in '戍戌': return 'tuất'
    if c == '寅': return 'dần'
    if c == '己': return 'kỷ'
    if c == '巳': return 'tỵ'
    if c == '末': return 'mạt'
    if c == '未': return 'vị' if n in '免必足盡尽平充曾能' or nn == '行断' else 'mùi'
    if c == '子':
        if n in ('息', '女', '媳', '孙', '孫') or z[i:i+3] in ('子宮子', '子難奉'): return 'tử'
        if p and p in BR or n and n in BR: 
            if not (p in '夫妻男' ): return 'tý'
        if p in '甲丙戊庚壬' or pp in ('月起', '上起', '宫起', '起宫', '宫轮', '龙池', '命坐', '癸禄', '人命') and n not in '贵孙女': return 'tý'
        if p in '居在坐临于安庙旺陷轮起' and n not in '息女孙媳贵': return 'tý'
        if n in '宫宮时時年位' and p not in '夫妻男女贵弟童': return 'tý'
        if z[i:i+3] in ('子生人',) and p in '贤权': return 'tý'
        if z[i:i+3] in ('子又癸', '子无陷', '子安命', '子上起'): return 'tý'
        return 'tử'
    if c in '为為': return 'vi'
    if c == '更': return 'canh' if n in '改名迭漏' else 'cánh'
    if c == '娼': return 'xương'
    if c in '纵縱': return 'túng'
    if c == '受': return 'thụ'
    if c == '武': return 'vũ'
    if c == '堆': return 'đôi'
    if c == '幅': return 'bức'
    if c == '狠': return 'ngận'
    if c == '教' and p in '定管须須又更休莫': return 'giao'
    if c == '易': return 'dịch' if p == '贸' or w.find('善易') >= 0 else 'dị'
    if c in '数數' and (p in '顺順逆' or n in '至到之' and p not in '斗星天'): return 'sổ'
    if c in '乐樂' and p in '礼禮': return 'nhạc'
    if c in '长長' and (p in '年居之' or n in '兄'): return 'trưởng'
    if c == '降' and n in '七火': return 'hàng'
    if c == '干':
        if p in '十年天': return 'can'
        if n in '戌戍': return 'càn'
    if c in '臺台' and (p in '三中上下' or n == '座'): return 'thai'
    if c == '少' and (n == '年' or p == '年'): return 'thiếu'
    if c == '好' and n in '禮礼善訟游济施争爭忿飲饮酒赌勇博诈色高': return 'hiếu'
    if c == '好' and nn == '行驚': return 'hiếu'
    if c == '重':
        if n in '逢重叠拜九' or p in '两兩九重' : return 'trùng'
        if nn == '在看' or p in '厚敬持稳穩温威儀背灾殃狡贱極极至杀降' or n in '厚': return 'trọng'
        return r
    if c == '相':
        if p in '天府将將宰紫破旺入輔辅上帝众為为' or n in '貌佐根' or z[i:i+2] == '相王' or z[i:i+2] == '相為' or pp in ('为上',): return 'tướng'
        return 'tương'
    return r

SAO = {'紫微':1,'天机':1,'天機':1,'太阳':1,'太陽':1,'武曲':1,'天同':1,'廉贞':1,'廉貞':1,'天府':1,'太阴':1,'太陰':1,'贪狼':1,'貪狼':1,'巨门':1,'巨門':1,'天相':1,'天梁':1,'七杀':1,'七殺':1,'破军':1,'破軍':1,
 '文昌':1,'文曲':1,'左辅':1,'左輔':1,'右弼':1,'天魁':1,'天钺':1,'天鉞':1,'禄存':1,'祿存':1,'擎羊':1,'陀罗':1,'陀羅':1,'火星':1,'铃星':1,'鈴星':1,'地劫':1,'地空':1,'天空':1,'天马':1,'天馬':1,'化禄':1,'化祿':1,'化权':1,'化權':1,'化科':1,'化忌':1,
 '天刑':1,'天姚':1,'天哭':1,'天虚':1,'天虛':1,'天伤':1,'天傷':1,'天使':1,'红鸾':1,'紅鸞':1,'天喜':1,'龙池':1,'凤阁':1,'三台':1,'三臺':1,'八座':1,'台辅':1,'封诰':1,'恩光':1,'天贵':1,'斗君':1,'太岁':1,'太歲':1,'小限':0,'大限':0,
 '博士':1,'力士':1,'青龙':1,'小耗':1,'将军':1,'奏书':1,'飞廉':1,'蜚廉':1,'喜神':1,'病符':1,'大耗':1,'伏兵':1,'官府':1,'官符':1,'丧门':1,'吊客':1,'白虎':1,'截路空亡':1,'旬中空亡':1,'空亡':1,'咸池':1,'华盖':1,'孤辰':1,'寡宿':1,'劫杀':1,'长生':1,'沐浴':1,'冠带':1,'临官':1,'帝旺':1,
 '兄弟':1,'夫妻':1,'妻妾':1,'子女':1,'子息':1,'财帛':1,'財帛':1,'疾厄':1,'迁移':1,'遷移':1,'奴仆':1,'奴僕':1,'官禄':1,'官祿':1,'田宅':1,'福德':1,'父母':1,'北斗':1,'南斗':1,
 '紫府':1,'府相':1,'昌曲':1,'曲昌':1,'左右':1,'辅弼':1,'輔弼':1,'弼辅':1,'魁钺':1,'魁鉞':1,'羊陀':1,'陀羊':1,'火铃':1,'火鈴':1,'铃火':1,'空劫':1,'劫空':1,'日月':1,'机梁':1,'機梁':1,'巨日':1,'日巨':1,'巨机':1,'机巨':1,'机月同梁':1,'梁同机月':1,'同机月':1,'紫破':1,'紫贪':1,'贪武':1,'武贪':1,'贪廉':1,'廉贪':1,'廉杀':1,'梁同':1,'同梁':1,'阴阳':0,'禄马':1,'祿馬':1,'马禄':1,'科权禄':1,'科禄权':1,'权禄科':1,'权科禄':1,'权禄':1,'禄权':1,'科权':1,'权科':1,'科禄':1,'科權祿':1,'權祿':1,'羊火':1,'羊铃':1,'陀火':1,'陀杀':1,'贪月':1,'机月':1,'刑忌':1,'刑囚':0,'杀破':1,'紫武':1,'贪破':1,'贪贞':1,'贞巨':1,'阴杀':1,'杀阴':1,'阴巨':1,'武破':1,'破武':1,'武贞':1,'廉武':1,'廉武破':1,'贪破曲':1,'贞梁':1,'贪巨月昌':1,'武月':1,'羊刃':1,'火劫空贪':1,'贪火':1,'杀破昌贪':1,'昌贪':1,'守临官限':0,'福德':1,'身命':1,'命身':1,'二曲':0,
 '希夷':1,'玉蟾':1,'颜回':1,'顏回':1,'石崇':1,'彭祖':1,'李广':1,'仲由':1,'贾谊':1,'卜商':1,'孙膑':1,'赵高':1,'安禄山':1,'吕后':1,'仲尼':1,'邓通':1,'绿珠':1,'西施':1,'陶朱':1,'孟子':1,'子路':1,'罗洪先':1,'羅洪先':1,'陳希夷':1,'杨妃':1,'范冉':1,'项羽':1,'子羽':1}
KEYS = sorted(SAO, key=len, reverse=True)
CAN = '甲乙丙丁戊己庚辛壬癸'
def kieu(s):  # dấu kiểu cũ: hòa, họa, tọa, thủy
    for a, b in (('oà','òa'),('oá','óa'),('oả','ỏa'),('oã','õa'),('oạ','ọa'),('uỳ','ùy'),('uý','úy'),('uỷ','ủy'),('uỹ','ũy'),('uỵ','ụy'),('oè','òe'),('oé','óe')):
        s = re.sub(a + r'(?![a-zà-ỹ])', b, s)
    return re.sub(r'(?<=q)ùy', 'uỳ', re.sub(r'(?<=q)úy', 'uý', re.sub(r'(?<=q)ủy', 'uỷ', re.sub(r'(?<=q)ụy', 'uỵ', s))))

def hoa(z):
    H = [False] * len(z); i = 0
    while i < len(z):
        for k in KEYS:
            if z.startswith(k, i):
                if SAO[k]:
                    for j in range(len(k)): H[i+j] = True
                i += len(k); break
        else: i += 1
    return H

def main():
    dem = collections.Counter()
    for f in sorted(glob.glob(G + '/toan-thu-*.json')):
        d = json.load(open(f)); ch = d['id'][9:]
        for i, l in enumerate(d['lines']):
            if 'pre' in l: continue
            k = 'h' if 'h' in l else 'zh'
            for c, j, a, b, ha, hb, ly in SUA:
                if (c, j) == (ch, i) and a in l[k]:
                    l[k] = l[k].replace(a, b)
                    if len(a) != len(b): l['hv'] = l['hv'].replace(ha, hb)
                    l.setdefault('sua', []).append([a, b, ly]); dem['sửa chữ Hán'] += 1
            if '贪狠' in l[k]: l[k] = l[k].replace('贪狠', '贪狼'); dem['贪狠'] += 1
            if '戍' in l[k]: l[k] = l[k].replace('戍', '戌'); dem['戍'] += 1
            if (ch, i) in VI and l['vi'] != VI[ch, i]: l['vi'] = VI[ch, i]; dem['câu dịch'] += 1
            if (ch, i) in VI_THAY and VI_THAY[ch, i][0] in l['vi']: l['vi'] = l['vi'].replace(*VI_THAY[ch, i]); dem['câu dịch'] += 1
            gap = {}; q = 0   # chỗ nguyên văn cách khoảng: tên mục với câu, câu với chú
            for m in re.finditer(r'([\u4e00-\u9fff])|( +)(?=[\u4e00-\u9fff])', l[k]):
                if m[1]: q += 1
                elif q: gap[q] = ' — ' if ch == '3-19' or ch == '3-17' else ': '
            z = ''.join(HAN.findall(l[k])); ms = list(SYL.finditer(l['hv']))
            assert len(z) == len(ms), (ch, i, len(z), len(ms))
            H = hoa(z); out = []; pos = 0
            for t, m in enumerate(ms):
                r = m[0].lower()
                for c0, r0 in (('巨', 'cự'), ('机', 'cơ'), ('吉', 'cát'), ('福', 'phúc'), ('祥', 'tường'), ('武', 'vũ'), ('困', 'khốn'), ('逢', 'phùng'), ('禄', 'lộc'), ('狼', 'lang'), ('限', 'hạn') if z[t] == '限' else ('□', ''), ('機', 'cơ'), ('府', 'phủ'), ('戊', 'mậu'), ('祖', 'tổ'), ('祯', 'trinh')):
                    if z[t] == c0: r = r0
                n = kieu(am(z, t, r)); 
                if n != kieu(r): dem['âm ' + z[t]] += 1
                pre = l['hv'][pos:m.start()]
                if t in gap and not re.search(r'[.?!:;,—]', pre): pre = gap[t]
                dau = t == 0 or re.search(r'[.?!:;。：—]', pre)
                if H[t] or n in ('tý','sửu','dần','mão','thìn','tỵ','ngọ','mùi','dậu','tuất','hợi') and z[t] in '子丑寅卯辰巳午未酉戌亥' and z[t:t+1] and not (z[t] == '辰' and LOP(z, t-1) in '星时時良孤') or z[t] == '申' and n == 'thân' and LOP(z, t-1) != '自' or z[t] in CAN and n in ('giáp','ất','bính','đinh','mậu','kỷ','canh','tân','nhâm','quý') or dau:
                    n = n[0].upper() + n[1:]
                out.append(pre + n); pos = m.end()
            l['hv'] = ''.join(out) + l['hv'][pos:]
            l['vi'] = re.sub(r'\bhóa (Lộc|Quyền|Khoa|Kỵ)\b', r'Hóa \1', l['vi'])
        json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(sum(v for k, v in dem.items() if k.startswith('âm')), 'âm sửa'); print({k: v for k, v in dem.items() if not k.startswith('âm')}); print(sorted(((k[3:], v) for k, v in dem.items() if k.startswith('âm')), key=lambda x: -x[1]))
if __name__ == '__main__': main()
