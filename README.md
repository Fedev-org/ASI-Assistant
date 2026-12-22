# ASI Assistant

A browser tool for the Annual Survey of Industries (ASI) 2024-25. Enter HS 2022 or NPCMS 2011 codes to see which factories make those products (block J) and which inputs they buy in India (block H) or import (block I).

**Use it online: https://fedev-org.github.io/ASI-Assistant/**

This public repository holds only what the page needs. The raw ASI blocks A to J, the instruction manual, the schedule and the code workbook are in the private repository [Fedev-org/ASI-Assistant-data](https://github.com/Fedev-org/ASI-Assistant-data), and they must stay there. Anything added to `data/` here becomes public, so check MoSPI's data terms before adding a block.

## Run it
Open the link above, or open `index.html` in Chrome or Edge. There is nothing to install.

While editing in VS Code, the Live Server extension reloads the page as you save.

## Files
| Path | What it holds |
|---|---|
| `index.html` | Page, tables, filters, Excel download |
| `engine.js` | Code conversion and ASI queries, with no page code |
| `charts.js` | Charts |
| `data/` | Survey data the page loads (built from `raw/`; do not edit by hand) |
| `scripts/build_data.py` | Rebuilds `data/` from `raw/` and `reference/` |
| `scripts/make_single_file.py` | Makes one offline HTML file in `dist/` |
| `vendor/` | SheetJS 0.18.5, for the Excel download (Apache 2.0) |

## Method
- Codes: HS 2022 → HS 2007 → CPC (5 digits) → NPCMS, and back. The link is at CPC level, so matches are candidates.
- A factory is included if any block J line has a selected code.
- Inputs cover the whole factory, because ASI does not split them by product.
- Total rows are left out: J item 12, H items 12, 22 and 23, I item 7.
- Weighted totals multiply each factory by `mult`. Estimated factories = `mult` × `a11` (units in the return).

## Rebuilding the data
Copy `raw/` (the ten ASI 2024-25 blocks, one zip each) and `reference/` (the FED code workbook) from ASI-Assistant-data into this folder, then run `python scripts/build_data.py`. Git ignores `raw/`, `docs/` and `reference/`, so they are never uploaded here.

## Reading the raw blocks
Column names are the block letter plus the column number printed in the schedule: `EI6` is block E column 6, `c_113` is block C column 13. The first of these (`EI1`, `c_11`, `dI1`, `HI1`, `II1`, `J11`) is the item number. Blocks join on DSL: `a1`, `ab01`, `ac01`, `ad01`, `AE01`, `AF01`, `AG01`, `AH01`, `AI01`, `AJ01`.

| Block | Holds | Useful items |
|---|---|---|
| A | State, NIC, status, multiplier | `mwdays`, `nwdays`, `wdays`: working days |
| B | Ownership and other particulars | |
| C | Fixed assets | 4 plant and machinery, 13 total |
| D | Working capital and loans | 7 inventory, 16 working capital, 17 loans |
| E | Workers and wages | 1 men, 2 women, 3 transgender (direct workers only), 5 contract, 6 all workers, 10 all employees |
| F, G | Other expenses, other receipts | |
| H, I, J | Domestic inputs, imported inputs, products | |

Item numbers changed from 2023-24, so check the schedule before reusing older scripts. Read codes as text, or front zeros are lost.

## Add a block
Adding a block to `data/` publishes it, so check MoSPI's data terms first.

1. In `scripts/build_data.py`, read the block with `read_block("E")`, map its DSL to the factory index, and save it with `write("blockE", ...)`. Run the script.
2. In `index.html`, add `['blockE','workers (block E)']` to `FILES`.
3. In `engine.js`, unpack `raw.blockE` beside the other blocks and return what you need from `run()` or `factory()`.
4. In `index.html`, add the new columns to `C.fac`, a section to `fact()`, or a measure to `MEAS` and `GROUP` for the charts.

Source: ASI 2024-25 unit-level data, Ministry of Statistics and Programme Implementation. Analysis by the Foundation for Economic Development.
