# Weather Cards — Japanese Kawaii Weather Intelligence

**Release 0.99 RC.** Bangle.js 2 only. Not a stable 1.0 release; hardware testing pending.

Weather Cards interprets the official Weather module's current conditions and forecasts as short, contextual cards. English UI, Celsius, km/h, 24-hour time, native eight-colour graphics. The illustrated mascot family is inspired by the Japanese kawaii design approved by the author. No additional runtime library, direct HTTP, GPS, sensor sampling, proprietary API, account or telemetry. The phone/provider may use the Internet independently.

## Setup

Install Weather and Weather Cards through a BangleApps fork/App Loader. Configure a compatible weather provider and the phone companion (e.g. Gadgetbridge). In Weather settings, select Basic (current conditions), Extended (additional fields) or Forecast (also future samples) if supported. Weather 0.35 documentation specifies Gadgetbridge 0.86+ for extended/forecast requests. Weather Cards never changes shared Weather settings. Basic may lack UV, rain probability and forecasts; advice is deliberately more conservative. Legacy wind is shown as `km/h?` because the provider identity/unit is not transmitted; some legacy providers return m/s incorrectly. Do not rely on that value for safety. No blanket conversion is attempted.

## Controls

Swipe left/right: next/previous (wrap). Swipe up: first card (HERE, or DATA when missing). Swipe down: exit. Short button: next. Long button >0.8 s: exit. Tap only on DATA: ask the official Weather module to request an update, if supported. This may be rate-limited or unavailable; `update requested` is not confirmation of reception. No other tap action. Existing settings remain on update. App settings include thresholds, optional Rain/Change/Action/Wear/Comfort/Frost/UV/Hi-Lo cards and timezone mode.

## Cards

HERE, NOW (feels-like if difference >=3 °C), TODAY, WIND, ACTION, WEAR, FROST, COMFORT/MUGGY (Thom and relative humidity), UV, SUNRISE/SUNSET, conditional RAIN and CHANGE, ALERT/CRITICAL, DATA. The app preserves established HERE-first ordering; new current hazards or stale data may take focus without waking the LCD. RAIN displays reported rain, current probability or earliest significant future sample. CHANGE highlights a >=5 °C change in six hours or a >=20 km/h increase below the configured wind-warning threshold. FROST indicates potential freezing conditions, not confirmed ice. Distinct hazard types are summarized separately; one first and one higher-severity peak per type, not a continuous timeline or official alert. A distant warning does not remove current ACTION. A missing forecast is not a forecast of good weather. Advice applies to the reported conditions, not a safety guarantee.

`rx` in the footer means time since the watch received weather, not observation time. `OLD` means stale. The official cache may expire earlier than the app setting. When no useful data remains, DATA is displayed. Timezone: Auto uses explicit `utc_offset_seconds` only if a provider supplies it, otherwise watch time; Watch, Estimated (~) and Manual are also available. Weather 0.35 does not supply a civil timezone. Estimated solar times are approximate. No inferred timezone from a generic numeric field.

## Limits and safety

Hazard and advice rules are heuristics, not official meteorological warnings. Follow local authorities and official forecasts. No background safety monitoring, no guaranteed refresh, no guarantee that every risk is detected. Visibility is not used quantitatively pending provider unit/sentinel validation. Real provider payloads, Espruino firmware, hardware touch, memory, energy and visual tests remain required before 1.0. Screenshot(s) are 176×176 host-rendered previews from the application drawing code, quantized to eight colours; fonts and rasterization are approximations, not captures from a physical Bangle.js 2.
