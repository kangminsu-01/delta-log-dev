// 캘린더 기본 렌더링 및 날짜 이동 (기존 동작 유지)
/* ========================================
   25. Calendar
======================================== */
// 캘린더 월 이동
function changeMonth(n) {
    currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + n, 1);
    renderCalendar();
}
function selectDate(d) {
    selectedDate = d;
    renderCalendar();
}
function addSelectedDate() {
    if (editingId && !confirm('Discard current edits?'))
        return;
    resetForm(selectedDate);
    openPage('entryPage');
}
function goToday(){selectedDate=today();currentMonth=new Date();renderCalendar();}

// 캘린더 날짜별 기록 표시
function renderCalendar() {
 let y=currentMonth.getFullYear(),m=currentMonth.getMonth();
 $('monthTitle').textContent=new Date(y,m,1).toLocaleDateString('en-US',{month:'long',year:'numeric'});
 let h=[...'SMTWTFS'].map(d=>`<div class="weekday">${d}</div>`).join('')+'<div></div>'.repeat(new Date(y,m,1).getDay());
 for(let i=1;i<=new Date(y,m+1,0).getDate();i++){
 let d=dateString(new Date(y,m,i)),r=sleepRecords[d],v='';
 if(calendarMode==='training') v=[...new Set(workouts.filter(w=>w.date===d).map(w=>w.category))].map(c=>`<span class="dot" style="background:${colors[c]||'#aaa'}"></span>`).join('');
 else if(r) v=sleepBadge(r,calendarMode);
 h+=`<button class="day ${d===today()?'today':''} ${d===selectedDate?'selected':''}" onclick="selectDate('${d}')">${i}<br><small>${v}</small></button>`;
 }
 $('calendarGrid').innerHTML=h; $('sleepLegend').innerHTML=calendarMode==='training'?'':(calendarMode==='score'?['90–100','80–89','70–79','0–69']:['8h or more','7–<8h','6–<7h','<6h']).map((t,i)=>`<span class="sleep-tone tone-${i}">${t}</span>`).join(''); $('selectedDateTitle').textContent=selectedDate;
 const el=$('dailyWorkouts'),r=sleepRecords[selectedDate],list=workouts.filter(w=>w.date===selectedDate);
 el.innerHTML=`<p>Sleep score: ${r?sleepBadge(r,'score'):'--'} · Sleep duration: ${r?sleepBadge(r,'sleep'):'--'}</p>`;
 if(calendarMode!=='training')return;
 for(const session of ['1','2','3','unassigned']){
 const sessionItems=list.filter(w=>String(w.sessionNumber||'unassigned')===session); if(!sessionItems.length)continue;
 const section=document.createElement('details'), title=document.createElement('summary'), sessionBody=document.createElement('div'); section.open=true; title.textContent=session==='unassigned'?'Unassigned session':`Session ${session} · ${[...new Set(sessionItems.map(w=>w.sessionPeriod).filter(Boolean))].join(' / ')}`; section.append(title,sessionBody);el.append(section);
 const listForSession=sessionItems;
 for(const [name,items] of [['FULL RUN',listForSession.filter(w=>w.category==='Speed'&&typeOf(w)==='full')],['PART',listForSession.filter(w=>w.category==='Speed'&&typeOf(w)==='partial')],['TEMPO RUN',listForSession.filter(w=>w.category==='Speed'&&typeOf(w)==='tempo')],['Unclassified',listForSession.filter(w=>w.category==='Speed'&&typeOf(w)==='unknown')],['Weights',listForSession.filter(w=>w.category==='Weights')],['Running',listForSession.filter(w=>w.category==='Running')],['Other',listForSession.filter(w=>!['Speed','Weights','Running'].includes(w.category))]]){
 if(!items.length)continue; const d=document.createElement('details'),head=document.createElement('summary'),body=document.createElement('div');head.textContent=`${name} · ${items.length} records`;d.append(head,body);sessionBody.append(d);if(name==='Weights'){for(const [role,label] of [['main','Main'],['accessory','Accessory'],['unknown','Unclassified']]){const subset=items.filter(w=>(['main','accessory'].includes(w.weightRole)?w.weightRole:'unknown')===role);if(!subset.length)continue;const heading=document.createElement('h3');heading.textContent=label;heading.className='weight-role-heading';body.append(heading);const groups=new Map();for(const w of subset){const key=w.exercise.trim().replace(/\s+/g,' ').toUpperCase();if(!groups.has(key))groups.set(key,[]);groups.get(key).push(w);}for(const [key,records] of groups){const sub=document.createElement('details'),title=document.createElement('summary'),content=document.createElement('div');title.textContent=`${key} · ${records.reduce((n,w)=>n+Number(w.sets||0),0)} sets`;sub.append(title,content);body.append(sub);renderWorkouts(records,content);}}}else renderWorkouts(items,body);
 }
 }
 if(!list.length)el.insertAdjacentHTML('beforeend','<p>No workouts recorded.</p>');
}

