import './pdf-lib.min.js';
import './fontkit.umd.min.js';
const {PDFDocument,rgb,PageSizes}=globalThis.PDFLib;
const kit=globalThis.fontkit;
const asset=async n=>{let r=await fetch(new URL(n,import.meta.url));if(!r.ok)throw Error('Thiếu tệp '+n);return new Uint8Array(await r.arrayBuffer())};
export async function makePDF(items){
 if(!items.length)throw Error('Không có thẻ để xuất.');
 const doc=await PDFDocument.create();doc.registerFontkit(kit);
 const font=async n=>doc.embedFont(await asset('BeVietnamPro-'+n+'.ttf'),{subset:true});
 const reg=await font('Regular'),bold=await font('SemiBold');
 const logo=await doc.embedPng(await renderBlackLogo(await asset('mazda-logo.png')));
 const [W,H]=PageSizes.A4,M=38,R=W-M,A=W-2*M,limit=H-49;
 const color=h=>rgb(...h.match(/../g).map(x=>parseInt(x,16)/255));
 const ink=color('182437'),muted=color('526177'),blue=color('245AB2'),light=color('F1F6FF'),rule=color('DCE5EF'),white=color('FFFFFF');
 const states={open:['Đang mở',color('AA510B')],closed:['Đã đóng',color('13745D')],new:['Chưa cập nhật',muted]};
 const date=new Date().toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric'});
 const title='Báo cáo theo dõi MC';doc.setTitle(title);doc.setAuthor('Mazda PQI');
 let page,y,num=0;
 const width=(s,z,f)=>f.widthOfTextAtSize(String(s),z);
 function text(s,x,t,z=9,f=reg,c=ink,right=false){
  page.drawText(String(s),{x:right?x-width(s,z,f):x,y:H-t-z,size:z,font:f,color:c})
 }
 function rect(x,t,w,h,c){page.drawRectangle({x,y:H-t-h,width:w,height:h,color:c})}
 function dot(x,t,r,c){page.drawCircle({x,y:H-t,size:r,color:c})}
 function tile(x,t,w,h){
  rect(x+7,t,w-14,h,light);rect(x,t+7,w,h-14,light);
  for(const a of [x+7,x+w-7])for(const b of [t+7,t+h-7])dot(a,b,7,light)
 }
 function next(){
  page=doc.addPage([W,H]);num++;rect(0,0,W,6,blue);
  page.drawImage(logo,{x:M,y:H-57,width:43,height:37});
  text('Mazda PQI',M+53,22,9,bold,blue);text(title,M+53,34,18,bold);
  text('Ngày xuất  '+date,R,25,9,reg,muted,true);
  rect(M,H-39,A,.6,rule);text('Mazda PQI   /   Theo dõi MC',M,H-33,8,reg,muted);
  text('Trang '+num,R,H-33,8,reg,muted,true);y=73
 }
 function wrap(s,w,z,f){
  const lines=[];
  for(const para of String(s||'').normalize('NFC').split(/\r?\n/)){
   let line='';
   for(let word of para.trim().split(/\s+/)){
    if(line&&width(line+' '+word,z,f)>w){lines.push(line);line=''}
    if(word.length>8&&width(word,z,f)>w){
     for(const ch of word){if(width(line+ch,z,f)>w){lines.push(line);line=''}line+=ch}
    }else line+=(line?' ':'')+word
   }
   lines.push(line)
  }
  return lines
 }
 next();
 const counts=Object.keys(states).map(k=>items.filter(r=>r.state===k).length);
 const tw=(A-24)/4;
 [['Tổng số lỗi',ink],...Object.values(states)].forEach(([name,c],i)=>{
  const x=M+i*(tw+8);tile(x,y,tw,53);text(i?counts[i-1]:items.length,x+10,y+4,22,bold,c);text(name,x+10,y+32,9,reg,muted)
 });
 y+=66;
 const models=new Map();
 for(const r of items){
  const key=r.model.trim()||'Chưa rõ dòng xe';models.set(key,(models.get(key)||0)+1)
 }
 function chart(){text('Số lỗi theo dòng xe',M,y,13,bold);y+=24}
 chart();
 for(const [model,n] of [...models].sort((a,b)=>b[1]-a[1])){
  const lines=wrap(model,A-80,9,reg);
  if(y+lines.length*13+19>limit){next();chart()}
  for(const s of lines){if(y+32>limit){next();chart()}text(s,M,y,9);y+=13}
  text(n+' lỗi',R,y-13,8.5,bold,muted,true);
  rect(M,y+2,A,8,light);rect(M,y+2,A*n/items.length,8,blue);y+=18
 }
 y+=7;
 const cols=[M,M+201,M+303,R];
 function head(k,cont){
  const [label,c]=states[k];dot(M+4,y+9,3.5,c);
  text(label+(cont?' (tiếp)':''),M+15,y,13,bold);y+=23;
  rect(M,y,A,23,blue);
  ['Tên lỗi / Dòng xe / Số PQI','Phụ trách / Hẹn','Phản hồi MC / Việc cần làm'].forEach((h,i)=>text(h,cols[i]+7,y+6,8.5,bold,white));
  y+=23
 }
 for(const key of Object.keys(states)){
  let first=true;
  for(const r of items.filter(v=>v.state===key)){
   const cells=[[],[],[]];
   const add=(i,s,f=reg,c=ink,z=8.6)=>{for(const line of wrap(s,cols[i+1]-cols[i]-15,z,f))cells[i].push({line,f,c,z})};
   add(0,r.title,bold,ink,9);if(r.model)add(0,r.model,reg,muted);add(0,r.code?'PQI '+r.code:'Chưa có số PQI',reg,blue);
   add(1,r.pic||'—');if(r.due)add(1,r.due.split('-').reverse().join('/'),reg,muted);
   if(r.log)add(2,r.log);
   if(r.action){add(2,'Việc cần làm',bold,blue);add(2,r.action)}
   if(!r.log&&!r.action)add(2,'Chưa cập nhật',reg,muted);
   const total=Math.max(...cells.map(a=>a.length));
   if(y+(first?46:0)+(total>48?3:total)*13+16>limit){next();head(key,!first)}
   else if(first)head(key,false);
   first=false;
   for(let off=0;off<total;){
    if(y+29>limit){next();head(key,true)}
    const n=Math.min(total-off,Math.floor((limit-y-16)/13));
    cells.forEach((cell,i)=>{
     if(!i&&off>=cell.length)text('Tiếp • '+cell[0].line.slice(0,25),M+7,y+8,7,reg,muted);
     cell.slice(off,off+n).forEach(({line,z,f,c},j)=>text(line,cols[i]+7,y+8+j*13,z,f,c))
    });
    y+=n*13+16;rect(M,y,A,.6,rule);off+=n
   }
  }
  if(!first)y+=14
 }
 return doc.save()
}
async function renderBlackLogo(bytes){
  const logo = await createImageBitmap(new Blob([bytes],{type:'image/png'}));
  const canvas = document.createElement('canvas');
  canvas.width = logo.width;
  canvas.height = logo.height;
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not render PDF logo');
    context.drawImage(logo,0,0);
    context.globalCompositeOperation = 'source-in';
    context.fillStyle = '#000';
    context.fillRect(0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    logo.close();
  }
}

