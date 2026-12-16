// 날짜 상세, 이동 및 관련 훈련 표시 확장 (기존 실행 순서 유지)

var renderSpeedSummary;
// V35.4: 홈 캘린더에서 날짜별 요약으로 이동한다. 별도 하단 탭은 만들지 않는다.
(function(){
const dailyCard=$('dailyWorkouts').closest('.card');const dayPage=document.createElement('section');dayPage.id='dayOverview';dayPage.className='page';$('home').after(dayPage);dayPage.append(dailyCard);const heading=document.createElement('div');heading.className='day-heading';const back=document.createElement('button');back.type='button';back.className='secondary-button';back.textContent='‹';back.setAttribute('aria-label','Back');heading.append(back,$('selectedDateTitle'));dailyCard.prepend(heading);let homeY=0;
// 날짜 상세에서 달력으로 돌아가지 않고 하루씩 이동 (월·연도 경계 포함)
function goDay(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return;const [y,m,d]=value.split('-').map(Number);const next=new Date(y,m-1,d,12);if(dateString(next)!==value)return;selectedDate=value;currentMonth=new Date(y,m-1,1);renderCalendar();window.scrollTo(0,0);}
function moveDay(offset){const [y,m,d]=selectedDate.split('-').map(Number);goDay(dateString(new Date(y,m-1,d+offset,12)));}
// 중앙 날짜를 누르면 날짜 선택창을 열고 선택한 날짜로 바로 이동한다.
const dateTitle=$('selectedDateTitle');dateTitle.setAttribute('role','button');dateTitle.tabIndex=0;dateTitle.style.cursor='pointer';
const picker=document.createElement('dialog');picker.id='dayDatePicker';picker.innerHTML='<form method="dialog"><label for="dayJumpDate"></label><input id="dayJumpDate" type="date" required><div style="display:flex;gap:8px;margin-top:12px"><button type="button" class="secondary-button" data-cancel></button><button type="submit" class="primary"></button></div></form>';document.body.append(picker);
function openDayPicker(){const ko=document.documentElement.lang==='ko';picker.querySelector('label').textContent=ko?'날짜 선택':'Select date';picker.querySelector('[data-cancel]').textContent=ko?'취소':'Cancel';picker.querySelector('[type=submit]').textContent=ko?'이동':'Go';picker.querySelector('input').value=selectedDate;picker.showModal();}
dateTitle.addEventListener('click',openDayPicker);dateTitle.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openDayPicker();}});picker.querySelector('[data-cancel]').onclick=()=>picker.close();picker.querySelector('form').addEventListener('submit',e=>{e.preventDefault();goDay(picker.querySelector('input').value);picker.close();});
// 수직 스크롤과 입력 조작은 유지하고 명확한 수평 스와이프만 날짜 이동으로 처리한다.
let swipeStart=null;dayPage.style.touchAction='pan-y pinch-zoom';dayPage.addEventListener('touchstart',e=>{swipeStart=null;if(e.touches.length!==1||e.target.closest('button,input,select,textarea,a,[role=button]'))return;const t=e.touches[0];swipeStart={x:t.clientX,y:t.clientY,id:t.identifier};},{passive:true});dayPage.addEventListener('touchcancel',()=>{swipeStart=null;},{passive:true});dayPage.addEventListener('touchend',e=>{const start=swipeStart;swipeStart=null;if(!start||e.touches.length)return;const t=[...e.changedTouches].find(t=>t.identifier===start.id);if(!t)return;const dx=t.clientX-start.x,dy=t.clientY-start.y;if(Math.abs(dx)>=65&&Math.abs(dx)>Math.abs(dy)*1.7)moveDay(dx<0?1:-1);},{passive:true});
const nextDay=document.createElement('button');nextDay.type='button';nextDay.className='secondary-button';nextDay.textContent='›';heading.append(nextDay);back.onclick=()=>moveDay(-1);nextDay.onclick=()=>moveDay(1);
function dayNavLabels(){const ko=document.documentElement.lang==='ko';back.setAttribute('aria-label',ko?'전날':'Previous day');nextDay.setAttribute('aria-label',ko?'다음날':'Next day');back.title=back.getAttribute('aria-label');nextDay.title=nextDay.getAttribute('aria-label');}dayNavLabels();new MutationObserver(dayNavLabels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
const originalSelect=selectDate;selectDate=function(d){homeY=window.scrollY;selectedDate=d;openPage('dayOverview');};
// 풀루트 시도 추가 및 기존 번호 이어가기
function continueFull(w){openPage('entryPage');resetForm(w.date,'Speed','full',w.speedSub||'',String(w.sessionNumber||'1'),w.sessionPeriod||'Morning');$('exercise').value=w.exercise;continuedSpeedId=String(w.id);window.race44.loadAttempt(w);refreshFullLabels();}
function refreshFullLabels(){if($('category').value!=='Speed'||$('speedType').value!=='full')return;const w={meetId:$('meetChoice').value,speedLoadMode:loadMode(),date:$('date').value,sessionNumber:$('sessionNumber').value,sessionPeriod:$('sessionPeriod').value,speedSub:$('speedSub').value,exercise:$('exercise').value};const old=workouts.find(x=>String(x.id)===String(editingId));const start=old?fullNumber(old):Math.max(0,...fullMembers(w).map(fullNumber))+1;$('firstAttemptNumber').textContent='ATTEMPT '+start;$('mainTimeLabel').textContent=start+' · Time (s)';[...$('queuedSpeed').children].forEach((r,i)=>{const n=old?Math.max(0,...fullMembers(w).map(fullNumber))+i+1:start+i+1;r.querySelector('.attempt-number').textContent='ATTEMPT '+n;r.querySelector('.attempt-time-label').textContent=n+' · Time (s)';});}
const reset52=resetForm;resetForm=function(...a){continuedSpeedId=null;reset52(...a);updatePartLabels();refreshFullLabels();};const edit52=editWorkout;editWorkout=function(...a){edit52(...a);refreshFullLabels();};const renumber52=renumberSpeedAttempts;renumberSpeedAttempts=function(){renumber52();refreshFullLabels();};$('workoutForm').addEventListener('change',refreshFullLabels);$('exercise').addEventListener('input',refreshFullLabels);
// 검색 및 최근 훈련에서도 같은 풀루트 기록을 한 카드로 묶는다. 개별 수정·삭제는 유지한다.
const render52=renderWorkouts;renderWorkouts=function(list,el){if(!list.some(isFull)){render52(list,el);return;}el.replaceChildren();const groups=new Map();for(const w of sorted(list)){const k=isFull(w)?'full:'+fullKey(w):isPartRecord(w)?'part:'+partTrainingKey(w):'id:'+w.id;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(w);}for(const rows of groups.values()){const w=rows[0],body=document.createElement('div');if(el.id==='searchResults'||el.dataset.searchChild==='1')body.dataset.searchChild='1';if(!isFull(w)){el.append(body);render52(rows,body);continue;}const d=document.createElement('details');d.className='full-training-group';d.open=el.closest('#dayOverview')!==null||bulkMode;const h=document.createElement('summary');h.textContent=w.exercise+' · '+rows.length+' ATTEMPTS';d.append(h,body);el.append(d);const ordered=[...rows].sort((a,b)=>fullNumber(a)-fullNumber(b));for(const x of ordered){const item=document.createElement('details');item.className='compact-set';const label=document.createElement('summary');const result=x.failed?'F':['N','S'].includes(x.attemptCode)?x.attemptCode:excludedTime(x)?'NULL':x.time==null?'N':fmt(x.time);label.innerHTML='<span class="compact-label">ATTEMPT '+fullNumber(x)+historicalBadge(x)+'</span><span class="compact-result result-'+(result==='F'?'f':result==='S'?'s':'n')+'">'+esc(result)+'</span>';const row=document.createElement('div');row.dataset.searchChild=body.dataset.searchChild||'';if(window.race44){
 const info=document.createElement('span');
 info.className='attempt-info';
 if(x.time>0&&x.time<6&&x.reaction!=null)label.querySelector('.compact-result').textContent=result+'('+Math.round(x.reaction*100)+')';
 info.textContent=[x.netTime>0&&x.time<6?'NET '+fmt(x.netTime):'',race44.caption(x),race44.rate(x)].filter(v=>v&&v!=='—').join(' · ');
 if(info.textContent)label.append(info);
}
item.append(label,row);body.append(item);render52([x],row);}const b=document.createElement('button');b.type='button';b.className='speed-add-button';b.textContent='＋ Add attempt';b.onclick=()=>continueFull(w);d.append(b);if(el.closest('#dayOverview')||el.dataset.speedBlock==='1'){el.append(body,b);d.remove();}}};
// 홈과 날짜 상세가 동일한 번호, 제목, 세트 표시를 사용한다.
renderSpeedSummary=function(list,el,opened=new Set(),prefix=''){
    for(const [i,{rows,key}] of speedBlocks(list).entries()){
        const w=rows[0], d=document.createElement('details'), head=document.createElement('summary');
        const body=document.createElement('div');
        d.className='fitness-card speed-summary-card';
        d.dataset.dayKey=prefix+'|'+key+'|'+w.id;
        d.open=opened.has(d.dataset.dayKey);
        body.dataset.speedBlock='1';
        const label={full:'FULL',partial:'PART',tempo:'TEMPO RUN'}[typeOf(w)]||'UNCLASSIFIED';
        const sets=isPartRecord(w)?new Set(rows.map(partSetKey)).size:0;
        const reps=sets&&rows.length%sets===0&&[...new Set(rows.map(partSetKey))].every(k=>rows.filter(x=>partSetKey(x)===k).length===rows.length/sets)?rows.length/sets:0;
        const count=sets?(reps?reps+' REPS × '+sets+' SETS':sets+' SETS · '+rows.length+' REPS'):isFull(w)?rows.length+' ATTEMPTS':rows.length+' records';
        const section=label==='PART'?(w.speedSub||w.exercise):'';
        head.innerHTML='<span class="fitness-icon">'+fitnessIcon(w.category)+'</span><span class="recent-info"><strong>'+esc(label)+(rows.some(isHistorical)?historicalBadge(rows.find(isHistorical)):'')+'</strong><span class="recent-meta">'+(section?'<span class="workout-title">'+esc(section)+'</span> · ':'')+esc(count)+'</span></span>';
        if(el.classList.contains('recent-session')){
            head.innerHTML='<span class="fitness-icon">'+fitnessIcon(w.category)+'</span><span class="recent-info"><span class="recent-line"><strong>'+esc(label)+'</strong>'+(section?'<span class="recent-route workout-title">'+esc(section)+'</span>':'')+'<span class="recent-count">'+esc(count)+'</span></span></span>';
        }
        if(w.meetId&&window.race44)head.querySelector('strong').textContent=race44.findMeet(w.meetId)?.name||label;
        d.append(head,body);el.append(d);
        renderWorkouts(rows,body);
        if(el.classList.contains('recent-session'))window.addRecentDelete(body,rows);
    }
};
const calendar52=renderCalendar;
renderCalendar=function(){
    const el=$('dailyWorkouts');
    const opened=new Set([...el.querySelectorAll('details[data-day-key][open]')].map(d=>d.dataset.dayKey));
    calendar52();
    window.race44?.calendar();
    if(typeof monthSummary==='function')monthSummary();
    const rows=workouts.filter(w=>w.date===selectedDate), r=sleepRecords[selectedDate];
    el.innerHTML='<div class="metrics">'+metric('Sleep score',r?sleepBadge(r,'score'):'--')+metric('Sleep duration',r?sleepBadge(r,'sleep'):'--')+metric('Training types',new Set(rows.map(w=>w.category)).size)+'</div>';
    for(const session of ['1','2','3','unassigned']){
        const items=rows.filter(w=>String(w.sessionNumber||'unassigned')===session);
        if(!items.length)continue;
        const heading=document.createElement('h3');
        heading.className='day-session';
        heading.textContent=session==='unassigned'?'Unassigned session':'Session '+session+' · '+[...new Set(items.map(w=>w.sessionPeriod).filter(Boolean))].join(' / ');
        el.append(heading);
        renderSpeedSummary(items.filter(w=>w.category==='Speed'),el,opened,selectedDate+'|'+session);
        for(const category of new Set(items.filter(w=>w.category!=='Speed').map(w=>w.category))){
            const group=items.filter(w=>w.category===category);
            const d=document.createElement('details'), head=document.createElement('summary'), body=document.createElement('div');
            d.className='fitness-card';
            d.dataset.dayKey=selectedDate+'|'+session+'|'+category;
            d.open=opened.has(d.dataset.dayKey);
            head.innerHTML='<span class="fitness-icon">'+fitnessIcon(category)+'</span><span class="recent-info"><strong>'+esc(category)+'</strong><span class="recent-meta">'+(category==='Weights'?weightTotals(group):group.length+' records')+'</span></span>';
            d.append(head,body);el.append(d);
            if(category!=='Weights'){renderWorkouts(group,body);continue;}
            renderWeightSummary(group,body);
        }
    }
    if(!rows.length)el.insertAdjacentHTML('beforeend','<p>No workouts recorded.</p>');
};
renderAll();
})();
