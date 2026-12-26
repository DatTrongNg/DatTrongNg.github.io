#!/usr/bin/env python3
"""Học bảng vector từ lời sách, rồi ghi vào data/db: vector.json, dao.json (chưa có mốc phân vị), cột b của sao_cung và menh_chi.

    pip install numpy scipy autograd
    python3 tuvi/tools/hoc.py          # học, kiểm tra trên câu để riêng, ghi bảng
    node tuvi/tools/hieuchuan.js       # sau đó tính trọng số cách cục và các mốc phân vị

Dữ liệu học
  1. sao_cung.json: mỗi dòng là một câu của Toàn Thư quyển 2 (sao, sao cùng cung, sát, cát, độ sáng, cung) kèm nhãn v:
     1 sách khen, -1 sách chê, 0 nửa khen nửa chê, null câu không khen không chê (đếm số anh em, tuổi vợ...).
  2. menh_chi.json: câu ở cung Mệnh theo can năm. Trong cùng một sao, một cung, can được khen phải cao điểm hơn can không nhắc, hơn can bị chê.
     Can năm quyết định chỗ của Lộc Tồn, Kình Đà, tứ hóa, nên phần này cho biết xung chiếu, tam hợp, nhị hợp nặng bao nhiêu so với bản cung.
     (Khôi Việt cũng theo can năm, nhưng thử thì chúng không giúp đoán đúng thêm câu nào ở đây, nên để hai sao này học từ các câu ở mục 1.)
Mô hình
  điểm = hệ cung + u(cung) · Σ [ vector sao + sáng × phần sáng − hãm × phần hãm + vector bộ đôi ]; xác suất khen/chê theo hồi quy thứ bậc, có chuẩn hóa để sao ít câu không bị đẩy quá xa.
Kiểm tra: chia câu thành 5 phần theo (cung, nhóm chính tinh); hai câu nói cùng một bộ sao ở cùng cung luôn nằm chung một phần."""
import json, math, os, random, sys
import autograd.numpy as np, numpy as onp
from autograd import value_and_grad
from scipy.optimize import minimize

DB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'db')
doc = lambda f: json.load(open(os.path.join(DB, f + '.json'), encoding='utf8'))
SC, MC, DS = doc('sao_cung'), doc('menh_chi'), doc('dosang')
BR = 'Tý,Sửu,Dần,Mão,Thìn,Tỵ,Ngọ,Mùi,Thân,Dậu,Tuất,Hợi'.split(',')
ST = 'Giáp,Ất,Bính,Đinh,Mậu,Kỷ,Canh,Tân,Nhâm,Quý'.split(',')
BAC = ['Tử Vi', 'Thiên Cơ', 'Thái Dương', 'Vũ Khúc', 'Thiên Đồng', 'Liêm Trinh']
NAM = ['Thiên Phủ', 'Thái Âm', 'Tham Lang', 'Cự Môn', 'Thiên Tướng', 'Thiên Lương', 'Thất Sát', 'Phá Quân']
CH = BAC + NAM
CAT = ['Tả Phù', 'Hữu Bật', 'Văn Xương', 'Văn Khúc', 'Thiên Khôi', 'Thiên Việt', 'Lộc Tồn']
HOA = ['Hóa Lộc', 'Hóa Quyền', 'Hóa Khoa', 'Hóa Kỵ']
SAT = ['Kình Dương', 'Đà La', 'Hỏa Tinh', 'Linh Tinh', 'Địa Không', 'Địa Kiếp']
KHAC = ['Đại Hao', 'Tiểu Hao', 'Tuần', 'Triệt', 'Kiếp Sát', 'Thiên Mã']
S = CH + CAT + HOA + SAT + KHAC
IX = {s: i for i, s in enumerate(S)}
n = len(S)
CUNG = 'Mệnh,Phụ Mẫu,Phúc Đức,Điền Trạch,Quan Lộc,Nô Bộc,Thiên Di,Tật Ách,Tài Bạch,Tử Tức,Phu Thê,Huynh Đệ'.split(',')
# cung hỏi về chiều nào: Quý, Phú, Phúc, Hòa
U = onp.array([[.3, .3, .25, .15], [0, 0, 0, 1], [0, 0, 1, 0], [0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 0, 1], [.4, .3, .3, 0], [0, 0, 1, 0], [0, 1, 0, 0], [0, 0, 0, 1], [0, 0, 0, 1], [0, 0, 0, 1]])

