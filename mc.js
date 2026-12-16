async function mcShow(){
 document.body.classList.add('reporting');$('#register').hidden=true;$('#mc').hidden=false;
 for(const id of ['formNav','reportNav','mcNav'])$('#'+id).classList.toggle('active',id==='mcNav');
 $('#crumb').textContent='Theo dõi MC';window.scrollTo(0,0);
 $('#mcMsg').textContent='';$('#followQ').value='';followFilter='all';
 try{
 const data=await post('/mc-list',{});
 cardOrder=data.order;followNotes=data.notes;followDraw();
 if(data.errors.length)$('#mcMsg').textContent='Không đọc được '+data.errors.length+' thẻ.'
 }catch(e){$('#mcMsg').textContent=e.message}
}
async function transferMC(){
 const items=selectedR().map(r=>({key:r.key,ver:currentV(r).ver}));
 if(!items.length)return;
 $('#transferMCBtn').disabled=true;
 try{
 const out=await post('/mc-transfer',{items});await mcShow();
 toast('Đã thêm '+out.added+' thẻ'+(out.skipped?' · '+out.skipped+' thẻ đã có, giữ nguyên nội dung.':''))
 }catch(e){alert(e.message)}finally{$('#transferMCBtn').disabled=!selectedR().length}
}
let followRows=[],followNotes={},followKey='',followFilter='all';
const followLabels={open:'Đang mở',closed:'Đã đóng',new:'Chưa cập nhật'};
function followDraw(){
 const q=norm($('#followQ').value);
 const pos=new Map(cardOrder.map((k,i)=>[k,i]));followRows=Object.keys(followNotes).sort((a,b)=>(pos.get(a)??-1)-(pos.get(b)??-1)||followNotes[b].time-followNotes[a].time);
 const list=followRows.map(k=>followNotes[k]);
 const tabs={all:'Tất cả',...followLabels};
 $('#followTabs').innerHTML=Object.entries(tabs).map(([k,t])=>'<button type="button" data-filter="'+k+'" aria-pressed="'+(followFilter===k)+'" onclick="followFilter=this.dataset.filter;followDraw()">'+t+' <b>'+list.filter(v=>k==='all'||v.state===k).length+'</b></button>').join('');
 const group=(k)=>{
  const rows=list.map((v,i)=>({v,i})).filter(({v})=>v.state===k&&(followFilter==='all'||followFilter===k)&&norm([v.title,v.model,v.code,v.pic,v.log,v.action].join(' ')).includes(q));
  if(!rows.length)return '';
  return '<section class="mcGroup '+(k==='closed'?'closed':k==='new'?'missing':'ongoing')+'"><h2>'+followLabels[k]+' <span>'+rows.length+'</span></h2><div class="mcCards">'+rows.map(({v,i})=>'<div class="followLine" data-key="'+followRows[i]+'"><button type="button" class="grip" title="Kéo để sắp xếp hoặc dùng phím ↑ ↓" aria-label="Di chuyển '+esc(v.title)+'"><svg width="14" height="20" viewBox="0 0 14 20" fill="currentColor"><circle cx="4" cy="4" r="1.65"/><circle cx="10" cy="4" r="1.65"/><circle cx="4" cy="10" r="1.65"/><circle cx="10" cy="10" r="1.65"/><circle cx="4" cy="16" r="1.65"/><circle cx="10" cy="16" r="1.65"/></svg></button><button class="followItem" onclick="followEdit('+i+')"><span><strong>'+esc(v.title||'Chưa có Subject')+'</strong><small>'+esc([v.model,v.code||'Chưa có số PQI'].filter(Boolean).join(' · '))+'</small></span><span class="followInfo">'+esc(v.pic)+(v.due?'<small>'+pretty(v.due)+'</small>':'')+'</span><span class="followState">'+followLabels[k]+'<i></i></span></button></div>').join('')+'</div></section>'
 };
 $('#followList').innerHTML=Object.keys(followLabels).map(group).join('')||'<p>'+(list.length?'Không có lỗi phù hợp.':'Tạo thẻ mới hoặc chọn hồ sơ trong Báo cáo tổng hợp rồi bấm Chuyển sang Theo dõi MC.')+'</p>'
}
const followFields=['title','state','code','model','pic','due','log','action'];
function followEdit(i){
 followKey=followRows[i]||'';
 const v=followNotes[followKey]||{history:[]};
 $('#followTitle').textContent=followKey?'Cập nhật theo dõi MC':'Tạo thẻ mới';
 $('#deleteMCBtn').hidden=!followKey;
 for(const key of followFields)$('#f_'+key).value=v[key]||'';
 if(!v.revision)$('#f_state').value='open';
 $('#followError').textContent='';
 $('#followHistory').innerHTML=v.history.map(h=>'<details><summary>'+new Date(h.time).toLocaleString('vi-VN')+' · '+followLabels[h.state]+'</summary><p>'+esc([h.title,h.model,h.code,h.pic,pretty(h.due)].filter(Boolean).join(' · '))+'</p><div class="mcLog">'+esc(h.log)+'<br>'+esc(h.action)+'</div></details>').join('');
 loadDraft();$('#followDialog').showModal();$('#followDialog').scrollTop=0
}
async function followSave(e){
 e.preventDefault();
 saveDraft();const fields=mcValues();
 const key=followKey;$('#saveMCBtn').disabled=true;
 try{
 const res=await post('/mc-note',{key,revision:followNotes[key]?.revision||0,fields});
 forgetDraft();followNotes[res.key]=res.note;followFilter='all';$('#followQ').value='';followDraw();$('#followDialog').close();toast('Đã lưu theo dõi MC')
 }catch(err){$('#followError').textContent=err instanceof TypeError?'Chưa lưu được. Giữ tab này mở và kiểm tra dung lượng lưu trữ của trình duyệt.':err.message}finally{$('#saveMCBtn').disabled=false}
}

