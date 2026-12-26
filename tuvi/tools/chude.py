#!/usr/bin/env python3
"""Xếp Tử Vi Đẩu Số Toàn Thư theo sao, theo cung, theo chủ đề -> data/books/toan-thu-chude.json
Chỉ là chỉ mục: mỗi mục trỏ về [chương, dòng đầu, dòng cuối]; chữ vẫn nằm ở các file chương."""
import json, glob, re, os, unicodedata
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
CH = {}
for f in glob.glob(D + '/books/toan-thu/toan-thu-*.json'):
    d = json.load(open(f)); CH[d['id'][9:]] = d
def slug(s):
    s = unicodedata.normalize('NFD', s.replace('đ', 'd').replace('Đ', 'D')); return re.sub(r'[^a-z]+', '-', ''.join(c for c in s if not unicodedata.combining(c)).lower()).strip('-')
# tên, chữ Hán, nhóm, 1-8, 2-1 (đầu), 3-19
S = [('Tử Vi','紫微','c',[(0,27)],0,[(0,24)]),('Thiên Cơ','天機','c',[(28,37)],22,[(55,64)]),('Thái Dương','太陽','c',[(38,46)],42,[(65,71),(79,92)]),('Vũ Khúc','武曲','c',[(47,49)],66,[(115,128)]),
 ('Thiên Đồng','天同','c',[(50,52)],88,[(49,54)]),('Liêm Trinh','廉貞','c',[(53,56)],108,[(148,161)]),('Thiên Phủ','天府','c',[(57,62)],134,[(25,32)]),('Thái Âm','太陰','c',[(63,65)],154,[(72,78),(79,92)]),
 ('Tham Lang','貪狼','c',[(66,68)],177,[(129,147)]),('Cự Môn','巨門','c',[(69,71)],198,[(162,180)]),('Thiên Tướng','天相','c',[(72,77)],220,[(33,36)]),('Thiên Lương','天梁','c',[(78,84)],241,[(37,48)]),
 ('Thất Sát','七殺','c',[(85,90)],259,[(181,195)]),('Phá Quân','破軍','c',[(91,92)],281,[(196,202)]),
 ('Văn Xương','文昌','t',[(93,97),(102,107)],304,[(93,97),(102,114)]),('Văn Khúc','文曲','t',[(98,101),(102,107)],320,[(98,101),(102,114)]),('Tả Phù','左輔','t',[(108,109)],338,[(230,239)]),('Hữu Bật','右弼','t',[(110,116)],351,[(230,239)]),
 ('Khôi Việt','魁鉞','t',[(117,121)],375,[(224,229)]),('Lộc Tồn','祿存','t',[(122,129)],361,[(240,247)]),('Thiên Mã','天馬','t',[(130,131)],460,[(248,251)]),
 ('Hóa Lộc','化祿','h',[(132,133)],465,[(252,262)]),('Hóa Quyền','化權','h',[(134,135)],473,[(252,262)]),('Hóa Khoa','化科','h',[(136,137)],484,[(252,262)]),('Hóa Kỵ','化忌','h',[(138,140)],495,[]),
 ('Kình Dương','擎羊','s',[(141,142),(145,151),(169,173)],381,[(203,215)]),('Đà La','陀羅','s',[(143,144),(145,151),(169,173)],398,[(216,217)]),('Hỏa Tinh','火星','s',[(152,159),(169,173)],414,[(218,220)]),('Linh Tinh','鈴星','s',[(160,168),(169,173)],421,[(221,223)]),
 ('Địa Kiếp','地劫','s',[(174,177)],437,[(263,267)]),('Địa Không','天空','s',[(174,177)],443,[(263,267)]),
 ('Thiên Thương, Thiên Sứ','傷使','k',[(178,180)],454,[(268,269)]),('Thiên Hình','天刑','k',[(181,186)],None,[]),('Thiên Diêu','天姚','k',[(187,192)],None,[]),('Thiên Khốc, Thiên Hư','哭虛','k',[(193,194)],None,[]),('Thái Tuế','太歲','k',[],511,[])]