# ---------- vị trí chính tinh, độ sáng ----------
def vitri(t):
    p = {s: (t - o) % 12 for s, o in zip(BAC, (0, 1, 3, 4, 5, 8))}
    f = (4 - t) % 12
    p.update({s: (f + o) % 12 for s, o in zip(NAM, (0, 1, 2, 3, 4, 5, 6, 10))})
    return p
POS = [vitri(t) for t in range(12)]
PAIR = sorted({(a, b) for P in POS for i, a in enumerate(CH) for b in CH[i + 1:] if P[a] == P[b]}, key=lambda x: (CH.index(x[0]), CH.index(x[1])))
PI = {p: i for i, p in enumerate(PAIR)}
def sang(s, p):
    L = [{'M': (1, 0), 'V': (.75, 0), 'D': (.4, 0), 'B': (0, 0), 'H': (0, 1)}[DS[s][k][p].upper()] for k in ('trang', 'toanthu') if s in DS and DS[s].get(k) and DS[s][k][p] != '-']
    return tuple(sum(x[i] for x in L) / len(L) for i in (0, 1)) if L else (0., 0.)
G0 = onp.array([[sang(s, p) for p in range(12)] for s in S])
G = G0 - G0.mean(1, keepdims=True)  # tính từ mức trung bình 12 cung: câu không nói độ sáng thì phần này bằng 0
def sangTB(s, b, P=None):          # trung bình phần sáng, phần hãm ở các cung mà câu nói tới
    P = list(range(12)) if P is None else P
    if b is not None:
        P = [p for p in P if (G0[IX[s]][p, 1] >= .5 if b == 'H' else G0[IX[s]][p, 0] >= .4)] or P
    return G[IX[s]][P].mean(0)

# ---------- câu sao ở cung → đặc trưng ----------
# "Thêm Kình Đà Hỏa Linh Không Kiếp thì..." là gặp bao nhiêu sao trong nhóm? Trên lá ngẫu nhiên, cung đã có ít nhất một thì trung bình có 1,23 sát, 1,31 cát.
# Sách không nói rõ, nên ở các bảng học lại hai số này được cho chạy từ 1 tới 2.
NC, NS = 1.31, 1.23
R = []
for i, e in enumerate(SC):
    if e['v'] is None or e['s'][0] == 'Đẩu Quân': continue
    ds = [s for s in e['s'] if s in IX]
    if not ds: continue
    x, g, pr, nh2 = onp.zeros(n), onp.zeros((n, 2)), onp.zeros(len(PAIR)), {}
    dong = [z for z in e.get('dong', []) if z in IX]
    for s in ds:
        w = 1 / len(ds); x[IX[s]] += w
        chi = [BR.index(z) for z in e['chi']] if 'chi' in e else None
        if s in CH and dong and dong[0] in CH:
            for z in dong:
                P = [p[s] for p in POS if p[s] == p[z]] or None; ww = w / len(dong)
                if chi and P: P = [q for q in P if q in chi] or P
                x[IX[z]] += ww; g[IX[z]] += ww * sangTB(z, None, P); g[IX[s]] += ww * sangTB(s, e.get('sang'), P)
                k = tuple(sorted((s, z), key=CH.index))
                if k in PI: pr[PI[k]] += ww
        else:
            g[IX[s]] += w * sangTB(s, e.get('sang'), chi)
            for z in dong: x[IX[z]] += w / len(dong); g[IX[z]] += w / len(dong) * sangTB(z, None)
    for k in ('sat', 'cat'):
        nh2[k] = onp.zeros(n); L = [z for q in e.get(k, []) for z in (q if isinstance(q, list) else [q]) if z in IX]
        for z in L: nh2[k][IX[z]] += 1 / len(L)
    R.append(dict(i=i, c=CUNG.index(e['c']), x=x, xs=nh2['sat'], xc=nh2['cat'], g=g, pr=pr, y=e['v'], nh=(e['c'], frozenset([z for z in ds + dong if z in CH]) or frozenset(ds))))
