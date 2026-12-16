'use strict';
let registry=[],visibleRows=[],editing=[],reportSet=[],skippedFiles=0;
const chosen=new Set();
const cleanR=v=>v==null||v==='TODO_AI'?'':String(v);
const pretty=d=>d?d.split('-').reverse().join('/'):'';
const todayR=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'});
const currentV=r=>r.versions.find(v=>v.ver===r.state.ver)||r.versions[0];
const doneR=r=>r.state.done&&r.state.ver===currentV(r).ver;
const selectedR=()=>registry.filter(r=>chosen.has(r.key));
function switchView(show){
 $('#mc').hidden=true;$('#mcNav').classList.remove('active');
 document.body.classList.toggle('reporting',show);
 $('#register').hidden=!show;$('#formNav').classList.toggle('active',!show);$('#reportNav').classList.toggle('active',show);
 $('#crumb').textContent=show?'Báo cáo tổng hợp':'Báo cáo kỹ thuật';
 if(show)refreshReports();window.scrollTo(0,0);
}
async function refreshReports(){
 try{
 const x=await post('/reports',{});registry=x.rows;skippedFiles=x.skipped;
 for(const key of chosen)if(!registry.some(r=>r.key===key))chosen.delete(key);
 drawList()
 }catch(e){toast('Không đọc được danh sách. '+e.message)}
}
async function saveCurrent(){
 if(!JOB)return toast('Mở BCKT trước.');
 try{await post('/report-add',{job:JOB});toast('Đã lưu bản hiện tại vào Báo cáo tổng hợp. Chưa xác nhận tải lên.')}
 catch(e){toast(e.message)}
}
async function importPQIs(input){
 let ok=0,bad=0;
 for(const f of Array.from(input.files)){
 try{const job=JSON.parse((await f.text()).replace(/^\uFEFF/,''));await post('/report-add',{job});ok++}catch{bad++}
 }
 input.value='';await refreshReports();toast('Đã đọc '+ok+' tệp. Bỏ qua '+bad+' tệp không hợp lệ.')
}
function drawList(){
 $('#resultTable').hidden=true;reportSet=[];
 const q=norm($('#rSearch').value),filter=$('#rFilter').value;
 visibleRows=registry.filter(r=>{
 const {source:s,pqi:p}=currentV(r).job,a=p.page1;
 return (filter==='all'||(filter==='ready'?doneR(r):!doneR(r)))&&norm([s.report_no,r.state.number,s.dealer,a.dealer,s.model,a.vin,a.subject,s.customer_symptom,...(a.add_vins||[]).map(v=>v.vin)].join(' ')).includes(q)
 });
 $('#rBody').innerHTML=visibleRows.map((r,i)=>{
 const {source:s,pqi:p}=currentV(r).job,a=p.page1,done=doneR(r);
 return `<tr><td><input type="checkbox" aria-label="Chọn ${esc(s.report_no)}" ${chosen.has(r.key)?'checked':''} onchange="selectOne(${i},this.checked)"></td>
 <td><b>${esc(s.report_no||'—')}</b><small>${esc(r.state.number||'Chưa có số PQI')}</small></td>
 <td>${esc(a.dealer||s.dealer)}<small>${esc(s.model)}</small></td>
 <td>${esc(a.vin)}<small>${a.add_vins?.length?'+'+a.add_vins.length+' VIN':''}</small></td>
 <td>${esc(cleanR(a.subject)||s.customer_symptom||'—')}</td>
 <td><button class="rpill ${done?'done':''}" onclick="editRow(${i})">${done?'Đã tải lên':'Chưa xác nhận'}</button><small>${done?pretty(r.state.date):''}</small></td>
 <td><button class="rlink" onclick="editRow(${i})">Chi tiết</button><small>${r.versions.length} bản</small></td></tr>`
 }).join('')||'<tr><td colspan="7" class="empty">Chưa có hồ sơ phù hợp.</td></tr>';
 updateSelection();
}
function updateSelection(){
 const done=registry.filter(doneR).length,sel=selectedR(),marked=visibleRows.filter(r=>chosen.has(r.key)).length;
 $('#rStats').innerHTML=[['Tổng hồ sơ',registry.length],['Đã tải lên',done],['Chưa xác nhận',registry.length-done],['Đã chọn',sel.length]].map(([k,v])=>'<div class="card">'+k+'<b>'+v+'</b></div>').join('');
 $('#rAll').checked=marked>0&&marked===visibleRows.length;$('#rAll').indeterminate=marked>0&&marked<visibleRows.length;
 $('#rAll').disabled=!visibleRows.length;
 const pending=sel.filter(r=>!doneR(r)).length;
 $('#transferMCBtn').disabled=!sel.length;$('#bulkMark').disabled=!pending;$('#makeTable').disabled=!sel.length||!!pending;
 $('#rInfo').textContent='Hiển thị '+visibleRows.length+' / '+registry.length+' · Đã chọn '+sel.length+(sel.length>marked?' (có '+(sel.length-marked)+' mục ngoài bộ lọc)':'')+(pending?' · Cần xác nhận '+pending+' hồ sơ trước khi lập bảng':'')+(skippedFiles?' · Không đọc được '+skippedFiles+' tệp':'');
 $('#resultTable').hidden=true;reportSet=[];
}
function selectOne(i,on){const key=visibleRows[i].key;if(on)chosen.add(key);else chosen.delete(key);updateSelection()}
function selectVisible(on){for(const r of visibleRows)on?chosen.add(r.key):chosen.delete(r.key);drawList()}
function editRow(i){openStatus([visibleRows[i]])}
function bulkMark(){openStatus(selectedR().filter(r=>!doneR(r)))}
function openStatus(rows){
 if(!rows.length)return;
 editing=rows;const r=rows[0],multi=rows.length>1;
 $('#rNumber').parentNode.hidden=multi;$('#rNumber').value=r.state.number||'';
 $('#rDate').value=multi?todayR():r.state.date||todayR();
 $('#rDone').checked=true;$('#rErr').textContent='';
 $('#rDetail').innerHTML=multi?'<b>Xác nhận '+rows.length+' hồ sơ cùng ngày</b><p>'+rows.map(x=>esc(currentV(x).job.source.report_no+' · '+currentV(x).job.pqi.page1.vin)).join('<br>')+'</p><small>Kiểm tra từng phiên bản trong Chi tiết nếu cần.</small>':
 '<label>Phiên bản đã nhập<select id="rVersion" onchange="detailVersion()">'+r.versions.map((v,i)=>'<option value="'+i+'" '+(v===currentV(r)?'selected':'')+'>'+esc(new Date(v.time).toLocaleString('vi-VN'))+(i===0?' · mới nhất':'')+(r.state.done&&r.state.ver===v.ver?' · đã xác nhận':'')+'</option>').join('')+'</select></label><div id="rDesc"></div>';
 if(!multi)detailVersion();$('#statusDlg').showModal()
}
function detailVersion(){
 const {source:s,pqi:p}=editing[0].versions[+$('#rVersion').value].job;
 $('#rDesc').innerHTML='<p><b>'+esc(s.report_no)+' · '+esc(p.page1.dealer)+'</b><br>'+esc(p.page1.vin)+' · '+esc(s.model)+'</p><p>'+esc(cleanR(p.page1.subject)||s.customer_symptom)+'</p><details><summary>Xem nội dung và phụ tùng</summary>'+[p.page1.symptom_desc,p.page2.cause,p.page3.corrective,...p.page3.parts.map(pt=>[pt.type,pt.group,pt.seq].join('-')+' '+cleanR(pt.name))].map(t=>'<p>'+esc(cleanR(t))+'</p>').join('')+'</details>';
}
async function saveStatus(ev){
 ev.preventDefault();const button=ev.submitter||$('#editStatus button[type=submit]');button.disabled=true;
 const done=$('#rDone').checked,date=$('#rDate').value,rows=editing;
 try{
 if(rows.length>1&&!done)throw Error('Tích xác nhận hoặc bấm Hủy.');
 if(done&&(!date||date>todayR()))throw Error('Chọn ngày tải lên không sau hôm nay.');
 for(const r of rows){
 const ver=rows.length===1?r.versions[+$('#rVersion').value].ver:currentV(r).ver;
 const number=rows.length===1?$('#rNumber').value:r.state.number;
 r.state=await post('/report-status',{key:r.key,ver,number,date,done,revision:r.state.revision||0});
 if(done)chosen.add(r.key);else chosen.delete(r.key)
 }
 $('#statusDlg').close();drawList();toast('Đã lưu trạng thái trên máy.')
 }catch(e){$('#rErr').textContent=e.message;drawList()}finally{button.disabled=false}
}
function tables(rows){
 const main=[['STT','Số PQI','Ngày tải lên','Số BCKT','Đại lý','Kiểu xe','VIN chính','VIN bổ sung','Số km / mile','Đơn vị','Ngày ĐKBH','Ngày sửa','Hiện tượng (VN)','Subject','Mã DTC','Phân loại','Mã hiện tượng','Tần suất','Mô tả','Nguyên nhân','Khắc phục','Kết quả nhập','Phụ tùng','Người lập','Ghi chú','Mã model','CBU/CKD','Mô tả đính kèm','Điều kiện']];
 const vins=[['STT PQI','Số PQI','Số BCKT','Loại','VIN','Chỉ số','Đơn vị','Ngày ĐKBH','Ngày sửa']];
 const parts=[['STT PQI','Số PQI','Số BCKT','VIN chính','Vai trò','Mã phụ tùng','Tên tiếng Anh','Tên tiếng Việt','Số lượng']];
 rows.forEach((r,i)=>{
 const {source:s,pqi:p}=currentV(r).job,a=p.page1,b=p.page2,c=p.page3,n=i+1,num=r.state.number||'',ref=s.report_no,more=a.add_vins||[];
 const partNo=x=>[x.type,x.group,x.seq].filter(Boolean).join('-'),unit=x=>x.mile_unit==='m'?'mile':'km',miles=x=>/^\d+$/.test(x.mileage)?Number(x.mileage):cleanR(x.mileage);
 main.push([n,num,pretty(r.state.date),ref,a.dealer||s.dealer,s.model,a.vin,more.length,miles(a),unit(a),pretty(a.sale_date),pretty(a.repair_date),s.customer_symptom,a.subject,(b.dtc||[]).join(', '),b.category,b.symptom,b.freq,a.symptom_desc,b.cause,c.corrective,({Y:'OK',N:'NG'})[c.result]||'',c.parts.map(x=>partNo(x)+' × '+(x.qty||'')).join(', '),a.writer||s.reporter,c.comment,a.model_code,({'1':'CBU','2':'CKD'})[a.built]||'',(p.page4.explains||[]).join('\n'),Object.values(b.conditions||{}).map(cleanR).filter(Boolean).join(', ')]);
 [a,...more].forEach((x,j)=>vins.push([n,num,ref,j?'Bổ sung':'Chính',x.vin,miles(x),unit(x),pretty(x.sale_date),pretty(x.repair_date)]));
 c.parts.forEach((x,j)=>parts.push([n,num,ref,a.vin,j?'Liên quan':'Chính',partNo(x),x.name,x.name_vi,x.qty]));
 });
 return [main,vins,parts].map(grid=>grid.map(row=>row.map(v=>typeof v==='number'?v:cleanR(v))));
}
function previewReports(){
 const rows=selectedR();if(!rows.length||!rows.every(doneR))return;
 reportSet=tables(rows);mtmStart(rows);
 const cols=[0,1,2,3,4,5,6,7,13,14,19,20,22];
 const tr=(row,tag)=>'<tr>'+cols.map(i=>'<'+tag+'>'+esc(row[i])+'</'+tag+'>').join('')+'</tr>';
 $('#rTitle').textContent=rows.length+' PQI · '+(reportSet[1].length-1)+' dòng VIN';
 $('#previewGrid').innerHTML='<table class="rtable"><thead>'+tr(reportSet[0][0],'th')+'</thead><tbody>'+reportSet[0].slice(1).map(row=>tr(row,'td')).join('')+'</tbody></table>';
 $('#resultTable').hidden=false;$('#resultTable').scrollIntoView({behavior:'smooth',block:'start'});
}
function workbook(grids){
 const book=XLSX.utils.book_new();
 grids.forEach((grid,i)=>{
 const sheet=XLSX.utils.aoa_to_sheet(grid);
 sheet['!cols']=grid[0].map((h,j)=>({wch:Math.min(60,Math.max(10,...grid.slice(0,300).map(row=>String(row[j]).length+3)))}));
 sheet['!autofilter']={ref:sheet['!ref']};
 XLSX.utils.book_append_sheet(book,sheet,['Tổng hợp PQI','Danh sách VIN','Phụ tùng'][i])
 });return book
}
let mtmRows=[],mtmGrid;
function mtmKey(v){return String(v||'').trim().toUpperCase().replace(/\s/g,'')}
function reportMonth(value){
 const date=String(value||'').trim();
 if(!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return '';
 return date.slice(0,7);
}
function mtmStart(rows){
 mtmRows=[];let skipped=0;
 rows.forEach((r,i)=>{
  const {source:s,pqi:p}=currentV(r).job,a=p.page1,seen=new Set();
  const main=p.page3.parts.find(x=>x.role==='Main Cause')||p.page3.parts[0]||{};
  for(const v of [a,...(a.add_vins||[])]){
   const vin=mtmKey(v.vin);
   if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)||seen.has(vin)){skipped++;continue}
   seen.add(vin);
   const sale=reportMonth(v.sale_date??(v===a?s.sale_date:'')),repair=reportMonth(v.repair_date??(v===a?(s.replace_date||s.check_date):''));
   mtmRows.push({vin,i,sale,repair,issue:cleanR(a.subject).trim()||cleanR(s.customer_symptom).trim()||'Chưa rõ lỗi',model:s.model||a.model_code,part:cleanR(main.name),ref:s.report_no,no:r.state.number||''})
  }
 });
 $('#mtmSkip').textContent=skipped?'Đã bỏ qua '+skipped+' dòng VIN trống, sai định dạng hoặc trùng trong cùng PQI.':'';
 mtmDraw()
}
function mtmBuild(data,basis){
 const label=basis==='repair'?'Repair Date':'Date of Sale';
 const unknown='Chưa rõ',groups=new Map(),dates=new Set(),raw=[['Lỗi','Dòng xe','Part name (English)','VIN',label+' (MM/YYYY)','Technical Report.No','PQI']],count=new Map();
 let missing=0;
 for(let v of data){
  const model=String(v.model||'Chưa rõ dòng xe').trim().replace(/\s+/g,' ').toUpperCase(),part=String(v.part||'Chưa rõ phụ tùng').trim().replace(/\s+/g,' ').toUpperCase(),d=(basis==='repair'?v.repair:v.sale)||unknown;
  if(d===unknown)missing++;
  const issue=v.issue.replace(/\s+/g,' ').toUpperCase();raw.push([issue,model,part,v.vin,d===unknown?d:d.slice(5)+'/'+d.slice(0,4),v.ref,v.no]);dates.add(d);
  if(!groups.has(issue))groups.set(issue,new Map());
  const g=groups.get(issue);if(!g.has(model))g.set(model,new Map());
  const c=g.get(model);c.set(d,(c.get(d)||0)+1);count.set(d,(count.get(d)||0)+1)
 }
 const periods=[...dates].filter(d=>d!==unknown).sort(),cols=[],sums=[];
 for(const year of new Set(periods.map(d=>d.slice(0,4)))){
  const group=periods.filter(d=>d.startsWith(year));
  for(const month of group)cols.push({name:month.slice(5)+'/'+year,months:[month]});
  sums.push(cols.length+2);cols.push({name:'Tổng '+year,months:group})
 }
 if(dates.has(unknown))cols.push({name:unknown,months:[unknown]});
 const keys=cols.map(c=>c.name),n=keys.length+1,grid=[[],[],['Count of VIN',label],['Lỗi','Dòng xe',...keys,'Tổng']];
 const kind=['','','head','head'],rank=[];
 const vals=c=>[...cols.map(col=>col.months.reduce((sum,m)=>sum+(c.get(m)||0),0)||''),[...c.values()].reduce((a,b)=>a+b,0)];
 for(const [issue,models] of groups)for(const [model,c] of models)rank.push([issue,model,...vals(c)]);
 rank.sort((a,b)=>b.at(-1)-a.at(-1)||a[0].localeCompare(b[0])||a[1].localeCompare(b[1]));
 const ordered=[...rank].sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1]));
 for(const row of ordered){grid.push(row);kind.push('part')}
 grid.push(['Tổng lượt VIN','',...vals(count)]);kind.push('total');
 return {grid,kind,raw,missing,sums,label,rank:[grid[3],...rank]}
}
let orderMTM={name:'Lỗi',dir:1};
function sortMTM(i){
 const name=mtmGrid.grid[3][i];
 orderMTM={name,dir:orderMTM.name===name?-orderMTM.dir:(i<2?1:-1)};
 mtmDraw();
 $('#mtmSort'+i)?.focus?.({preventScroll:true});
}
function mtmDraw(){
 const t=mtmBuild(mtmRows,$('#mtmBasis').value);mtmGrid=t;
 const rows=t.grid.slice(4,-1),total=t.grid.at(-1);
 $('#rTitle').textContent='Báo cáo lỗi theo tháng';
 $('#mtmInfoCount').textContent=[reportSet[0].length-1+' PQI',new Set(rows.map(r=>r[0])).size+' lỗi',new Set(rows.map(r=>r[1])).size+' dòng xe',mtmRows.length+' lượt VIN',...(t.missing?[t.missing+' chưa rõ '+(t.label==='Repair Date'?'ngày sửa chữa':'ngày ĐKBH')]:[])].join('  ·  ');
 $('#mtmDownload').disabled=!mtmRows.length;
 const target=$('#mtmTable');
 if(!mtmRows.length){target.textContent='Không có VIN hợp lệ để thống kê.';return}
 const columns=t.grid[3].map((name,i)=>({name,i})).filter(c=>t.sums.length!==1||t.missing||!t.sums.includes(c.i));
 if(!columns.some(c=>c.name===orderMTM.name))orderMTM={name:'Lỗi',dir:1};
 const index=t.grid[3].indexOf(orderMTM.name);
 const cmp=new Intl.Collator('vi',{numeric:true,sensitivity:'base'});
 rows.sort((a,b)=>orderMTM.dir*(index<2?cmp.compare(a[index],b[index]):Number(a[index]||0)-Number(b[index]||0))||cmp.compare(a[0],b[0])||cmp.compare(a[1],b[1]));
 t.grid.splice(4,rows.length,...rows);
 function heading({name,i}){
  const active=i===index,asc=orderMTM.dir===1;
  const aria=active?' aria-sort="'+(asc?'ascending':'descending')+'"':'';
  const next=(active?!asc:i<2)?'tăng dần':'giảm dần';
  return '<th scope="col"'+aria+'><button type="button" id="mtmSort'+i+'" onclick="sortMTM('+i+')" title="Sắp xếp '+next+'">'+esc(name)+'<span aria-hidden="true">'+(active?(asc?'↑':'↓'):'↕')+'</span></button></th>'
 }
 function cells(row){
  return columns.slice(2).map(({i})=>{
   const num=row[i],last=i===row.length-1;
   return '<td class="'+(last?'overall':t.sums.includes(i)?'annual':'')+'">'+(last?'<strong>'+num+'</strong>':num||'<span class="zero">–</span>')+'</td>'
  }).join('')
 }
 let body='';
 for(let i=0;i<rows.length;){
  let end=i+1;
  while(end<rows.length&&rows[end][0]===rows[i][0])end++;
  body+='<tbody>';
  for(let j=i;j<end;j++){
   const r=rows[j];
   body+='<tr>'+(j===i?'<th scope="rowgroup" rowspan="'+(end-i)+'">'+esc(r[0])+'</th>':'')+'<td class="car"><span>'+esc(r[1])+'</span></td>'+cells(r)+'</tr>'
  }
  body+='</tbody>';i=end
 }
 target.innerHTML='<table class="issueView" aria-label="Lượt VIN theo lỗi và dòng xe"><thead><tr>'+columns.map(heading).join('')+'</tr></thead>'+body+'<tfoot><tr><th colspan="2">Tổng lượt VIN</th>'+cells(total)+'</tr></tfoot></table>'
}
function mtmBytes(t,grids){
 const book=workbook(grids);
 const add=(name,grid,widths)=>{
  let s=XLSX.utils.aoa_to_sheet(grid);s['!cols']=grid.reduce((a,b)=>b.length>a.length?b:a,[]).map((_,i)=>({wch:widths[i]||14}));
  if(name!=='Sample')s['!autofilter']={ref:s['!ref']};
  XLSX.utils.book_append_sheet(book,s,name)
 };
 add('Sample',t.grid,[57,27]);add('Xếp hạng',t.rank,[57,27]);add('Nguồn VIN',t.raw,[57,27,40,24,26,25,20]);
 book.SheetNames.unshift(...book.SheetNames.splice(-3));
 const zip=XLSX.CFB.read(new Uint8Array(XLSX.write(book,{type:'array',bookType:'xlsx'})),{type:'array'});
 function change(name,edit){
  const f=XLSX.CFB.find(zip,name);
  f.content=new TextEncoder().encode(edit(new TextDecoder().decode(f.content)));f.size=f.content.length
 }
 change('styles.xml',s=>s.replace('<fonts count="1">','<fonts count="3">').replace('</fonts>','<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF133A58"/><name val="Calibri"/></font></fonts>').replace('<fills count="2">','<fills count="4">').replace('</fills>',['205895','D5EAF9'].map(c=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+c+'"/><bgColor indexed="64"/></patternFill></fill>').join('')+'</fills>').replace('<cellXfs count="1">','<cellXfs count="3">').replace('</cellXfs>',[1,2].map(i=>'<xf numFmtId="0" fontId="'+i+'" fillId="'+(i+1)+'" borderId="0" xfId="0" applyFont="1" applyFill="1"/>').join('')+'</cellXfs>'));
 for(let i=1;i<=6;i++)change('sheet'+i+'.xml',s=>{
  const y=i===1?4:1;
  return s.replace(/<sheetView ([^>]+)\/>/,'<sheetView $1><pane xSplit="'+(i<=2?2:1)+'" ySplit="'+y+'" topLeftCell="'+(i<=2?"C":"B")+(y+1)+'" activePane="bottomRight" state="frozen"/></sheetView>').replace(/<c r="([A-Z]+)(\d+)"/g,(tag,col,row)=>{
   const k=i===1?t.kind[row-1]:row==='1'?'head':'',style=i===1&&k==='part'&&t.sums.includes(XLSX.utils.decode_col(col))?2:k==='model'||k==='head'&&row!=='3'&&i===1?2:k==='total'||k==='head'?1:0;
   return style?tag+' s="'+style+'"':tag
  })
 });
 return XLSX.CFB.write(zip,{type:'array',fileType:'zip',compression:true})
}
function downloadReports(){
 if(!reportSet.length||!mtmRows.length)return;
 try{
 const bytes=mtmBytes(mtmGrid,reportSet),url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),link=document.createElement('a');
 link.href=url;link.download='MTM_THACO_'+mtmGrid.label.replaceAll(' ','_')+'_'+todayR()+'.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
 }catch(e){toast('Không xuất được Excel. '+e.message)}
}
