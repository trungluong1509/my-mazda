(()=>{
 const rail=document.querySelector('.sidebar,.rail,.boardRail');
 const tracker=rail.querySelector('nav[data-i18n-aria]'),pqi=rail.querySelector('#futureTools');
 const make=(tag,cls,label='')=>{const el=document.createElement(tag);el.className=cls;el.textContent=label;return el};
 const link=(url,title,symbol)=>{
   const a=make('a','mmLink');a.href=url;
   const icon=make('span','mmIcon',symbol);icon.setAttribute('aria-hidden','true');
   const label=make('span','',title);label.dataset.i18n=title;a.append(icon,label);return a
 };
 const group=(name,current,nav,items)=>{
   const card=make('details','mmGroup'+(current?' current':''));
   card.open=true;
   const title=make('summary','',name);
   if(!nav){nav=make('div','');for(const item of items)nav.append(link(...item))}
   nav.classList.add('mmList');card.append(title,nav);rail.append(card)
 };
 const home=make('a','mmHome','My Mazda');home.href='tracker.html#overview';
 const logo=make('img','');logo.src='mazda-logo.png';logo.alt='';home.prepend(logo);
 rail.classList.add('mmRail');rail.replaceChildren(home);
 group('PDI/PDS Tracker',tracker,tracker,[
   ['tracker.html#overview','Tổng quan','◫'],['tracker.html#vehicles','Danh sách xe','▤'],
   ['tracker.html#issues','Vấn đề cần lưu ý','⚑'],['tracker.html#import','Nhập dữ liệu','⇧']]);
 group('PQI Report',pqi,pqi,[
   ['pqi.html','Báo cáo kỹ thuật','▧'],['pqi.html#reports','Báo cáo tổng hợp','▦'],['pqi.html#mc','Theo dõi MC','☑']]);
 const foot=make('div','mmFoot'),board=link('./#mc','Bảng theo dõi chung','◎'),backup=link('./#backup','Sao lưu dữ liệu','⇩');
 foot.append(board,backup);rail.append(foot);
 if(pqi){
   const routes={formNav:'',reportNav:'#reports',mcNav:'#mc'};
   pqi.addEventListener('click',e=>{
     const btn=e.target.closest('button');if(btn)history.replaceState(null,'',location.pathname+location.search+routes[btn.id])
   });
   window.addEventListener('hashchange',()=>location.hash==='#mc'?mcShow():switchView(location.hash==='#reports'))
 }
 if(!pqi&&!tracker){
   const sync=()=>{
     const saving=location.hash==='#backup';
     board.classList.toggle('active',!saving);backup.classList.toggle('active',saving);
     document.getElementById('shared').hidden=saving;
     if(!saving&&typeof navigateBoard==='function'&&selected!==location.hash.slice(1))navigateBoard(Object.hasOwn(hooks,location.hash.slice(1))?location.hash.slice(1):'mc');
     window.scrollTo(0,0)
   };
   document.getElementById('channels').addEventListener('click',e=>{if(e.target.dataset.type)history.replaceState(null,'','#'+e.target.dataset.type)});
   window.addEventListener('hashchange',sync);sync()
 }
})();
