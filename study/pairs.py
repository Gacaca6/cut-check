"""Turn the OpenPowerlifting file into one pair of meets per lifter."""
import hashlib, sys, zipfile
import numpy as np, pandas as pd

COLS = ["Name","Sex","Event","Equipment","Age","BodyweightKg","WeightClassKg","Best3SquatKg",
        "Best3BenchKg","Best3DeadliftKg","TotalKg","Place","Dots","Date"]
LIFTS = {"squat":"Best3SquatKg","bench":"Best3BenchKg","deadlift":"Best3DeadliftKg","total":"TotalKg"}

def sealed(name): return int(hashlib.sha256(name.encode()).hexdigest()[:8],16) % 10 < 3

def load(path):
    with zipfile.ZipFile(path) as z:
        n = next(f for f in z.namelist() if f.endswith(".csv"))
        with z.open(n) as f:
            parts = [c[(c.Event=="SBD") & (c.Equipment=="Raw") & c.Sex.isin(["M","F"])]
                     for c in pd.read_csv(f, usecols=COLS, dtype={"WeightClassKg":str,"Place":str}, chunksize=400_000)]
    return pd.concat(parts, ignore_index=True)

def make_pairs(d, seed=20261229):
    d = d[~d.Place.isin(["DQ","DD","NS"])].dropna(subset=["Name","BodyweightKg","TotalKg","Dots","Date"])
    d = d[(d[list(LIFTS.values())] > 0).all(axis=1) & (d.BodyweightKg > 30)].copy()
    d["Date"] = pd.to_datetime(d.Date)
    d = d.sort_values(["Name","Date","TotalKg"]).drop_duplicates(["Name","Date"], keep="last")
    d["meets_before"] = d.groupby("Name").cumcount()
    lim = pd.to_numeric(d.WeightClassKg.str.replace("+","",regex=False), errors="coerce")
    d["near_limit"] = ~d.WeightClassKg.fillna("").str.contains("+",regex=False) & (d.BodyweightKg > lim*0.985)
    frames = []
    for step in range(1,7):                       # later meet may be up to six meets on
        nxt = d.groupby("Name").shift(-step)
        gap = (nxt.Date - d.Date).dt.days
        ok = gap.between(56,540) & (nxt.Sex == d.Sex)
        a, b = d[ok], nxt[ok]
        p = pd.DataFrame({"name":a.Name,"sex":a.Sex,"age":a.Age,"days":gap[ok],"bw":a.BodyweightKg,"dots":a.Dots,
            "meets_before":a.meets_before,"year":a.Date.dt.year,"dw":100*(b.BodyweightKg/a.BodyweightKg-1),
            "dots_only":100*(a.Dots/b.Dots*b.TotalKg/a.TotalKg-1),
            "class_cut":a.near_limit.astype(bool)|b.near_limit.astype(bool)})
        for k,c in LIFTS.items(): p[k] = 100*(b[c]/a[c]-1)
        frames.append(p)
    p = pd.concat(frames)
    # Two people under one name show up as impossible jumps.
    p = p[p.dw.between(-25,25) & p.total.between(-45,60)]
    p = p.sample(frac=1, random_state=seed).drop_duplicates("name").reset_index(drop=True)
    p["sealed"] = p.name.map(sealed)
    return p

if __name__ == "__main__":
    p = make_pairs(load(sys.argv[1]))
    p[~p.sealed].drop(columns="name").to_parquet("open.parquet")
    p[p.sealed].drop(columns="name").to_parquet("sealed.parquet")
    print("lifters with a usable pair:", len(p), "| open:", int((~p.sealed).sum()), "| sealed (not looked at):", int(p.sealed.sum()))
