MUSIC = [(0, .9), (2.1, .9), (2.5, .15), (4.2, .2), (4.5, .9), (12, 1)]
MUFFLE = [(0, 0), (2.2, 0), (2.6, 1), (4.1, 1), (4.5, 0)]

def sound(s):
    s.birds(0, 2.2); s.pop(.05); s.sparkle(.1, 1.5)
    s.whoosh(2.05, 1); s.womp(2.35); s.thud(2.6, 1.2); s.stamp(2.7, 1.1); s.gasp(2.35); s.wind(2.6, 1.8); s.heart(3.4); s.heart(4.0, .8)
    [s.hammer(t, .8, .3) for t in (4.45, 4.75, 5.05)]; s.rise(4.4, 1.3, .7); s.cheer(4.6, 1.5); s.kids(5.0, .8); s.ding(5.9)
    s.whoosh(6.35, .8); s.boom(6.5, .7); s.magic(6.55)
    s.fire(7.5, 4.4, .3); s.swish(7.95); s.pop(8.0); s.clink(8.6, .6); s.laugh(8.9, .4, .5, 130); s.tick(9.9); s.ding(9.95); s.sparkle(9.95, .8)
