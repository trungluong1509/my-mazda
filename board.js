'use strict';
const byId=id=>document.getElementById(id),hooks={mc:'Theo dõi MC',pqi:'PQI Report',pdi:'PDI/PDS Tracker'};
let selected='mc',snapshot={},publication,requestId=0;
const option=(label,value)=>new Option(label,value);
const fmtDay=v=>/^\d{4}-\d\d-\d\d$/.test(v||'')?v.split('-').reverse().join('/'):v;
function node(tag,content,cls){const e=document.createElement(tag);if(cls)e.className=cls;e.textContent=content||'';return e}
function listInto(box,items){
 box.replaceChildren();
 for(const r of items){
  const el=document.createElement('details'),head=document.createElement('summary'),main=node('div');
  main.append(node('strong',r.name),node('small',[r.model,r.number&&'PQI '+r.number,r.due&&'Hẹn '+fmtDay(r.due)].filter(Boolean).join(' · ')));
  head.append(main,node('span',r.status,'pill '+(['Đã đóng','Đã tải lên','Đã giao'].includes(r.status)?'green':'')));
  el.append(head);
  for(const [label,key] of [['Người phụ trách','pic'],['Phản hồi MC','log'],['Việc cần làm','action'],['Chi tiết','details']]){
   if(r[key])el.append(node('b',label),node('p',r[key]))
  }
  box.append(el)
 }
}
function renderShared(){
 const rows=snapshot[selected]?.rows||[],q=byId('query').value.toLocaleLowerCase('vi').trim(),f=byId('condition').value;
 const visible=rows.filter(r=>(!f||r.status===f)&&Object.values(r).join(' ').toLocaleLowerCase('vi').includes(q));
 const date=snapshot[selected]?.updated;
 byId('updated').textContent=date?'Cập nhật '+new Date(date).toLocaleString('vi-VN'):'Chưa có bản cập nhật';
 byId('counter').textContent=visible.length+' / '+rows.length;
 listInto(byId('published'),visible);
 if(!visible.length)byId('published').append(node('p',rows.length?'Không có kết quả phù hợp.':'Chưa có dữ liệu được công bố cho '+hooks[selected]+'.','empty'))
}
function syncFilters(){
 const el=byId('condition'),value=el.value,entries=[...new Set((snapshot[selected]?.rows||[]).map(v=>v.status))];
 el.replaceChildren(option('Tất cả trạng thái',''),...entries.map(v=>option(v,v)));if(entries.includes(value))el.value=value;
 renderShared()
}
function navigateBoard(type){
 selected=type;
 for(const btn of byId('channels').children)btn.setAttribute('aria-pressed',btn.dataset.type===type);
 byId('condition').value='';byId('query').value='';byId('boardError').textContent='';
 syncFilters();reloadBoard()
}
async function reloadBoard(){
 const type=selected,id=++requestId;
 byId('refreshData').disabled=true;
 try{
 const r=await fetch('public-'+type+'.json',{cache:'no-store'});
 if(!r.ok)throw Error('HTTP '+r.status);
 const data=await r.json();if(!Array.isArray(data.rows)||data.type!==type)throw Error('Dữ liệu chưa đúng định dạng');
 if(id!==requestId)return;
 byId('boardError').textContent='';
 if(JSON.stringify(snapshot[type])!==JSON.stringify(data)){snapshot[type]=data;syncFilters()}
 }catch(e){if(id===requestId)byId('boardError').textContent='Chưa tải được bản công khai. Bấm Làm mới để thử lại.'}
 finally{if(id===requestId)byId('refreshData').disabled=false}
}
function strip(v){return String(v||'').replace(/\b[A-HJ-NPR-Z0-9]{17}\b/gi,'[đã ẩn VIN]').trim()}
async function project(type){
 if(type==='pdi'){
 const rows=JSON.parse(localStorage.getItem('mymazda-tracker-v1')||'[]').filter(r=>!r.removedAt);
 const groups=new Map();
 for(const r of rows){const k=strip(r.model)||'Chưa có dòng xe';if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
 return [...groups.entries()].map(([name,g])=>{
 const n=k=>g.filter(v=>v[k]).length,issues=g.reduce((s,r)=>s+(r.issues||[]).filter(i=>i.status!=='Đã xử lý').length,0);
 return {name,model:g.length+' xe · '+issues+' vấn đề đang mở',status:n('delivery')===g.length?'Đã giao':'Đang theo dõi',details:'Đã PDI '+n('pdi')+' · Đã PDS '+n('pds')+' · Đã giao '+n('delivery')+' · Đăng ký bảo hành '+n('warranty')}
 })
 }
 const db=await dbUse(false,s=>s);
 if(type==='pqi')return db.rows.map(r=>{
 const j=(r.versions.find(v=>v.ver===r.state.ver)||r.versions[0]).job,p=j.pqi.page1;
 return {name:p.subject&&p.subject!=='TODO_AI'?strip(p.subject):'Chưa có tiêu đề',model:strip(j.source.model||p.model_code),number:strip(r.state.number),status:r.state.done?'Đã tải lên':'Chưa xác nhận',details:[r.state.date&&'Ngày tải lên '+fmtDay(r.state.date),p.repair_date&&'Ngày sửa chữa '+fmtDay(p.repair_date),'Số xe '+new Set([p,...(p.add_vins||[])].map(v=>v.vin).filter(Boolean)).size].join(' · ').replace(/^( · )+/,'')}
 });
 const order=new Map(db.order.map((k,i)=>[k,i])),labels={open:'Đang mở',closed:'Đã đóng',new:'Chưa cập nhật'};
 return Object.keys(db.notes).sort((a,b)=>(order.get(a)??-1)-(order.get(b)??-1)||db.notes[b].time-db.notes[a].time).map(k=>{
 const v=db.notes[k];return {name:strip(v.title),model:strip(v.model),number:strip(v.code),status:labels[v.state],due:v.due,log:strip(v.log),action:strip(v.action)}
 })
}
async function previewPublic(){
 const type=selected,rows=await project(type);publication={type,updated:new Date().toISOString(),rows};
 byId('modalTitle').textContent='Công bố '+hooks[type]+' · '+rows.length+' mục';
 byId('copyStatus').textContent='';byId('publishAction').disabled=!rows.length;
 listInto(byId('previewRows'),rows);
 if(!rows.length)byId('previewRows').append(node('p','Chưa có dữ liệu trong trình duyệt này. Hãy nhập dữ liệu trong công cụ trước.'));
 byId('modal').showModal()
}
async function publishReady(){
 const data=JSON.stringify(publication,null,2);
 try{await navigator.clipboard.writeText(data);byId('copyStatus').textContent='Đã sao chép. Trong trình sửa GitHub, chọn toàn bộ nội dung tệp rồi dán và bấm Commit changes.'}
 catch{byId('copyStatus').textContent='Không sao chép được. Cho phép truy cập bộ nhớ tạm rồi thử lại.';return}
 window.open('https://github.com/trungluong1509/my-mazda/edit/main/public-'+publication.type+'.json','_blank','noopener,noreferrer')
}
for(const [type,label] of Object.entries(hooks)){
 const button=node('button',label);button.dataset.type=type;button.onclick=()=>navigateBoard(type);byId('channels').append(button)
}
byId('query').oninput=renderShared;byId('condition').onchange=renderShared;byId('refreshData').onclick=reloadBoard;byId('previewData').onclick=()=>previewPublic().catch(e=>byId('boardError').textContent=e.message);
byId('publishAction').onclick=publishReady;
navigateBoard(Object.hasOwn(hooks,location.hash.slice(1))?location.hash.slice(1):'mc');
setInterval(()=>{if(!document.hidden&&!byId('modal').open)reloadBoard()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)reloadBoard()});
