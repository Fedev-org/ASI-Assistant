"""Rebuild the files in data/ from the raw ASI blocks and the code tables.

    pip install pandas openpyxl
    python scripts/build_data.py

Input : raw/<block>25.zip and reference/*.xlsx
Output: data/codes.js, data/factories.js, data/blockJ.js, data/blockH.js, data/blockI.js

To add a block, see "Add a block" in README.md.
"""
import base64
import gzip
import json
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / "raw", ROOT / "data"
CODES = ROOT / "reference" / "NPCMS_2011_CPE_Product_Codes_V2_with_fixes.xlsx"

# ASI items with no NPCMS product code. Same order as SPECIAL in engine.js.
SPECIAL = ["9920100", "9920300", "9990800", "9990400", "9990500", "9990600", "9990700",
           "9990900", "9920400", "9922000", "9999999", "9922100", "9921100"]


def read_block(letter, text=()):
    return pd.read_csv(RAW / f"{letter}25.zip", dtype={c: str for c in text})


def pad(s, n):
    """Number to text code, with lost front zeros put back."""
    return s.astype(float).round().astype(int).astype(str).str.zfill(n)


def numbers(a):
    """Column of numbers as compact text. Zero is stored as an empty value."""
    return ",".join(("%.2f" % x).rstrip("0").rstrip(".") if x else "" for x in np.asarray(a, float))


def steps(a):
    """Sorted whole numbers stored as the difference from the row before."""
    return ",".join(map(str, np.diff(np.asarray(a), prepend=0)))


def write(name, obj):
    raw = json.dumps(obj, separators=(",", ":"), ensure_ascii=False).encode()
    text = base64.b64encode(gzip.compress(raw, 9, mtime=0)).decode()
    (OUT / f"{name}.js").write_text(f'(window.ASI=window.ASI||{{}})["{name}"]="{text}";\n', encoding="utf-8")
    print(f"data/{name}.js  {len(text) / 1e6:.2f} MB")


def build_codes():
    sheet = lambda n: pd.read_excel(CODES, sheet_name=n)
    cpc, hs, desc, np_, cpe = (sheet(n) for n in (
        "CPC TO HS 2007", "HS 2022 - 2007", "ALL HS Codes", "ALL NPCMS Codes", "CPE Codes"))
    cpc = cpc[cpc["HS07Code"].notna()]
    # HS07Code is a number such as 1001.1 (= 1001.10), so x 100 restores zeros at both ends.
    cpc = pd.DataFrame({"cpc": pad(cpc.iloc[:, 0], 5), "hs07": pad(cpc["HS07Code"].astype(float) * 100, 6)}).drop_duplicates()
    hs = pd.DataFrame({"hs22": pad(hs.iloc[:, 0], 6), "hs07": pad(hs.iloc[:, 1], 6)})
    names = dict(zip(pad(desc.iloc[:, 1], 6), desc.iloc[:, 2].astype(str).str.strip()))
    hs["d"] = hs.hs22.map(names).fillna("")
    t = pd.DataFrame({"np": pad(np_.iloc[:, 0], 7), "d": np_.Description.astype(str).str.strip(),
                      "u": np_.Unit.astype(str).str.strip(), "cd": np_.CPC_Description.astype(str).str.strip()})
    t["u"] = t.u.replace({"No": "No.", "tonne": "Tonne", "kg": "Kg", "Cubic meter": "Cubic Meter", "nan": ""})
    first = t.np.str[:5].ne(t.np.str[:5].shift())  # the CPC name is stored once per group
    t["cd"] = t.cd.where(first, "")
    capital = pad(cpe.iloc[:, 0].dropna(), 6).tolist()
    write("codes", {"np": t.values.tolist(), "cpc": cpc.values.tolist(), "hs": hs.values.tolist(), "cpe": capital})
    return {c: i for i, c in enumerate(list(t.np) + SPECIAL)}


def build_factories():
    a = read_block("A", ("a1", "a5", "a7")).sort_values("a1").reset_index(drop=True)
    write("factories", {"dsl": steps(a.a1.astype(int)), "st": ",".join(a.a7), "nic": ",".join(a.a5),
                        "sec": numbers(a.a9), "sch": numbers(a.a3), "un": numbers(a.a11),
                        "stat": numbers(a.a12), "w": ",".join("%.10g" % x for x in a.mult)})
    return {d: i for i, d in enumerate(a.a1)}


def build_lines(letter, key, serial, code, totals, columns, factory, item):
    """One row per line of a block. `totals` are the printed total rows, which are left out."""
    d = read_block(letter, (code,))
    d = d[~d[serial].isin(totals)].copy()
    d["f"] = d[key].astype(int).astype(str).map(factory)
    d = d.sort_values(["f", serial])
    unknown = set(d[code]) - set(item)
    if unknown or d.f.isna().any():
        raise SystemExit(f"Block {letter}: unknown codes {sorted(unknown)[:10]} or factories not in block A")
    write(f"block{letter}", {"f": steps(d.f.astype(int)), "c": ",".join(d[code].map(item).astype(str)),
                             **{k: numbers(d[c]) for k, c in columns.items()}})


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    item, factory = build_codes(), build_factories()
    build_lines("J", "AJ01", "J11", "J13", [12],
                {"qm": "J15", "qs": "J16", "gs": "J17", "gst": "J18", "tax": "J19", "dist": "J110", "sub": "J111", "ex": "J113"}, factory, item)
    build_lines("H", "AH01", "HI1", "HI3", [12, 22, 23], {"q": "HI5", "v": "HI6"}, factory, item)
    build_lines("I", "AI01", "II1", "II3", [7], {"q": "II5", "v": "II6"}, factory, item)
