"""Open the sealed lifters once and score the four tests in PROTOCOL.md."""
import json, numpy as np, pandas as pd
from model import *
a = pd.read_parquet("open.parquet").dropna(subset=["dots","bw"]).reset_index(drop=True)
s = pd.read_parquet("sealed.parquet").dropna(subset=["dots","bw"]).reset_index(drop=True)
y = s.total.to_numpy(); r = np.random.default_rng(1)
f = predict(fit_all(a), s); g = predict(fit_all(a,weight=False), s, False)
d = s.dots_only.to_numpy()[:,None] + np.quantile(a.total-a.dots_only, QS)
STEPS = [(-7.5,-5),(-10,-7.5),(-15,-10)]
inside = (y>=f[:,0])&(y<=f[:,4]); dw = s.dw.to_numpy()
def p1(m, label):
    steady, lost = y[m&(np.abs(dw)<=2.5)], y[m&(dw<=-5)]
    boot = [np.median(r.choice(lost,len(lost)))-np.median(r.choice(steady,len(steady))) for _ in range(400)]
    meds = [np.median(steady)]+[np.median(y[m&(dw>lo)&(dw<=hi)]) for lo,hi in STEPS]
    diff = np.median(lost)-np.median(steady); lo,hi = np.quantile(boot,[.025,.975])
    ok = diff<=-2 and hi<0 and all(np.diff(meds)<0)
    print(f"P1 {label}: lost 5%+ minus steady = {diff:.1f} points ({lo:.1f} to {hi:.1f}); middles steady, 5-7.5, 7.5-10, 10-15: {np.round(meds,1)}; n lost {len(lost)}"); return ok
R = {}
R["P1"] = p1(np.ones(len(s),bool),"all"); p1(~s.class_cut.to_numpy(),"clear of class limit (repeat, not scored)")
cov = [100*inside[(dw>lo)&(dw<=hi)].mean() for lo,hi in STEPS]
R["P2"] = 76<=100*inside.mean()<=84 and all(72<=c<=88 for c in cov)
print(f"P2 range holds {100*inside.mean():.1f}% of all; by step {np.round(cov,1)}; lost over 15%: {100*inside[dw<=-15].mean():.1f} (n {int((dw<=-15).sum())})")
L = dw<=-5; err = lambda F: np.mean([pinball(y,F[:,j],q)[L].mean() for j,q in enumerate(QS)])
e = err(f),err(g),err(d); R["P3"] = e[0]<=.95*e[1] and e[0]<e[2]
print(f"P3 error for lost 5%+: ours {e[0]:.3f}, without weight {e[1]:.3f} ({100*(1-e[0]/e[1]):.1f}% better), Dots the same {e[2]:.3f} ({100*(1-e[0]/e[2]):.1f}% better)")
low = np.zeros(len(s),bool)
for k in "MF": low |= ((s.sex==k)&(s.dots<=a[a.sex==k].dots.quantile(1/3))).to_numpy()
lc = [(100*inside[m].mean(), np.median((y-f[:,2])[m]), int(m.sum())) for m in (low, low&L)]
R["P4"] = 72<=lc[0][0]<=88 and abs(lc[0][1])<=2
print(f"P4 least competitive third: holds {lc[0][0]:.1f}%, middle off by {lc[0][1]:.1f}, n {lc[0][2]}; of those who lost 5%+: holds {lc[1][0]:.1f}%, off by {lc[1][1]:.1f}, n {lc[1][2]}")
print("\nRESULT", {k:"pass" if v else "FAIL" for k,v in R.items()})
