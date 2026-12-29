"""Look at the open lifters only. The sealed file is never read here."""
import numpy as np, pandas as pd
p = pd.read_parquet("open.parquet")
EDGES=[-25,-15,-10,-7.5,-5,-2.5,2.5,5,10,25]
p["step"]=pd.cut(p.dw,EDGES)
p["level"]=p.groupby("sex").dots.transform(lambda s: pd.qcut(s.rank(method="first"),3,labels=False))
q=lambda s:pd.Series({"n":len(s),**{f"p{int(100*a)}":s.quantile(a) for a in(.1,.25,.5,.75,.9)}})
def show(t,g): print(f"\n== {t}"); print(g.round(1).to_string())
show("strength change (%) by weight change", p.groupby("step",observed=True).total.apply(q).unstack())
for l in("squat","bench","deadlift"): show(l,p.groupby("step",observed=True)[l].apply(q).unstack()[["n","p10","p50","p90"]])
med=lambda by,x=p: x.pivot_table(index="step",columns=by,values="total",aggfunc=["median","size"],observed=True)
show("by sex",med("sex")); show("by level (0 = least competitive third)",med("level"))
p["exp"]=pd.cut(p.meets_before,[-1,0,2,5,999],labels=["first meet","1-2 before","3-5","6+"]); show("by experience",med("exp"))
p["gap"]=pd.cut(p.days,[55,120,210,365,540]); show("by days between",med("gap"))
show("both weigh-ins clear of the class limit",med("class_cut"))
print("\nDots kept the same would predict:"); print(p.groupby("step",observed=True).dots_only.median().round(1).to_string())
s=p[p.dw.abs()<=2.5]; print("\nspread at steady weight, sd:",round(s.total.std(),1),"| 56-120 days:",round(s[s.days<=120].total.std(),1))