def tuongtac(x):                   # Tham Lang, Vũ Khúc gặp riêng Hỏa Linh thì sách khen (ở Tài, Quan, Điền, Phúc; không có câu nào về người thân nên không tính cho chiều Hòa)
    if x[IX['Địa Không']] > 0 or x[IX['Đà La']] > 0: return (0., 0.)
    h = x[IX['Hỏa Tinh']] + x[IX['Linh Tinh']]
    return (min(1, x[IX['Tham Lang']]) * h, min(1, x[IX['Vũ Khúc']]) * h)
X0, XS, XC, GG, PR = (onp.array([r[k] for r in R]) for k in ('x', 'xs', 'xc', 'g', 'pr'))
def ghep(ns, nc):
    global X, IT
    X = X0 + ns * XS + nc * XC; IT = onp.array([tuongtac(x) for x in X])
ghep(NS, NC)
C, YY = onp.array([r['c'] for r in R]), onp.array([r['y'] for r in R])
UU = U[C]

# ---------- câu theo can năm ở Mệnh → cặp so sánh ----------
LT = [2, 3, 5, 6, 5, 6, 8, 9, 11, 0]
TH = [["Liêm Trinh", "Phá Quân", "Vũ Khúc", "Thái Dương"], ["Thiên Cơ", "Thiên Lương", "Tử Vi", "Thái Âm"], ["Thiên Đồng", "Thiên Cơ", "Văn Xương", "Liêm Trinh"], ["Thái Âm", "Thiên Đồng", "Thiên Cơ", "Cự Môn"], ["Tham Lang", "Thái Âm", "Hữu Bật", "Thiên Cơ"], ["Vũ Khúc", "Tham Lang", "Thiên Lương", "Văn Khúc"], ["Thái Dương", "Vũ Khúc", "Thái Âm", "Thiên Đồng"], ["Cự Môn", "Thái Dương", "Văn Khúc", "Văn Xương"], ["Thiên Lương", "Tử Vi", "Thiên Phủ", "Vũ Khúc"], ["Phá Quân", "Cự Môn", "Thái Âm", "Tham Lang"]]
def quanh(t, can, b):
    P = dict(POS[t]); P['Lộc Tồn'], P['Kình Dương'], P['Đà La'] = LT[can], (LT[can] + 1) % 12, (LT[can] - 1) % 12
    P.update({h: POS[t][s] for h, s in zip(HOA, TH[can]) if s in POS[t]})
    F, Gx = onp.zeros((4, n)), onp.zeros((4, n, 2))
    for r, q in zip([0, 1, 2, 2, 3], [b, (b + 6) % 12, (b + 4) % 12, (b + 8) % 12, (1 - b) % 12]):
        for s, p in P.items():
            if p == q: F[r, IX[s]] += 1; Gx[r, IX[s]] += G[IX[s], q]
    return F, Gx
QF, QG, CAP, NHQ, O10 = [], [], [], [], []
for j, e in enumerate(MC):
    if e['s'] not in CH: continue
    for ch in e['chi']:
        b = BR.index(ch); t = [k for k in range(12) if POS[k][e['s']] == b][0]; k0 = len(QF); O10.append((j, ch, k0))
        for can in range(10): a, g = quanh(t, can, b); QF.append(a); QG.append(g)
        T, A = [ST.index(z) for z in e['tot']], [ST.index(z) for z in e['xau']]
        O = [z for z in range(10) if z not in T and z not in A]
        pp = [(u, v) for u in T for v in A + O] + [(u, v) for u in O for v in A]
        for u, v in pp: CAP.append((k0 + u, k0 + v, 1 / len(pp) * min(4, len(pp) ** .5))); NHQ.append(j)
QF, QG, NHQ = onp.array(QF), onp.array(QG), onp.array(NHQ)
CA, CW = onp.array([c[:2] for c in CAP]), onp.array([c[2] for c in CAP])