NHOM = {'c':'14 chính tinh','t':'Sao tốt','h':'Tứ hóa','s':'Sát tinh','k':'Sao khác'}
GH = {'地劫入':'437','天空':'443'}
starts = sorted(x[4] for x in S if x[4] is not None) + [518]
Z = CH['2-1']['lines']
def menh(a):
    b = starts[starts.index(a)+1] - 1; o = {'menh': [], 'nam': [], 'nu': [], 'han': []}; k = 'menh'; s = a
    def cat(k, s, e):
        if e >= s: o[k].append(['2-1', s, e])
    for i in range(a, b+1):
        z = Z[i]['zh']
        if re.search('[诀訣]：?$', z):
            cat(k, s, i-1); s = i+1
            k = 'han' if '限' in z and '命' not in z else 'nam' if '男' in z else 'nu' if '女' in z else 'han' if '命限' in z else 'nam'
    cat(k, s, b); return o
# Hỏa Linh chung (428-436), Kiếp Không cùng vào hạn (451-453)
P = [('Huynh Đệ','2-2'),('Phu Thê','2-3'),('Tử Tức','2-4'),('Tài Bạch','2-5'),('Tật Ách','2-6'),('Thiên Di','2-7'),('Nô Bộc','2-8'),('Quan Lộc','2-9'),('Điền Trạch','2-10'),('Phúc Đức','2-11'),('Phụ Mẫu','2-12')]
O = '紫微 天机 太阳 武曲 天同 廉贞 天府 太阴 贪狼 巨门 天相 天梁 七杀 破军 文昌 文曲 左辅 右弼 禄存 擎羊 陀罗 火星 铃星 魁钺 斗君'.split()
VN = 'Tử Vi|Thiên Cơ|Thái Dương|Vũ Khúc|Thiên Đồng|Liêm Trinh|Thiên Phủ|Thái Âm|Tham Lang|Cự Môn|Thiên Tướng|Thiên Lương|Thất Sát|Phá Quân|Văn Xương|Văn Khúc|Tả Phù|Hữu Bật|Lộc Tồn|Kình Dương|Đà La|Hỏa Tinh|Linh Tinh|Khôi Việt|Đẩu Quân'.split('|')
RIENG = {('2-2',18):['Kình Dương','Linh Tinh'],('2-3',18):['Tả Phù','Hữu Bật'],('2-3',19):['Kình Dương','Đà La'],('2-3',21):['Khôi Việt'],('2-4',24):['Văn Xương'],('2-4',25):['Văn Khúc'],('2-4',27):['Kình Dương','Đà La'],
 ('2-6',20):['Kình Dương'],('2-6',21):['Kình Dương','Linh Tinh'],('2-7',0):['Tử Vi'],('2-11',21):['Kình Dương'],('2-11',22):['Đà La'],('2-11',23):['Hỏa Tinh'],('2-11',24):['Linh Tinh'],('2-11',26):['Chung']}
for i in range(27, 37): RIENG['2-9', i] = ['Chung']
for c, n in (('2-4', 4), ('2-6', 1), ('2-12', 4)):
    for i in range(n): RIENG[c, i] = ['Chung']
cung = []
for ten, c in P:
    p = -1; cur = None; m = []
    for i, l in enumerate(CH[c]['lines']):
        z = l['zh']
        if (c, i) in RIENG:
            cur = RIENG[c, i]
            if cur[0] in VN: p = max(p, VN.index(cur[0])) if c != '2-6' else p
            m.append([cur, i]); continue
        k = next((k for k in range(len(O)) if z.startswith(O[k]) and z[2:3] != '同' and (k > p or c == '2-4')), None)
        if k is not None: p = k; cur = [VN[k]]
        assert cur, (c, i)
        m.append([cur, i])
    cung.append({'ten': ten, 'slug': slug(ten), 'ch': c, 'm': m})
