#!/usr/bin/env python3
"""3D 뷰어에 칠할 기판 온도: 전류 3/5/7/9 Arms x 24/48 V x 냉각(0 없음, 1 판, 2 판 + 방열판 + 팬). src/thermal.py 의 어림을 그대로 쓴다. 2 mm 격자로 줄이고 0.5 C 단위로 담는다.
기판 겉면 그림(top.jpg, bottom.jpg)도 docs/board_*.png 에서 잘라 만든다. 그러니 release.sh 다음에 돌린다."""
import os, sys, json, base64, itertools; os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, 'src')
import numpy as np, thermal as t, cooling as k; from concurrent.futures import ProcessPoolExecutor
def one(c): s = k.solve(c[0], c[1], 25, 1, 1, 1) if c[2] == 2 else t.solve(c[0], c[1], 25, c[2]); return f'{c[0]}-{c[1]}-{c[2]}', {'w': round(float(s[0]), 1), 'tj': round(float(s[2])), 't': base64.b64encode((s[5] * 2).clip(0, 255).round().astype('u1').reshape(45, 2, 50, 2).max((1, 3)).tobytes()).decode()}
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as x: d = dict(x.map(one, itertools.product((3, 5, 7, 9), (24, 48), (0, 1, 2))))
    os.makedirs('out/3d/view', exist_ok=True); json.dump(d, open('out/3d/view/heat.json', 'w')); print({k: v['tj'] for k, v in d.items()})
    from PIL import Image
    for q in ('top', 'bottom'): i = Image.open(f'docs/board_{q}.png').convert('RGB'); w = i.size[0] / 102; i.crop((round(w), round(w), round(101 * w), round(91 * w))).resize((2400, 2160), Image.LANCZOS).save(f'out/3d/view/{q}.jpg', quality=86)   # 그림의 여백 1 mm 를 뺀다
