import sys
from PIL import Image
out, cols, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims=[Image.open(f).convert('RGB').resize((640,360), Image.NEAREST) for f in files]
rows=(len(ims)+cols-1)//cols
g=Image.new('RGB',(640*cols,360*rows))
for i,im in enumerate(ims): g.paste(im,((i%cols)*640,(i//cols)*360))
g.save(out)