# ---------- mô hình ----------
SP = [('a', (n,)), ('dev', (n, 4)), ('ga', (len(PAIR),)), ('gd', (len(PAIR), 4)), ('k', (n,)), ('lr', (1,)), ('lh', (1,)), ('b', (12,)), ('th', (2,)), ('al', (3,)), ('hl', (2,))]
TAU = {'dev': .5, 'ga': 1.2, 'gd': .3, 'k': .35}      # chọn bằng kiểm tra chéo; vùng quanh đây kết quả gần như nhau
NP = sum(int(onp.prod(s)) for _, s in SP)
def tach(p):
    o, i = {}, 0
    for k, s in SP: m = int(onp.prod(s)); o[k] = p[i:i + m].reshape(s); i += m
    return o
A0, AS = onp.zeros(n), onp.ones(n)                   # điểm xuất phát: chính tinh 0, cát dương, sát âm
for L, v, sd in ((CAT, [.7] * 7, .5), (HOA, [1, .7, .7, -1], .5), (SAT, [-.8] * 6, .5), (KHAC, [-.4, -.3, -.4, -.6, -.4, .3], .3)):
    for s, z in zip(L, v): A0[IX[s]], AS[IX[s]] = z, sd
DOI = [(IX[a], IX[b]) for a, b in (('Thiên Khôi', 'Thiên Việt'), ('Địa Không', 'Địa Kiếp'), ('Đại Hao', 'Tiểu Hao'))]   # sách luôn nói cả đôi
sig = lambda x: 1 / (1 + np.exp(-x))
def dung(o):
    a1 = sig(o['al'][0]); a2 = a1 * sig(o['al'][1]); a3 = a2 * sig(o['al'][2])     # bản cung ≥ xung ≥ tam hợp ≥ nhị hợp
    return o['a'][:, None] + o['dev'], np.exp(o['lr'][0] + o['k']), np.exp(o['lh'][0] + o['k']), o['ga'][:, None] + o['gd'], (1., a1, a2, a3)
def diemDong(o, I):
    v, rk, hk, pv, _ = dung(o); u = UU[I]
    return np.sum(np.dot(X[I], v) * u, 1) + np.dot(GG[I][:, :, 0], rk) - np.dot(GG[I][:, :, 1], hk) + np.sum(np.dot(PR[I], pv) * u, 1) + np.dot(IT[I], o['hl']) * (1 - u[:, 3]) + o['b'][C[I]]
def diemCan(o):
    v, rk, hk, pv, al = dung(o); w = np.dot(v, U[0]); t = 0
    for r in range(4): t = t + al[r] * (np.dot(QF[:, r], w) + np.dot(QG[:, r, :, 0], rk) - np.dot(QG[:, r, :, 1], hk))
    return t
ls = lambda x: -np.logaddexp(0, -x)
def nguong(o): return o['th'][0], o['th'][0] + np.exp(o['th'][1])
def mat(p, I, cap):
    o = tach(p); s = diemDong(o, I); y = YY[I]; t1, t2 = nguong(o)
    pm = sig(s - t1) - sig(s - t2)
    L = -np.sum(np.where(y == 1, ls(s - t2), 0) + np.where(y == -1, ls(t1 - s), 0) + np.where(y == 0, np.log(np.maximum(pm, 1e-9)), 0))
    q = diemCan(o); L = L - np.sum(CW[cap] * ls(q[CA[cap, 0]] - q[CA[cap, 1]]))
    pen = np.sum(((o['a'] - A0) / AS) ** 2) + sum(np.sum((o[k] / t) ** 2) for k, t in TAU.items()) + (o['lr'][0] / .5) ** 2 + (o['lh'][0] / .5) ** 2 + np.sum(o['b'] ** 2) + np.sum(o['th'] ** 2) / 4
    pen = pen + np.sum((o['al'] - np.array([.4, .8, 0.])) ** 2) + np.sum((o['hl'] - 1.) ** 2) / 2 + sum(((o['a'][i] - o['a'][j]) / .1) ** 2 for i, j in DOI)
    return L + .5 * pen
