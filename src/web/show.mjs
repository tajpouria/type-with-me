import fs from "fs"
const art=fs.readFileSync(new URL("../art.blood",import.meta.url),"utf8")
const FONT=/FONT: str = "([^"]*)"/.exec(art)[1]
export const COL=/PAL: [^=]*= \[(.*)\]/.exec(art)[1].match(/0x[0-9a-f]{6}/g).map(Number),INKS=/INKS: [^=]*= \[(.*)\]/.exec(art)[1].match(/[a-z]+/g),BIG=/BIG: [^=]*= \[(.*)\]/.exec(art)[1].match(/[.#/]+/g).map(d=>d.split("/"))
export const NO=COL.length,RW=180,RN=RW*200,g=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(process.argv[2])),{}).exports
g.__wasm_call_ctors()
export const px=g.blood_alloc(RN,16)>>>0

export class Pic{
  constructor(w,h,c=NO){this.w=w;this.h=h;this.d=new Uint8Array(w*h).fill(c)}
  dot(x,y,c){if(x>=0&&y>=0&&x<this.w&&y<this.h)this.d[y*this.w+x]=c}
  box(x,y,w,h,c){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)this.dot(i,j,c)}
  frame(x,y,w,h,c,f){this.box(x+1,y,w-2,h,c);this.box(x,y+1,w,h-2,c);this.box(x+1,y+1,w-2,h-2,f)}
  text(s,x,y,c){for(const ch of s){const [rows,w]=glyph(ch);rows.forEach((m,r)=>{for(let q=0;q<5;q++)if(m>>q&1)this.dot(x+q,y+r,c)});x+=w+1}return x}
}
export const glyph=ch=>{const o=(ch.charCodeAt(0)-32)*8,rows=[...FONT.slice(o,o+8)].map(c=>parseInt(c,32)),m=rows.reduce((a,b)=>a|b);return[rows,ch==" "?2:32-Math.clz32(m)]}
export const width=s=>[...s].reduce((n,c)=>n+glyph(c)[1]+1,-1)
export const ARROW=["#","##","#o#","#oo#","#ooo#","#oooo#","#ooooo#","#oooooo#","#oooo###","#o##o#","## #o#","    ##"]
