# Physical UI acceptance checklist

Reference: `reference/kawaii_cards_approved.png` and `reference/kawaii_watch_approved.png` are approved generated design concepts, not screenshots. `previews/all_cards.png` is an actual host rendering of current application primitives, with approximate desktop fonts and rasterization, quantized to the eight display colours. Judge final appearance on physical Bangle.js 2, not by a concept alone.

- [ ] Every card belongs to the same Japanese kawaii family: rounded silhouettes, bold outlines, eyes and mouths, blush, expressive faces; no generic flat symbols as primary icon.
- [ ] HERE pin, sunny/cloud/rain/snow/storm NOW, twin thermometers TODAY, WIND blowing cloud, ACTION shoe/expressive hazard mascot, WEAR clothing variants, COMFORT/MUGGY, FROST snowman, UV hat, sunrise/sunset, ALERT/CRITICAL, DATA alarm clock, CHANGE thermometer, RAIN cloud all recognizable at 176×176.
- [ ] ALERT/CRITICAL use serious expressions and text as well as color, not a smiling danger sign. No ambiguously comforting action when known conditions are dangerous.
- [ ] Header title and count never collide, icon stays below header, value/detail/footer do not overlap; test negative temperatures, long localities, 2-digit counts and long advice, midnight, estimated time prefixes.
- [ ] Verify native eight colors, line thickness, small faces, contrast in daylight, no thin/missing lines or excessive aliasing, screenshot matches physical display.
- [ ] Swipe left/right/up/down; tap DATA only; button fallback; accidental swipe exit assessed. Ensure no redraw while LCD off.
- [ ] Capture actual screenshots for App Loader once validated. Keep the approved reference images only in development docs.
