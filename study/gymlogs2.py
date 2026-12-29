"""Frozen method: the middle change over all regular exercises. argv: folder of logs, part (0 choosing, 1 deciding), widening c."""
import sys, os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"gymlogs.py"),encoding="utf8").read().split("def stretches")[0]
exec(src)
# The app compares six weeks with six weeks, so a twelve-week stretch is dealt into two hands of about six weeks of training.
WK, NEED, KMIN, S0, NU = 12, 3, 4, 8.0, 3
part, c = int(sys.argv[2]), [float(x) for x in sys.argv[3].split(",")]
rng = np.random.default_rng(0); half = CAND["best half"]; R = []; total = 0; usable = 0
for i,o in enumerate(logs):
    if i%2 != part: continue
    s = o.assign(l=100*np.log(e1rm(o.kg,o.reps))).groupby(["name","day"]).l.max().reset_index()
    t0 = s.day.min()
    for q in range(200):
        a = t0+pd.Timedelta(weeks=WK*q); b = a+pd.Timedelta(weeks=WK)
        if a > s.day.max(): break
        g = s[(s.day>=a)&(s.day<b)]; days = g.day.unique()
        if len(days) == 0: continue
        first = g[g.day < a+pd.Timedelta(weeks=6)].groupby("name").day.nunique()
        total += 1; usable += (first>=NEED).sum() >= KMIN
        if len(days) < 2*NEED: continue
        for rep in range(20):
            m = set(rng.permutation(days)[:len(days)//2]); x, y = g[g.day.isin(m)], g[~g.day.isin(m)]
            X, Y = (z.groupby("name").l.agg([half,"size"]).set_axis(["v","n"],axis=1) for z in (x,y))
            j = X.join(Y,lsuffix="a",rsuffix="b",how="inner"); j = j[(j.na>=NEED)&(j.nb>=NEED)]
            if len(j) < KMIN: continue
            d = (j.va-j.vb).to_numpy(); k = len(d)
            sd = np.sqrt((NU*S0**2+((d-np.median(d))**2).sum())/(NU+k-1))
            R.append((i,q,k,np.median(d),1.2816*sd/np.sqrt(k)))
r = pd.DataFrame(R,columns="who q k d b".split())
print("people",r.who.nunique(),"stretches",r.groupby(["who","q"]).ngroups,"typical number of exercises",r.k.median())
print(f"G1 noise {spread(r.d):.2f}; each person: {sorted(round(float(x),1) for x in r.groupby('who').d.apply(spread).dropna())}")
W = r.who.unique(); D = {w:x.d.to_numpy() for w,x in r.groupby("who")}
bs = [spread(np.concatenate([D[w] for w in rng.choice(W,len(W))])) for _ in range(1000)]; print(f"   95% interval, resampling people: {np.quantile(bs,.025):.2f} to {np.quantile(bs,.975):.2f}")
for x in c:
    hit = r.d.abs() <= x*r.b; print(f"G4 c={x}: band holds {hit.mean():.3f} of all, {hit.groupby(r.who).mean().mean():.3f} counting people equally; typical half-width {x*r.b.median():.1f}")
print(f"G3 six-week stretches with {KMIN}+ exercises done on {NEED}+ days: {usable/total:.2f} of {total}")
