# Unicorns vs Dragons - progress (Grok Bot executor)
- 12:12 ET Dec 5: Genex 0.2.12 launched with --remote-debugging-port=9333 (helper C:\Users\healt\uvd-tools\cdp.js, status.ps1). Engine = Grok Build (local grok.exe 1.0.52, CLI login, metered) for main agent/workers/reviewers, model Grok 4.7 High.
- 12:12 Step A (scene/board/model loading) prompt sent (uvd-tools\promptA.txt). Genex created this folder.
- Next: Step B (rules + AI worker), Step C (UI, capture effects, launcher), swap unicorn GLBs when fantasy-chess\models\unicorn\DONE.txt exists, verify headless.
- 12:38 Step A done (19 min, procedural pieces). Unicorn DONE. 12:39 Step B sent (real GLBs + rules + AI worker + click-to-move). Note: V2 models may overwrite source GLBs later (watch fantasy-chess\models\V2_DONE.txt) -> re-copy/re-optimize, recheck scaling.
- 13:07 Step B done (26 min): rules (perft ok), depth-4 AI worker, click-to-move. Agent refused to copy external GLBs, so I copied them into assets/models/source/. 13:15 sent promptC1 (optimize script + GLB loading w/ auto bbox scaling).
- 13:35 C1 done: GLBs optimized (scripts/optimize-models.mjs, ~35k tris, 2048 tex), auto bbox scaling. Laptop bridge offline ~13:40-14:44 (no reboot). 14:45 sent promptC2 (UI, glitter/explosion effects, local vendor + play.vbs launcher).
