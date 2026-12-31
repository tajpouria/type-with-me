import fs from "fs"
const [wasm,out]=process.argv.slice(2),art=fs.readFileSync(new URL("../art.blood",import.meta.url),"utf8")
const FONT=/FONT: str = "([^"]*)"/.exec(art)[1],COL=/PAL: [^=]*= \[(.*)\]/.exec(art)[1].match(/0x[0-9a-f]{6}/g).map(Number),INKS=/INKS: [^=]*= \[(.*)\]/.exec(art)[1].match(/[a-z]+/g)
const NO=COL.length,g=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(wasm)),{}).exports
g.__wasm_call_ctors()
const RW=180,RN=RW*200,px=g.blood_alloc(RN,16)>>>0

class Pic{
  constructor(w,h,c=NO){this.w=w;this.h=h;this.d=new Uint8Array(w*h).fill(c)}
  dot(x,y,c){if(x>=0&&y>=0&&x<this.w&&y<this.h)this.d[y*this.w+x]=c}
  box(x,y,w,h,c){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)this.dot(i,j,c)}
  frame(x,y,w,h,c,f){this.box(x+1,y,w-2,h,c);this.box(x,y+1,w,h-2,c);this.box(x+1,y+1,w-2,h-2,f)}
  text(s,x,y,c){for(const ch of s){const [rows,w]=glyph(ch);rows.forEach((m,r)=>{for(let q=0;q<5;q++)if(m>>q&1)this.dot(x+q,y+r,c)});x+=w+1}return x}
}
const glyph=ch=>{const o=(ch.charCodeAt(0)-32)*8,rows=[...FONT.slice(o,o+8)].map(c=>parseInt(c,32)),m=rows.reduce((a,b)=>a|b);return[rows,ch==" "?2:32-Math.clz32(m)]}
const width=s=>[...s].reduce((n,c)=>n+glyph(c)[1]+1,-1)

function lzw(d){
  const o=[];let bits=0,n=0,size=7,next=66,map=new Map
  const put=c=>{bits|=c<<n;n+=size;while(n>7){o.push(bits&255);bits>>>=8;n-=8}}
  put(64);let cur=d[0]
  for(let i=1;i<d.length;i++){
    const k=cur<<6|d[i],v=map.get(k)
    if(v!==undefined){cur=v;continue}
    put(cur)
    if(next<4096){if(next==1<<size)size++;map.set(k,next++)}else{put(64);map=new Map;next=66;size=7}
    cur=d[i]
  }
  put(cur);if(next==1<<size&&size<12)size++;put(65);if(n)o.push(bits&255)
  return o
}
const u16=n=>[n&255,n>>8]
function gif(name,frames,z=4){
  const {w,h}=frames[0].pic,runs=[]
  for(const f of frames){const l=runs.at(-1);if(l&&Buffer.compare(l.pic.d,f.pic.d)==0)l.t+=f.t;else runs.push({...f})}
  const o=[Buffer.from([...Buffer.from("GIF89a"),...u16(w*z),...u16(h*z),0xf5,NO,0,...Array.from({length:64},(_,i)=>{const c=COL[i]??0;return[c>>16,c>>8&255,c&255]}).flat(),0x21,0xff,11,...Buffer.from("NETSCAPE2.0"),3,1,0,0,0])]
  runs.forEach(({pic,t},i)=>{
    const p=runs[i-1]?.pic.d,d=pic.d;let l=w,r=-1,a=h,b=-1
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!p||p[y*w+x]!=d[y*w+x]){l=Math.min(l,x);r=Math.max(r,x);a=Math.min(a,y);b=Math.max(b,y)}
    const cw=r-l+1,ch=b-a+1,e=new Uint8Array(cw*ch*z*z)
    for(let y=0;y<ch*z;y++)for(let x=0;x<cw*z;x++){const k=(a+(y/z|0))*w+l+(x/z|0);e[y*cw*z+x]=p&&p[k]==d[k]?NO:d[k]}
    const q=lzw(e);o.push(Buffer.from([0x21,0xf9,4,5,...u16(t/10),NO,0,0x2c,...u16(l*z),...u16(a*z),...u16(cw*z),...u16(ch*z),0,6]))
    for(let k=0;k<q.length;k+=255){const s=q.slice(k,k+255);o.push(Buffer.from([s.length,...s]))}
    o.push(Buffer.from([0]))
  })
  o.push(Buffer.from([0x3b]));const f=Buffer.concat(o);fs.writeFileSync(`${out}/${name}.gif`,f)
  console.log(name,w*z+"x"+h*z,runs.length,"frames",(frames.reduce((n,f)=>n+f.t,0)/1e3).toFixed(1)+"s",(f.length/1024|0)+" KB")
}
function button(name,s,dark){
  const [paper,,,ink]=COL.slice(5,10).map(c=>"#"+c.toString(16).padStart(6,"0")),w=width(s)+20,h=20,p=new Pic(w,h,0);p.text(s,10,6,1);let d=""
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(p.d[y*w+x]){let n=1;while(p.d[y*w+x+n])n++;d+=`M${x} ${y}h${n}v1h-${n}z`;x+=n}
  fs.writeFileSync(`${out}/${name}.svg`,`<svg xmlns="http://www.w3.org/2000/svg" width="${w*2.5}" height="${h*2.5}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges"><path fill="${ink}" d="M1 0h${w-2}v1h1v${h-2}h-1v1H1v-1H0V1h1z"/><path fill="${paper}" d="M1 1h${w-2}v${h-2}H1z"/>${dark?`<path fill="${ink}" d="M2 2h${w-4}v${h-4}H2z"/>`:""}<path fill="${dark?paper:ink}" d="${d}"/></svg>\n`)
}

