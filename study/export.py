"""Write the frozen model for the app, and check the two ways the app uses it that the first test did not report:
an unknown strength level, and weight that goes up. The fit uses the open lifters only, exactly as in sealed.py."""
import json
import numpy as np, pandas as pd
from model import basis, fit_all, predict, QS
o, s = pd.read_parquet("open.parquet"), pd.read_parquet("sealed.parquet")
B = fit_all(o)
low = {k: float(np.median(g.dots[g.dots <= np.quantile(g.dots,1/3)])) for k,g in o.groupby("sex")}
def cover(p, q): R = predict(B,q); y = p.total.to_numpy(); return R, (y>=R[:,0])&(y<=R[:,4]), y-R[:,2]
known, unknown = s, s.assign(dots=s.sex.map(low))
STEPS = [(-15,-10),(-10,-7.5),(-7.5,-5),(-5,-2.5),(-2.5,2.5),(2.5,5),(5,7.5),(7.5,10),(10,15),(15,25)]
third = s.dots <= s.groupby("sex").dots.transform(lambda x: x.quantile(1/3))
for name,q in (("strength level known",known),("strength level NOT known, low third assumed",unknown)):
    R,hit,off = cover(s,q); print(f"\n{name}: holds {hit.mean():.3f}; least competitive third {hit[third].mean():.3f}, middle off {np.median(off[third]):+.2f}; typical half-width {np.median((R[:,4]-R[:,0])/2):.1f}")
    for a,b in STEPS:
        m = s.dw.between(a,b,inclusive="left").to_numpy(); print(f"  weight {a:+} to {b:+}%: n {m.sum():6d} holds {hit[m].mean():.3f} middle off {np.median(off[m]):+.2f} | third n {(m&third).sum():5d} holds {hit[m&third].mean():.3f} off {np.median(off[m&third]):+.2f}")
    for a,b in ((56,90),(90,180),(180,365),(365,541)):
        m = s.days.between(a,b,inclusive="left").to_numpy(); print(f"  {a}-{b} days: holds {hit[m].mean():.3f} off {np.median(off[m]):+.2f} | third {hit[m&third].mean():.3f} off {np.median(off[m&third]):+.2f}")
ex = pd.DataFrame([(x,l,t,w) for x in "MF" for l in (low[x],330,450) for t in (60,120,300) for w in (-14,-8,-6,-3,0,4,9)],columns=["sex","dots","days","dw"])
print("MODEL_JSON "+json.dumps({"q":QS,"low":{k:round(v,1) for k,v in low.items()},"lifters":len(o)+len(s),"coef":[[round(float(x),6) for x in r] for r in B]}))
print("CHECK_JSON "+json.dumps([[*r,*[round(float(z),4) for z in p]] for r,p in zip(ex.itertuples(index=False,name=None),predict(B,ex))]))