def hoc(I, cap, it=800):
    p0 = onp.zeros(NP); tach(p0)['a'][:] = A0
    return minimize(value_and_grad(lambda p: mat(p, I, cap)), p0, jac=True, method='L-BFGS-B', options=dict(maxiter=it)).x

# ---------- kiểm tra trên câu để riêng ----------
def auc(s, y):
    a, b = s[y == 1], s[y == -1]; r = onp.argsort(onp.argsort(onp.concatenate([a, b]))) + 1
    return (r[:len(a)].sum() - len(a) * (len(a) + 1) / 2) / (len(a) * len(b))
def kiemtra(K=5, lan=5):
    out = []
    for sd in range(lan):
        rd = random.Random(sd); ks = sorted({r['nh'] for r in R}, key=lambda z: (z[0], sorted(z[1]))); rd.shuffle(ks); f = {z: i % K for i, z in enumerate(ks)}; f = onp.array([f[r['nh']] for r in R])
        cs = sorted(set(NHQ.tolist())); rd.shuffle(cs); fq = {z: i % K for i, z in enumerate(cs)}; fq = onp.array([fq[z] for z in NHQ])
        s, d, tq = onp.zeros(len(R)), onp.zeros(len(R)), 0
        for k in range(K):
            te = onp.where(f == k)[0]; o = tach(hoc(onp.where(f != k)[0], onp.where(fq != k)[0], 400)); t1, t2 = nguong(o); z = diemDong(o, te); s[te] = z - (t1 + t2) / 2
            P1, P0 = sig(z - t2), sig(z - t1); d[te] = onp.array([1, 0, -1])[onp.argmax(onp.array([P1, P0 - P1, 1 - P0]), 0)]
            q = diemCan(o); m = fq == k; tq += ((q[CA[m, 0]] > q[CA[m, 1]]) * CW[m]).sum()
        ro = YY != 0; out.append((onp.mean(d == YY), onp.mean((s[ro] > 0) == (YY[ro] > 0)), auc(s, YY), tq / CW.sum()))
    return onp.mean(out, 0)

# ---------- phần bù của từng câu ----------
def bu(p):
    o = tach(p); t1, t2 = nguong(o); g = onp.linspace(-3, 3, 601)
    for e in SC: e.pop('b', None)
    for r, z in zip(R, diemDong(o, onp.arange(len(R)))):
        P1, P0 = sig(z + g - t2), sig(z + g - t1); L = onp.log(onp.maximum({1: P1, -1: 1 - P0, 0: P0 - P1}[r['y']], 1e-12)) - g * g / 2
        b = round(float(g[onp.argmax(L)]), 2)
        if b: SC[r['i']]['b'] = b
    q = diemCan(o)
    for e in MC: e.pop('b', None)
    for j, ch, k0 in O10:
        e, z = MC[j], q[k0:k0 + 10]; T, A = [ST.index(a) for a in e['tot']], [ST.index(a) for a in e['xau']]; O = [a for a in range(10) if a not in T and a not in A]
        pp = [(u, v, len(T) * (len(A) + len(O))) for u in T for v in A + O] + [(u, v, len(O) * len(A)) for u in O for v in A]
        if not pp: continue
        iu, iv, w = (onp.array([a[i] for a in pp]) for i in range(3)); w = max(len(T), len(A)) / w
        f = lambda x: -np.sum(w * ls((z + x)[iu] - (z + x)[iv])) + .5 * np.sum(x ** 2)
        e.setdefault('b', {})[ch] = [round(float(a), 2) for a in minimize(value_and_grad(f), onp.zeros(10), jac=True, method='L-BFGS-B').x]

r3 = lambda a: [round(float(x), 3) for x in a]
def ghi(f, o):                     # mảng: mỗi phần tử một dòng
    t = '[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in o) + '\n]\n' if isinstance(o, list) else json.dumps(o, ensure_ascii=False, separators=(',', ':'))
    open(os.path.join(DB, f + '.json'), 'w', encoding='utf8').write(t)