sang = json.load(open(D + '/db/dosang.json')); info = {x['ten']: x for x in json.load(open(D + '/db/sao.json'))}
sao = []
for ten, zh, nh, a, b, c in S:
    o = {'ten': ten, 'zh': zh, 'slug': slug(ten), 'nhom': NHOM[nh]}
    if ten in sang and sang[ten]['toanthu']: o['sang'] = sang[ten]['toanthu']; o['sn'] = sang[ten]['nguon']
    if ten in info: o['hanh'] = info[ten].get('hanh'); o['chu'] = info[ten].get('chu'); o['hoa'] = info[ten].get('hoa')
    muc = {'goc': [['1-8', *x] for x in a]}
    if b is not None: muc.update(menh(b))
    if ten == 'Hỏa Tinh': m2 = menh(421); [muc[k].extend(v for v in m2[k] if v[1] >= 428) for k in ('nam', 'nu', 'han')]
    if ten == 'Địa Kiếp': muc['han'].append(['2-1', 452, 453])
    muc['phu'] = [['3-19', *x] for x in c]
    o['muc'] = {k: v for k, v in muc.items() if v}
    q = [[x['slug'], [i for t, i in x['m'] if ten in t]] for x in cung]; o['cung'] = [x for x in q if x[1]]
    sao.append(o)
de = [('phu', 'Phú gốc', 'Những bài phú người xưa học thuộc trước tiên.', ['1-1','1-9','1-10','1-2','1-7']),
 ('cach', 'Cách cục', 'Các cách giàu, sang, nghèo hèn và sao hợp hay phá ở từng cung.', ['1-17','1-16','1-18','1-19','1-12','1-13','1-14','1-15','1-11']),
 ('nguyen-tac', 'Nguyên tắc xem số', 'Xem theo thứ tự nào, cân cát hung ra sao.', ['3-0','3-1','3-2','1-3','1-4','1-5','1-6','3-3','3-9','3-14']),
 ('han', 'Xem vận hạn', 'Đại hạn, tiểu hạn, Thái Tuế.', ['3-10','3-11','3-12','3-13','3-15','3-16','3-17','3-18']),
 ('lap-so', 'Lập lá số', 'Cách an Mệnh Thân, an sao, định giờ sinh.', ['2-0','3-7','3-5','3-6']),
 ('khac', 'Phần khác', 'Bài tựa, số trẻ nhỏ, và các chương hỏi đáp, luận sao đọc liền.', ['1-0','3-4','3-8','1-8','2-1','3-19'])]
co = {c for x in de for c in x[3]} | {c for _, c in P}
assert co == set(CH), set(CH) ^ co
sua = [[c, i, *x] for c in sorted(CH, key=lambda s: tuple(map(int, s.split('-')))) for i, l in enumerate(CH[c]['lines']) for x in l.get('sua', [])]
json.dump({'sao': sao, 'cung': [{**x, 'm': x['m']} for x in cung], 'de': [{'slug': a, 'ten': b, 'd': c, 'ch': e} for a, b, c, e in de], 'sua': sua}, open(D + '/books/toan-thu-chude.json', 'w'), ensure_ascii=False, separators=(',', ':'))
# kiểm: mọi dòng của 2-1, 1-8 và 3-19 (phần sao) đều có chỗ
for c, n in (('1-8', 195), ('2-1', 518), ('3-19', 270)):
    s = {i for o in sao for v in o['muc'].values() for r in v if r[0] == c for i in range(r[1], r[2]+1)}
    print(c, 'chưa xếp:', [i for i in range(n) if i not in s][:80] if c != '2-1' else [(i, Z[i]['zh'][:10]) for i in range(n) if i not in s and not re.search('[诀訣]：?$', Z[i]['zh'])])
print(len(sao), 'sao;', len(cung), 'cung;', len(sua), 'chỗ sửa')
for o in sao: print(o['ten'], {k: [r[1:] for r in v] for k, v in o['muc'].items()}, len(o['cung'])) if o['ten'] in ('Tử Vi','Hỏa Tinh','Linh Tinh','Địa Kiếp','Địa Không','Hóa Lộc','Khôi Việt','Thái Tuế','Thiên Lương') else None
