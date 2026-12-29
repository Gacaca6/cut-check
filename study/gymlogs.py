"""How steady is strength worked out from a gym log? See PROTOCOL-GYM-LOGS.md. Prints totals only."""
import sys, glob, csv, hashlib, re
import numpy as np, pandas as pd
LIFTS = {"squat":r"^squat \(barbell\)$","bench":r"^bench press \(barbell\)$","deadlift":r"^deadlift \(barbell\)$"}
WEEKS = 6
CAND = {"middle":np.median, "best half":lambda s: np.mean(np.sort(s)[-max(1,(len(s)+1)//2):]), "best":np.max}

def e1rm(w,r): return np.where(r==1, w, (w*(1+r/30) + w*36/(37-r))/2)
def load(path):
    head = open(path,encoding="utf-8-sig",errors="replace").readline()
    d = pd.read_csv(path,sep=";" if head.count(";")>head.count(",") else ",",encoding="utf-8-sig",encoding_errors="replace",on_bad_lines="skip",dtype=str)
    w = next(c for c in d.columns if c.startswith("Weight") and "nit" not in c)
    num = lambda s: pd.to_numeric(s.astype(str).str.replace(",",".",regex=False),errors="coerce")
    o = pd.DataFrame({"day":pd.to_datetime(d["Date"],errors="coerce",format="mixed").dt.normalize(),"name":d["Exercise Name"].str.strip().str.lower(),"set":d["Set Order"].astype(str),"kg":num(d[w]),"reps":num(d["Reps"])})
    o = o[~o.set.str.upper().str.startswith("W")].dropna(subset=["day","kg","reps"])
    return o[(o.kg>0)&o.reps.between(1,10)]
def sessions(o, lo=1, hi=10):
    s = o[o.reps.between(lo,hi)]; return s.assign(e=e1rm(s.kg,s.reps)).groupby("day").e.max()
def spread(x): x=np.asarray(x); return np.nan if len(x)<20 else (np.quantile(x,.9)-np.quantile(x,.1))/2/1.2816

logs, seen = [], []
for f in sorted(glob.glob(sys.argv[1]+"/log*.csv")):
    o = load(f); days = o.day.drop_duplicates().sort_values()
    if len(days)<60 or (days.diff().dt.days==1).mean()>.9: print("left out: looks generated or too short"); continue
    mark = set(zip(o.day, o.name, o.kg, o.reps)) ; dates=set(days)
    if any(len(dates&d2)>.7*min(len(dates),len(d2)) and len(mark&m2)>.3*min(len(mark),len(m2)) for d2,m2 in seen): print("left out: copy of another log"); continue
    seen.append((dates,mark)); logs.append(o)
print("different people:", len(logs))

def stretches(s):
    """Back-to-back six-week stretches in which the lift was trained."""
    if len(s)==0: return
    k = ((s.index-s.index[0]).days//(7*WEEKS))
    for _,g in s.groupby(k): yield g
rows, gaps, counts, moves = [], [], [], []
for i,o in enumerate(logs):
    for lift,rx in LIFTS.items():
        l = o[o.name.str.match(rx)]
        s = sessions(l)
        if len(s)<8: continue
        for g in stretches(s):
            counts.append((i,lift,len(g)))
            v = g.to_numpy()
            for n in range(1,7):
                for a in range(0,len(v)-2*n+1,2*n):
                    b = v[a:a+2*n]
                    sign = 1 if (a//(2*n))%2 else -1
                    for c,fn in CAND.items(): rows.append((i,lift,n,c,sign*100*np.log(fn(b[0::2])/fn(b[1::2]))))
        lo, hi = sessions(l,1,5), sessions(l,6,10)
        for g in stretches(s):
            a, b = lo[lo.index.isin(g.index)], hi[hi.index.isin(g.index)]
            if len(a)>=2 and len(b)>=2: gaps.append((i,lift,100*np.log(np.median(a)/np.median(b))))
R = pd.DataFrame(rows,columns="who lift n how d".split()); C = pd.DataFrame(counts,columns="who lift k".split()); G = pd.DataFrame(gaps,columns="who lift d".split())
for name,part in (("EVEN (choosing)",0),("ODD (counts)",1)):
    if part==1 and len(sys.argv)<3: print("\nodd logs not opened"); break
    r = R[R.who%2==part]; print("\n##",name,"people",r.who.nunique())
    print(r.pivot_table(index="how",columns="n",values="d",aggfunc=spread).round(2).to_string())
    print("pairs:",r[r.how=="middle"].groupby("n").size().to_dict())
    if part==1:
        how=sys.argv[2]; q=r[r.how==how]
        print("chosen:",how); print(q.pivot_table(index="lift",columns="n",values="d",aggfunc=spread).round(2).to_string())
        rng=np.random.default_rng(1); W=q.who.unique(); by={(w,n):x.d.to_numpy() for (w,n),x in q.groupby(["who","n"])}
        for n in range(1,7):
            bs=[spread(np.concatenate([by.get((w,n),np.array([])) for w in rng.choice(W,len(W))])) for _ in range(1000)]
            print(f"G1 n={n}: noise {spread(q[q.n==n].d):.2f}, 95% interval {np.nanquantile(bs,.025):.2f} to {np.nanquantile(bs,.975):.2f}")
        g=G[G.who%2==1]; print(f"G2 stretches {len(g)}, people {g.who.nunique()}, typical gap {g.d.abs().median():.2f}%, middle {g.d.median():+.2f}, per lift {g.groupby('lift').d.apply(lambda x: round(x.abs().median(),2)).to_dict()}")
        c=C[C.who%2==1]; print("G3 share of six-week stretches with at least n sessions:",{n:round(float((c.k>=n).mean()),2) for n in range(1,7)},"stretches",len(c))
