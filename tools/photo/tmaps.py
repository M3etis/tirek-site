# Карты порядка сборки интерьера (0 — проявляется первым, 1 — последним), 688×384, PGM.
import math, sys
W, H = 688, 384
WX0, WX1, WY0, WY1 = 955/5504, 4560/5504, 531/3072, 2327/3072
CX0, CX1 = 590/5504, 4934/5504
CY_SIDE = 346/3072

def floor_y(x):
    if x < WX0: return (2496 + (2327 - 2496) * (x / WX0)) / 3072
    if x > WX1: return (2327 + (2516 - 2327) * ((x - WX1) / (1 - WX1))) / 3072
    return WY1

def zone(x, y):
    fy = floor_y(x)
    if y >= fy: return 'floor'
    if WX0 <= x <= WX1 and WY0 <= y < WY1: return 'window'
    if (CX0 <= x <= CX1 and y < WY0) or y < CY_SIDE: return 'ceil'
    return 'wall'

def h(i, j, s):
    n = (i * 374761393 + j * 668265263 + s * 2147483647) & 0xffffffff
    n = (n ^ (n >> 13)) * 1274126177 & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535

def vnoise(x, y, f, s):
    X, Y = x * f, y * f
    i, j = int(X), int(Y)
    u, v = X - i, Y - j
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    a, b, c, d = h(i, j, s), h(i + 1, j, s), h(i, j + 1, s), h(i + 1, j + 1, s)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v

def fbm(x, y, s):
    return 0.55 * vnoise(x, y, 6, s) + 0.3 * vnoise(x, y, 14, s + 1) + 0.15 * vnoise(x, y, 32, s + 2)

def rows(x, y, n, t0, t1):
    fy = floor_y(x)
    d = (y - fy) / max(1e-6, 1 - fy)
    d = d ** 0.7  # ряды ближе к камере крупнее
    r = min(n - 1, int(d * n))
    return t0 + (t1 - t0) * (r + x) / n

def read_pgm(path):
    data = open(path, 'rb').read()
    parts = data.split(maxsplit=4)
    w, h_, mx = int(parts[1]), int(parts[2]), int(parts[3])
    px = parts[4]
    return [px[k] / mx for k in range(w * h_)]

diff = read_pgm(sys.argv[1])

def t12(x, y):
    z = zone(x, y); n = (fbm(x, y, 1) - 0.5) * 0.12
    if z == 'window': return 0.5
    if z == 'wall': return 0.04 + 0.5 * (1 - (y - CY_SIDE) / (floor_y(x) - CY_SIDE)) + n
    if z == 'ceil': return 0.6 + 0.35 * (WY0 - y) / WY0 + n
    fy = floor_y(x); d = (y - fy) / (1 - fy)
    return 0.22 + 0.62 * d + n

def t23(x, y):
    z = zone(x, y); n = (fbm(x, y, 3) - 0.5) * 0.1
    if z == 'window': return 0.5
    if z == 'wall': return 0.03 + 0.4 * x + n
    if z == 'ceil': return 0.1 + 0.3 * x + n
    return rows(x, y, 16, 0.32, 0.97)

# Зоны мебели в кадре (превью 1400×781): диван, столик, дерево, торшер, приставной столик, шторы, ковёр
OBJ = [(418, 470, 985, 652, 0.0), (540, 600, 862, 748, 0.08), (1105, 220, 1395, 632, 0.2), (60, 340, 170, 625, 0.26),
       (980, 530, 1070, 648, 0.14), (115, 120, 275, 605, 0.3), (1125, 120, 1290, 605, 0.3), (0, 625, 220, 745, 0.18)]

def obj_box(x, y):
    px, py = x * 1400, y * 781
    for x0, y0, x1, y1, d in OBJ:
        if x0 <= px <= x1 and y0 <= py <= y1: return y0 / 781, y1 / 781, d
    return None

def t34(x, y, dv):
    z = zone(x, y)
    o = obj_box(x, y)
    # мебель важнее зоны окна и порога разницы: бежевый диван по тону близок к виду за стеклом,
    # и без этого его части растворялись бы целиком вместе с окном
    if o is not None:
        y0, y1, d = o
        up = (y1 - y) / max(1e-6, y1 - y0)
        if d == 0.3: up = 1 - up  # шторы опускаются сверху, остальное собирается от пола
        # вещи по очереди, каждая растёт фронтом с неровной кромкой
        return 0.3 + d + 0.3 * up + 0.08 * fbm(x, y, 7)
    if z == 'window': return 0.55
    if z == 'floor': return rows(x, y, 12, 0.02, 0.45)
    return 0.2 + 0.5 * y + (fbm(x, y, 5) - 0.5) * 0.1  # подсветка потолка и стены

def write(name, fn):
    out = bytearray()
    for j in range(H):
        for i in range(W):
            x, y = (i + 0.5) / W, (j + 0.5) / H
            v = fn(x, y, diff[j * W + i]) if fn is t34 else fn(x, y)
            out.append(max(0, min(255, int(round(v * 255)))))
    open(name, 'wb').write(b'P5\n%d %d\n255\n' % (W, H) + bytes(out))

write('t12.pgm', t12)
write('t23.pgm', t23)
write('t34.pgm', t34)
print('ok')
