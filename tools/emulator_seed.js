/* EMULATOR ONLY. Synthetic data, not a real forecast. Paste as a single command
 * in the emulator console, after installing Weather and Weather Cards.
 * Replaces the emulator Weather cache; does not change Weather Cards settings.
 */
(function(){
  var s=require("Storage"), now=Date.now(), sec=Math.floor(now/1000);
  var b=atob("GBwNQRRBwNwFLQAQkicUoIYBAGChSGogSklqAAAAAAAAAAAAAB0EwPVIagUKGSgYEYANwAC5wAxG/w8WLf9aBUb/PAA=").split("").map(function(c){return c.charCodeAt(0);});
  function put32(i,n){for(var j=0;j<4;j++)b[i+j]=(n>>>(8*j))&255;}
  put32(19,sec-21600);put32(23,sec+21600);put32(39,sec);
  var raw="";for(var i=0;i<b.length;i++)raw+=String.fromCharCode(b[i]);
  var cfg=s.readJSON("weatherSetting.json",true)||{};
  cfg.dataType="forecast";cfg.expiry=21600000;cfg.time=now;
  s.writeJSON("weatherSetting.json",cfg);
  s.writeJSON("weather.json",{t:"weather",weather:{t:"weather",v:1,loc:"Test City",temp:297.15,hi:301.15,lo:286.15,hum:65,code:800,txt:"clear sky",wind:15,wdir:45,time:now}});
  s.writeJSON("weather2.json",{t:"weather",v:2,l:"Test City",c:"Clear sky",d:btoa(raw),time:now});
  load("wthrcards.app.js");
})();
