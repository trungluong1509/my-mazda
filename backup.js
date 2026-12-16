const restore=document.querySelector('#restore'),msg=document.querySelector('#msg'),storeName='mymazda-tracker-v1';
function showBackup(){document.querySelector('#backup').hidden=location.hash!=='#backup'}
window.addEventListener('hashchange',showBackup);showBackup();
function choose(mode){restore.dataset.mode=mode;restore.value='';restore.click()}
async function runExport(mode){
 try{
 msg.textContent='Đang tạo bản sao…';
 if(mode==='pqi')await pqiBackup();
 else{
 const rows=JSON.parse(localStorage.getItem(storeName)||'[]'),files=[];
 for(const {file,...info} of await useVehicleAttachments('readonly',s=>s.getAll())){
 const base64=await new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.onerror=()=>fail(reader.error);reader.readAsDataURL(file)});
 files.push({...info,type:file.type,base64})
 }
 saveBlob(new Blob([JSON.stringify({format:'my-mazda-pdi-1',rows,files})],{type:'application/json'}),'My-Mazda-PDI-'+new Date().toISOString().slice(0,10)+'.json')
 }
 msg.textContent='Đã tạo bản sao. Kiểm tra tệp tải xuống.'
 }catch(e){msg.textContent=e.message}
}
restore.onchange=async()=>{
 const f=restore.files[0];if(!f)return;
 try{
 msg.textContent='';
 if(restore.dataset.mode==='pqi'){if(!await pqiRestore(f))return}
 else{
 const {format,rows,files}=JSON.parse(await f.text());
 if(format!=='my-mazda-pdi-1'||!Array.isArray(rows)||!Array.isArray(files)||rows.some(v=>!v.vin))throw Error('Hãy chọn bản sao PDI/PDS hợp lệ.');
 if(!confirm('Thay thế dữ liệu PDI/PDS bằng '+rows.length+' xe và '+files.length+' tệp đính kèm?'))return;
 const records=files.map(({type,base64,...r})=>({...r,file:new File([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],r.name,{type})}));
 const prev=localStorage.getItem(storeName);localStorage.setItem(storeName,JSON.stringify(rows));
 try{await useVehicleAttachments('readwrite',s=>{s.clear();for(const r of records)s.add(r)})}
 catch(e){if(prev===null)localStorage.removeItem(storeName);else localStorage.setItem(storeName,prev);throw e}
 }
 msg.textContent='Đã khôi phục. Mở lại công cụ để xem dữ liệu mới.'
 }catch(e){msg.textContent='Không khôi phục được. '+e.message}
}