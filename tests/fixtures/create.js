/* Test-only fixture generator using protocol layout of Weather 0.35. */
const fs=require('node:fs'),path=require('node:path');
const time=Date.UTC(2026,6,4,12,0,0),sec=time/1000;
const h=4,b=Buffer.alloc(38+1+4+h*6+1);
b.writeInt8(24,0);b.writeInt8(28,1);b.writeInt8(13,2);b[3]=65;b[4]=20;b[5]=65;b[6]=192;b.writeUInt16LE(1500,7);b.writeUInt16LE(45,9);b.writeInt8(16,11);b.writeUInt16LE(10130,12);b[14]=20;b.writeUInt32LE(100000,15);b.writeUInt32LE(sec-21600,19);b.writeUInt32LE(sec+21600,23);b.writeInt8(29,37);
b[38]=h;b.writeUInt32LE(sec,39);const off=43;
[5,10,25,40].forEach((v,i)=>b[off+i]=v);
[24,17,-128,13].forEach((v,i)=>b.writeInt8(v,off+h+i));
[192,0,185,192].forEach((v,i)=>b[off+2*h+i]=v); // 185 = group 7 code index 25 -> undefined
[12,70,255,15].forEach((v,i)=>b[off+3*h+i]=v);
[22,45,255,90].forEach((v,i)=>b[off+4*h+i]=v);
[5,70,255,60].forEach((v,i)=>b[off+5*h+i]=v);
b[off+6*h]=0;
const files={'weather-v2.json':{t:'weather',v:2,l:'Test City',c:'Clear sky',d:b.toString('base64')},'weather-v1.json':{t:'weather',v:1,loc:'Test City',temp:297.15,hi:301.15,lo:286.15,hum:65,code:800,txt:'clear sky',wind:15,wdir:45}};
for(const [f,v] of Object.entries(files))fs.writeFileSync(path.join(__dirname,f),JSON.stringify(v,null,2)+'\n');
