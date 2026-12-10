/* Node.js host simulation. No firmware, BLE, physical display or battery claims. */
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path'), EventEmitter=require('node:events');
const base=path.join(__dirname,'../apps/wthrcards');
const source=fs.readFileSync(path.join(base,JSON.parse(fs.readFileSync(path.join(base,'metadata.json'))).storage[0].url),'utf8');
const defaults=JSON.parse(fs.readFileSync(path.join(base,'wthrcards.defaults.json')));
const now=Date.UTC(2026,6,4,12,0,0);
const fair={v:2,time:now,temp:22,feels:22,code:800,wind:10,hum:50,rain:5,uv:1,loc:'Rimini',hi:25,lo:16,wdir:45};
function boot(input=fair,settings={},basic=null){
 let ms=now, raw=input, b=basic, lcd=true, id=0, draws=0, full=0, footer=0, exits=0, reads=0, requests=0, ui;
 const tasks=new Map(), watches=new Map(), weather=new EventEmitter(), Bangle=new EventEmitter(), NRF=new EventEmitter();
 weather.getWeather=ext=>{reads++;return ext?structuredClone(raw):structuredClone(b===null?raw:b);};weather.updateWeather=force=>{assert.equal(force,false);requests++;};
 Bangle.isLCDOn=()=>lcd; Bangle.setUI=o=>{if(ui&&ui.remove)ui.remove();ui=o;}; NRF.getSecurityStatus=()=>({connected:true});
 const g=new Proxy({}, {get(t,k){if(k==='getWidth'||k==='getHeight')return ()=>176;if(k==='stringWidth')return x=>String(x).length*6;return (...a)=>{draws++;if(k==='fillRect'&&a[0]===0&&a[1]===0&&a[2]===175&&a[3]===175)full++;if(k==='fillRect'&&a[1]===166)footer++;return g;};}});
 class Clock extends Date{constructor(...a){super(...(a.length?a:[ms]));}static now(){return ms;}}
 const context={Date:Clock,g,Bangle,NRF,BTN1:1,E:{showMessage(){}},load(){exits++;},require:n=>n==='weather'?weather:n==='Storage'?{readJSON:k=>k==='wthrcards.defaults.json'?structuredClone(defaults):k==='wthrcards.json'?structuredClone(settings):undefined}:undefined,
 setWatch:(f,p,o)=>{watches.set(++id,{f,o});return id;},clearWatch:i=>watches.delete(i),setTimeout:(f,n)=>{tasks.set(++id,{f,once:true});return id;},clearTimeout:i=>tasks.delete(i),setInterval:(f,n)=>{tasks.set(++id,{f,once:false});return id;},clearInterval:i=>tasks.delete(i)};
 // expose internals in test VM only, never on watch.
 const patched=source.replace(/\}\)\(\);\s*$/,'globalThis.inspect={get cards(){return cards},get data(){return data},get index(){return screenIndex},get cfg(){return cfg},compactHour,computeInsights,updateWeatherData,moveScreen,cleanup};})();');
 vm.createContext(context);vm.runInContext(patched,context); const x=context.inspect;
 return {x,weather,Bangle,NRF,tasks,watches, stats:()=>({draws,full,footer,exits,reads,requests}), advance:m=>{ms+=m;for(const [i,t] of [...tasks])if(!t.once)t.f();}, flush:()=>{for(const [i,t] of [...tasks])if(t.once){tasks.delete(i);t.f();}}, setRaw:r=>{raw=r;}, setLCD:v=>{lcd=v;Bangle.emit('lcdPower',v);}, swipe:(v,u=0)=>ui.swipe(v,u),tap:()=>ui.touch(1,{x:88,y:150}), remove:()=>Bangle.setUI(), btn:(edge,t)=>{for(const w of [...watches.values()])if(w.o.edge===edge)w.f({time:t});}};
}
function card(h,title){return h.x.cards.find(c=>c.title===title);}
function alerts(h){return h.x.cards.filter(c=>c.title==='ALERT'||c.title==='CRITICAL');}
function input(over){return {...fair,...over};}
let total=0;function test(name,fn){try{fn();console.log('PASS '+name);total++;}catch(e){console.error('FAIL '+name+' '+e.stack);process.exitCode=1;}}
const t=now/1000;
test('current thunder without forecast',()=>{let h=boot(input({code:212}));assert.equal(alerts(h)[0].title,'CRITICAL');assert.equal(alerts(h)[0].value,'NOW');assert.equal(card(h,'WEAR').value,'WAIT');assert.equal(h.x.index,1);});
test('text-only thunder',()=>assert.equal(alerts(boot(input({code:null,txt:'Thunderstorm'})))[0].title,'CRITICAL'));
test('snow plus extreme wind selects wind',()=>{let h=boot(input({code:600,wind:90}));assert.equal(alerts(h)[0].title,'CRITICAL');assert.equal(alerts(h)[0].icon,'wind');assert.equal(alerts(h).length,2);});
test('nearest warning and later critical both shown',()=>{let h=boot(input({hourfcast:{time:[t+3600,t+7200],code:[600,212],wind:[10,5]}}));assert.equal(alerts(h).length,2);assert.equal(alerts(h)[1].title,'CRITICAL');});
test('current warning and future critical both shown',()=>{let h=boot(input({code:600,hourfcast:{time:[t+3600],code:[212]}}));assert.equal(alerts(h).length,2);});
test('unsorted/missing forecast fields',()=>{let h=boot(input({hourfcast:{time:[t+90000,t+7200,t+3600],wind:new Uint8Array([0,90,45])}}));assert.equal(alerts(h).length,2);assert.equal(alerts(h)[1].value,90);});
test('expired forecast removed by timer',()=>{let h=boot(input({hourfcast:{time:[t+3600],code:[212]}}));assert.equal(alerts(h).length,1);h.advance(7200000);assert.equal(alerts(h).length,0);});
test('rain code without probability',()=>{let h=boot(input({code:500,rain:null}));assert.equal(card(h,'ACTION').value,'CHECK');assert.equal(card(h,'WEAR').value,'RAIN');});
test('rain probability 40 percent',()=>{let h=boot(input({rain:40}));assert.equal(card(h,'ACTION').value,'CHECK');assert.equal(card(h,'WEAR').value,'RAIN');});
test('rain at +20h not immediate wear',()=>{let h=boot(input({hourfcast:{time:[t+72000],code:[500],rain:[90]}}));assert.equal(card(h,'WEAR').value,'LIGHT');});
test('rain at +4h marked later',()=>{let h=boot(input({hourfcast:{time:[t+14400],rain:[80]}}));assert.equal(card(h,'WEAR').detail,'jacket later');});
test('old data blocks advice',()=>{let h=boot(input({time:now-8*3600000,code:212}));assert.equal(card(h,'DATA').detail,'old - tap update');assert.equal(card(h,'ACTION').value,'UPDATE');assert.equal(alerts(h).length,0);});
test('unknown time blocks advice',()=>{let h=boot(input({time:null}));assert.equal(card(h,'DATA').detail,'time? tap update');assert.equal(card(h,'ACTION').value,'UPDATE');});
test('future timestamp blocked',()=>assert.equal(card(boot(input({time:now+3600000})),'ACTION').value,'UPDATE'));
test('insufficient data no positive suggestion',()=>{let h=boot({v:2,time:now,loc:'Rimini',hourfcast:{time:[t+3600],code:[800]}});assert.equal(card(h,'ACTION').value,'CHECK');assert.equal(card(h,'WEAR').value,'CHECK');});
test('bad values rejected',()=>{let h=boot(input({temp:NaN,wind:-1,hum:255,rain:255,uv:25.5,wdir:65535,feels:-128}));for(let k of ['temp','wind','hum','rain','uv','wdir','feels'])assert.equal(h.x.data[k],null);assert.equal(card(h,'NOW').value,'--');});
test('UV fractional LOW',()=>{let h=boot(input({uv:0.2}));assert.equal(card(h,'UV').value,.2);assert.equal(card(h,'UV').detail,'LOW');});
test('legacy Kelvin and feels',()=>{let h=boot(input({v:1,temp:295.15,feels:280.15,hi:298.15,lo:290.15}));assert.equal(card(h,'NOW').value,'22°');assert.equal(card(h,'WEAR').value,'COAT');});
test('v2 feels used, not real air temp',()=>assert.equal(card(boot(input({feels:7})),'WEAR').value,'COAT'));
test('wind compass 8 directions',()=>assert.equal(card(boot(input({wdir:225})),'WIND').detail,'km/h SW'));
test('unknown wind not fabricated',()=>assert.equal(card(boot(input({wdir:null,wrose:null})),'WIND').wdir,null));
test('manual timezone migration +5:45',()=>{let h=boot(fair,{sunTzAuto:false,sunOffsetHours:5.75});assert.equal(h.x.compactHour(t),'17:45');});
test('provider timezone +2',()=>assert.equal(boot(input({utc_offset_seconds:7200})).x.compactHour(t),'14:00'));
test('estimated timezone marked',()=>assert.match(boot(input({sunrise:t-21600,sunset:t+21600}),{sunTzMode:2}).x.compactHour(t),/^~/));
test('threshold consistency',()=>{let h=boot(fair,{windStrongKmh:90,windVeryStrongKmh:20,rainCardPercent:90,rainAlertPercent:20});assert.equal(h.x.cfg.windVeryStrongKmh,95);assert.equal(h.x.cfg.rainAlertPercent,90);});
test('update2 refresh and debounce',()=>{let h=boot();h.setRaw(input({code:212}));h.weather.emit('update');h.weather.emit('update2');assert.equal([...h.tasks.values()].filter(z=>z.once).length,1);h.flush();assert.equal(alerts(h).length,1);});
test('no rendering LCD off, resume refresh',()=>{let h=boot();h.setLCD(false);let old=h.stats().draws;h.setRaw(input({code:212}));h.weather.emit('update2');h.flush();assert.equal(h.stats().draws,old);h.setLCD(true);assert.ok(h.stats().draws>old);});
test('swipe both ways and no card rebuild on navigation',()=>{let h=boot(),old=h.x.cards;h.swipe(-1);assert.equal(h.x.index,1);h.swipe(1);assert.equal(h.x.index,0);assert.equal(h.x.cards,old);});
test('partial footer refresh',()=>{let h=boot(),before=h.stats();h.advance(60000);assert.equal(h.stats().full,before.full);assert.ok(h.stats().footer>before.footer);});
test('cache expiry never resurrected',()=>{let h=boot();h.setRaw(null);h.advance(60000);assert.equal(h.x.data,null);assert.equal(h.x.cards.length,1);assert.equal(card(h,'DATA').title,'DATA');});
test('cleanup removes timers watches and listeners',()=>{let h=boot();h.weather.emit('update2');h.remove();assert.equal(h.tasks.size,0);assert.equal(h.watches.size,0);assert.equal(h.weather.listenerCount('update2'),0);assert.equal(h.Bangle.listenerCount('lcdPower'),0);assert.equal(h.NRF.listenerCount('connect'),0);});
test('short button advances, long button exits',()=>{let h=boot();h.btn('rising',1);h.btn('falling',1.2);assert.equal(h.x.index,1);h.btn('rising',2);h.btn('falling',3);assert.equal(h.stats().exits,1);assert.equal(h.tasks.size,0);});
test('freezing rain severe',()=>assert.equal(alerts(boot(input({code:511})))[0].title,'CRITICAL'));
test('current hazard does not steal focus on every minute',()=>{let h=boot(input({code:212}));h.swipe(-1);let i=h.x.index;h.advance(60000);assert.equal(h.x.index,i);});
test('newer basic preferred over old extended',()=>{let h=boot(input({time:now-3600000,code:212}),{},input({time:now,code:800}));assert.equal(alerts(h).length,0);});
test('imminent critical forecast blocks light clothes',()=>{let h=boot(input({hourfcast:{time:[t+3600],code:[781]}}));assert.equal(card(h,'WEAR').value,'WAIT');});
test('extended missing UV/rain does not give green or light advice',()=>{let h=boot(input({uv:null,rain:null}));assert.equal(card(h,'ACTION').value,'CHECK');assert.equal(card(h,'WEAR').value,'CHECK');});
test('day high/low not carried past local midnight',()=>{let h=boot(input({time:now-7200000,utc_offset_seconds:46800}));assert.equal(card(h,'TODAY'),undefined);});
test('200 simulated swipes retain same cards and no new timers',()=>{let h=boot(),c=h.x.cards,n=h.tasks.size;for(let i=0;i<200;i++)h.swipe(i%2?-1:1);assert.equal(h.x.cards,c);assert.equal(h.tasks.size,n);});
test('settings menu paired thresholds and saved legacy values',()=>{let menu,saved;const st={sunTzAuto:false,sunOffsetHours:2};const ctx={require:()=>({readJSON:k=>k==='wthrcards.defaults.json'?defaults:st,writeJSON:(k,v)=>{saved={...v};}}),E:{showMenu:m=>menu=m}};const fn=vm.runInNewContext(fs.readFileSync(path.join(base,'settings.js'),'utf8'),ctx);fn(()=>{});assert.equal(menu['Sun TZ mode'].value,3);menu['Wind strong'].onchange(90);assert.equal(saved.windVeryStrongKmh,95);menu['Wind very'].onchange(20);assert.equal(saved.windStrongKmh,15);menu['Rain advice %'].onchange(90);assert.equal(saved.rainAlertPercent,90);menu['Rain likely %'].onchange(25);assert.equal(saved.rainCardPercent,25);});
test('distinct equal severity hazards preserved',()=>{let h=boot(input({hourfcast:{time:[t+3600,t+7200],code:[212,781]}}));assert.equal(alerts(h).length,2);assert.match(alerts(h)[1].detail,/tornado/);});
test('current simultaneous equal severity wind and thunder',()=>{let h=boot(input({wind:90,code:212}));assert.equal(alerts(h).length,2);assert.equal(card(h,'ACTION').value,'INDOORS');});
test('distant fog does not suppress ACTION',()=>{let h=boot(input({hourfcast:{time:[t+23*3600],code:[741]}}));assert.equal(card(h,'ACTION').value,'RELAX');assert.equal(alerts(h).length,1);});
test('heat and UV combined, not UV alone',()=>{let h=boot(input({temp:40,feels:45,hum:80,uv:10}));assert.equal(card(h,'ACTION').value,'AVOID');assert.equal(card(h,'ACTION').detail,'heat + UV');});
test('high probability not observed rain',()=>{let h=boot(input({rain:80,code:800}));assert.equal(card(h,'RAIN').value,'80%');assert.equal(card(h,'ACTION').detail,'rain likely');});
test('text with future rain does not imply rain now',()=>{let h=boot(input({code:null,txt:'broken clouds, Rain in 25 mins'}));assert.equal(h.x.data.code,null);assert.equal(card(h,'NOW').detail,'unknown');assert.equal(card(h,'ACTION').value,'CHECK');});
test('new location basic within 30 seconds wins',()=>{let h=boot(input({time:now-30000,code:212}),{},input({v:1,temp:291,loc:'Bologna',code:800}));assert.equal(h.x.data.loc,'Bologna');assert.equal(alerts(h).length,0);});
test('new location extended wins over older basic',()=>{let h=boot(input({loc:'Bologna'}),{},input({v:1,temp:291,time:now-30000,loc:'Rimini'}));assert.equal(h.x.data.loc,'Bologna');});
test('equal receipt but conflicting locality prefers basic',()=>{let h=boot(input({loc:'Rimini',code:212}),{},input({v:1,temp:291,loc:'Bologna'}));assert.equal(h.x.data.loc,'Bologna');});
test('future invalid receipt cannot displace valid local data',()=>{let h=boot(input({time:now+3600000,loc:'Rimini'}),{},input({v:1,temp:291,loc:'Bologna'}));assert.equal(h.x.data.loc,'Bologna');});
test('generic timezone ambiguous ignored',()=>assert.equal(boot(input({timezone:7200})).x.compactHour(t),'12:00'));
test('forecast frost and non-frost CHANGE',()=>{let h=boot(input({hourfcast:{time:[t+3600],temp:[-2]}}));assert.equal(card(h,'FROST').value,'-2°');assert.equal(card(h,'CHANGE'),undefined);h=boot(input({hourfcast:{time:[t+14400],temp:[15]}}));assert.equal(card(h,'CHANGE').value,'-7°');});
test('forecast sentinels do not become frost or wind',()=>{let h=boot(input({hourfcast:{time:[t+360],temp:new Int8Array([-128]),wind:new Uint8Array([255]),rain:new Uint8Array([255])}}));assert.equal(card(h,'FROST'),undefined);assert.equal(alerts(h).length,0);assert.equal(card(h,'RAIN'),undefined);});
test('rain forecast uses timestamp not index',()=>{let h=boot(input({hourfcast:{time:[t+9000,t+1800],rain:[80,60]}}));assert.equal(card(h,'RAIN').value,'12:30');assert.equal(card(h,'RAIN').detail,'60% chance');});
test('RAIN CHANGE preferences',()=>{let h=boot(input({rain:80,hourfcast:{time:[t+3600],temp:[12]}}),{showRainCard:false,showChangeCard:false});assert.equal(card(h,'RAIN'),undefined);assert.equal(card(h,'CHANGE'),undefined);});
test('UV starts protection at 3',()=>{let h=boot(input({uv:3}));assert.equal(card(h,'UV').detail,'PROTECT');assert.equal(card(h,'ACTION').value,'PROTECT');});
test('feels like shown in NOW only when significant',()=>{assert.equal(card(boot(input({feels:15})),'NOW').detail,'feels 15°');assert.equal(card(boot(input({feels:21})),'NOW').detail,'sunny');});
test('dirty LCD off defers weather reads',()=>{let h=boot();h.setLCD(false);let r=h.stats().reads;h.weather.emit('update2');h.flush();assert.equal(h.stats().reads,r);h.setLCD(true);assert.ok(h.stats().reads>r);});
test('touch contextual update once, no positive claim',()=>{let h=boot(input({time:now-8*3600000}));h.tap();h.tap();assert.equal(h.stats().requests,1);assert.equal(card(h,'DATA').detail,'update requested');h.setRaw(fair);h.weather.emit('update2');h.flush();assert.equal(card(h,'DATA'),undefined);});
test('touch outside DATA not request, vertical swipe home and exit',()=>{let h=boot();h.tap();assert.equal(h.stats().requests,0);h.swipe(-1);h.swipe(0,-1);assert.equal(h.x.index,0);h.swipe(0,1);assert.equal(h.stats().exits,1);assert.equal(h.tasks.size,0);});
test('basic without verified wind units no positive advice',()=>{let h=boot(input({v:1,temp:295,feels:295}));assert.equal(card(h,'ACTION').value,'CHECK');assert.match(card(h,'WIND').detail,/km\/h\?/);});
console.log(`\n${total} tests passed (Node.js simulation).`);
