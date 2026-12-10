(function(back) {
  const FILE="wthrcards.json", storage=require("Storage");
  const defaults=storage.readJSON("wthrcards.defaults.json",true);
  if(!defaults) {E.showMessage("Reinstall Weather Cards");return;}
  let s=storage.readJSON(FILE,true)||{};
  if(!Object.keys(s).length) s=storage.readJSON("weatherplus.settings.json",true)||{};
  if(s.sunTzMode===undefined && s.sunTzAuto===false) s.sunTzMode=3;
  function get(k) {return s[k]===undefined?defaults[k]:s[k];}
  function save(k,v) {s[k]=v;storage.writeJSON(FILE,s);}
  function bounded(k,min,max) {const v=get(k);return typeof v==="number"&&isFinite(v)?Math.max(min,Math.min(max,v)):defaults[k];}
  function num(k,min,max,step) {return {value:bounded(k,min,max),min:min,max:max,step:step,onchange:function(v){save(k,v);}};}
  function toggle(k) {return {value:typeof get(k)==="boolean"?get(k):defaults[k],onchange:function(v){save(k,v);}};}
  let menu;
  function sync(k,v){if(menu && menu[k]) menu[k].value=v;}
  function coupled(k,min,max,step,other,delta,otherLabel) {
    const n=num(k,min,max,step);
    n.onchange=function(v){
      s[k]=v;
      if(get(other)<v+delta) {s[other]=v+delta;sync(otherLabel,s[other]);}
      storage.writeJSON(FILE,s);
    };return n;
  }
  function rainHigh(){const n=num("rainAlertPercent",5,100,5);n.onchange=function(v){s.rainAlertPercent=v;if(get("rainCardPercent")>v){s.rainCardPercent=v;sync("Rain advice %",v);}storage.writeJSON(FILE,s);};return n;}
  function windHigh(){const n=num("windVeryStrongKmh",20,120,5);n.onchange=function(v){s.windVeryStrongKmh=v;if(get("windStrongKmh")>=v){s.windStrongKmh=v-5;sync("Wind strong",v-5);}storage.writeJSON(FILE,s);};return n;}
  const modes=["Auto/provider","Watch","Estimated","Manual"];
  menu={
    "":{title:"Weather Cards"}, "< Back":back,
    "Rain advice %":coupled("rainCardPercent",5,100,5,"rainAlertPercent",0,"Rain likely %"),
    "Rain likely %":rainHigh(),
    "Wind strong":coupled("windStrongKmh",10,90,5,"windVeryStrongKmh",5,"Wind very"),
    "Wind very":windHigh(),
    "Stale hours":num("staleHours",1,24,1),
    "UV from":num("showUvFrom",0,5,0.1),
    "Show Action":toggle("showActionCard"), "Show Wear":toggle("showWearCard"),
    "Show Comfort":toggle("showThom"), "Show UV":toggle("showUV"),
    "Show Rain":toggle("showRainCard"), "Show Change":toggle("showChangeCard"),
    "Show Hi/Lo":toggle("showTodayHiLo"), "Show Frost":toggle("showFrostCard"),
    "Sun TZ mode":{value:Math.round(bounded("sunTzMode",0,3)),min:0,max:3,format:function(v){return modes[v];},onchange:function(v){save("sunTzMode",v);}},
    "Sun UTC offset":{value:bounded("sunOffsetHours",-12,14),min:-12,max:14,step:0.25,format:function(v){return "UTC"+(v>=0?"+":"")+v;},onchange:function(v){save("sunOffsetHours",v);}}
  };
  E.showMenu(menu);
})
