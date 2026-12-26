"""sheet.py: put frames side by side. python3 render/sheet.py out.jpg a.jpg b.jpg ... [--cols 8] [--w 320]"""
import sys
from PIL import Image
a = sys.argv[1:]; opt = lambda n, d: int(a.pop(a.index(n) + 1)) if n in a else d
cols, w = opt("--cols", 8), opt("--w", 0); a = [x for x in a if not x.startswith("--")]
im = [Image.open(p).convert("RGB") for p in a[1:]]; W = w or im[0].width; H = round(im[0].height * W / im[0].width); cols = min(cols, len(im)); S = Image.new("RGB", (W * cols, H * -(-len(im) // cols)))
for i, x in enumerate(im): S.paste(x.resize((W, H), Image.LANCZOS), (i % cols * W, i // cols * H))
S.save(a[0], quality=90)
