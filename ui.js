const RUNNER=myConfig?.runner||'';
function checkAnswer(r){
 if(!r||!['subject','symptom_desc','cause','corrective','category','symptom','freq'].every(k=>typeof r[k]==='string'&&r[k].trim())||!r.conditions||!Object.keys(CODES.conditions).every(k=>typeof r.conditions[k]==='string')||!['dtc','part_names'].every(k=>Array.isArray(r[k])&&r[k].every(n=>typeof n==='string'))||r.part_names.length!==JOB.pqi.page3.parts.length)throw Error('Kết quả thiếu trường hoặc sai số phụ tùng. Kiểm tra JSON.');
}
function extraErrors(P,err){
 for(const [k,v] of Object.entries({dealer:P.page1.dealer,subject:P.page1.subject,symptom_desc:P.page1.symptom_desc,cause:P.page2.cause,corrective:P.page3.corrective})){
 const pg=k==='cause'?2:k==='corrective'?3:1;
 if(!String(v||'').trim())err(pg,'page'+pg+'.'+k,'Thiếu '+k);
 }
 for(const [k,list] of Object.entries({category:CODES.category,symptom:CODES.symptom,freq:CODES.freq,model_code:CODES.model})){
 const pg=k==='model_code'?1:2,v=P['page'+pg][k];
 if(list.length&&v!==TODO&&!list.some(o=>o.code===v))err(pg,'page'+pg+'.'+k,'Kiểm tra mã '+k);
 }
 for(const [k,c] of Object.entries(CODES.conditions)){
 const v=P.page2.conditions[k];if(c.options.length&&v!==TODO&&!c.options.some(o=>o.code===v))err(2,'page2.conditions.'+k,'Kiểm tra '+c.label);
 }
 if(!VINRE.test(P.page1.vin))err(1,'page1.vin','Kiểm tra ký tự VIN');
 if(P.page1.sale_date>P.page1.repair_date)err(1,'page1.repair_date','Ngày sửa trước ngày bán');
 if(P.page4.explains.some(x=>x.length>200))err(4,'page4.explains','Mô tả quá 200 ký tự');
}
async function runAI(){
 const b=$('#translate'),m=$('#aiStatus'),job=JOB,stamp=JSON.stringify(job);
 b.disabled=true;m.textContent='Đang dịch và chọn mã…';
 try{
 const {result}=await post('/ai',{provider:$('#provider').value,key:$('#key').value.trim(),prompt:$('#prompt').value});
 if(job!==JOB||stamp!==JSON.stringify(JOB))throw Error('Hồ sơ đã thay đổi. Hãy dịch lại.');
 $('#aiOut').value=result;
 const r=JSON.parse(result.slice(result.indexOf('{'),result.lastIndexOf('}')+1));checkAnswer(r);
 m.textContent='Đã nhận bản dịch.';await finishAI();
 }catch(e){m.textContent=e.message}finally{b.disabled=false}
}
async function restoreTranslation(job){
 const missing=x=>!x||x==='TODO_AI';
 const {page1:a,page2:b,page3:c}=job.pqi;
 if(![a.subject,a.symptom_desc,b.category,b.symptom,b.freq,b.cause,...Object.values(b.conditions),c.corrective,...c.parts.map(pt=>pt.name)].some(missing))return false;
 let t;
 try{t=(await post('/previous',job)).translation}catch{return false}
 if(!t||job!==JOB)return false;
 const p=job.pqi;
 const fill=(obj,k,v)=>{if(missing(obj[k])&&typeof v==='string'&&v.trim()&&v!=='TODO_AI')obj[k]=v};
 for(const k of ['subject','symptom_desc'])fill(p.page1,k,t[k]);
 for(const k of ['category','symptom','freq','cause'])fill(p.page2,k,t[k]);
 for(const k of Object.keys(p.page2.conditions))fill(p.page2.conditions,k,t.conditions?.[k]);
 fill(p.page3,'corrective',t.corrective);
 p.page3.parts.forEach((pt,i)=>fill(pt,'name',t.part_names?.[i]));
 return true;
}
function allowExport(count){
 if(!count||$('#skipErrors').checked)return true;
 const msg='Còn '+count+' lỗi đỏ. Hãy sửa hoặc tích “Bỏ qua lỗi khi xuất”.';
 $('#path').textContent=msg;toast(msg);return false;
}
let batRef=null, saveSeq=0, openingBat=false;
function resetBat(){
 ++saveSeq;batRef=null;
 $('#openBat').disabled=true;
 $('#batInfo').textContent='Bộ ZIP có DIEN_PQI.bat và hồ sơ JSON.';
}
function syncBat(){
 if(!batRef)return;
 const stale=batRef.job!==JOB||batRef.state!==JSON.stringify(JOB.pqi);
 $('#openBat').disabled=stale||openingBat;
 $('#batInfo').textContent=stale?'Dữ liệu đã thay đổi. Hãy tạo lại BAT.':openingBat?'Đang mở BAT…':'BCKT '+(JOB.source.report_no||JOB.pqi.page1.vin)+' · Giải nén ZIP trước khi chạy BAT.';
}
function zipJob(files){
 let offset=0,central=0;const entries=[],index=[],encode=s=>new TextEncoder().encode(s);
 function header(size,values){
  const out=new Uint8Array(size),view=new DataView(out.buffer);
  for(const [pos,v,len] of values)len===4?view.setUint32(pos,v,true):view.setUint16(pos,v,true);
  return out
 }
 for(const [file,body] of Object.entries(files)){
  const name=encode(file),data=encode(body);let crc=-1;
  for(const c of data){crc^=c;for(let j=0;j<8;j++)crc=crc&1?(crc>>>1)^0xedb88320:crc>>>1}
  const base=[[4,20],[6,2048],[12,33],[14,~crc,4],[18,data.length,4],[22,data.length,4],[26,name.length]];
  entries.push(header(30,[[0,0x04034b50,4],...base]),name,data);
  index.push(header(46,[[0,0x02014b50,4],[4,20],...base.map(([i,v,n])=>[i+2,v,n]),[42,offset,4]]),name);
  central+=46+name.length;offset+=30+name.length+data.length
 }
 return new Blob([...entries,...index,header(22,[[0,0x06054b50,4],[8,index.length/2],[10,index.length/2],[12,central,4],[16,offset,4]])],{type:'application/zip'})
}
function downloadKit(job,data){
 const id=String(job.source.report_no||job.pqi.page1.vin||'PQI').replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,56);
 const js=FILL_TPL.replace('__DATA__',()=>JSON.stringify(data).replace(/[^\x20-\x7e]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')));
 const bat=['@echo off','setlocal','powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0run_fill.ps1" -JsFile "%~dp0pqi_fill_'+id+'.js"','pause',''].join('\r\n');
 saveBlob(zipJob({'DIEN_PQI.bat':bat,'run_fill.ps1':RUNNER,['pqi_fill_'+id+'.js']:js,['pqi_job_'+id+'.json']:JSON.stringify(job,null,2)}),'PQI_'+id+'.zip')
}
function openBatFile(){
 syncBat();if(batRef&&!$('#openBat').disabled)downloadKit(JOB,batRef.data)
}
async function exportJob(prepared){
 if(!JOB)return toast('Mở BCKT trước');
 const job=JOB,count=validate().length;if(!allowExport(count))return;
 if(!RUNNER||!FILL_TPL){saveJson();await post('/save',{job});$('#path').textContent='Đã tạo hồ sơ JSON. Khôi phục cấu hình riêng để tải bộ điền.';return}
 resetBat();const data=prepared||copyScript(true);
 batRef={job,data,state:JSON.stringify(job.pqi)};syncBat();downloadKit(job,data);
 $('#path').textContent='Đã tạo ZIP. Giải nén trước khi chạy DIEN_PQI.bat.'+(count?' Còn '+count+' lỗi cần kiểm tra.':'');
 try{await post('/save',{job})}catch(e){$('#path').textContent+=' Không lưu được hồ sơ trong trình duyệt. '+e.message}
}

function switchAI(reset=true){
 const web=$('#provider').value==='web';
 $('#webSteps').hidden=!web;$('#apiSteps').hidden=web;$('#key').hidden=web;
 if(reset){$('#key').value='';$('#aiStatus').textContent='';$('#aiOut').value=''}
}
async function openMeta(){
 const m=$('#aiStatus'),t=$('#prompt').value;
 if(!t.trim()){m.textContent='Nội dung trống.';return}
 try{
 const copied=navigator.clipboard.writeText(t);window.open('https://muse.ai/','_blank','noopener,noreferrer');await copied;const x={opened:true};
 m.textContent=x.opened?'Đã sao chép. Dán yêu cầu vào Muse.ai trên web.':'Đã sao chép. Mở muse.ai trên trình duyệt rồi dán yêu cầu.';
 }catch{m.textContent='Chọn và sao chép nội dung ở trên rồi mở muse.ai.'}
}
async function finishAI(){
 if(!applyAI())return;
 const errors=validate();
 if(errors.length&&!$('#skipErrors').checked){$('#path').textContent='Còn '+errors.length+' lỗi. Kiểm tra trước khi xuất BAT thủ công.';return}
 await exportJob();
}

function askMuse(){
 if(!JOB){window.open('https://muse.ai/','_blank','noopener,noreferrer');return}
 $('#provider').value='web';
 openAI();
 return openMeta();
}
