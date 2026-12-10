/* Optional desktop-only raster preview. npm install --no-save skia-canvas (not required for builds).
   Native drawing calls are executed by the real app; font metrics, rasterization, display and BLE are approximated. */
const {Canvas}=require('skia-canvas'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),EE=require('node:events');
const root=path.join(__dirname,'..'),base=path.join(root,'apps/wthrcards'),meta=JSON.parse(fs.readFileSync(path.join(base,'metadata.json'))),source=fs.readFileSync(path.join(base,meta.storage[0].url),'utf8'),defaults=JSON.parse(fs.readFileSync(path.join(base,'wthrcards.defaults.json')));
const now=Date.UTC(2026,6,4,12),t=now/1000, fair={v:2,time:now,temp:24,feels:24,hi:24,lo:12,code:800,wind:10,wdir:45,uv:1,hum:50,rain:5,loc:'Rimini',sunrise:t-5*3600,sunset:t+5*3600};
function render(input,title){
 const canvas=new Canvas(176,176),c=canvas.getContext('2d');let color='#000',font='6x8',size=8,ax=-1,ay=-1,clip=false;const g={};
 function chain(fn){return (...a)=>{fn(...a);return g;};}
 const n=v=>Math.round(v);const setPaint=()=>{c.fillStyle=color;c.strokeStyle=color;c.lineWidth=1;};
 g.getWidth=g.getHeight=()=>176;g.reset=chain(()=>{if(clip){c.restore();clip=false;}color='#000';size=8;ax=ay=-1;});
 g.setColor=chain(v=>{color=v;});g.fillRect=chain((x,y,x2,y2)=>{setPaint();c.fillRect(n(x),n(y),n(x2)-n(x)+1,n(y2)-n(y)+1);});
 g.fillCircle=chain((x,y,r)=>{setPaint();c.beginPath();c.arc(n(x),n(y),Math.max(0,n(r)),0,Math.PI*2);c.fill();});
 g.drawLine=chain((x,y,x2,y2)=>{setPaint();c.beginPath();c.moveTo(n(x)+.5,n(y)+.5);c.lineTo(n(x2)+.5,n(y2)+.5);c.stroke();});
 g.fillPoly=chain(p=>{setPaint();c.beginPath();c.moveTo(n(p[0]),n(p[1]));for(let i=2;i<p.length;i+=2)c.lineTo(n(p[i]),n(p[i+1]));c.closePath();c.fill();});
 g.setClipRect=chain((x,y,x2,y2)=>{if(clip)c.restore();c.save();clip=true;c.beginPath();c.rect(x,y,x2-x+1,y2-y+1);c.clip();});
 g.setFont=chain((f,v)=>{font=f;size=f==='Vector'?v:8*(f.includes(':2')?2:1);});
 function setFont(){c.font=`${font==='Vector'?'700':'600'} ${size}px ${font==='Vector'?'DejaVu Sans':'DejaVu Sans Mono'}`;}
 g.stringWidth=s=>{setFont();return Math.ceil(c.measureText(String(s)).width);};g.setFontAlign=chain((x,y)=>{ax=x;ay=y;});
 g.drawString=chain((s,x,y)=>{setPaint();setFont();c.textAlign=ax===0?'center':ax===1?'right':'left';c.textBaseline=ay===0?'middle':ay===1?'bottom':'top';c.fillText(String(s),x,y);});
 const weather=new EE(),Bangle=new EE(),NRF=new EE();weather.getWeather=()=>input;Bangle.setUI=()=>{};Bangle.isLCDOn=()=>true;NRF.getSecurityStatus=()=>({connected:true});
 class Clock extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
 const context={Date:Clock,g,Bangle,NRF,E:{showMessage(){}},BTN1:1,load(){},require:n=>n==='weather'?weather:{readJSON:k=>k==='wthrcards.defaults.json'?defaults:undefined},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},setWatch:()=>1,clearWatch(){}};
 vm.createContext(context);vm.runInContext(source.replace(/\}\)\(\);\s*$/,'globalThis.inspect={get cards(){return cards},drawCard};})();'),context);
 const cards=context.inspect.cards,i=cards.findIndex(x=>x.title===title);if(i<0)throw Error('Missing '+title);context.inspect.drawCard(cards[i],i,cards.length);if(clip)c.restore();
 // Quantize antialiasing to the eight display colours. This is not Espruino rasterization.
 const data=c.getImageData(0,0,176,176);for(let i=0;i<data.data.length;i+=4){for(let j=0;j<3;j++)data.data[i+j]=data.data[i+j]>=128?255:0;data.data[i+3]=255;}c.putImageData(data,0,0);
 return canvas;
}
const cases=[['here','HERE',fair],['now','NOW',fair],['today','TODAY',fair],['wind','WIND',{...fair,wind:35}],['action','ACTION',fair],['wear','WEAR',{...fair,temp:7,feels:5}],['comfort','COMFORT',{...fair,temp:26,hum:60}],['muggy','MUGGY',{...fair,temp:35,hum:80}],['frost','FROST',{...fair,temp:-3}],['uv','UV',{...fair,uv:6}],['sunrise','SUNRISE',fair],['sunset','SUNSET',{...fair,sunrise:t-7*3600,sunset:t+2*3600}],['alert','ALERT',{...fair,wind:45}],['critical','CRITICAL',{...fair,code:212}],['data','DATA',{...fair,time:now-8*3600000}],['change','CHANGE',{...fair,hourfcast:{time:[t+4*3600],temp:[17]}}],['rain','RAIN',{...fair,hourfcast:{time:[t+3*3600],code:[500],rain:[80]}}],['cloudy','NOW',{...fair,code:804}],['rainy','NOW',{...fair,code:500}],['snowy','NOW',{...fair,code:600,temp:1,feels:1}]];
const dir=path.join(root,'docs/previews');fs.mkdirSync(dir,{recursive:true});const grid=new Canvas(4*190,5*190),gc=grid.getContext('2d');gc.fillStyle='#ccc';gc.fillRect(0,0,760,950);for(let i=0;i<cases.length;i++){const [name,title,input]=cases[i],canvas=render(input,title);fs.writeFileSync(path.join(dir,name+'.png'),canvas.toBufferSync('png'));gc.drawImage(canvas,(i%4)*190+7,Math.floor(i/4)*190+7);}
fs.writeFileSync(path.join(dir,'all_cards.png'),grid.toBufferSync('png'));fs.copyFileSync(path.join(dir,'now.png'),path.join(base,'screenshot.png'));
console.log('20 source-rendered host previews generated. Not physical/emulator screenshots.');