const ARROW=["#","##","#o#","#oo#","#ooo#","#oooo#","#ooooo#","#oooooo#","#oooo###","#o##o#","## #o#","    ##"]
class Show{
  constructor(o={}){
    this.h=g.web_make();this.now=1e7;this.mins=o.mins??600;this.ink=1;this.frames=[];this.tone=0;this.live=0;this.mouse=null;this.down=0;this.cam=o.cam??[0,0];this.look=o.look
    const own=o.own??[];g.web_tick(this.h,this.now,this.mins)
    for(const[k,v]of[[2,o.done??0],[3,0],[1,o.words??0],[4,o.coins??0],[5,own.reduce((n,i)=>n|1<<i,0)],[6,own.reduce((n,i)=>n|(i%4+1)<<((i/4|0)*3),0)],[17,37],[7,2000],[18,0]])this.set(k,v)
  }
  set(k,v){g.web_set(this.h,k,v)}
  get(k){return g.web_get(this.h,k)}
  key(){g.web_tap(this.h,1,1)}
  tick(ms){this.now+=ms;g.web_tick(this.h,this.now,this.mins)}
  room(){g.web_draw(this.h,px,RN);const d=new Uint8Array(g.memory.buffer,px,RN),p=new Pic(RW,200);for(let i=0;i<RN;i++)p.d[i]=d[i]+this.ink*5;if(this.mouse)ARROW.forEach((r,j)=>[...r].forEach((c,i)=>c!=" "&&p.dot(Math.round(this.mouse[0])+i,Math.round(this.mouse[1])+j+this.down,(c=="#"?3:0)+this.ink*5)));return p}
  shot(t=50){this.frames.push({pic:this.look(this),t})}
  run(ms,fn,fast=1){for(let i=0;i<ms/50;i++){fn?.(i);if(this.live)this.beat(i);for(let k=0;k<fast;k++)this.tick(50);this.shot()}}
  beat(i){this.set(13,this.live);this.set(14,this.live==2?i%8<4?170:70:0)}
  type(ms,n=2){this.run(ms,i=>i%n==0&&this.key())}
  point(x,y){this.mouse=[x,y];g.web_move(this.h,Math.round(x),Math.round(y),1)}
  move(x,y,ms=500){const[a,b]=this.mouse,n=ms/50;for(let i=1;i<=n;i++){const e=i/n,k=e*e*(3-2*e);this.point(a+(x-a)*k,b+(y-b)*k);this.run(50)}}
  click(x,y,ms){this.move(x,y,ms);this.run(200);this.down=1;g.web_click(this.h,x,y);this.run(100);this.down=0}
  pan(x,y,ms){const[a,b]=this.cam,n=ms/50;this.run(ms,i=>{const e=(i+1)/n,k=e*e*(3-2*e);this.cam=[Math.round(a+(x-a)*k),Math.round(b+(y-b)*k)]})}
}
const CW=132,CH=124
const card=(title,note)=>s=>{
  const p=new Pic(CW+2,CH+20),r=s.room(),t=s.ink*5,[cx,cy]=s.cam,n=note?.(s)??""
  p.frame(0,0,p.w,p.h,t+3,t+3)
  for(let y=0;y<CH;y++)for(let x=0;x<CW;x++)p.dot(x+1,y+1,r.d[(y+cy)*RW+x+cx])
  p.text(title,n?7:(p.w-width(title))/2|0,CH+7,t);if(n)p.text(n,p.w-7-width(n),CH+7,t+1)
  return p
}

