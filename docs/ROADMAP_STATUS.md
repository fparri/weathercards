# Stato roadmap consolidata — RC 0.99

Implemented means present in source and tested where noted; not hardware certification.

| Area | Stato |
|---|---|
| Motore deterministico ACTION/WEAR condiviso, rischi simultanei e distinti, eventi lontani | Implemented, host tests |
| Pioggia riportata/probabilità, coerenza locale/time, stale/partial, fallback testuale | Implemented, host tests |
| Unità e sentinelle | Partial: v1 wind ambiguity exposed, v2 decoder ranges verified, real senders not verified |
| UV, fuso, Basic/Extended/Forecast, regressioni | Implemented / documented, host tests; estimated mode retained opt-in |
| RAIN/CHANGE, scansione unica, FROST orario, feels-like NOW, RH COMFORT | Implemented, host tests |
| Visibilità | Deferred: conditional requirement not met; provider units/sentinels not established |
| Raggruppamento rischi | First and higher-severity peak per distinct hazard type, no fabricated continuous interval; not exhaustive episode grouping |
| Swipe verticale, tap DATA, LCD dirty, scadenza, riduzione doppia lettura | Implemented, host tests |
| Timer al minuto | Evaluated: fixed 60s retained for simplicity and regular expiry checking |
| Preferenze / fusi | Preserved existing modes and data, narrowed offset semantics, added optional RAIN/CHANGE |
| Fast loading / cleanup | Mock cleanup and swipes tested; actual firmware gate open |
| Benchmark hardware | OPEN, physical device unavailable |
| Fixture reali anonimizzate | OPEN, no real provider captures supplied; synthetic v1/v2 included |
| Weather upstream decoder | Six host integration tests, unmodified 0.35 source, synthetic protocol fixtures |
| Collaudo fisico | OPEN |
| Release gate, UI checklist, stdlib Python validation | Created and local validator executed |
| GitHub Actions / upstream sanitycheck | Workflow created; actual CI not run here, upstream submodules missing locally |
| Licenza FOSS | MIT selected, owner to confirm before public publishing |
| Screenshot | 20 source-rendered host previews and four metadata assets; real screenshots open |
| Nuova UI | Native Japanese kawaii mascots implemented, two approved design references included; physical visual acceptance open |
