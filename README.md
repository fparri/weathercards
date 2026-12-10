# Weather Cards 0.99 RC

Native Japanese kawaii weather insights for Bangle.js 2. The only release version is **0.99** (BangleApps format); planned stable **1.00** after validation. `apps/wthrcards/metadata.json` is the canonical version source. Source `apps/wthrcards/weather_cards_0.99.js`; installed storage name remains `wthrcards.app.js`.

## Build and installation

1. Extract the source ZIP into a GitHub repository root (including `.github/workflows/release.yml`). The app itself is in `apps/wthrcards/`. No npm dependencies are required to run application host tests or build its ZIP; Python 3 and Node.js 22 are sufficient.
2. Local: `python3 tools/check_release.py --package` (Windows: `python tools/check_release.py --package`). A reproducible app-only ZIP and `SHA256SUMS` appear in `dist/` after tests pass.
3. GitHub: push commits; Actions → Validate and package Weather Cards → Artifacts → `weather-cards-bangleapps`. A tag `v0.99` also enables creation of a **GitHub prerelease** if both jobs pass. Repo settings must allow Actions and release creation. The separate `upstream-sanity` job clones the pinned BangleApps revision with submodules and runs its original sanitycheck. The local package job can succeed independently; check both statuses before any release submission.
4. Fork https://github.com/espruino/BangleApps, copy `apps/wthrcards/` from the generated ZIP into the fork, commit, enable GitHub Pages as documented by Espruino, and use your fork's App Loader to install and test. Official catalog submission requires a pull request and maintainer acceptance. **A GitHub Release or ZIP is not automatic publication to banglejs.com/apps.** Do not upload the full development repository or tests to the watch. When submitting a PR include only the app folder and its assets.

See [official submission guide](https://www.espruino.com/Bangle.js+App+Loader). The installed file names and existing user settings are unchanged. The settings file is now only listed under manifest `data`, not seeded again by storage installation; defaults remain in the versioned app's defaults JSON.

## Evidence and docs

- `MASTER_PROMPT.md`: project mandate and consolidated current state.
- `apps/wthrcards/README.md`: user instructions and limits.
- `docs/RELEASE_GATE.md`, `docs/UI_CHECKLIST.md`: open gates to stable release.
- `docs/reference/`: approved concept images, development-only. Do not redistribute them as runtime images.
- `docs/previews/`: source-rendered host previews with approximate font/rasterization, not hardware screenshots.
- `tests/regression.js`, `tests/weather_integration.js`: no-dependency Node tests, the latter exercises the unmodified official Weather 0.35 decoder (test-only copy with its MIT notice).
- `tests/results.txt`: actual local results; `tests/BENCHMARK.md`: hardware procedure.
- `tools/render_previews.js`: optional desktop-only screenshot generator, uses `skia-canvas` solely for host rasterization; not required for packaging/runtime and not a firmware emulator.

MIT is the license selected for this RC in accordance with the approved FOSS roadmap; author should verify copyright and license before making the repository public. The upstream test-only library carries its original license. No release has been published by this package generation.

## Official Bangle.js 2 emulator (experimental)

- Open the [Espruino Web IDE](https://www.espruino.com/ide/) in Chrome/Edge, choose the emulator connection for Bangle.js 2. Using the Storage file manager, upload `tests/upstream/weather-lib-0.35.js` as `weather` (official MIT Weather module), `apps/wthrcards/wthrcards.defaults.json` as `wthrcards.defaults.json`, and `apps/wthrcards/weather_cards_0.99.js` as `wthrcards.app.js`. These are the minimum files for a development-only emulator session, not a complete watch installation.
- Paste the entire single line in `tools/emulator_seed_console.txt` into the emulator console and press Enter. It replaces only the emulator weather cache with synthetic v1/v2 data with current timestamps and launches the app. **Never run it on a physical watch.** No smartphone/provider is needed to exercise these synthetic scenarios.
- Alternatively, on a fork of BangleApps use the App Loader option “Always show emulator button regardless of whether it's supported by the app” and launch Weather Cards for a full install test. The manifest does not declare `allow_emulator` until emulator compatibility is verified.
- Check swipe directions, button fallback, fonts, clipping, data refresh, and `process.memory()`. Actual Bluetooth/provider delivery, sensor behavior and power consumption require a physical Bangle.js 2. Emulator execution has not yet been verified in this environment.