const SCENES={
  type(){
    const text="dear boss,\n\nthe report is almost done.\ni am typing it right now.\nyou can probably hear it.",at=350+300-text.length/6|0
    let n=0
    const s=new Show({done:3,words:at,coins:45,own:[1,4,8],look:s=>{
      const p=new Pic(400,212),t=5,x=208,y=6
      p.frame(0,0,400,212,t+1,t+1)
      p.box(17,34,220,152,t+2);p.frame(14,30,220,152,t+3,t);p.box(15,43,218,1,t+3);p.text("work",20,33,t+3)
      for(let i=0;i<3;i++)p.box(44,34+i*3,150,1,t+1)
      let c=0,ly=54,lx=24
      for(const l of text.split("\n")){if(c>n)break;lx=p.text(l.slice(0,Math.max(0,n-c)),24,ly,t+3);c+=l.length+1;if(c<=n){ly+=12;lx=24}}
      if(s.now%800<400||s.now-s.hit<300)p.box(lx,ly-1,1,8,t+3)
      p.box(x+3,y+4,182,200,t+2);p.frame(x,y,182,202,t+3,t);const r=s.room()
      for(let j=0;j<200;j++)for(let i=0;i<RW;i++)p.dot(x+1+i,y+1+j,r.d[j*RW+i])
      return p
    }})
    s.set(3,350);s.set(18,0);for(let i=0;i<650*6-text.length-at*6;i++)g.web_tap(s.h,0,1)
    s.set(7,61000);s.run(1200)
    const rush=[2,1,2,2,1,2,3,1,2,1,2,2];let wait=0
    while(n<text.length)s.run(50,()=>{if(wait-->0)return;s.key();s.hit=s.now;n++;wait=rush[n%12]-1+(text[n-1]=="\n"&&text[n]!="\n"?4:0)})
    s.run(3800);return s
  },
  shop(){
    const s=new Show({done:4,words:1010,coins:380,own:[1,8],cam:[48,4],look:card("buy him things")})
    s.set(3,650);s.point(150,60);s.run(400);s.set(15,4)
    s.click(131,13,600);s.run(200);s.pan(48,43,500);s.click(72,140,600);s.run(400);s.click(128,71,500);s.run(200);s.click(72,140,500);s.run(400);s.click(157,56,600);s.mouse=null;g.web_move(s.h,0,0,0);s.run(2800);return s
  },
  radio(){
    const s=new Show({done:2,words:40,own:[1,8],cam:[48,43],look:card("lo-fi radio")})
    s.point(120,150);s.run(500)
    for(const hold of[2600,2400,2400]){s.click(156,138,hold==2600?600:100);s.live=1;s.run(700);s.live=2;s.run(hold)}
    return s
  },
  focus(){
    const s=new Show({done:2,words:40,own:[1,8],cam:[24,43],look:card("focus, then coffee")})
    s.point(120,150);s.run(300);s.click(90,76,500);s.run(300);s.click(90,131,500);s.mouse=null;g.web_move(s.h,0,0,0)
    s.run(600);for(let i=0;i<48;i++){s.set(9,1499000*(1-(i+1)/48)**2);if(i%2)s.key();s.run(50)}
    s.run(1400);while(s.get(4)!=1)s.run(50,null,2)
    s.set(16,99999);while(s.get(4)!=2)s.run(50,null,2)
    s.run(3400);return s
  },
  nap(){
    const s=new Show({mins:1350,done:2,words:40,own:[1,8,16],cam:[48,43],look:card("stop typing, he naps")})
    s.type(1800);s.run(700);s.set(7,61000);s.run(4700);return s
  },
  sounds(){
    const s=new Show({done:2,words:40,own:[1,8],cam:[24,63],look:card("25 typing sounds")})
    for(let i=0;i<5;i++)g.web_click(s.h,101,136)
    s.set(18,0);s.point(125,105);s.run(300)
    for(let i=0;i<3;i++){s.click(101,136,i?50:500);s.type(1500)}
    return s
  },
  themes(){
    const s=new Show({done:2,words:40,own:[1,8,12],cam:[48,43],look:card("7 themes",s=>INKS[s.ink])})
    for(let i=0;i<7;i++){s.ink=(i+1)%7;s.set(0,s.ink);s.type(900)}
    return s
  }
}
const only=process.argv[4]
for(const n in SCENES)if(!only||only==n)gif(n,SCENES[n]().frames)
button("download","download for windows or mac",true)
button("demo","try it here",false)
