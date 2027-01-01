# Sinh ảnh cho khung cài đặt + icon. Chạy: python3 art.py <thư mục icons của app> <thư mục ra>
import sys, random
from PIL import Image, ImageDraw, ImageFont
icons, out = sys.argv[1], sys.argv[2]
logo = Image.open(icons + '/icon-512.png').convert('RGBA')
logo.save(out + '/app.ico', sizes=[(16,16),(32,32),(48,48),(64,64),(128,128),(256,256)])
F = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'; S = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
GOLD, INK, BG = (234,179,8), (228,228,215), (6,24,15)
def grad(w, h):
    im = Image.new('RGB', (w, h)); d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / h; d.line([(0,y),(w,y)], fill=(int(6+4*t), int(24+30*t), int(15+18*t)))
    return im, d
def center(d, w, y, text, font, fill):
    d.text(((w - d.textlength(text, font=font)) / 2, y), text, font=font, fill=fill)
# Cột trái trang chào / hoàn tất: 164x314 (vẽ gấp 2 rồi thu nhỏ cho nét)
w, h = 328, 628
im, d = grad(w, h); random.seed(7)
for _ in range(70):
    x, y, r = random.randrange(w), random.randrange(h), random.choice([1,1,2,3]); d.ellipse([x-r,y-r,x+r,y+r], fill=(150,190,90))
lg = logo.resize((220,220), Image.LANCZOS); im.paste(lg, ((w-220)//2, 92), lg)
center(d, w, 352, 'THIÊN KIÊU', ImageFont.truetype(F, 38), GOLD)
center(d, w, 402, 'BÍ CẢNH', ImageFont.truetype(F, 38), GOLD)
d.line([(70,468),(w-70,468)], fill=GOLD, width=2)
center(d, w, 488, 'Học ngoại ngữ', ImageFont.truetype(S, 24), INK)
center(d, w, 522, 'như tu luyện', ImageFont.truetype(S, 24), INK)
d.rectangle([10,10,w-11,h-11], outline=(150,120,20), width=2)
im.resize((164,314), Image.LANCZOS).save(out + '/side.bmp')
# Dải đầu trang: 150x57
w, h = 300, 114
im = Image.new('RGB', (w, h), BG); d = ImageDraw.Draw(im)
lg = logo.resize((92,92), Image.LANCZOS); im.paste(lg, (196,11), lg)
d.text((14,30), 'TKBC', font=ImageFont.truetype(F, 40), fill=GOLD)
im.resize((150,57), Image.LANCZOS).save(out + '/header.bmp')
