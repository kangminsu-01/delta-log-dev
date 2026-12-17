
$('calendarGrid').closest('.card').insertAdjacentHTML('beforebegin','<details id="meetHome" class="card race-details" translate="no"><summary id="meetCountdown"></summary><button type="button" id="meetNew" class="secondary-button"><span data-ko44="＋ 대회 등록" data-en44="＋ Add event">＋ Add event</span></button><div id="meetList"></div></details>');
// 3.9.4 대회 일정은 프로필에, 개별 라운드와 레인은 해당 시도에 저장한다.
const raceLog=(()=>{
 const t=dlText;
 const meets=()=>profile.speedMeets||[];
 const findMeet=id=>meets().find(m=>m.id===id);
 const stages=()=>({
   p1:t('연습 1','Practice 1'),p2:t('연습 2','Practice 2'),
   q1:t('예선 1','Qualification 1'),q2:t('예선 2','Qualification 2'),
   r32:t('32강','Round of 32'),r16:t('16강','Round of 16'),qf:t('8강','Quarterfinal'),
   sf:t('준결승','Semifinal'),bronze:t('3·4위전','Small final'),final:t('결승','Final')
 });
 const knockout=k=>['r32','r16','qf','sf','bronze','final'].includes(k);
 const kind=w=>w.meetId&&w.round&&!['p1','p2'].includes(w.round)?'official':'training';
 const full=()=>$('category').value==='Speed'&&$('speedType').value==='full';
 const basis=()=>'time';
 const pbName=k=>k==='official'?t('공식 PB','Official PB'):t('훈련 PB','Training PB');
 const seconds=n=>Number(n)>0?Number(n).toFixed(3)+' s':'—';
 function saveProfileFields(fields){
   const next={...profile,...fields};
   try{accountStore.setItem('trainingProfile',JSON.stringify(next));}
   catch{alert(t('저장 실패. 로그인과 저장 공간을 확인해 줘.','Check your login and available storage.'));return false;}
   profile=next;
   renderAll();
   return true;
 }
 function select(el,items,value){
   el.replaceChildren(...Object.entries(items).map(([k,v])=>new Option(v,k)));
   if(Object.hasOwn(items,value))el.value=value;
 }
 // 날짜별 PB 이력. 삭제·수정한 기록은 다음 집계에서 자동 반영한다.
 function measured(w,metric){
   if(w.failed||w.attemptCode||w.speedLoadMode||!(w.time>0&&w.time<6))return null;
   return metric==='net'?w.netTime:w.time;
 }
 let history=[];
 function rebuild(){
   const entries=[...(profile.speedMarks||[])];
   for(const w of workouts){
     if(!isFull(w))continue;
     for(const metric of ['time','net']){
       const value=measured(w,metric);
       if(value>0)entries.push({date:w.date,kind:kind(w),metric,value,source:w.id});
     }
   }
   entries.sort((a,b)=>a.date.localeCompare(b.date)||a.value-b.value);
   const best=new Map();
   history=entries.filter(x=>{
     const key=x.kind+x.metric;
     if(best.has(key)&&best.get(key)<=x.value)return false;
     best.set(key,x.value);
     return true;
   });
 }
 function bestAt(k,date,metric=basis()){
   return history.findLast(x=>x.kind===k&&x.metric===metric&&x.date<=date)?.value;
 }
 function rate(w,editing=false){
   const value=measured(w,basis());
   if(!(value>0))return '—';
   const best=bestAt(kind(w),w.date);
   if(!best)return editing?'—':'100.0%';
   return (100*best/value).toFixed(1)+'%';
 }
 function caption(w){
   if(!w.meetId)return '';
   return [stages()[w.round],w.lane,w.outcome].filter(Boolean).join(' · ');
 }
 function stats(){
   const box=$('raceStats');
   box.hidden=!!$('summarySport').value&&$('summarySport').value!=='Speed';
   const year=$('meetYear'),type=$('meetFilter');
   const years=[...new Set(meets().map(m=>m.start.slice(0,4)))].sort().reverse();
   const types=[...new Set(meets().map(m=>m.type).filter(Boolean))];
   select(year,{'':t('전체 연도','All years'),...Object.fromEntries(years.map(y=>[y,y]))},year.value);
   select(type,{'':t('전체 분류','All categories'),...Object.fromEntries(types.map(y=>[y,y]))},type.value);
   const list=meets().filter(m=>(!year.value||m.start.startsWith(year.value))&&(!type.value||type.value===m.type));
   const ids=new Set(list.map(m=>m.id));
   const races=workouts.filter(w=>ids.has(w.meetId)&&knockout(w.round)&&['W','L'].includes(w.outcome));
   const ranked=list.filter(m=>m.rank>0);
   const wins=races.filter(w=>w.outcome==='W').length;
   const average=ranked.length?(ranked.reduce((n,m)=>n+Number(m.rank),0)/ranked.length).toFixed(1):'—';
   const medals=[1,2,3].map(n=>ranked.filter(m=>m.rank===n).length);
   $('raceNumbers').textContent=t('평균 순위 ','Avg rank ')+average+' · '+t('승률 ','Win rate ')+(races.length?(wins*100/races.length).toFixed(1)+'%':'—')+' ('+wins+'/'+races.length+')';
   $('medals').textContent=t('금 · 은 · 동  ','Gold · Silver · Bronze  ')+medals.join(' / ');
   $('raceResults').replaceChildren();
   for(const m of list.sort((a,b)=>b.start.localeCompare(a.start)))meetDetail(m,$('raceResults'));
 }
 function meetDetail(m,parent){
   const d=document.createElement('details'),h=document.createElement('summary');
   const attempts=workouts.filter(w=>w.meetId===m.id).sort((a,b)=>a.date.localeCompare(b.date)||Object.keys(stages()).indexOf(a.round)-Object.keys(stages()).indexOf(b.round));
   h.textContent=m.name+(m.rank?' · #'+m.rank:'');
   const info=document.createElement('p');
   info.textContent=[m.start+(m.start===m.end?'':' – '+m.end),m.type,m.location].filter(Boolean).join(' · ');
   d.append(h,info);
   for(const w of attempts){
     const row=document.createElement('button');
     row.type='button';row.className='race-line';
     row.textContent=w.date.slice(5)+'  '+caption(w)+'  '+(w.attemptCode||seconds(w.time));
     row.onclick=()=>editWorkout(w.id);
     d.append(row);
   }
   const edit=document.createElement('button');
   edit.type='button';edit.className='secondary-button';edit.textContent=t('대회 수정','Edit event');
   edit.onclick=()=>editMeet(m);
   d.append(edit);parent.append(d);
 }
 let editingMeet=null;
 function editMeet(m){
   editingMeet=m?.id||null;
   const date=$('entryPage').classList.contains('active')?$('date').value:selectedDate;
   $('meetName').value=m?.name||'';
   $('meetStart').value=m?.start||date||today();
   $('meetEnd').value=m?.end||$('meetStart').value;
   $('meetType').value=m?.type||'';
   $('meetPlace').value=m?.location||'';
   $('meetRank').value=m?.rank||'';
   $('meetDelete').hidden=!m;
   $('meetDialog').showModal();
 }
 $('meetStart').onchange=()=>{if($('meetEnd').value<$('meetStart').value||!editingMeet)$('meetEnd').value=$('meetStart').value;};
 $('meetForm').onsubmit=e=>{
   e.preventDefault();
   const m={id:editingMeet||newWeightId(),name:$('meetName').value.trim(),start:$('meetStart').value,end:$('meetEnd').value,type:$('meetType').value.trim(),location:$('meetPlace').value.trim(),rank:Number($('meetRank').value)||null};
   if(!m.name||m.start>m.end)return alert(t('대회명과 날짜를 확인해 줘.','Check the event name and dates.'));
   if(workouts.some(w=>w.meetId===m.id&&(w.date<m.start||w.date>m.end)))return alert(t('기존 대회 기록 날짜를 포함해 줘.','Include the dates of existing attempts.'));
   if(saveProfileFields({speedMeets:[...meets().filter(x=>x.id!==m.id),m]})){
     $('meetDialog').close();
     if($('entryPage').classList.contains('active')){$('meetChoice').value=m.id;syncForm();}
   }
 };
 $('meetDelete').onclick=()=>{
   if(workouts.some(w=>w.meetId===editingMeet))return alert(t('연결된 시도를 먼저 수정해 줘.','Reassign linked attempts first.'));
   if(confirm(t('대회 일정을 삭제할까?','Delete this event?'))&&saveProfileFields({speedMeets:meets().filter(m=>m.id!==editingMeet)}))$('meetDialog').close();
 };
 $('meetCancel').onclick=()=>$('meetDialog').close();
 $('meetNew').onclick=$('raceNew').onclick=()=>editMeet();
 $('meetYear').onchange=$('meetFilter').onchange=stats;
 function calendar(){
   const list=meets().filter(m=>m.end>=today()).sort((a,b)=>a.start.localeCompare(b.start));
   const m=list[0],days=m?Math.round((Date.parse(m.start)-Date.parse(today()))/86400000):0;
   $('meetCountdown').textContent=m?(days>0?'D−'+days:days===0?'D-DAY':t('진행 중','In progress'))+' · '+m.name:t('대회 일정','Competitions');
   $('meetList').replaceChildren();
   for(const item of [...meets()].sort((a,b)=>b.start.localeCompare(a.start)))meetDetail(item,$('meetList'));
   for(const day of document.querySelectorAll('#calendarGrid .day')){
     const date=day.getAttribute('onclick')?.match(/\d{4}-\d{2}-\d{2}/)?.[0];
     const names=meets().filter(m=>m.start<=date&&date<=m.end).map(m=>m.name);
     day.classList.toggle('meet-day',names.length>0);
     day.title=names.join(' · ');
   }
   const todayEvents=meets().filter(m=>m.start<=selectedDate&&selectedDate<=m.end);
   $('raceDay').replaceChildren();
   for(const item of todayEvents)meetDetail(item,$('raceDay'));
 }


 // 첫 시도와 추가 시도 모두 같은 네 칸과 대회 선택지를 사용한다.
 function makeFields(row,first=false){
   const grid=first?$('timeRow'):row.querySelector('.row');
   grid.classList.add('race-grid');
   const rateBox=document.createElement('label');
   rateBox.className='race-percent';
   rateBox.innerHTML='%<output>—</output>';
   grid.append(rateBox);
   const controls=document.createElement('div');
   controls.className='race-round';
   controls.innerHTML='<select data-race="round"></select><select data-race="lane"></select><select data-race="outcome"></select>';
   if(first)for(const el of controls.children)el.id='race'+el.dataset.race;
   grid.before(controls);
   const prev=first?null:row.previousElementSibling||$('timeFields');
   const previous=prev?.querySelector('[data-race=round]')?.value;
   const keys=Object.keys(stages());
   const next=keys[keys.indexOf(previous)+1]||'p1';
   select(controls.children[0],stages(),next);
   const lastLane=prev?.querySelector('[data-race=lane]')?.value;
   select(controls.children[1],{A:'A',B:'B'},lastLane==='A'?'B':'A');
   select(controls.children[2],{'':'—',W:'W',L:'L'},'');
   for(const [i,el] of [...grid.querySelectorAll('input')].entries()){
     const label=el.parentElement;
     const short=document.createElement('span');
     short.className='race-abbr';
     short.textContent=['TIME','RT','NET TIME'][i];
     label.prepend(short);
     el.setAttribute('aria-label',['Time (s)','RT (0.01 s)','Net time (s)'][i]);
   }
 }
 function rows(){return [$('timeFields'),...$('queuedSpeed').children];}
 function meta(row){
   const get=k=>row.querySelector('[data-race='+k+']').value;
   if(!$('meetChoice').value)return {};
   return {meetId:$('meetChoice').value,round:get('round'),lane:get('lane'),outcome:knockout(get('round'))?get('outcome'):''};
 }
 function preview(){
   if(!full())return;
   for(const row of rows()){
     const fields=row.querySelector('.race-grid');
     if(!fields)continue;
     const [time,rt]=fields.querySelectorAll('input');
     const raw=speedValue(time.value),reaction=rt.value.trim()?rtSeconds(Number(rt.value)):null;
     const w={...meta(row),date:$('date').value,time:raw,netTime:reaction!=null&&reaction>=0?raw-reaction:null,speedLoadMode:loadMode()};
     const out=fields.querySelector('output');
     out.textContent=rate(w,true);
     out.title=pbName(kind(w))+' · '+seconds(bestAt(kind(w),w.date));
   }
 }
 function syncForm(){
   const active=full();
   $('workoutForm').classList.toggle('full44',active);
   $('meetBar').hidden=!active;
   for(const row of rows()){
     const controls=row.querySelector('.race-round');
     if(!controls)continue;
     controls.hidden=!active||!$('meetChoice').value;
     controls.children[2].hidden=!knockout(controls.children[0].value);
     for(const [i,el] of [...controls.children].entries())el.setAttribute('aria-label',[t('라운드','Round'),t('레인','Lane'),t('승패','Outcome')][i]);
     const inputs=row.querySelectorAll('.race-grid input');
     inputs[0].placeholder=active?'5.450':'5.450 / F / N / S';
     inputs[2].placeholder=active?'—':t('자동 계산','Auto-calculated');
   }
   $('basisNote').textContent=t('수행률 기준 · ','PB basis · ')+(basis()==='net'?'NET TIME':'TIME');
   preview();
 }
 function loadAttempt(w){
   $('meetChoice').value=w?.meetId||'';
   $('raceround').value=w?.round||'p1';
   $('racelane').value=w?.lane||'A';
   $('raceoutcome').value=w?.outcome||'';
   syncForm();
 }
 function assign(batch){
   const id=$('meetChoice').value;
   if(!id)return true;
   const m=findMeet(id),date=$('date').value;
   if(!m||date<m.start||date>m.end||loadMode()){
     alert(t('대회 기간 내 날짜와 일반 스피드 모드를 선택해 줘.','Use a date within the event and normal speed mode.'));
     return false;
   }
   const inputs=rows();
   batch.forEach((w,i)=>Object.assign(w,meta(inputs[i])));
   return true;
 }
 function showPB(){
   const box=$('pbList');
   box.replaceChildren();
   for(const k of ['training','official']){
     const d=document.createElement('details'),h=document.createElement('summary');
     h.textContent=pbName(k)+' · '+seconds(bestAt(k,today()));
     d.append(h);
     const data=history.filter(x=>x.kind===k&&x.metric===basis()&&x.source);
     const manual=(profile.speedMarks||[]).filter(x=>x.kind===k&&x.metric===basis());
     for(const x of [...data,...manual].sort((a,b)=>b.date.localeCompare(a.date))){
       const line=document.createElement('div');
       line.className='mark-row';
       line.textContent=x.date+' · '+seconds(x.value)+(x.reaction!=null?' ('+Math.round(x.reaction*100)+')':'')+(x.netTime!=null?' · NET '+seconds(x.netTime):'');
       if(!x.source){
         const del=document.createElement('button');
         del.type='button';del.className='secondary-button';del.textContent=t('삭제','Delete');
         del.onclick=()=>{if(confirm(t('직접 등록한 PB를 삭제할까?','Remove this manual PB?')))saveProfileFields({speedMarks:profile.speedMarks.filter(y=>y!==x&&!(x.reaction!=null&&y.date===x.date&&y.kind===x.kind&&y.reaction===x.reaction))});};
         line.append(del);
       }
       d.append(line);
     }
     box.append(d);
   }
   $('speedBasis').value=basis();
   $('markDate').value ||= today();
   $('pbStats').textContent=['training','official'].map(k=>pbName(k)+' '+seconds(bestAt(k,today()))).join('  ·  ');
 }
 $('speedBasis').onchange=()=>{if(!saveProfileFields({speedBasis:$('speedBasis').value}))$('speedBasis').value=basis();};
 $('markSave').onclick=()=>{
   const value=Number($('markValue').value),date=$('markDate').value,k=$('markKind').value;
   if(!(value>0&&value<6)||!date||date>today())return alert(t('날짜와 6초 미만 기록을 확인해 줘.','Check the date and a time below 6 seconds.'));
   const raw=$('markReaction').value, rt=raw===''?null:Number(raw)/100; if(rt!==null&&(!Number.isInteger(Number(raw))||rt<0||rt>=1||rt>=value))return alert('Check reaction time'); const marks=(profile.speedMarks||[]).filter(x=>x.date!==date||x.kind!==k); const net=rt===null?null:Number((value-rt).toFixed(3)); marks.push({kind:k,metric:'time',value,date,reaction:rt,netTime:net}); if(net!==null)marks.push({kind:k,metric:'net',value:net,date,reaction:rt,time:value}); if(saveProfileFields({speedMarks:marks})){ $('markValue').value='';$('markReaction').value='';$('markNet').value=''; }
 };
 function refresh(){
   rebuild();
   for(const x of document.querySelectorAll('[data-en44]'))x.textContent=t(x.dataset.ko44,x.dataset.en44);
   const options={'':t('일반 훈련','Training')};
   for(const m of [...meets()].sort((a,b)=>b.start.localeCompare(a.start)))options[m.id]=m.start+' · '+m.name;
   select($('meetChoice'),options,$('meetChoice').value);
   $('raceTypes').replaceChildren(...[...new Set(meets().map(m=>m.type).filter(Boolean))].map(v=>new Option(v,v)));
   for(const row of rows()){
     const stage=row.querySelector('[data-race=round]');
     if(stage)select(stage,stages(),stage.value);
   }
   showPB();calendar();stats();syncForm();
 }
 makeFields($('timeFields'),true);
 $('workoutForm').addEventListener('input',preview);
 $('workoutForm').addEventListener('change',syncForm);
 $('addSpeedAttempt').addEventListener('click',syncForm);
 new MutationObserver(()=>{refresh();renderRecent();renderCalendar();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 return {refresh,assign,loadAttempt,makeFields,syncForm,calendar,stats,caption,rate,findMeet,rebuild};
})();
window.race44=raceLog;
raceLog.refresh();
renderAll();

