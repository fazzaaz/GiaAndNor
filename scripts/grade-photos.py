# Grades the owner's original product photos (photos/originals/) into the site images:
# one shared white point, the same exposure and contrast, 4:5 crops. The jewellery is not retouched.
# Usage: python3 scripts/grade-photos.py   (needs Pillow and numpy)
import sys, numpy as np
from PIL import Image, ImageFilter
import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC=os.path.join(ROOT,'photos','originals')+'/'
OUT=sys.argv[1] if len(sys.argv)>1 else os.path.join(ROOT,'src','assets','img')
TARGET_TINT=np.array([1.0,0.988,0.958])   # shared warm-neutral white point, close to the site paper
JOBS={
 # name: (source, crop box, background luminance target)
 'piece-trio': ('original-trio-1400.jpg',(210,60,1282,1400),222),
 'piece-duo':  ('original-duo-1400.jpg',(160,0,1280,1400),222),
 'piece-pink': ('original-pink-1400.jpg',(280,0,1400,1400),150),
}
def grade(path, box, lum):
    im=Image.open(SRC+path).convert('RGB').crop(box)
    a=np.asarray(im).astype(np.float32)
    sat=a.max(2)-a.min(2); bg=a[sat<18].mean(0)
    gain=(TARGET_TINT/ (bg/bg.mean()))          # neutralise the cast of each shot to the same tint
    a=a*gain
    # exposure: bring the background to the shared target, with a soft shoulder so gold highlights do not clip
    k=lum/(a[sat<18].mean())
    x=a*k/255.0
    sh=0.86
    x=np.where(x<sh, x, sh+(1-sh)*np.tanh((x-sh)/(1-sh)))
    # very light common S-curve for the same contrast in every frame
    x=x+0.06*np.sin(np.pi*(x-0.5))*(1-np.abs(2*x-1))*0.5
    out=Image.fromarray((np.clip(x,0,1)*255+0.5).astype(np.uint8))
    return out.filter(ImageFilter.UnsharpMask(radius=1.1, percent=45, threshold=3))
for name,(src,box,lum) in JOBS.items():
    g=grade(src,box,lum)
    W,H=g.size
    for w in sorted({800, W}):
        h=round(H*w/W)
        g.resize((w,h),Image.LANCZOS).save(f'{OUT}/{name}-{w}.jpg',quality=84,optimize=False,progressive=True)
    print(name,g.size)
    if name=='piece-trio':
        # Open Graph 1200x630: the trio centred on the shared paper colour, no cropping of the jewellery
        og=Image.new('RGB',(1200,630),(250,248,243))
        t=g.resize((round(W*630/H),630),Image.LANCZOS); og.paste(t,((1200-t.width)//2,0))
        og.save(f'{OUT}/og-image.jpg',quality=84,progressive=True)
