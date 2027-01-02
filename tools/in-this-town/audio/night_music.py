"""night_music.py: an original slow piano piece for the night anime look (felt piano, warm pad, soft heartbeat).
  python3 audio/night_music.py <out.mp3>"""
import numpy as np, subprocess, sys
SR=48000; BPM=66; B=60/BPM; bars=8; N=int((bars*4*B+5)*SR); out=np.zeros((2,N)); rng=np.random.default_rng(4); f=lambda m:440*2**((m-69)/12)
def put(x,t,pan=0,g=1):
    i=max(0,int(t*SR)); x=x[:max(0,N-i)]; a=(pan+1)*np.pi/4; out[0,i:i+len(x)]+=x*np.cos(a)*g*1.3; out[1,i:i+len(x)]+=x*np.sin(a)*g*1.3
def piano(m,d=3.6,v=.6):
    t=np.arange(int(d*SR))/SR; y=0; f0=f(m)
    for k in range(1,13):
        fk=f0*k*np.sqrt(1+.00035*k*k)
        if fk>7000: break
        y=y+np.exp(-t*(.75+.16*k+f0/900))*np.sin(2*np.pi*fk*t+rng.random()*6)*v**(.25*k)/k**(1.75-.35*v)*(1+.15*np.cos(2*np.pi*.7*k*t/3))
    n=rng.standard_normal(len(t))*np.exp(-t*90)*.03; y=(y+np.convolve(n,np.ones(24)/24,'same'))*np.minimum(1,t/.006); y[-2400:]*=np.linspace(1,0,2400); return y*v*.3
def pad(ms,d):
    t=np.arange(int(d*SR))/SR; e=np.minimum(1,t/1.3)*np.minimum(1,(d-t)/1.5); y=0
    for m in ms:
        for c in (-.06,.05): y=y+sum(np.sin(2*np.pi*f(m+c)*k*t+k+m)/k**2.3 for k in (1,2,3,4))
    return y*e*.022
def beat(v=1): t=np.arange(int(.32*SR))/SR; return np.sin(2*np.pi*(46*t+2.1*(1-np.exp(-t*26))))*np.exp(-t*13)*.2*v
CH=[([49,56,61,64,68],37),([45,52,61,64,69],33),([52,59,64,68,71],40),([47,54,59,66,71],35)]*2
MEL=[[(0,76),(1.5,75),(2,73),(3,71)],[(0,73),(2.5,69),(3,71)],[(0,71),(1,68),(2,76),(3.5,75)],[(0,75),(2,73),(3,71)],[(0,80),(1.5,78),(2,76),(3,75)],[(0,76),(2,73),(3.5,71)],[(0,71),(1,76),(2,80),(3,78)],[(0,78),(1.5,75),(2.5,73)]]
for b,(c,r) in enumerate(CH):
    t0=b*4*B; put(pad(c[1:],4*B+1.6),t0,0); put(piano(r,5,.5),t0,-.2,.9); put(piano(r+12,4,.35),t0,-.15)
    for k,i in enumerate([0,2,1,3,2,4,3,1]): put(piano(c[i],2.6,.34+.05*(k==0)),t0+k*B/2+rng.normal(0,.006),-.35+.12*i,.8)
    for (q,m) in MEL[b]: put(piano(m,3.8,.62),t0+q*B+rng.normal(0,.005),.25,1.05)
    for q in (0,2): put(beat(),t0+q*B); put(beat(.6),t0+(q+.38)*B)
n=int(2.4*SR); t=np.arange(n)/SR; W=np.array([np.fft.irfft(np.fft.rfft(c,1<<(N+n).bit_length())*np.fft.rfft(np.convolve(rng.standard_normal(n),np.ones(9)/9,'same')*np.exp(-t*2.6)*.018,1<<(N+n).bit_length()))[:N] for c in out])
y=out+W; y/=np.abs(y).max()/.7; subprocess.run(["ffmpeg","-v","error","-y","-f","s16le","-ar",str(SR),"-ac","2","-i","-","-af","loudnorm=I=-17:TP=-2,aresample=48000","-b:a","192k",sys.argv[1]],input=(y.T*32767).astype("<i2").tobytes(),check=True); print(round(N/SR,1),"s")