if __name__ == '__main__':
    print(f'{len(R)} câu có nhãn, {len(CA)} cặp can năm, {NP} tham số')
    m = kiemtra(); print('câu để riêng: đúng cả ba nhóm %.1f%%, đúng khen/chê %.1f%%, AUC %.3f, can năm %.1f%%' % (100 * m[0], 100 * m[1], m[2], 100 * m[3]))
    TC, TCA = onp.arange(len(R)), onp.arange(len(CA)); p = hoc(TC, TCA, 2000); o = tach(p); v, rk, hk, pv, al = dung(o)
    cu = doc('vector')['sao'] if os.path.exists(os.path.join(DB, 'vector.json')) else {}
    phu = {s: z for s, z in cu.items() if not z.get('hoc')} or json.load(open(sys.argv[1], encoding='utf8'))
    sao = {s: {'v': r3(v[i]), **({'s': round(float(rk[i]), 3), 'h': round(float(hk[i]), 3)} if G0[i].any() else {}), 'hoc': 1} for i, s in enumerate(S)}
    ghi('vector', {'ghichu': 'Vector 4 chiều của từng sao, học từ lời khen chê của Toàn Thư bằng tools/hoc.py. s: cộng khi sáng (miếu 1, vượng 0,75, đắc 0,4), h: trừ khi hãm, cả hai tính từ mức trung bình 12 cung của chính sao ấy. Sao có hoc = 1 là học được; các phụ tinh còn lại sách không đủ câu nên đặt nhỏ theo nghĩa Nam phái.',
                   'chieu': ['Quý', 'Phú', 'Phúc', 'Hòa'], 'sao': {**sao, **phu}, 'doi': {f'{a}|{b}': r3(pv[i]) for i, (a, b) in enumerate(PAIR)}, 'hl': r3(o['hl']),
                   'cung': {c: {'u': U[i].tolist(), 'b': round(float(o['b'][i]), 3)} for i, c in enumerate(CUNG)}, 'al': r3(al), 'nguong': r3(nguong(o)),
                   'kiemtra': {'cau': len(R), 'cap': len(CA), 'baNhom': round(float(m[0]), 3), 'khenChe': round(float(m[1]), 3), 'auc': round(float(m[2]), 3), 'can': round(float(m[3]), 3)}})
    bu(p); ghi('sao_cung', SC); ghi('menh_chi', MC)
    # 40 bảng học lại từ các câu lấy mẫu có hoàn lại
    ks = sorted({r['nh'] for r in R}, key=lambda z: (z[0], sorted(z[1]))); Gi = {k: [i for i, r in enumerate(R) if r['nh'] == k] for k in ks}; cs = sorted(set(NHQ.tolist())); Ci = {k: onp.where(NHQ == k)[0].tolist() for k in cs}
    rg = onp.random.default_rng(7); bo = []
    for _ in range(40):
        ghep(*onp.exp(rg.uniform(0, math.log(2), 2)))
        q = tach(hoc(onp.array([i for k in rg.integers(0, len(ks), len(ks)) for i in Gi[ks[k]]]), onp.array([i for k in rg.integers(0, len(cs), len(cs)) for i in Ci[cs[k]]]), 600)); a, b, c, d, e = dung(q)
        bo.append({'sao': [[round(float(z), 2) for z in (*a[i], b[i] if G0[i].any() else 0, c[i] if G0[i].any() else 0)] for i in range(n)], 'doi': [[round(float(z), 2) for z in d[i]] for i in range(len(PAIR))], 'hl': [round(float(z), 2) for z in q['hl']], 'b': [round(float(z), 2) for z in q['b']], 'al': r3(e)})
    ghi('dao', {'ghichu': '40 bảng vector học lại: câu sách lấy mẫu có hoàn lại, số sát/cát trong một câu và các quy ước (qu) cho dao động. Dùng để xem mức của một cung có giữ nguyên không.', 'bo': bo})
    print('quan hệ (bản cung, xung chiếu, mỗi cung tam hợp, nhị hợp):', r3(al), '| 10–90%:', onp.quantile(onp.array([b['al'] for b in bo]), [.1, .9], 0).round(2).tolist())
