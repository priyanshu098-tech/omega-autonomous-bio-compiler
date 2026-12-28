# OMEGA-4 — GITAM AI Challenge 2026 deck build system

Deliverable: **`../OMEGA_4_GITAM_AI_CHALLENGE_2026.pptx`** (6 slides, 1920×1080-equivalent
16:9, speaker notes for a 3-minute pitch).

## Build

```bash
pip install python-pptx pillow pymupdf qrcode
cd deck
python art.py        # background grids, wireframe globe, GitHub QR  -> assets/
python captures.py   # Command Center UI states                      -> assets/ui/
python build.py      # PPTX + PNG proofs                             -> ../*.pptx, proofs/
```

`build.py` defines every slide **once** and renders it through two backends that share the
same inch-based geometry (`theme.py`):

* `PptxCanvas` → native PowerPoint shapes/text (editable, uses Arial + Consolas).
* `PillowCanvas` → `proofs/slide1..6.png`, used to iterate on typography and spacing.

## Where the on-slide product captures come from

The live deployment (`omega-autonomous-bio-compiler.vercel.app`) and the Playwright browser
CDN are **not reachable from this build sandbox** (outbound network is limited to a few
package registries), and no browser binary is installed. Rather than pasting placeholder
boxes, the Command Center panels in `captures.py` are rendered by `ui.py` — a pixel
re-implementation of the real UI (`src/app/page.tsx` + `src/components/*.tsx`: same panel
titles, HUD corners, palette from `tailwind.config.ts`/`globals.css`, 16-gate DAG, 8-agent
grid, candidate matrix, token vault, radar, console).

Every value shown is real, not invented: `deck/data/omega_run.json` is produced by executing
the project's own deterministic engine (`src/lib/engine.ts`, `src/lib/hash.ts`) through `tsx`:

* sequence `SYN-DEMO-ORF1` · 476 nt · GC 38.7 % · sha256 `b50cd1e54468a139…`
* 4 ORFs, top `ORF-1` (67 aa, − strand), mean pLDDT 77.9
* 5 targets (`TGT-01` causal 0.87), 5 candidates, 9 poses, `OMG-CA-05` pose-rejected
* protocol hash `7aa747a75177a582…`, 5/5 digital-twin checks
* benign screen: PASS/PASS; flagged fixture: BLOCK (`SYNTHETIC-QA-CASSETTE-GATTACA-REPEAT`)
* closed loop: `OMG-CA-01` belief 0.74 → 0.40, demoted to #2, `OMG-CA-03` promoted to #1

Swap in real browser screenshots by replacing `assets/ui/*.png` with captures of the same
aspect ratios — `build.py` picks them up unchanged:

| file | aspect | used on |
|---|---|---|
| `01_command_center.png` | 1.60 | slide 4, panel 01 |
| `02_agents_console.png` | 2.49 | slide 4, panel 02 |
| `03_matrix_twin.png` | 2.49 | slide 4, panel 03 |
| `04_halt_strip.png` | 2.67 | slide 5, panel 04 |
| `05_token.png` | 2.36 | slide 5, panel 06 |
| `06_loop.png` | 4.67 | slide 5, panel 05 |

## Live facts verified while building

* Supabase (`lsxbilkxixqfkgrskbqy`, Postgres 17.12, `ap-south-1`, status `ACTIVE_HEALTHY`):
  `select count(*) … where relname like 'omega\_%'` → **19 tables, 19 with RLS enabled**.
* Vercel project `omega-autonomous-bio-compiler`: production deployment `READY`, aliased to
  `omega-autonomous-bio-compiler.vercel.app`.
