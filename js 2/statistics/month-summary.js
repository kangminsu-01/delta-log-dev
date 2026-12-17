
(()=>{
 const b=$('addNextWeight');
 function label(){
    b.textContent=dlText('＋ 종목 추가','＋ Add exercise');
    $('dlMonthlyTitle').textContent=dlText('이달의 요약','Monthly summary');
 }
 label();
 new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();// 월별 요약은 최근 훈련과 같은 상세 카드와 필터를 사용한다.
function sportOptions(select){
    const old=select.value;
    select.replaceChildren(new Option(dlText('전체 종목','All sports'),''));
    const names=['스피드','웨이트','러닝','볼더링','기타','플라이오메트릭'];
    categories.forEach((c,i)=>select.add(new Option(dlText(names[i],c),c)));
    select.value=old;
}
// 캘린더에서 보고 있는 연월만 집계한다. 펼친 상태로 달을 넘기면 내용도 갱신한다.
function monthSummary(){
    const panel=$('dlMonthly'),body=$('dlMonths');
    const key=dateString(new Date(currentMonth.getFullYear(),currentMonth.getMonth(),1)).slice(0,7);
    $('dlMonthDate').textContent=key;
    body.replaceChildren();
    if(!panel.open)return;
    const sport=$('monthSport').value;
    const rows=sorted(workouts.filter(w=>w.date?.slice(0,7)===key&&(!sport||sport===w.category)));
    const days=new Set(rows.map(w=>w.date)).size;
    if(!days){
        body.textContent=dlText('기록 없음','No workouts');
        return;
    }
    const total=document.createElement('p');
    total.textContent=dlText('훈련 일수 '+days+'일','Training days · '+days);
    body.append(total);
    for(const c of categories){
        const subset=rows.filter(w=>w.category===c);
        if(!subset.length)continue;
        const count=new Set(subset.map(w=>w.date+'|'+(w.sessionNumber||1))).size;
        const line=document.createElement('p');
        line.innerHTML='<span class="dot" style="background:'+colors[c]+'"></span> '+esc(c)+' · '+count+dlText('회',count===1?' session':' sessions');
        if(c==='Weights')line.append(' · '+subset.reduce((n,w)=>n+weightVolume(w),0).toLocaleString()+' kg');
        body.append(line);
    }
    const log=document.createElement('div');
    body.append(log);
    renderDayCards(log,rows,Infinity);
}
$('dlMonthly').ontoggle=monthSummary;
function filterStats(){
    const sport=$('summarySport').value;
    for(const id of ['speedFilter','failureStats','errorSummary','loadStatMode','strengthExercise','volumeChart']){
        const card=$(id)?.closest('.card');
        if(card)card.hidden=!!sport&&sport!==(['strengthExercise','volumeChart'].includes(id)?'Weights':'Speed');
    }
    $('speedCharts').hidden=!!sport&&sport!=='Speed';
    const rows=filtered();
    const days=new Set(rows.map(w=>w.date)).size;
    const sessions=new Set(rows.map(w=>w.date+'|'+(w.sessionNumber||1))).size;
    $('dlStats').textContent=dlText(days+'일 · '+sessions+'세션',days+(days===1?' DAY · ':' DAYS · ')+sessions+(sessions===1?' SESSION':' SESSIONS'));
}
for(const id of ['monthSport','summarySport']){
    sportOptions($(id));
    $(id).onchange=()=>{monthSummary();renderStatistics();};
}
new MutationObserver(()=>{
    for(const id of ['monthSport','summarySport'])sportOptions($(id));
    monthSummary();
    renderStatistics();
}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
for(const k of ['weight','reps'])eaFlag($(k),k,true);
$('exercise').addEventListener('change',()=>{
    if($('category').value==='Weights')rememberEA($('exercise'),$('weight').closest('.row'));
});
$('supersetExercise').addEventListener('change',()=>rememberEA($('supersetExercise'),$('supersetRows')));
$('addNextWeight').onclick=()=>addExerciseCard();
monthSummary();
renderStatistics();