async function removeCard(){
 const key=followKey;
 if(!key||!confirm('Xóa thẻ “'+followNotes[key].title+'” khỏi Theo dõi MC? Hồ sơ PQI gốc vẫn được giữ lại.'))return;
 try{
 await post('/mc-delete',{key,revision:followNotes[key].revision});
 forgetDraft();delete followNotes[key];followDraw();$('#followDialog').close();toast('Đã xóa thẻ')
 }catch(e){$('#followError').textContent=e.message}
}
$('#followForm').addEventListener('submit',followSave);

let cardOrder=[],movingCard=false,grab=null;
const board=$('#followList');
async function moveCard(key,target,after){
 if(movingCard||key===target||!followNotes[target])return;
 const v=followNotes[key],state=followNotes[target].state;
 if(v.state!==state&&!confirm('Chuyển “'+v.title+'” sang trạng thái “'+followLabels[state]+'”?'))return;
 movingCard=true;
 try{
 const result=await post('/mc-move',{key,target,after,state,revision:v.revision});
 cardOrder=result.order;followNotes[key]=result.note;followDraw();
 board.querySelector('[data-key="'+key+'"] .grip')?.focus({preventScroll:true});
 }catch(e){toast(e.message)}finally{movingCard=false}
}
function clearGuide(){
 board.querySelectorAll('.beforeDrop,.afterDrop').forEach(el=>el.classList.remove('beforeDrop','afterDrop'))
}
function guide(){
 const g=grab;if(!g||!g.active)return;
 const {x,y}=g;
 g.copy.style.transform='translate('+ (x-g.dx)+'px,'+(y-g.dy)+'px)';
 clearGuide();g.target=null;
 const el=document.elementFromPoint(x,y);
 const row=el?.closest('.followLine'),group=el?.closest('.mcGroup');
 if(group&&board.contains(group)){
 const lines=[...group.querySelectorAll('.followLine')];
 const hit=row||lines.find(n=>n.getBoundingClientRect().bottom>=y)||lines.at(-1);
 if(hit&&hit!==g.line){
 const rect=hit.getBoundingClientRect();
 g.after=y>rect.top+rect.height/2;
 g.target=hit.dataset.key;hit.classList.add(g.after?'afterDrop':'beforeDrop')
 }
 }
 cancelAnimationFrame(g.raf);
 const dy=y<65?-12:y>innerHeight-65?12:0;
 if(dy)g.raf=requestAnimationFrame(()=>{window.scrollBy(0,dy);guide()})
}
board.addEventListener('pointerdown',e=>{
 const grip=e.target.closest('.grip');
 if(!grip||e.button!==0||grab||movingCard)return;
 const line=grip.closest('.followLine'),r=line.getBoundingClientRect();
 grip.setPointerCapture(e.pointerId);
 grab={line,grip,id:e.pointerId,start:e.clientY,dx:e.clientX-r.left,dy:e.clientY-r.top}
});
board.addEventListener('pointermove',e=>{
 const g=grab;if(!g||g.id!==e.pointerId)return;
 if(!g.active){
 if(Math.abs(g.start-e.clientY)<4)return;
 g.active=true;
 const copy=g.copy=g.line.cloneNode(true);
 copy.removeAttribute('data-key');copy.classList.add('movingCopy');copy.inert=true;
 copy.style.width=g.line.offsetWidth+'px';document.body.append(copy);
 g.line.classList.add('lifting');document.body.classList.add('mcDragging')
 }
 g.x=e.clientX;g.y=e.clientY;guide()
});
function finishGrab(e){
 const g=grab;if(!g||e?.pointerId!=null&&g.id!==e.pointerId)return;
 grab=null;cancelAnimationFrame(g.raf);g.copy?.remove();clearGuide();
 g.line.classList.remove('lifting');document.body.classList.remove('mcDragging');
 if(g.grip.hasPointerCapture(g.id))g.grip.releasePointerCapture(g.id);
 if(e?.type==='pointerup'&&g.target)moveCard(g.line.dataset.key,g.target,g.after)
}
for(const ev of ['pointerup','pointercancel','lostpointercapture'])board.addEventListener(ev,finishGrab);
document.addEventListener('keydown',e=>{if(e.key==='Escape')finishGrab()});
board.addEventListener('keydown',e=>{
 if(!e.target.closest('.grip')||!['ArrowUp','ArrowDown'].includes(e.key))return;
 e.preventDefault();
 const row=e.target.closest('.followLine'),down=e.key==='ArrowDown';
 const neighbor=down?row.nextElementSibling:row.previousElementSibling;
 if(neighbor)moveCard(row.dataset.key,neighbor.dataset.key,down)
});

