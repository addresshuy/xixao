# Cắt ảnh 3 giai đoạn đứng ngang, nền trắng -> 3 ảnh vuông nền trong suốt
# Dùng: python3 scripts/cat-anh-nong-san.py <ảnh 3 giai đoạn.png> <slug> public/nong-san
import sys,os
from PIL import Image,ImageFilter
import numpy as np
from collections import deque
src,slug,dst=sys.argv[1],sys.argv[2],sys.argv[3]
im=Image.open(src).convert('RGBA'); bgw=Image.new('RGBA',im.size,(255,255,255,255)); bgw.alpha_composite(im)
a=np.asarray(bgw.convert('RGB')).astype(int); h,w,_=a.shape
mn=a.min(2);mx=a.max(2); bg_like=(mn>225)&((mx-mn)<30)
mask=np.zeros((h,w),bool);q=deque()
for y in range(h):
    for x in (0,w-1): mask[y,x]=bg_like[y,x]; q.append((y,x)) if bg_like[y,x] else None
for x in range(w):
    for y in (0,h-1):
        if bg_like[y,x] and not mask[y,x]: mask[y,x]=1;q.append((y,x))
while q:
    y,x=q.popleft()
    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
        ny,nx=y+dy,x+dx
        if 0<=ny<h and 0<=nx<w and not mask[ny,nx] and bg_like[ny,nx]: mask[ny,nx]=1;q.append((ny,nx))
# lỗ nền trắng kín giữa lá
white=(mn>238)&((mx-mn)<14)&~mask
seen=np.zeros((h,w),bool)
for y0,x0 in zip(*np.nonzero(white)):
    if seen[y0,x0]: continue
    comp=[(y0,x0)];seen[y0,x0]=1;q=deque([(y0,x0)])
    while q:
        y,x=q.popleft()
        for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
            ny,nx=y+dy,x+dx
            if 0<=ny<h and 0<=nx<w and white[ny,nx] and not seen[ny,nx]: seen[ny,nx]=1;q.append((ny,nx));comp.append((ny,nx))
    if len(comp)>=120:
        ys,xs=zip(*comp); mask[list(ys),list(xs)]=True
fg=~mask
col=fg.sum(0); runs=[];on=False
for x,v in enumerate(col):
    if v>2 and not on: s=x;on=True
    if v<=2 and on: runs.append([s,x]);on=False
if on: runs.append([s,w])
runs=[r for r in runs if r[1]-r[0]>15]
while len(runs)>3:  # gộp khe nhỏ nhất
    gaps=[runs[i+1][0]-runs[i][1] for i in range(len(runs)-1)]; i=gaps.index(min(gaps)); runs[i:i+2]=[[runs[i][0],runs[i+1][1]]]
assert len(runs)==3, runs
alpha=Image.fromarray((fg*255).astype('uint8')).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
rgba=bgw.copy(); rgba.putalpha(alpha)
os.makedirs(f'{dst}/{slug}',exist_ok=True)
for i,(x0,x1) in enumerate(runs):
    part=rgba.crop((x0,0,x1,h)); part=part.crop(part.getbbox())
    S=max(max(part.size)+16, 1)
    out=Image.new('RGBA',(S,S),(0,0,0,0)); out.alpha_composite(part,((S-part.size[0])//2,S-part.size[1]-8))
    out=out.resize((600,600),Image.LANCZOS) if S>600 else out
    out.save(f'{dst}/{slug}/{i+1}.webp',quality=88); print(slug,i+1,part.size,out.size)
