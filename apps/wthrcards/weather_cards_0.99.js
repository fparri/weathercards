(function(){
const storage = require("Storage");
const weather = require("weather");

/* Weather Cards for Bangle.js 2
 * UI goal: one large, high-contrast weather insight per screen.
 */

/* ---------- Settings ---------- */

const SETTINGS_FILE = "wthrcards.json";
const LEGACY_SETTINGS_FILE = "weatherplus.settings.json";

const DEFAULTS = storage.readJSON("wthrcards.defaults.json",true);

function readSettings() {
  let user = storage.readJSON(SETTINGS_FILE, true);
  if (!user || !Object.keys(user).length) user = storage.readJSON(LEGACY_SETTINGS_FILE, true) || {};
  const s = {};
  for (let k in DEFAULTS) s[k] = user[k] === undefined ? DEFAULTS[k] : user[k];
  if (user.sunTzMode === undefined && user.sunTzAuto === false) s.sunTzMode = 3;
  return validateSettings(s);
}

function validateSettings(s) {
  const ranges = {windStrongKmh:[10,90], windVeryStrongKmh:[20,120],
    rainCardPercent:[5,100], rainAlertPercent:[5,100], showUvFrom:[0,5],
    staleHours:[1,24], sunTzMode:[0,3], sunOffsetHours:[-12,14]};
  for (let k in DEFAULTS) {
    if (ranges[k]) {
      const r = ranges[k];
      if (validNumber(s[k],r[0],r[1]) == null) s[k] = DEFAULTS[k];
    } else if (typeof s[k] !== "boolean") s[k] = DEFAULTS[k];
  }
  s.sunTzMode = Math.round(s.sunTzMode);
  s.windVeryStrongKmh = Math.max(s.windVeryStrongKmh,s.windStrongKmh+5);
  s.rainAlertPercent = Math.max(s.rainAlertPercent,s.rainCardPercent);
  return s;
}

if (!DEFAULTS) { E.showMessage("Reinstall\nWeather Cards"); return; }
const cfg = readSettings();

/* ---------- Constants / state ---------- */

const REFRESH_MS = 60000;
const LONG_PRESS_SECONDS = 0.8;

const SEV_NONE = 0;
const SEV_INFO = 1;
const SEV_WARN = 2;
const SEV_SEVERE = 3;

let data = null;
let cards = [];
let screenIndex = 0;
let refreshInterval;
let btn1DownTime;
let insights = {};
let dirty = true, requesting = false, requestUntil = 0;
let updateTimeout, watchDown, watchUp;
let lastDrawKey, lastFooter, lastHazard, removed = false;

/* ---------- Graphics primitives ---------- */

const PALETTE = { bg: "#FFF", fg: "#000", rain: "#00F", alert: "#F00", magenta: "#F0F", cyan: "#0FF", orange: "#FF0", yellow: "#FF0", green: "#0F0" };
function P() { return PALETTE; }
function W() { return g.getWidth(); }
function H() { return g.getHeight(); }

function clear() {
  g.setColor(P().bg).fillRect(0, 0, W()-1, H()-1);
}

function txt(s) { return String(s == null ? "" : s); }

function clipText(s, maxW) {
  s = txt(s);
  if (g.stringWidth(s) <= maxW) return s;
  while (s.length && g.stringWidth(s + "...") > maxW) s = s.slice(0, -1);
  return s + "...";
}

function fitVectorFont(s, maxW, maxSize, minSize) {
  s = txt(s);
  let size = maxSize;
  while (size > minSize) {
    g.setFont("Vector", size);
    if (g.stringWidth(s) <= maxW) return size;
    size -= 2;
  }
  return minSize;
}

function wordLines(s, maxW, fontSize) {
  s = txt(s).replace(/\s+/g, " ").trim();
  if (!s) return [""];
  g.setFont("Vector", fontSize);
  const words = s.split(" ");
  const lines = [];
  let line = "";
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const next = line ? line + " " + w : w;
    if (g.stringWidth(next) <= maxW) line = next;
    else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawFittedVector(s, x, y, maxW, maxSize, minSize) {
  const size = fitVectorFont(s, maxW, maxSize, minSize);
  g.setColor(P().fg).setFont("Vector", size).setFontAlign(0, 0);
  g.drawString(clipText(s, maxW), x, y);
}

function drawWrappedVector(s, x, centerY, maxW, maxSize, minSize, maxLines) {
  let bestLines = [txt(s)], bestSize = minSize;
  for (let size = maxSize; size >= minSize; size -= 2) {
    const lines = wordLines(s, maxW, size);
    let ok = lines.length <= maxLines;
    for (let i = 0; i < lines.length; i++) {
      g.setFont("Vector", size);
      if (g.stringWidth(lines[i]) > maxW) ok = false;
    }
    if (ok && (lines.length < 3 || size <= 18)) { bestLines = lines; bestSize = size; break; }
    bestLines = lines;
    bestSize = size;
  }
  g.setColor(P().fg).setFont("Vector", bestSize).setFontAlign(0, 0);
  if (bestLines.length > maxLines) {
    bestLines = bestLines.slice(0,maxLines);
    bestLines[maxLines-1] += "...";
  }
  for (let i=0;i<bestLines.length;i++) bestLines[i]=clipText(bestLines[i],maxW);
  const lh = bestSize + 2;
  const y0 = centerY - ((bestLines.length - 1) * lh) / 2;
  for (let i = 0; i < bestLines.length; i++) g.drawString(bestLines[i], x, y0 + i * lh);
}

function conditionTextEn(code) {
  if (code != null) {
    const group = weatherGroup(code);
    if (group === 2) return "Thunderstorm";
    if (group === 3) return "Drizzle";
    if (group === 5) return code === 511 ? "Freezing rain" : "Rain";
    if (group === 6) return "Snow";
    if (group === 7) {
      if (code === 701) return "Mist";
      if (code === 711) return "Smoke";
      if (code === 721) return "Haze";
      if (code === 731 || code === 761) return "Dust";
      if (code === 741) return "Fog";
      if (code === 751) return "Sand";
      if (code === 762) return "Ash";
      if (code === 771) return "Squall";
      if (code === 781) return "Tornado";
      return "Mist";
    }
    if (group === 8) {
      if (code === 800) return "Clear";
      if (code === 801) return "Few clouds";
      if (code === 802) return "Scattered clouds";
      if (code === 803) return "Broken clouds";
      if (code === 804) return "Overcast";
      return "Clouds";
    }
  }

  return "Unknown";
}

function nowSummary(code, raw, tempC) {
  if(code==null)return "unknown";
  const label = conditionTextEn(code).toLowerCase();
  if (label.indexOf("thunder") >= 0) return "stormy";
  if (label.indexOf("rain") >= 0 || label.indexOf("drizzle") >= 0) return "rainy";
  if (label.indexOf("snow") >= 0) return "snowy";
  if (label.indexOf("fog") >= 0 || label.indexOf("mist") >= 0 || label.indexOf("haze") >= 0) return "misty";
  if (label.indexOf("clear") >= 0 || label.indexOf("sun") >= 0) {
    if (tempC != null && tempC >= 30) return "hot sun";
    return "sunny";
  }
  if (label.indexOf("cloud") >= 0 || label.indexOf("overcast") >= 0) return "cloudy";
  if (tempC != null && tempC >= 30) return "hot";
  if (tempC != null && tempC <= 8) return "cold";
  return label || "unknown";
}

function shortLoc(name) {
  name = txt(name || "");
  return name.length <= 12 ? name : name.slice(0, 9) + "...";
}

function drawHeader(card, pos, total) {
  const p = P();
  g.setColor(p.fg).fillRect(0, 0, W(), 24);
  const titleCol = (card.title === "ALERT" || card.title === "CRITICAL" || card.title === "DATA") ? p.alert : p.bg;
  g.setColor(titleCol).setFont("6x8:2").setFontAlign(-1, -1);
  g.drawString(clipText(card.title, 116), 6, 4);
  g.setColor(p.bg).setFont("6x8:2").setFontAlign(1, -1);
  g.drawString((pos + 1) + "/" + total, W() - 6, 4);
}

function drawFooter(card) {
  if (!data) return;
  const age = footerAge();
  const loc = shortLoc(data.loc);
  g.setColor(P().fg).setFont("6x8").setFontAlign(-1, 1);
  if (age) g.drawString(age, 4, H() - 2);
  g.setFont("6x8").setFontAlign(1, 1);
  // Avoid duplicated/overlapping location text on the HERE card.
  if (loc && (!card || card.title !== "HERE")) g.drawString(clipText(loc,W()-12-g.stringWidth(age)), W() - 4, H() - 2);
}

function valueFont(value) {
  // Keep cards visually consistent: only shrink for long text labels.
  const l = txt(value).length;
  if (l <= 5) return 54;
  if (l <= 9) return 44;
  return 36;
}

function drawValue(card, y) {
  const value = (card.value === undefined || card.value === null || card.value === "") ? "--" : txt(card.value);
  const maxW = W() - 12;

  // Wrap location names; truncate only if they cannot fit safely.
  if (card.title === "HERE") {
    // Keep the place name comfortably above the footer even for long city names.
    drawWrappedVector(value, W() / 2, 130, maxW, 26, 16, 2);
    return;
  }

  // ACTION words are instructions: always show the full command.
  if (card.title === "ACTION" || card.title === "ALERT" || card.title === "CRITICAL") {
    drawFittedVector(value, W() / 2, y, maxW, 38, 22);
    return;
  }

  drawFittedVector(value, W() / 2, y, maxW, Math.min(42,valueFont(value)), 22);
}

function drawDetail(detail) {
  detail = txt(detail || "");
  if (!detail) return;
  g.setColor(P().fg).setFont("6x8:2").setFontAlign(0, 0);
  if (g.stringWidth(detail) <= W() - 12) g.drawString(detail, W() / 2, 151);
  else {
    // Last-resort detail fitting without ellipsis.
    const size = fitVectorFont(detail, W() - 12, 18, 12);
    g.setFont("Vector", size).drawString(clipText(detail,W()-12), W() / 2, 151);
  }
}

/* ---------- Generic helpers ---------- */

function durationShort(ms) {
  if (ms < 60000) return "<1m";
  if (ms < 3600000) return ((ms / 60000) | 0) + "m";
  if (ms < 86400000) return ((ms / 3600000) | 0) + "h";
  return ((ms / 86400000) | 0) + "d";
}

function rawWeatherOffsetHours() { return data ? data.offsetHours : null; }

function inferSunOffsetHours() {
  if (!data || !data.sunrise || !data.sunset) return null;
  const length = data.sunset-data.sunrise;
  if (length <= 0 || length >= 86400) return null;
  const noonUtc = ((data.sunrise+length/2) % 86400)/3600;
  let off = Math.round((12-noonUtc)*2)/2;
  if (off < -12) off += 24;
  if (off > 14) off -= 24;
  return validNumber(off,-12,14);
}

function displayOffsetHours() {
  if (cfg.sunTzMode === 3) return cfg.sunOffsetHours;
  if (cfg.sunTzMode === 1) return null;
  if (cfg.sunTzMode === 2) return inferSunOffsetHours();
  return rawWeatherOffsetHours(); // default: provider, otherwise watch time
}

function compactHour(sec) {
  if (sec == null) return "--:--";
  const off = displayOffsetHours();
  if (off === null) {
    const d = new Date(sec * 1000);
    const h = d.getHours();
    const m = d.getMinutes();
    return (cfg.sunTzMode===2?"~":"")+h + ":" + (m < 10 ? "0" : "") + m;
  }

  // Espruino on Bangle.js does not support Date.getUTCHours/getUTCMinutes.
  // Compute clock time numerically after applying the target location offset.
  let mins = Math.floor((sec + off * 3600) / 60) % 1440;
  if (mins < 0) mins += 1440;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return (cfg.sunTzMode === 2 ? "~" : "") + h + ":" + (m < 10 ? "0" : "") + m;
}

function sameLocalDay(a, b) {
  const off = displayOffsetHours();
  if (off === null) {
    const da = new Date(a * 1000), db = new Date(b * 1000);
    return da.getFullYear() === db.getFullYear() &&
           da.getMonth() === db.getMonth() &&
           da.getDate() === db.getDate();
  }
  return Math.floor((a + off * 3600) / 86400) === Math.floor((b + off * 3600) / 86400);
}

function validNumber(v,min,max) {
  return typeof v === "number" && isFinite(v) && v >= min && v <= max ? v : null;
}
function saneTempC(t,v) {
  if (typeof t !== "number" || !isFinite(t) || t === -128 || (v===1 && t===145)) return null;
  return validNumber(v===1 ? t-273.15 : t,-100,70);
}
const DIRECTIONS = ["N","NE","E","SE","S","SW","W","NW"];
function windRose(deg) {
  return deg == null ? "" : DIRECTIONS[Math.round(deg/45)%8];
}
function validDirection(v) { return validNumber(v,0,360); }

function currentTempC() { return data ? data.temp : null; }
function feelsTempC() { return data && data.feels != null ? data.feels : currentTempC(); }
function weatherGroup(code) { return code == null ? 0 : (code / 100) | 0; }
function inList(list, value) { return list.indexOf(value) >= 0; }
function isRainCode(code) { const g = weatherGroup(code); return g === 2 || g === 3 || g === 5; }

/* ---------- UV / Thom ---------- */

function uvInfo(uv) {
  if (uv == null) return { label: "--", sev: SEV_NONE };
  uv = Math.round(uv*10)/10;
  if (uv < 3) return { label: "LOW", sev: SEV_NONE };
  if (uv < 6) return { label: "PROTECT", sev: SEV_INFO };
  if (uv < 8) return { label: "PROTECT", sev: SEV_WARN };
  if (uv < 11) return { label: "SHADE", sev: SEV_WARN };
  return { label: "LIMIT SUN", sev: SEV_SEVERE };
}

function thomIndex(tempC, hum) {
  if (tempC == null || hum == null) return null;
  return tempC - (0.55 - 0.0055 * hum) * (tempC - 14.5);
}

function thomInfo(di) {
  if (di == null) return { label: "--", sev: SEV_NONE };
  if (di < 21) return { label: "FRESH", sev: SEV_NONE };
  if (di < 24) return { label: "OK", sev: SEV_NONE };
  if (di < 27) return { label: "WARM", sev: SEV_INFO };
  if (di < 29) return { label: "MUGGY", sev: SEV_WARN };
  if (di < 32) return { label: "SHELTER", sev: SEV_WARN };
  return { label: "DANGER", sev: SEV_SEVERE };
}

/* Japanese kawaii mascots. Native 8-colour primitives; no offscreen buffer. */
const K="#000", WHITE="#FFF", PINK="#F0F", BLUE="#00F", CYAN="#0FF", RED="#F00", YELLOW="#FF0", GREEN="#0F0";
function disk(x,y,r,col) { g.setColor(col).fillCircle(x,y,r); }
function ring(x,y,r,col) { disk(x,y,r,K); disk(x,y,r-2,col); }
function rect(x,y,x2,y2,col) { g.setColor(col).fillRect(x,y,x2,y2); }
function poly(points,col) { g.setColor(col).fillPoly(points); }
function outline(points,col) { poly(points,col); for(let i=0;i<points.length;i+=2){const j=(i+2)%points.length;stroke(points[i],points[i+1],points[j],points[j+1],K);} }
function stroke(x,y,x2,y2,col) { const vertical=Math.abs(y2-y)>Math.abs(x2-x);g.setColor(col).drawLine(x,y,x2,y2).drawLine(x+(vertical?1:0),y+(vertical?0:1),x2+(vertical?1:0),y2+(vertical?0:1)); }
function path(points,col) { for(let i=2;i<points.length;i+=2) stroke(points[i-2],points[i-1],points[i],points[i+1],col); }
function pill(x,y,x2,y2,r,col) { rect(x+r,y,x2-r,y2,col); rect(x,y+r,x2,y2-r,col); disk(x+r,y+r,r,col);disk(x2-r,y+r,r,col);disk(x+r,y2-r,r,col);disk(x2-r,y2-r,r,col); }
function rounded(x,y,x2,y2,r,col) { pill(x,y,x2,y2,r,K);pill(x+2,y+2,x2-2,y2-2,Math.max(1,r-2),col); }
function cheeks(x,y,s) { rect(x-s-5,y,x-s+1,y+2,PINK);disk(x-s-2,y+1,3,PINK);rect(x+s-1,y,x+s+5,y+2,PINK);disk(x+s+2,y+1,3,PINK); }
// Face grammar: dots, crescent eyes, squint, worried brows; small scale for twins.
function face(x,y,s,mood) {
  const a=Math.max(2,Math.round(s/4)), ey=y-3;
  if(mood==="sleep" || mood==="happy") {
    path([x-s,ey+2,x-s+a,ey-2,x-s+2*a,ey+2],K);
    path([x+s-2*a,ey+2,x+s-a,ey-2,x+s,ey+2],K);
  } else if(mood==="cold"||mood==="hot"||mood==="blow") {
    path([x-s,ey-3,x-s+2*a,ey,x-s,ey+3],K);
    path([x+s,ey-3,x+s-2*a,ey,x+s,ey+3],K);
  } else {
    disk(x-s+a,ey,a,K);disk(x+s-a,ey,a,K);
    if(mood==="serious") {stroke(x-s-1,ey-6,x-s+2*a,ey-2,K);stroke(x+s+1,ey-6,x+s-2*a,ey-2,K);}
  }
  if(s>=10) cheeks(x,y+3,s);
  if(mood==="blow") {ring(x,y+5,4,WHITE);}
  else if(mood==="cold" || mood==="serious") path([x-5,y+9,x-2,y+5,x+2,y+5,x+5,y+9],K);
  else if(mood==="hot") {disk(x,y+7,5,K);rect(x-2,y+8,x+2,y+10,PINK);}
  else if(mood==="happy") {disk(x,y+6,6,K);rect(x-3,y+6,x+3,y+9,PINK);}
  else path([x-4,y+4,x-2,y+7,x+2,y+7,x+4,y+4],K);
}
function drop(x,y,col) { outline([x,y-6,x-5,y+2,x-4,y+6,x,y+8,x+4,y+6,x+5,y+2],col); }
function star(x,y,col) { stroke(x-5,y,x+5,y,col);stroke(x,y-5,x,y+5,col);stroke(x-4,y-4,x+4,y+4,col);stroke(x-4,y+4,x+4,y-4,col); }
function sun(x,y,r,mood) {
  for(let i=0;i<8;i++){const a=i*Math.PI/4,dx=Math.cos(a),dy=Math.sin(a);for(let j=4;j<=10;j+=2)disk(x+dx*(r+j),y+dy*(r+j),4,K);for(let j=5;j<=9;j+=2)disk(x+dx*(r+j),y+dy*(r+j),2,YELLOW);}
  ring(x,y,r,YELLOW);face(x,y,Math.round(r*.58),mood||"happy");
}
function cloud(x,y,mood,col) {
  col=col||WHITE;
  // Union of overlapping disks: outline first, then the interior.
  for(let i=0;i<2;i++){const d=i*3,c=i?col:K;disk(x-32,y+4,16-d,c);disk(x-16,y-8,21-d,c);disk(x+11,y-10,21-d,c);disk(x+33,y+2,17-d,c);disk(x+11,y+8,18-d,c);disk(x-14,y+8,18-d,c);rect(x-30,y-5,x+31,y+16-d,c);}
  face(x,y,17,mood||"happy");
}
function thermometer(x,y,col,mood,small) {
  const r=small?19:22,h=small?46:46, w=small?9:10;
  rounded(x-w,y-h,x+w,y+3,w,WHITE);rect(x-3,y-h+9,x+3,y,col);
  for(let i=0;i<3;i++) stroke(x+3,y-h+12+i*7,x+w-2,y-h+12+i*7,K);
  ring(x,y,r,col);face(x,y-2,small?11:13,mood);
}
function warning(x,y) { outline([x,y-13,x-14,y+11,x+14,y+11],RED);rect(x-1,y-5,x+1,y+3,WHITE);disk(x,y+7,1,WHITE); }
function bolt(x,y) { outline([x-2,y-14,x-13,y+2,x-3,y+2,x-7,y+16,x+13,y-5,x+3,y-5,x+8,y-14],YELLOW); }
function rainCloud(snow,storm,mood) {
  cloud(86,58,mood||(storm?"serious":"happy"),storm?CYAN:WHITE);
  if(storm) {bolt(86,85);drop(56,85,BLUE);drop(117,85,BLUE);}
  else for(let i=0;i<4;i++){const x=53+i*22,y=87+(i%2)*5;if(snow)star(x,y,BLUE);else drop(x,y,CYAN);}
}
function windMascot() { cloud(62,60,"blow",WHITE);path([95,66,106,60,130,60,139,56,141,49,135,45,129,48],BLUE);path([95,76,118,71,140,75,145,82,140,87,133,85],BLUE);path([96,86,111,85,119,90],BLUE); }
function frostMascot() { ring(88,79,21,WHITE);ring(88,52,22,WHITE);rounded(66,34,110,47,5,CYAN);disk(100,29,6,K);disk(100,29,4,WHITE);face(88,55,13,"cold");rounded(63,72,112,81,4,CYAN);rounded(99,77,110,94,4,CYAN);disk(86,87,2,K);path([54,45,50,53,55,60,50,68],BLUE);path([122,45,126,53,121,60,126,68],BLUE); }
function coatMascot(kind) {
  const col=kind==="raincoat"?YELLOW:kind==="wear"?GREEN:CYAN;
  const hood=kind==="coat"||kind==="raincoat";
  if(hood){ring(88,55,24,WHITE);ring(88,55,19,col);}
  outline([64,49,49,58,39,78,53,85,64,69,62,94,114,94,112,69,123,85,137,78,127,58,112,49,102,47,88,54,74,47],col);
  if(hood){ring(88,53,19,WHITE);disk(88,53,15,CYAN);face(88,51,11,"happy");stroke(88,71,88,93,K);disk(92,78,2,K);disk(92,87,2,K);}
  else {face(88,73,14,"happy");if(kind==="jacket")stroke(88,87,88,94,K);}
  if(kind==="coat"){rounded(39,77,54,86,4,WHITE);rounded(122,77,137,86,4,WHITE);}
}
function hatMascot() { sun(88,70,22,"happy");rounded(60,40,114,58,8,WHITE);rect(63,52,111,56,RED);rounded(49,56,125,64,4,WHITE); }
function mapMascot() { outline([52,57,55,44,68,34,88,32,108,34,121,44,124,57,119,73,88,98,57,73],GREEN);face(88,57,17,"happy");disk(83,78,5,RED);disk(93,78,5,RED);poly([78,79,98,79,88,89],RED); }
function shoeMascot() { outline([45,68,56,58,70,58,76,43,89,44,99,59,114,66,131,69,138,80,133,90,44,90,38,84],GREEN);rounded(39,83,137,94,4,WHITE);face(111,73,11,"happy");for(let i=0;i<3;i++)stroke(72+i*7,60+i*2,83+i*7,58+i*2,K);stroke(28,66,39,66,K);stroke(24,78,34,78,K); }
function clockMascot() {ring(88,66,29,CYAN);ring(88,66,24,WHITE);ring(65,39,8,YELLOW);ring(111,39,8,YELLOW);stroke(88,43,88,58,K);stroke(88,58,101,58,K);face(88,73,12,"sleep");stroke(64,92,60,98,K);stroke(112,92,116,98,K);}
function comfortMascot(sweat) {ring(88,66,30,YELLOW);face(88,62,17,sweat>=2?"hot":sweat===1?"plain":"sleep");ring(69,92,8,YELLOW);ring(107,92,8,YELLOW);if(sweat)drop(121,46,CYAN);if(sweat>=2)drop(49,69,CYAN);if(sweat>=3)drop(128,78,CYAN);}
function horizon(up) {sun(88,64,24,up?"happy":"sleep");rect(33,76,143,100,WHITE);path([30,82,54,76,88,80,122,76,146,82],K);}
function conditionMascot(code) {const group=weatherGroup(code);if(group===2)return rainCloud(false,true);if(group===3||group===5)return rainCloud(code===511,false,code===511?"cold":"happy");if(group===6)return rainCloud(true,false);if(code===771||code===781)return windMascot();if(group===7){cloud(88,54,"plain");for(let i=0;i<3;i++)stroke(48+i*7,83+i*5,126-i*7,83+i*5,BLUE);return;}if(code===800)return sun(88,64,24,"happy");if(code===801){sun(109,55,14,"happy");cloud(73,69,"happy");return;}if(group===8)return cloud(88,64,"happy");cloud(88,64,"plain");g.setColor(K).setFont("6x8:2").setFontAlign(0,0).drawString("?",88,87);}
function drawIcon(c) {
  switch(c.icon){
    case "map":mapMascot();break;
    case "condition":conditionMascot(c.cond&&c.cond.code);break;
    case "rain":rainCloud(false,false);break;
    case "bolt":rainCloud(false,true);break;
    case "wind":windMascot();break;
    case "comfort":comfortMascot(c.sweat);break;
    case "uv":case "hat":hatMascot();break;
    case "sunrise":case "sunset":horizon(c.icon==="sunrise");break;
    case "hilo":thermometer(60,79,RED,"happy",true);thermometer(116,79,CYAN,"happy",true);break;
    case "frost":frostMascot();break;
    case "stale":clockMascot();break;
    case "go":shoeMascot();break;
    case "wear":case "coat":case "raincoat":case "jacket":coatMascot(c.icon);break;
    case "change":thermometer(75,77,c.delta<0?CYAN:RED,c.delta<0?"cold":"hot",false);outline(c.delta<0?[124,43,136,43,136,70,146,70,130,91,114,70,124,70]:[124,91,136,91,136,64,146,64,130,43,114,64,124,64],c.delta<0?BLUE:RED);break;
    default:cloud(88,65,"serious");break;
  }
  if(c.title==="ALERT"||c.title==="CRITICAL"||c.icon==="action")warning(143,84);
}

/* ---------- Data loading / insights ---------- */

// Only retain fields used by the app. Forecast arrays stay in their native
// representation (including typed arrays); validate each item on access.
const WEATHER_CODES = [200,201,202,210,211,212,221,230,231,232,300,301,302,310,311,312,313,314,321,500,501,502,503,504,511,520,521,522,531,600,601,602,611,612,613,615,616,620,621,622,701,711,721,731,741,751,761,762,771,781,800,801,802,803,804];
function validCode(v) { return WEATHER_CODES.indexOf(v)>=0 ? v : null; }
function codeFromText(t) {
  t=txt(t).trim().toLowerCase();
  const labels={"tornado":781,"squall":771,"freezing rain":511,"pioggia gelata":511,"heavy rain":502,"pioggia intensa":502,"thunderstorm":200,"temporale":200,"snow":600,"neve":600,"sleet":611,"rain":500,"pioggia":500,"drizzle":300,"fog":741,"nebbia":741,"clear":800,"clear sky":800,"sereno":800,"sunny":800,"few clouds":801,"scattered clouds":802,"broken clouds":803,"overcast clouds":804,"cloudy":804,"overcast":804,"nuvoloso":804};
  return validCode(labels[t]);
}

function cleanString(v,max) { return typeof v === "string" ? v.slice(0,max).replace(/\s+/g," ").trim() : ""; }
function validTime(v) { return validNumber(v,946684800,4102444800); } // seconds, 2000-2100
function validReceipt(v) { return validNumber(v,946684800000,4102444800000); }
function getOffset(w) {
  // Explicit unit only. Weather 0.35 does not transmit a civil UTC offset.
  const seconds=validNumber(w.utc_offset_seconds,-43200,50400);
  return seconds==null?null:seconds/3600;
}

function normalizeWeatherObject(w) {
  if (!w || typeof w!=="object") return null;
  if (w.weather) w=w.weather;
  if (!w || typeof w!=="object") return null;
  const v=w.v===2?2:1, text=cleanString(w.txt,100);
  if(w.v!=null && w.v!==1 && w.v!==2) return null;
  const d={temp:saneTempC(w.temp,v), feels:saneTempC(w.feels,v),
    hi:saneTempC(w.hi,v), lo:saneTempC(w.lo,v), hum:validNumber(w.hum,0,100),
    rain:validNumber(w.rain,0,100), uv:validNumber(w.uv,0,25),
    wind:validNumber(w.wind,0,400), wdir:validDirection(w.wdir),
    code:validCode(w.code), txt:text, loc:cleanString(w.loc,100),
    extended:v===2, time:validReceipt(w.time), sunrise:validTime(w.sunrise), sunset:validTime(w.sunset),
    offsetHours:getOffset(w), hourfcast:v===2?w.hourfcast:null};
  if(d.code==null) d.code=codeFromText(text);
  d.wrose=windRose(d.wdir);
  if(!d.wrose && typeof w.wrose==="string" && DIRECTIONS.indexOf(w.wrose.toUpperCase())>=0) {
    d.wrose=w.wrose.toUpperCase(); d.wdir=DIRECTIONS.indexOf(d.wrose)*45;
  }
  if(d.hi!=null && d.lo!=null && d.hi<d.lo) {d.hi=null;d.lo=null;}
  if(d.temp==null && d.code==null && !d.txt && d.wind==null && d.rain==null && d.uv==null && !forecastLength(d.hourfcast)) return null;
  return d;
}
function readWeather(extended) {
  try {
    if(weather.getWeather) return normalizeWeatherObject(weather.getWeather(extended));
    if(weather.get) return normalizeWeatherObject(weather.get());
  } catch(e) { }
  return null;
}
function loadWeatherData() {
  // Never read expired raw cache files. Separate snapshots, never merge.
  const ext=readWeather(true);
  if(ext&&!ext.extended){data=ext;return;}
  const basic=readWeather(false);
  if(!ext) {data=basic;return;}
  if(!basic) {data=ext;return;}
  const en=ext.loc.toLowerCase(),bn=basic.loc.toLowerCase();
  const different=en!==bn;
  const bt=basic.time,et=ext.time;
  const basicUsable=bt!=null && bt<=Date.now()+60000;
  const extUsable=et!=null && et<=Date.now()+60000;
  if(different) {data=extUsable && (!basicUsable || et>bt)?ext:basic;return;}
  data=basicUsable && (!extUsable || (!en&&bt>et) || bt-et>=60000 || (bt>et && basic.code!==null && basic.code!==ext.code))?basic:ext;
}

function dataFresh() {
  if(!data || data.time==null) return false;
  const age=Date.now()-data.time;
  return age>=-60000 && age<cfg.staleHours*3600000;
}
// rx is receipt age, not observation age.
function footerAge() {
  if(!data || data.time==null || data.time>Date.now()+60000) return "time unknown";
  return (dataFresh()?"":"OLD ")+durationShort(Math.max(0,Date.now()-data.time))+" rx";
}
function forecastLength(hf) {
  return hf && hf.time && typeof hf.time.length==="number" ? Math.min(hf.time.length,255) : 0;
}
function forecastValue(hf,k,i,min,max) {
  return hf[k] && i<hf[k].length ? validNumber(hf[k][i],min,max) : null;
}
// Separate code and wind risks even when both occur in the same sample.
function codeRisk(code) {
  const group=weatherGroup(code);
  if(group===2) return ["Thunder",SEV_SEVERE];
  if(code===781) return ["Tornado",SEV_SEVERE];
  if(code===771) return ["Squall",SEV_SEVERE];
  if(code===511) return ["Freezing rain",SEV_SEVERE];
  if(inList([502,503,504,522,531],code)) return ["Heavy rain",SEV_WARN];
  if(group===6) return ["Snow",SEV_WARN];
  if(code===741) return ["Fog",SEV_WARN];
  if(code===762) return ["Ash",SEV_WARN];
  return null;
}
function recordRisk(t,code,wind,wdir,isNow,type,sev) {
  const e={time:t,code:code,wind:wind,wdir:wdir,now:isNow,type:type,severity:sev};
  const key=type;
  if(isNow) {
    insights.current.push(e);
  } else {
    let slot=insights.future[key];
    if(!slot) insights.future[key]={first:e,peak:e};
    else {
      if(t<slot.first.time || (t===slot.first.time&&sev>slot.first.severity)) slot.first=e;
      if(sev>slot.peak.severity || (sev===slot.peak.severity && t<slot.peak.time)) slot.peak=e;
    }
  }
  if(isNow || t<=insights.now+7200) {
    const near=insights.imminent;
    if(!near || sev>near.severity || (sev===near.severity&&t<near.time)) insights.imminent=e;
  }
}
function risks(t,code,wind,wdir,isNow) {
  const r=codeRisk(code);
  if(r)recordRisk(t,code,wind,wdir,isNow,r[0],r[1]);
  if(wind!=null&&wind>=cfg.windStrongKmh)recordRisk(t,code,wind,wdir,isNow,"Wind",wind>=cfg.windVeryStrongKmh?SEV_SEVERE:SEV_WARN);
}
function wet(code,pct) {return isRainCode(code)||(pct!=null&&pct>=cfg.rainCardPercent);}
function computeInsights() {
  const now=Date.now()/1000;
  insights={now:now,current:[],future:{},imminent:null,rainFirst:null,rainSoon:null,rainLater:null,rainReported:false,frost:null,change:null,windChange:null};
  if(!dataFresh())return;
  insights.rainReported=isRainCode(data.code);
  risks(now,data.code,data.wind,data.wdir,true);
  const hf=data.hourfcast,n=forecastLength(hf);
  for(let i=0;i<n;i++) {
    const t=validTime(hf.time[i]);if(t==null||t<now||t>now+86400)continue;
    const code=validCode(forecastValue(hf,"code",i,200,804));
    const wind=forecastValue(hf,"wind",i,0,254), rain=forecastValue(hf,"rain",i,0,100), temp=forecastValue(hf,"temp",i,-100,70);
    risks(t,code,wind,forecastValue(hf,"wdir",i,0,360),false);
    if(wet(code,rain)) {
      if(!insights.rainFirst||t<insights.rainFirst.time) insights.rainFirst={time:t,reported:isRainCode(code),pct:rain};
      if(t<=now+7200&&(insights.rainSoon==null||t<insights.rainSoon))insights.rainSoon=t;
      if(t<=now+21600&&(insights.rainLater==null||t<insights.rainLater))insights.rainLater=t;
    }
    if(temp!=null&&temp<=0&&(!insights.frost||t<insights.frost.time))insights.frost={time:t,value:temp};
    if(t<=now+21600) {
      const dt=data.temp==null||temp==null?0:temp-data.temp;
      if(Math.abs(dt)>=5&&(!insights.change||Math.abs(dt)>Math.abs(insights.change.delta)||(Math.abs(dt)===Math.abs(insights.change.delta)&&t<insights.change.time)))insights.change={time:t,delta:dt};
      if(wind!=null&&data.wind!=null&&wind-data.wind>=20&&wind<cfg.windStrongKmh&&(!insights.windChange||wind>insights.windChange.wind))insights.windChange={time:t,wind:wind};
    }
  }
  insights.current.sort(function(a,b){return b.severity-a.severity;});
}

/* ---------- Card model ---------- */

function card(title, icon, value, detail, extra) {
  const c = { title: title, icon: icon, value: value, detail: detail };
  if (extra) for (let k in extra) c[k] = extra[k];
  return c;
}

function nearestSunEvent() {
  if (!data || !data.sunrise || !data.sunset) return null;
  const now = Date.now() / 1000;
  const day = 24 * 3600;
  if (!dataFresh() || Math.abs(data.sunrise-now)>2*day || Math.abs(data.sunset-now)>2*day) return null;
  const base = [
    { title: "SUNRISE", icon: "sunrise", time: data.sunrise },
    { title: "SUNSET", icon: "sunset", time: data.sunset }
  ];
  let best = null;
  for (let d = -1; d <= 1; d++) {
    for (let i = 0; i < base.length; i++) {
      const t = base[i].time + d * day;
      const dt = t - now;
      if (!best || Math.abs(dt) < Math.abs(best.dt))
        best = { title: base[i].title, icon: base[i].icon, time: t, dt: dt, estimated: d!==0 };
    }
  }
  return best;
}

function sunDetail(ev) {
  const now = Date.now() / 1000;
  const mins = Math.round(Math.abs(ev.dt) / 60);
  const when = ev.dt >= 0
    ? (mins < 60 ? "in " + mins + "m" : "in " + Math.round(mins / 60) + "h")
    : (mins < 60 ? mins + "m ago" : Math.round(mins / 60) + "h ago");
  if (!sameLocalDay(ev.time, now)) return (ev.estimated?"~":"")+(ev.dt >= 0 ? "tomorrow" : "yesterday");
  return (ev.estimated?"~":"")+when;
}

function eventActionText(ev) {
  const h=ev.now?"now":compactHour(ev.time);
  return ev.type==="Wind"?(data.extended?"km/h ":"km/h? ")+h:ev.type.toLowerCase()+" "+h;
}
function frostValue() {
  if(!dataFresh())return null;
  if(data.temp!=null&&data.temp<=2)return {value:data.temp,detail:"now"};
  if(insights.frost)return {value:insights.frost.value,detail:"at "+compactHour(insights.frost.time)};
  if(data.lo!=null&&data.lo<=0&&sameLocalDay(data.time/1000,Date.now()/1000))return {value:data.lo,detail:"today min"};
  return null;
}
function currentThomInfo() {
  const di=thomIndex(currentTempC(),data&&data.hum);
  return di==null||currentTempC()<20?null:{value:di,info:thomInfo(di)};
}
// Shared advice state. Missing inputs never create positive recommendations.
function adviceState() {
  const t=feelsTempC(),th=currentThomInfo(),uv=uvInfo(data.uv),frost=frostValue();
  const hazard=insights.imminent;
  const rain=insights.rainReported||wet(null,data.rain)||insights.rainSoon!=null;
  const later=insights.rainLater!=null&&!rain;
  const heat=(t!=null&&t>=32)||(th&&th.info.sev>=SEV_WARN);
  const complete=t!=null&&data.wind!=null&&data.code!=null&&data.hum!=null&&data.rain!=null&&data.uv!=null&&data.extended;
  return {t:t,th:th,uv:uv,frost:frost,hazard:hazard,rain:rain,later:later,heat:heat,complete:complete};
}
function makeGeneralActionCard(a) {
  if(cfg.showActionCard===false)return null;
  function action(v,d,icon,alert){return card("ACTION",icon||"action",v,d,{alert:!!alert});}
  if(!dataFresh())return action("UPDATE","weather","stale",true);
  if(a.hazard&&a.hazard.severity>=SEV_SEVERE) {
    const type=a.hazard.type;
    return action(a.hazard.now?(type==="Thunder"?"INDOORS":"SHELTER"):"WAIT",type.toLowerCase(),null,true);
  }
  if(a.heat)return card("ACTION","comfort",a.t>=40||(a.th&&a.th.info.sev>=SEV_SEVERE)?"AVOID":"SLOW",a.uv.sev>=SEV_INFO?"heat + UV":"heat",{alert:true,sweat:3});
  if(a.hazard)return action("CHECK",a.hazard.type.toLowerCase(),null,true);
  if(a.frost&&(data.temp<=2||(insights.frost&&insights.frost.time<=insights.now+7200)))return action("WATCH","ice risk","frost",true);
  if(a.uv.sev>=SEV_INFO)return action(a.uv.sev>=SEV_WARN?"SHADE":"PROTECT","sun","hat",true);
  if(a.rain)return action("CHECK",insights.rainReported?"rain now":insights.rainSoon!=null?"rain forecast":data.rain>=cfg.rainAlertPercent?"rain likely":"rain chance","rain",true);
  if(a.later)return action("CHECK","rain "+compactHour(insights.rainLater),"rain",true);
  if(!a.complete||weatherGroup(data.code)!==8)return action("CHECK","weather");
  if(a.t<10||a.t>28||data.wind>=25)return action("CHECK",a.t<10?"cold":a.t>28?"heat":"wind");
  return action(a.t>=18&&a.t<=26?"RELAX":"WALK","now","go");
}
function makeWearCard(a) {
  if(cfg.showWearCard===false)return null;
  function wear(v,d,icon,alert){return card("WEAR",icon||"action",v,d,{alert:!!alert});}
  if(!dataFresh())return wear("CHECK","weather","stale",true);
  if(a.hazard&&a.hazard.severity>=SEV_SEVERE)return wear("WAIT","severe weather",null,true);
  if(a.rain||a.later)return wear("RAIN",a.t!=null&&a.t<=8?"warm jacket":a.later?"jacket later":"jacket","raincoat");
  if(a.t==null)return wear("CHECK","temperature");
  if(weatherGroup(data.code)===6||a.t<=8)return wear("COAT",weatherGroup(data.code)===6?"snow":"warm","coat");
  if(a.t<=16||(data.wind!=null&&data.wind>=25))return wear("JACKET",data.wind!=null&&data.wind>=25?"wind":"light","jacket");
  if(a.uv.sev>=SEV_INFO)return wear("HAT",a.heat?"heat + UV":"sun","hat");
  if(!a.complete||a.hazard)return wear("CHECK","weather");
  return wear("LIGHT",a.heat?"breathable":"clothes","wear");
}
function makeActionCard(e) {
  const title=e.severity>=SEV_SEVERE?"CRITICAL":"ALERT", wind=e.type==="Wind";
  return card(title,wind?"wind":e.type==="Thunder"?"bolt":"condition",wind?Math.round(e.wind):e.now?"NOW":compactHour(e.time),eventActionText(e),{alert:true,cond:{code:e.code},eventKey:(e.now?"current:":"forecast:")+e.type+":"+(e.now?"":e.time)});
}
function makeNowCard() {
  const t=currentTempC(),f=data.feels;
  let detail=nowSummary(data.code,data.txt,t);
  if(t!=null&&f!=null&&Math.abs(t-f)>=3)detail="feels "+Math.round(f)+"°";
  return card("NOW","condition",t==null?"--":Math.round(t)+"°",detail,{cond:{code:data.code}});
}
function makeRainCard() {
  if(cfg.showRainCard===false)return null;
  if(insights.rainReported)return card("RAIN","rain","NOW","rain reported");
  if(data.rain!=null&&data.rain>=cfg.rainCardPercent)return card("RAIN","rain",data.rain+"%",data.rain>=cfg.rainAlertPercent?"rain likely":"rain chance");
  const r=insights.rainFirst;
  if(r)return card("RAIN","rain",compactHour(r.time),(r.reported?"rain forecast":r.pct+"% chance"));
  return null;
}
function makeChangeCard() {
  if(cfg.showChangeCard===false)return null;
  const c=insights.change,w=insights.windChange;
  if(c&&!(insights.frost&&c.delta<0&&data.temp+c.delta<=0&&cfg.showFrostCard))return card("CHANGE","change",(c.delta>0?"+":"")+Math.round(c.delta)+"°","at "+compactHour(c.time),{delta:c.delta});
  if(w)return card("CHANGE","wind",Math.round(w.wind),"km/h at "+compactHour(w.time));
  return null;
}

function makeWindCard() {
  const wind = data && data.wind != null ? Math.round(data.wind) : null;
  const dir = data && data.wrose ? String(data.wrose).toUpperCase() : "";
  const strong = wind != null && wind >= cfg.windStrongKmh;
  return card("WIND", "wind", wind == null ? "--" : wind,
    wind == null ? "km/h --" : (data.extended?"km/h":"km/h?") + (dir ? " " + dir : "") + (strong ? " strong" : ""),
    { alert: strong, wdir: data && data.wdir });
}

function makeThomCard() {
  if (cfg.showThom === false) return null;
  const di = thomIndex(currentTempC(), data && data.hum);
  if (di == null || currentTempC()<20) return null;
  const info = thomInfo(di);
  const title = di >= 27 ? "MUGGY" : "COMFORT";
  const sweat = di < 24 ? 0 : (di < 27 ? 1 : (di < 29 ? 2 : 3));
  return card(title, "comfort", Math.floor(di*10)/10, info.label+(data.hum!=null?" "+data.hum+"% RH":""), { alert: info.sev >= SEV_WARN, iconColor: P().yellow, sweat: sweat });
}

function makeUVCard() {
  if (!cfg.showUV || !data || data.uv == null || data.uv <= 0 || data.uv < cfg.showUvFrom) return null;
  const info = uvInfo(data.uv);
  return card("UV", "uv", Math.round(data.uv*10)/10, info.label, { alert: info.sev >= SEV_WARN });
}

function makeSunCard() {
  const ev = nearestSunEvent();
  return ev ? card(ev.title, ev.icon, (ev.estimated && cfg.sunTzMode!==2?"~":"")+compactHour(ev.time), sunDetail(ev)) : null;
}

function makeTodayCard() {
  if (!cfg.showTodayHiLo || !data) return null;
  if (!sameLocalDay(data.time/1000,Date.now()/1000)) return null;
  const hi = data.hi;
  const lo = data.lo;
  if (hi == null && lo == null) return null;
  if (hi != null && lo != null) return card("TODAY", "hilo", Math.round(hi) + "/" + Math.round(lo) + "°", "High Low");
  if (hi != null) return card("TODAY", "hilo", Math.round(hi) + "°", "High");
  return card("TODAY", "hilo", Math.round(lo) + "°", "Low");
}

function makePlaceCard() {
  const loc = txt(data && data.loc ? data.loc : "Unknown").trim();
  return card("HERE", "map", loc || "Unknown", "", { iconColor: P().green });
}

function makeStaleCard() {
  if(dataFresh())return null;
  const age=data&&data.time!=null&&data.time<=Date.now()?durationShort(Date.now()-data.time):"--";
  const connected=typeof NRF!=="undefined"&&NRF.getSecurityStatus&&NRF.getSecurityStatus().connected;
  const detail=requesting?"update requested":!data?(connected&&weather.updateWeather?"tap to update":"check phone"):age==="--"?(weather.updateWeather?"time? tap update":"time unknown"):(weather.updateWeather?"old - tap update":"old - check phone");
  return card("DATA","stale",age,detail,{alert:true});
}
function makeFrostCard() {
  const f=cfg.showFrostCard===false?null:frostValue();
  return f?card("FROST","frost",Math.round(f.value)+"°",f.detail,{alert:true}):null;
}
function buildCards() {
  const list=[];
  function add(c){if(c)list.push(c);}
  if(!data){add(makeStaleCard());return list;}
  add(makePlaceCard());add(makeStaleCard());
  const fresh=dataFresh();
  if(fresh){
    const future=[];
    for(let i=0;i<insights.current.length;i++)add(makeActionCard(insights.current[i]));
    // One first and one higher-severity peak per distinct hazard type.
    // No claim of continuity between irregular forecast samples.
    for(let k in insights.future){const s=insights.future[k];future.push(s.first);if(s.peak.severity>s.first.severity)future.push(s.peak);}
    future.sort(function(a,b){return a.time-b.time||b.severity-a.severity;});
    for(let i=0;i<future.length;i++)add(makeActionCard(future[i]));
    add(makeTodayCard());
  }
  if(data.wind!=null)add(makeWindCard());
  const a=adviceState();add(makeGeneralActionCard(a));add(makeWearCard(a));add(makeNowCard());
  if(fresh){add(makeRainCard());add(makeChangeCard());add(makeFrostCard());add(makeThomCard());add(makeUVCard());add(makeSunCard());}
  return list;
}

/* ---------- Rendering / navigation ---------- */

function drawCard(c, pos, total) {
  g.reset();clear();
  drawHeader(c, pos, total);
  g.setClipRect(0,25,W()-1,101);
  drawIcon(c);
  g.setClipRect(0,0,W()-1,H()-1);
  drawValue(c, 123);
  drawDetail(c.detail);
  drawFooter(c);
}

function lcdOn() {return !Bangle.isLCDOn || Bangle.isLCDOn();}
function drawCurrent(force) {
  if(removed || !lcdOn()) return;
  if(!cards.length) return;
  const c=cards[screenIndex];
  const key=screenIndex+"/"+cards.length+JSON.stringify(c);
  const footer=footerAge()+"|"+shortLoc(data&&data.loc);
  if(force||key!==lastDrawKey) drawCard(c,screenIndex,cards.length);
  else if(footer!==lastFooter) {
    g.setColor(P().bg).fillRect(0,H()-10,W()-1,H()-1);
    drawFooter(c);
  }
  lastDrawKey=key;lastFooter=footer;
}
function moveScreen(dir) {
  if(!cards.length || removed || !lcdOn()) return;
  screenIndex=(screenIndex+dir+cards.length)%cards.length;
  drawCurrent(false);
}
function rebuild() {
  const old=cards[screenIndex];computeInsights();cards=buildCards();let found=-1;
  if(old)for(let i=0;i<cards.length;i++)if(cards[i].title===old.title&&cards[i].eventKey===old.eventKey){found=i;break;}
  screenIndex=found>=0?found:0;
  const first=insights.current[0],hazard=first?first.type+":"+first.severity:!dataFresh()?"stale":undefined;
  if(hazard&&hazard!==lastHazard){for(let i=0;i<cards.length;i++)if(first?cards[i].eventKey&&cards[i].eventKey.indexOf("current:")===0:cards[i].title==="DATA"){screenIndex=i;break;}}
  lastHazard=hazard;
}
function updateWeatherData(force) {
  if(removed)return;
  if(!lcdOn()){dirty=true;return;}
  loadWeatherData();dirty=false;
  if(requesting&&Date.now()>=requestUntil)requesting=false;
  rebuild();drawCurrent(force===true);
}
function scheduleUpdate() {
  if(removed)return;dirty=true;requesting=false;
  if(!lcdOn())return;
  if(updateTimeout!==undefined)clearTimeout(updateTimeout);
  updateTimeout=setTimeout(function(){updateTimeout=undefined;updateWeatherData(false);},250);
}
function startTimer() {
  if(refreshInterval!==undefined)clearInterval(refreshInterval);
  if(lcdOn())refreshInterval=setInterval(function(){updateWeatherData(false);},REFRESH_MS);
}
function lcdChanged(on) {
  if(on){updateWeatherData(dirty);startTimer();}
  else {dirty=true;if(refreshInterval!==undefined){clearInterval(refreshInterval);refreshInterval=undefined;}if(updateTimeout!==undefined){clearTimeout(updateTimeout);updateTimeout=undefined;}}
}
function swipe(lr,ud) {
  if(lr)moveScreen(lr<0?1:-1);
  else if(ud<0&&cards.length){screenIndex=0;drawCurrent(false);}
  else if(ud>0)exitApp();
}
function touch() {
  if(removed||!lcdOn()||!cards[screenIndex]||cards[screenIndex].title!=="DATA")return;
  if(requesting&&Date.now()<requestUntil)return;
  if(!weather.updateWeather)return;
  // Official API may throttle/decline; never claim fresh data until received.
  try {weather.updateWeather(false);requesting=true;requestUntil=Date.now()+60000;rebuild();drawCurrent(false);}catch(e){}
}
function connected(){scheduleUpdate();}

function cleanup() {
  if(removed) return;
  removed=true;
  if(refreshInterval!==undefined) clearInterval(refreshInterval);
  if(updateTimeout!==undefined) clearTimeout(updateTimeout);
  if(watchDown!==undefined) clearWatch(watchDown);
  if(watchUp!==undefined) clearWatch(watchUp);
  Bangle.removeListener("lcdPower",lcdChanged);
  if(weather.removeListener) {weather.removeListener("update",scheduleUpdate);weather.removeListener("update2",scheduleUpdate);}
  if(typeof NRF!=="undefined" && NRF.removeListener) NRF.removeListener("connect",connected);
  data=null;cards=[];lastDrawKey=undefined;lastFooter=undefined;
}
function exitApp() {Bangle.setUI();cleanup();load();}
Bangle.setUI({mode:"custom",swipe:swipe,touch:touch,remove:cleanup});
Bangle.on("lcdPower",lcdChanged);
watchDown=setWatch(function(e){btn1DownTime=e.time;},BTN1,{repeat:true,edge:"rising"});
watchUp=setWatch(function(e){if(btn1DownTime!==undefined && e.time-btn1DownTime>LONG_PRESS_SECONDS) exitApp();else moveScreen(1);btn1DownTime=undefined;},BTN1,{repeat:true,edge:"falling"});
if(weather.on) {weather.on("update",scheduleUpdate);weather.on("update2",scheduleUpdate);}
if(typeof NRF!=="undefined" && NRF.on) NRF.on("connect",connected);

/* ---------- Start ---------- */

updateWeatherData(true);
startTimer();

})();
