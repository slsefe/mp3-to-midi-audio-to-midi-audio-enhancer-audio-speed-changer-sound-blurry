# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-12-13 · Page slugs across the owner's sites follow a systematic naming pattern: suffixes -generator / -maker / -converter / -finder / -visualizer are the word roots, chosen to match what people search. — owner's words: "命名要成体系：`-generator / -maker / -converter / -finder / -visualizer` 后缀本身就是词根" — why: Owner's naming standard, given while replanning this site's page matrix from a competitor list. (from dijiang:turn_bf8bb10210224a24aa13)

## Never do
_(none yet)_

## Product decisions
- 2026-12-13 · Maker chose build: A working copy of this site starts on the runner, and the open findings are then fixed and the build check passes. Start with the download itself, before any ed — why: The build check excerpt is again a setup failure ("source download did not finish in 10 min (received 409476 of 1592872 bytes)"), and both the engineer and the repair agent changed no file. The product, copy, design and plan are not what bl (from run_dac6d8a0-c26)
- 2026-12-12 · 关键词数据（2026-12-12 提供）：mp3 to midi 月搜索 5.4K、KD 28；audio to midi 4.4K、KD 27；Audio Enhancer 全球 57K、美国 3.6K、KD 69，搜索最多的国家是印度。Audio Speed Changer 和 Sound Blurry（声音变模糊）暂无数据。 — why: 本工作区没有接关键词搜索量工具，这些数字是手工查的，后续调研、选题和页面规划应以它为准，不要再写"未测量"。 (from dijiang:turn_db4d251da7af4c89aaa1)

## Open issues
- 2026-12-13 · 首页首屏草稿第四次因站长浏览器额度用尽未能渲染（states: ready, working, done）；方向「卷帘日光」与契约已过 check_design，新额度下只渲染一次核对，不要重做设计。 — why: 连续多轮 daily_allowance_spent；缺渲染证据不是改设计的理由。 (from run_289dc6f2-b08-design)
- 2026-12-13 · MP3 To MIDI 设计契约（卷帘日光）已通过 check_design；首页首屏草稿已写成（深橄榄炭底、黄色音符条卷帘、三种听法），但站长 Cloudflare 浏览器额度用尽，至今没有任何渲染图。下一轮只需渲染一次核对，不要重做设计或重写草稿。 — why: 连续多轮因 daily_allowance_spent 无法渲染；缺少渲染证据不是改设计的理由。 (from run_230929a4-aaf-design)
- 2026-12-13 · MP3 To MIDI 设计契约（卷帘日光）已通过，方向不要改；首页首屏只是尚未渲染核对（浏览器额度用尽），新额度下渲染一次即可。 — why: Folds m1qf4y and m1jyc6: no rendering evidence yet, and that is not a reason to redo the design. (from run_dac6d8a0-c26)
- 2026-12-13 · MP3 To MIDI 设计契约（卷帘日光）已通过 check_design 并被持有；首页首屏仍未渲染（站长浏览器额度用尽），方向已确认，下一轮只需在新额度下渲染一次核对。 — why: 两轮以上没有渲染证据；契约已过，渲染不是重做设计的理由。 (from run_3958e858-734-design)

## Lessons
- 2026-12-13 · Every build call cuts a new source version, and the new bundle restarts the stalled download from zero (1.26 MB, 1.26 MB, then 1.59 MB; received bytes fell from 884 KB back to 409 KB). So a fresh build round never gets c — why: Three runs in a row (run_e2e6508b-bac, run_2f0bb48b-e5a, run_dac6d8a0-c26) edited no file because run_command could not download the source within 10 minutes; the resume only helps within one version. (from run_dac6d8a0-c26)
