/* Reads embedded slide media only. External relationships are ignored. */
(function(g){
'use strict';
const D=document;
const mime={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',bmp:'image/bmp'};
const attr=(el,name)=>Array.from(el?.attributes||[]).find(a=>a.localName===name)?.value||'';
const find=(el,name)=>el.getElementsByTagNameNS('*',name);
const bytes=x=>new Uint8Array(x);
function inspectFile(file, cb){
 return file.arrayBuffer().then(buf=>{
  if(file.size>100*1024*1024)throw Error('PowerPoint exceeds 100 MB');
  const c=g.XLSX.CFB.read(bytes(buf),{type:'array'});
  const entries=new Map(c.FullPaths.map((p,i)=>[p.slice(p.indexOf('/')+1),c.FileIndex[i]]));
  const parser=new DOMParser();
  const read=p=>{
   const f=entries.get(p);if(!f?.content)return null;
   const x=parser.parseFromString(new TextDecoder().decode(bytes(f.content)),'application/xml');
   return x.querySelector('parsererror')?null:x;
  };
  function rels(part){
   const last=part.lastIndexOf('/'),base=part.slice(0,last+1),name=part.slice(last+1);
   const rel=read(base+'_rels/'+name+'.rels'),map=new Map();
   if(!rel)return map;
   for(const item of find(rel,'Relationship')){
    const target=item.getAttribute('Target');
    if(!target||item.getAttribute('TargetMode')==='External'||/^[a-z][a-z0-9+.-]*:/i.test(target))continue;
    const path=[];
    for(const bit of (target.startsWith('/')?target.slice(1):base+target).split('/')){
     if(bit==='..')path.pop();else if(bit&&bit!=='.')path.push(bit);
    }
    map.set(item.getAttribute('Id'),path.join('/'));
   }
   return map;
  }
  const p=read('ppt/presentation.xml'),links=rels('ppt/presentation.xml');
  if(!p)throw Error('Not a readable PowerPoint presentation');
  const slides=Array.from(find(p,'sldId'),x=>links.get(x.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||Array.from(x.attributes).find(a=>a.prefix&&a.localName==='id')?.value)).filter(Boolean);
  return cb(slides.length?slides:[...entries.keys()].filter(p=>/^ppt\/slides\/slide\d+\.xml$/.test(p)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})),read,rels,entries);
 });
}
function rosterTables(x){
 const columns=[
  ['emp',/^(?:employee\s*(?:id|number|no\.?)|staff\s*(?:id|number|no\.?)|工號|员工编号|員工編號|អត្តលេខ|id)$/i],
  ['name',/^(?:name|employee name|姓名|ឈ្មោះ)$/i],
  ['sex',/^(?:gender|sex|性別|性别|ភេទ)$/i],
  ['dept',/^(?:department|dept\.?|部門|部门|ផ្នែក)$/i],
  ['sign',/^(?:signature|signed|簽名|签名|ហត្ថលេខា)$/i]
 ];
 const cellText=c=>Array.from(find(c,'t'),t=>t.textContent.trim()).join(' ').trim();
 return Array.from(find(x,'tbl'),tbl=>{
  const data=Array.from(find(tbl,'tr'),r=>Array.from(find(r,'tc'),cellText));
  const ri=data.findIndex(row=>row.some(v=>columns[0][1].test(v))&&row.some(v=>columns.slice(1).some(([,rx])=>rx.test(v))));
  if(ri<0)return [];
  const fields=Object.fromEntries(columns.map(([k,rx])=>[k,data[ri].findIndex(v=>rx.test(v))]));
  return data.slice(ri+1).map((row,i)=>{
   const val=key=>row[fields[key]]||'';
   return {i:i+1,candidate:val('emp'),name:val('name'),sex:val('sex'),dept:val('dept'),signatureHint:!!val('sign')};
  }).filter(r=>/^[A-Za-z0-9-]{2,16}$/.test(r.candidate)&&/\d/.test(r.candidate));
 }).filter(rows=>rows.length);
}
function datesIn(text){
 const dates=new Set();
 const add=(y,m,d)=>{if(+y<1995||+m<1||+m>12||+d<1||+d>31)return;dates.add(y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0'));};
 for(const m of text.matchAll(/\b(20\d{2})[./-](\d{1,2})[./-](\d{1,2})\b/g))add(m[1],m[2],m[3]);
 for(const m of text.matchAll(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d{2})\b/g))add(m[3],m[2],m[1]);
 return [...dates];
}
async function readDeck(file,onStatus){
 return inspectFile(file,async(parts,read,rels,entries)=>{
  const slides=[],items=[],tables=[],seen=new Map();
  for(const [i,part] of parts.entries()){
   const x=read(part);if(!x)continue;
   const n=i+1,caption=Array.from(find(x,'t'),t=>t.textContent.trim()).filter(Boolean).join('\n');
   slides.push({n,caption});
   for(const [i,rows] of rosterTables(x).entries())tables.push({n,table:i+1,rows,caption,dates:datesIn(caption)});
   const related=rels(part);
   for(const el of find(x,'blip')){
    const path=related.get(attr(el,'embed'));if(!path)continue;
    const kind=mime[path.split('.').pop()?.toLowerCase()];
    const entry=entries.get(path);if(!kind||!entry?.content?.length)continue;
    if(seen.has(path)){seen.get(path).slides.push(n);continue;}
    const image={name:path.split('/').pop(),blob:new Blob([bytes(entry.content)],{type:kind}),slide:n,slides:[n],caption,kind:'reference',rows:[],text:''};
    try{await classify(image);}catch(e){image.invalid=true;image.kind='skip';}
    seen.set(path,image);items.push(image);
   }
   onStatus?.(n,parts.length);
   if(i%4===3)await new Promise(r=>setTimeout(r,0));
  }
  if(!slides.length)throw Error('No readable slides');
  return {slides,items,tables,dates:datesIn(slides.map(s=>s.caption).join('\n')),name:file.name};
 });
}
function sheetCanvas(bitmap,w,h){
 const c=D.createElement('canvas');c.width=w;c.height=h;c.getContext('2d',{willReadFrequently:true}).drawImage(bitmap,0,0,w,h);return c;
}
async function bitmapOf(blob){
 if(g.createImageBitmap){try{return await g.createImageBitmap(blob);}catch(_){}}
 const u=URL.createObjectURL(blob);
 try{return await new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>rej(Error('Unreadable image'));im.src=u;});}
 finally{URL.revokeObjectURL(u);}
}
const W=1000,H=1400;
function groupLines(values,threshold){
 const lines=[];let start=-1;
 for(let i=0;i<=values.length;i++){
  if(i<values.length&&values[i]>threshold){if(start<0)start=i;}
  else if(start>=0){const point=Math.round((start+i-1)/2);if(lines.length&&point-lines.at(-1)<=4)lines[lines.length-1]=Math.round((point+lines.at(-1))/2);else lines.push(point);start=-1;}
 }
 return lines;
}
function formGrid(c){
 const pix=c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data;
 const horizontal=new Uint16Array(H),vertical=new Uint16Array(W);
 for(let y=225;y<1250;y++)for(let x=17;x<965;x++){
  const b=(y*W+x)*4;
  if(pix[b]+pix[b+1]+pix[b+2]>=665)continue;
  if(x>=100&&x<=920)horizontal[y]++;
  if(y>=330&&y<=1080)vertical[x]++;
 }
 const y=groupLines(horizontal,265).filter(v=>v>=365&&v<=1220),length=[];
 for(let j=0;j<y.length-1;j++)if(y[j+1]-y[j]>=31&&y[j+1]-y[j]<=49)length.push(y[j+1]-y[j]);
 if(length.length<10)return null;
 const z=groupLines(vertical,251);
 const closest=(target,width)=>z.filter(x=>Math.abs(x-target)<width).sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))[0]??target;
 const offset=closest(74,22)-74;
 const idLeft=74+offset,idRight=closest(147+offset,23),signLeft=closest(500+offset,37),signRight=closest(635+offset,41);
 const start=y.filter(v=>v>=388&&v<=450).sort((a,b)=>Math.abs(a-410)-Math.abs(b-410))[0]||y[0];
 const step=length.sort((a,b)=>a-b)[Math.floor(length.length/2)];
 const blue=(top,bottom,left,right)=>{
  let ink=0;
  for(let yy=top;yy<bottom;yy++)for(let xx=left;xx<right;xx++){
   const b=(yy*W+xx)*4;
   if(pix[b+2]-pix[b]>=22&&pix[b+2]-pix[b+1]>=9&&pix[b]<220)ink++;
  }
  return ink;
 };
 const rows=[],ids=[];
 for(let n=0;n<20;n++){
  const a=Math.round(start+step*n),b=Math.round(a+step);
  if(b>1196)break;
  const signed=blue(a+3,b-3,signLeft+4,signRight-5)>29;
  const occupied=blue(a+3,b-3,idLeft+2,idRight-2)>20||blue(a+3,b-3,idRight+3,idRight+125)>45;
  if(!signed&&!occupied)continue;
  rows.push({i:n+1,candidate:'',signed,training:'',box:[Math.max(0,idLeft-42)/W,(a-4)/H,Math.min(990,signRight+7)/W,(b+4)/H]});
  ids.push([idLeft+2,a+3,idRight-2,b-3]);
 }
 return {rows,ids};
}
async function classify(item){
 const im=await bitmapOf(item.blob);
 try{
  const w=im.naturalWidth||im.width,h=im.naturalHeight||im.height;
  if(w<110||h<160||w/h>3.2){item.kind='skip';return;}
  const tiny=sheetCanvas(im,96,96).getContext('2d').getImageData(0,0,96,96).data;
  let pale=0;
  for(let i=0;i<tiny.length;i+=4)if(Math.min(tiny[i],tiny[i+1],tiny[i+2])>223)pale++;
  if(h>w*1.10&&pale>0.30*96*96){
   const data=formGrid(sheetCanvas(im,W,H));
   if(data){item.kind='roster';item.rows=data.rows;item.ids=data.ids;return;}
  }
  item.kind=h>w*1.1||pale>0.35*96*96?'reference':'photo';
 }finally{im.close?.();}
}
const CDN='https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.1.0/';
function loadOcr(){return g.Tesseract?Promise.resolve():new Promise((ok,bad)=>{
 const s=D.createElement('script');s.src=CDN+'tesseract.min.js';s.onload=ok;s.onerror=()=>bad(Error('Could not load OCR'));D.head.append(s);
});}
function withTimeout(p,ms){
 let timer;
 return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('OCR timed out')),ms);})]).finally(()=>clearTimeout(timer));
}
async function scan(items,onStatus){
 await withTimeout(loadOcr(),18000);
 const worker=await withTimeout(g.Tesseract.createWorker('eng',1,{workerPath:CDN+'worker.min.js',langPath:'https://tessdata.projectnaptha.com/4.0.0_fast'}),35000);
 try{
  for(const [i,item] of items.entries()){
   onStatus?.(i+1,items.length);
   const bmp=await bitmapOf(item.blob);
   try{
    const w=bmp.naturalWidth||bmp.width,h=bmp.naturalHeight||bmp.height,k=Math.min(1,1600/Math.max(w,h));
    const c=sheetCanvas(bmp,Math.round(w*k),Math.round(h*k));
    if(item.kind==='photo')c.height=Math.round(c.height*.26),c.getContext('2d').drawImage(bmp,0,0,Math.round(w*k),Math.round(h*k));
    await worker.setParameters({tessedit_char_whitelist:'',tessedit_pageseg_mode:item.kind==='photo'?'11':'6'});
    item.text=(await withTimeout(worker.recognize(c),18000)).data.text.trim().slice(0,14000);
    if(item.kind==='roster'){
     if(!item.ids?.length){const grid=formGrid(sheetCanvas(bmp,W,H));if(grid){item.ids=grid.ids;item.rows=grid.rows;}}
     if(item.ids?.length)await scanIds(worker,bmp,item);
    }
    item.recognized=true;
   }finally{bmp.close?.();}
  }
 }finally{await worker.terminate();}
}
async function scanIds(worker,bmp,item){
 const c=sheetCanvas(bmp,W,H),ctx=c.getContext('2d',{willReadFrequently:true});
 const strips=D.createElement('canvas');strips.width=260;strips.height=item.ids.length*103;
 const out=strips.getContext('2d');out.fillStyle='#fff';out.fillRect(0,0,strips.width,strips.height);
 for(const [[x,y,r,b],i] of item.ids.map((s,i)=>[s,i])){
  const d=ctx.getImageData(x,y,r-x,b-y);
  for(let j=0;j<d.data.length;j+=4){
   const ink=d.data[j+2]-d.data[j]>=18&&d.data[j+2]-d.data[j+1]>=7&&d.data[j]<223;
   d.data[j]=d.data[j+1]=d.data[j+2]=ink?0:255;
  }
  const tmp=D.createElement('canvas');tmp.width=d.width;tmp.height=d.height;tmp.getContext('2d').putImageData(d,0,0);
  out.drawImage(tmp,20,12+i*103,Math.min(220,d.width*2),Math.min(78,d.height*2));
 }
 await worker.setParameters({tessedit_char_whitelist:'0123456789',tessedit_pageseg_mode:'6'});
 const {data}=await withTimeout(worker.recognize(strips),18000);
 for(const word of data.words||[]){
  const i=Math.floor(((word.bbox.y0+word.bbox.y1)/2)/103);
  const candidate=String(word.text||'').trim();
  if(item.rows[i]&&/^\d{2,7}$/.test(candidate))item.rows[i].candidate=candidate;
 }
}
g.HRAFirePptx={readDeck,scan};
})(window);
