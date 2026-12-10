# Bangle.js 2 — hardware validation protocol

Status: NOT RUN. Requires a real Bangle.js 2, Bluetooth Web IDE, current Weather app and a phone weather provider. Host tests do not emulate Espruino memory, graphics, BLE or power consumption.

## Setup
1. Back up `wthrcards.json` and the installed app using App Loader. Keep the 0.20 ZIP for rollback. Install 0.21 including defaults file. Record firmware version and Weather version. Enable forecast data in Weather settings if the provider supports it.
2. In Web IDE's left console record `process.env.VERSION` and `process.memory()` before loading Weather Cards. Keep the same firmware, weather data, LCD brightness, timeout and Bluetooth connection for the 0.20/0.21 comparison.
3. Launch Weather Cards from the launcher. Inspect the console for exceptions. Record `process.memory()` again. Use `process.memory().free` (JsVars, not bytes) and other returned values as reported by firmware; do not compare those numbers to Node heap size.

## Functional checks
- Check HERE, NOW, WIND, ACTION, WEAR and optional cards against the provider. Swipe in both directions. Short press advances; hold (>0.8 s) exits if the firmware has not intercepted the gesture. Check long city names and footer overlap.
- Receive basic weather then forecast data; check that a subsequent forecast is reflected. Let the display sleep, receive an update, wake the screen and confirm current data. Compare age and stale indicator with provider expiry. Do not overwrite real weather data merely to run a benchmark.
- Test time display with the same location and a distant location; switch between Watch, Auto/provider, Estimated and Manual, including an offset such as +5.75. Verify estimated times are marked.
- Test changes in settings, exit/re-enter the app, confirm preferences are preserved. Test with forecast off and phone disconnected.

## Memory and performance
- Record `process.memory()` after opening, after 100–200 manual swipes, after 10 minutes of minute refreshes, and after exit/re-entry (repeat 5 times). Compare 0.20 and 0.21 with identical conditions. Watch for declining free JsVars after garbage collection or console errors. If available, `process.memory()` itself may trigger garbage collection; use the same measurement procedure on both versions.
- For a rough host-on-watch timing of graphics/navigation, with the app active and Web IDE console connected: `var start=getTime();` then perform a fixed sequence of 20 manual swipes, and `print(getTime()-start);`. This includes human input time and is not a CPU benchmark. For precise render timing, instrument a temporary test build around `drawCard` and the footer-only branch with `getTime()`; do not install this instrumented build as the release. Measure at least 20 renders per case; record median and worst case. Remove instrumentation before production use.
- Let each build run for the same fixed period at the same brightness, LCD on/off schedule and weather update frequency. Record start/end battery level via `E.getBattery()`. Battery percentages are coarse and should not be treated as precise current measurements. For reliable power measurement use external current measurement hardware. No battery improvement is asserted until measured.

## Results template
| Metric | 0.20 | 0.21 |
|---|---|---|
| Free JsVars before launch | | |
| Free JsVars after launch | | |
| Free JsVars after 200 swipes | | |
| Free JsVars after 10 min | | |
| Free JsVars after 5 exit/re-entry cycles | | |
| Median full render time | | |
| Median footer refresh time | | |
| Battery start/end and test duration | | |
| Console errors | | |

Acceptance: no unexpected exceptions, no unbounded memory decline, no duplicate event behavior after repeated loads, no false positive advice on missing/stale data, and responsive navigation. Report actual observations before declaring hardware compatibility or measured efficiency improvements.

## 0.99 RC update

Benchmark remains OPEN. Use the same physical Bangle.js 2/firmware and same Weather payload for 0.21 and 0.99; repeat >=5 times, record median/range, RAM JsVars (`process.memory()`), event handling and first/next card render elapsed `getTime()`, screen power behavior, and measured battery change over matched use (not E.getBattery alone as a precise energy meter). Do not run instrumentation during ordinary use. Compare install/upgrade, 200 swipes and repeated refreshes/sleep/wake/exit. `tests/results.txt` includes only host checks; no physical results were supplied.
