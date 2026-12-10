# Release gate — 0.99 RC to 1.00

The release candidate is not a guarantee of meteorological safety. Satisfy all applicable gates before stable. Never infer PASS from a checklist or a simulated display.

| Gate | RC status |
|---|---|
| Metadata, file mapping, version, changelog, syntax, reproducible ZIP | Local validator/test output in tests/results.txt |
| Host regressions and unmodified Weather 0.35 integration | Local results; synthetic data only |
| Official BangleApps sanitycheck | Workflow configured; full execution blocked locally by absent core/webtools submodules and no network. Run on GitHub and resolve failures. |
| Author / MIT approval | Selected on approved FOSS roadmap; confirm before publishing |
| Real payloads and provider units | OPEN: capture anonymized Basic / Extended / Forecast from supported phone providers; compare against source; investigate legacy OWM wind and visibility. |
| Firmware | OPEN: Bangle.js 2 current stable firmware and minimum tested firmware; install/upgrade/uninstall, fast loading, `setUI` cleanup, no exceptions, no settings loss. |
| UI | OPEN: all conditions on physical 176×176 LCD, see UI_CHECKLIST; replace host screenshots with real captures. |
| Gesture and lifecycle | OPEN: left/right/up/down, tap DATA only, accidental gestures, lock/sleep/resume, disconnected phone, event storms, timer cleanup. |
| Performance | OPEN: repeated A/B benchmarks 0.21 vs 0.99 on same device, see tests/BENCHMARK.md. No claimed battery or RAM gains. |
| Safety | OPEN: all distinct hazards visible, stale/partial/ambiguous never reassuring, codes/sentinels verified with real payloads, no official-alert claims. |
| Distribution | OPEN: personal fork App Loader test and upstream PR; do not claim publication until accepted. |

Stable release 1.00 only after explicit user signoff. No change of ID, runtime storage names or user settings migration without tests.

Emulator (OPEN): test official Bangle.js 2 firmware emulator using the README setup and tools/emulator_seed_console.txt before enabling allow_emulator. Not a substitute for physical validation.
