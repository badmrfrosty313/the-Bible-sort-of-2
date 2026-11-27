import sys
from PIL import Image
# zoom.py in.png out.png x y w h scale  (coords in logical 480x270 space)
src, out, x, y, w, h, s = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:8])
im = Image.open(src)
k = im.width / 480
im = im.crop((int(x*k), int(y*k), int((x+w)*k), int((y+h)*k))).resize((w*s, h*s), Image.NEAREST)
im.save(out)
