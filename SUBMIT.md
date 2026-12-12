# Submit checklist — make.fun "Make the best maze game"

Bounty: https://make.fun/bounty/best-maze-game-20261212-1200
Deadline: 2026-12-13 20:00 CST (Round 1 blind close 2026-12-13 02:00 CST)
Entry: **Lantern Depths** — local commit `71a48a69d746a81fe29c6e839c39ed40dc225edf`

## Done locally (2026-12-12 ~20:07 CST)
- [x] Complete original offline maze game: `game/index.html` (no network refs, JS syntax checked)
- [x] `main.ts` Node 22 entrypoint — verified `node main.ts` copies game/ → out/, 4 screenshots found
- [x] 4 screenshots in `screenshots/` (menu/play/hint/win) — preview renders mirroring the seeded maze
- [x] README + MIT LICENSE (SPDX line) + `.makefun/owner.json` (Hao's Solana wallet)
- [x] Git repo committed on `main`; source bundle at `../makefun-maze-entry.bundle`

## Remaining — needs desktop Chrome / Hao
1. **Replace `vendor/makefun-game.ts`** with the kit's file copied unchanged
   (current file is a placeholder; kit download was not done in the build session).
2. **Retake screenshots in desktop Chrome** (real browser renders) and overwrite
   `screenshots/*.png`: open `game/index.html?shot=menu|play|hint|win`, 1280×800.
3. **Create public GitHub repo** under tensuns888 (e.g. `makefun-lantern-depths`),
   push `main` (local VM has no GitHub auth; SSH blocked). Repo must be created
   after competition open (2026-12-12 20:00 CST) — it will be.
   After steps 1–2, amend/commit and use the NEW commit sha.
4. **Transcript bundle**: run the kit CLI bundle from the parent session
   (all sessions that built this), redact personal details, run kit check.
5. **Submit** repo_url + commit_sha + transcript bundle on make.fun.
   **Wallet signature = Hao's step.** No entry fee seen; do not pay any fee
   without Hao's approval.
