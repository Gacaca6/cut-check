"""Choose the method using the open lifters only."""
import numpy as np, pandas as pd, warnings; warnings.filterwarnings("ignore")
from sklearn.ensemble import HistGradientBoostingRegressor as H
from model import *
p = pd.read_parquet("open.parquet").dropna(subset=["dots","bw"]).reset_index(drop=True)
fold = np.random.default_rng(7).integers(0,4,len(p)); y=p.total.to_numpy(); lost=(p.dw<=-5).to_numpy()
out={k:np.zeros((len(p),5)) for k in("pieces","pieces, no weight","dots stays the same","trees")}
for k in range(4):
    a,b=p[fold!=k],p[fold==k]; i=np.where(fold==k)[0]
    out["pieces"][i]=predict(fit_all(a),b); out["pieces, no weight"][i]=predict(fit_all(a,weight=False),b,False)
    out["dots stays the same"][i]=b.dots_only.to_numpy()[:,None]+np.quantile(a.total-a.dots_only,QS)
    f=lambda x:np.column_stack([x.sex=="M",x.dots,x.days,x.dw,x.bw])
    out["trees"][i]=np.sort(np.column_stack([H(loss="quantile",quantile=q,max_iter=120,learning_rate=.08,min_samples_leaf=200).fit(f(a),a.total).predict(f(b)) for q in QS]),1)
print("error (lower is better)          all    lost 5%+   | 80% range holds: all, lost 5%+")
for n,f in out.items():
    e=np.mean([pinball(y,f[:,j],q) for j,q in enumerate(QS)],0); c=(y>=f[:,0])&(y<=f[:,4])
    print(f"{n:28}{e.mean():9.3f}{e[lost].mean():9.3f}   | {100*c.mean():.1f}  {100*c[lost].mean():.1f}")
f=out["pieces"]; c=(y>=f[:,0])&(y<=f[:,4]); lv=p.groupby("sex").dots.transform(lambda s:pd.qcut(s.rank(method="first"),3,labels=False))
for name,g in(("step",pd.cut(p.dw,[-25,-15,-10,-7.5,-5,-2.5,2.5,5,10,25])),("level",lv),("sex",p.sex),("days",pd.cut(p.days,[55,120,210,365,540]))):
    t=pd.DataFrame({"g":g,"in80":100*c,"above_middle":100*(y>f[:,2]),"mid_error":y-f[:,2]})
    print("\n",name); print(t.groupby("g",observed=True).agg(n=("in80","size"),in80=("in80","mean"),above_middle=("above_middle","mean"),mid_error=("mid_error","median")).round(1).to_string())