async function exportFollowPDF(){
 const btn=$('#mcPDF'),items=Array.from(board.querySelectorAll('.followLine'),el=>({key:el.dataset.key,revision:followNotes[el.dataset.key].revision}));
 if(!items.length){toast('Không có thẻ để xuất.');return}
 btn.disabled=true;btn.textContent='Đang tạo PDF…';
 try{
 const {makePDF}=await import('./mc-pdf.mjs');
 const {notes}=await post('/mc-list',{});
 const pdf=await makePDF(items.map(({key,revision})=>{if(notes[key]?.revision!==revision)throw Error('Mở lại Theo dõi MC và xuất lại.');return notes[key]}));
 const url=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'})),a=document.createElement('a');
 a.href=url;a.download='Mazda-Theo-doi-MC-'+todayR()+'.pdf';document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);toast('Đã tạo PDF gồm '+items.length+' thẻ.')
 }catch(e){toast(e.message)}finally{btn.disabled=false;btn.textContent='Xuất PDF'}
}

const draftId=()=> 'pqi.mc.'+ (followKey||'create');
const mcValues=()=>Object.fromEntries(followFields.map(k=>[k,$('#f_'+k).value]));
function saveDraft(){
 try{
  sessionStorage.setItem(draftId(),JSON.stringify({revision:followNotes[followKey]?.revision||0,fields:mcValues()}));
  $('#draftInfo').textContent='Đã lưu nháp trong tab này';return true
 }catch{$('#draftInfo').textContent='Không thể lưu nháp. Hãy giữ tab này mở.';return false}
}
function loadDraft(){
 $('#draftInfo').textContent='';
 try{
  const data=JSON.parse(sessionStorage.getItem(draftId())||'null');
  if(!data)return;
  if(data.revision!==(followNotes[followKey]?.revision||0)&&!confirm('Thẻ đã thay đổi sau khi lưu nháp. Nạp bản nháp để xem lại?'))return;
  for(const k of followFields)$('#f_'+k).value=data.fields[k]||'';
  $('#draftInfo').textContent='Đã khôi phục bản nháp. Kiểm tra trước khi lưu.'
 }catch{}
}
function forgetDraft(){try{sessionStorage.removeItem(draftId())}catch{}}
function cancelMC(){forgetDraft();$('#followDialog').close()}
$('#followForm').addEventListener('input',saveDraft);
