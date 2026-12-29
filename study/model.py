"""Range of strength change to expect, given a change in body weight.
Straight-line pieces, so the app can run it in a few lines. Fitted with a smoothed pinball loss."""
import numpy as np
from scipy.optimize import minimize
QS = (.1,.25,.5,.75,.9)

def basis(p, weight=True):
    m = (p.sex.to_numpy()=="M").astype(float); lv = (p.dots.to_numpy()-330)/80; t = np.log(p.days.to_numpy()/180)
    dw = p.dw.to_numpy()/5; down, up = np.minimum(dw,0), np.maximum(dw,0)
    X = [np.ones(len(p)), m, lv, np.minimum(lv,0), t, lv*t, m*lv]
    if weight: X += [down, np.minimum(dw+1,0), np.minimum(dw+2,0), up, np.maximum(dw-1,0), down*lv, up*lv, down*m, up*m, down*t, up*t]
    return np.column_stack(X)

def pinball(y, f, q): e = y-f; return np.maximum(q*e,(q-1)*e)

def fit(X, y, q, h=.3):
    def loss(b):
        e = y-X@b; z = np.clip(e/h,-40,40); s = 1/(1+np.exp(-z))
        return np.mean(q*e + h*np.log1p(np.exp(-z))), -X.T@(q-1+s)/len(y)
    b0 = np.linalg.lstsq(X,y,rcond=None)[0]; b0[0] += np.quantile(y-X@b0,q)
    return minimize(loss,b0,jac=True,method="L-BFGS-B",options={"maxiter":600}).x

def fit_all(p, target="total", weight=True):
    X, y = basis(p,weight), p[target].to_numpy(); return np.array([fit(X,y,q) for q in QS])
def predict(B, p, weight=True): return np.sort(basis(p,weight)@B.T, axis=1)
