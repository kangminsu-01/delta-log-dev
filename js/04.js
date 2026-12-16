
// 계정 상태 및 동기화 상태 변수
let activeUser=null, approved=false, applying=false, dirty=false, stamp=null, syncBusy=false, conflict=false, generation=0;
// 저장 키: 변경하면 기존 데이터 접근에 영향을 줄 수 있음
const keys=['trainingWorkouts','trainingProfile','athlogSleep'];
const scoped=k=>'kangplayer:v19:'+activeUser.id+':'+k;
const accountStore={getItem(k){return activeUser&&approved?deltaDevLocal.getItem(scoped(k)):null},setItem(k,v){if(!activeUser||!approved)throw Error('Sign in required');deltaDevLocal.setItem(scoped(k),v);if(!applying){dirty=true;deltaDevLocal.setItem(scoped('dirty'),'1');generation++;scheduleSync();}}};


// 공통 DOM 접근 함수와 종목별 색상
const $ = id => document.getElementById(id), categories = [
    'Speed', 'Weights', 'Running', 'Bouldering', 'Other', 'Plyometrics'
], colors = Object.fromEntries(categories.map((c, i) => [
    c, [
        '#ef4444', '#22c55e', '#fb923c', '#f472b6', '#9ca3af', '#facc15'
    ][i]
]));
// HTML 출력용 문자 이스케이프
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));
// 날짜 및 저장 데이터 읽기
const dateString = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, today = () => dateString(new Date());
const load = (k, f) => {
    try {
        return JSON.parse(accountStore.getItem(k)) ?? f;
    }
    catch {
        return f;
    }
};
// 숫자 표시 및 입력값 변환
const fmt = (v, d = 3) => Number.isFinite(v) ? v.toFixed(d) : '--', avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
const num = id => $(id).value.trim() === '' ? null : Number($(id).value);
const typeOf = w => [
    'full', 'partial', 'tempo'
].includes(w.speedType) ? w.speedType : /^FULL[ -]?RUN$/i.test(w.exercise.trim()) ? 'full' : 'unknown';

// 파트 및 템포 세부 유형 목록: 항목 변경은 여기서
const speedGroups = {
    partial: [
        'START-5,6', 'START-DYNO', '5,6-DYNO', '5,6-16', '5,6-TOP', '6,7-TOP', '7,8-TOP', '10-13', '10-16', '10-TOP', '11-16', '11-TOP', '16-TOP'
    ],
    tempo: [
        '60%', '65%', '70%', '75%', '80%'
    ]
};
const subOf = w => w.speedSub || w.exercise;
// 스피드 세부 유형 선택창 갱신
function updateSpeedSub(preferred) {
    const speed = $('category').value === 'Speed';
    const type = $('speedType').value;
    const choices = speedGroups[type] || [];
    const old = preferred ?? $('speedSub').value;
    $('speedSubWrap').hidden = !speed || !choices.length;
    $('exerciseWrap').hidden = speed;
    $('exercise').required = !speed;
    $('speedSub').innerHTML = opts(choices);
    if (choices.includes(old))
        $('speedSub').value = old;
    else if (preferred && choices.length) {
        $('speedSub').add(new Option(preferred + ' (Existing records)', preferred));
        $('speedSub').value = preferred;
    }
    if (speed)
        $('exercise').value = type === 'full' ? 'FULL RUN' : $('speedSub').value;
}
$('speedType').onchange = () => updateSpeedSub();
$('speedSub').onchange = () => {
    $('exercise').value = $('speedSub').value;
};

// EA는 한쪽 기준 입력. 두 항목이 모두 EA여도 좌우 합산은 한 번만 한다.
function weightVolume(w){
    return w.weight*w.reps*w.sets*(w.weightEA||w.repsEA?2:1);
}
function eaFlag(input,key,main=false){
    const label=document.createElement('span');
    label.className='ea-check';
    const box=document.createElement('input');
    box.type='checkbox';
    box.dataset.ea=key;
    if(main)box.id=key+'EA';
    box.setAttribute('aria-label',key+' EA');
    label.append(box,'EA');
    input.after(label);
    // 바깥 label의 기본 동작과 충돌하지 않게 한다.
    label.onclick=e=>{
        if(e.target===box)return;
        e.preventDefault();
        box.click();
    };
}
function setEA(root,w){
    for(const box of root.querySelectorAll('[data-ea]'))box.checked=!!w?.[box.dataset.ea+'EA'];
}
function rememberEA(input,root){
    const key=rmKey(input.value);
    const last=workouts.filter(w=>w.category==='Weights'&&rmKey(w.exercise)===key)
        .sort((a,b)=>(b.eaSaved||0)-(a.eaSaved||0)||b.date.localeCompare(a.date))[0];
    setEA(root,last);
}
function copyWeightRow(row,prev){
    for(const input of row.querySelectorAll('[data-field]')){
        const k=input.dataset.field;
        if(['weight','reps','sets'].includes(k))input.value=prev?.querySelector('[data-field='+k+']')?.value??$(k).value;
    }
    for(const box of row.querySelectorAll('[data-ea]')){
        const k=box.dataset.ea;
        box.checked=prev?.querySelector('[data-ea='+k+']')?.checked??$(k+'EA').checked;
    }
}
function dlText(ko,en){return document.documentElement.lang==='ko'?ko:en;}
// 추가 종목은 저장 전까지 독립적인 편집 카드로 관리한다.
function addExerciseCard(saved){
    const card=document.createElement('section');
    card.className='dl-exercise';
    card.innerHTML='<div class="dl-line"><strong></strong><button type="button" class="secondary-button">×</button></div><label>Exercise type<select></select></label><label>Exercise name<input class="dl-name" autocomplete="off"></label><div class="dl-rows"></div><button type="button" class="speed-add-button">＋ Add SET</button>';
    $('dlExercises').append(card);
    const name=card.querySelector('.dl-name'),role=card.querySelector('select'),rows=card.querySelector('.dl-rows');
    role.innerHTML=$('weightRole').innerHTML;
    role.value=saved?.role||'';
    name.value=saved?.name||'';
    installExerciseSuggestions(name,true);
    function numberCards(){
        [...$('dlExercises').children].forEach((el,i)=>el.querySelector('strong').textContent=dlText('종목 ','EXERCISE ')+(i+2));
    }
    numberCards();
    card.querySelector('button').onclick=()=>{card.remove();numberCards();};
    function addRow(data){
        const row=makeWeightRow();
        if(data)row.querySelectorAll('input').forEach((input,i)=>{
            if(input.type==='checkbox')input.checked=!!data[i]?.c;
            else input.value=data[i]?.v??'';
        });
        else if(rows.lastElementChild)copyWeightRow(row,rows.lastElementChild);
        rows.append(row);
        const remove=row.querySelector('button');
        remove.hidden=rows.children.length===1;
        remove.onclick=()=>row.remove();
    }
    for(const data of saved?.rows||[null])addRow(data);
    card.lastElementChild.onclick=()=>addRow();
    name.oninput=()=>{name.value=name.value.toUpperCase();};
    name.onchange=()=>rememberEA(name,rows.firstElementChild);
    card.addEventListener('input',()=>{
        for(const row of rows.children){
            const base=rmAt(name.value,$('date').value),weight=row.querySelector('[data-field=weight]').value;
            row.querySelector('[data-field=percent]').placeholder=base&&weight?(100*Number(weight)/base).toFixed(1)+'% (AUTO)':'EX. 80';
        }
    });
    if(!saved)name.focus();
}
function readCards(base){
    const result=[];
    for(const el of $('dlExercises').children){
        const exercise=el.querySelector('.dl-name').value.trim().replace(/\s+/g,' ').toUpperCase();
        const weightRole=el.querySelector('select').value;
        const rows=Array.from(el.querySelector('.dl-rows').children,readWeightRow);
        if(!exercise||!weightRole||!rows.every(validWeightRow)){
            el.scrollIntoView({block:'center'});
            alert(dlText('추가한 종목의 이름, 분류, 중량, 횟수, 세트를 확인해 줘.','Check exercise name, role, weight, reps and sets.'));
            return null;
        }
        for(const row of rows)result.push({...base,...row,id:newWeightId(),exercise,weightRole});
    }
    return result;
}
// 날짜와 세션별로 순번을 유지한다. 예전 기록은 기존 표시 순서를 사용한다.
function sequenceWeights(batch,base){
    const existing=workouts.filter(w=>w.category==='Weights'&&w.date===base.date&&String(w.sessionNumber||'1')===String(base.sessionNumber||'1'));
    let order=Math.max(existing.length,...existing.map(w=>w.exerciseOrder||0));
    let stamp=Date.now();
    const known=new Map();
    for(const w of batch){
        const prev=existing.find(x=>x.id===w.id)||existing.find(x=>x.exercise===w.exercise&&x.weightRole===w.weightRole&&!!x.supersetId===!!w.supersetId);
        const key=w.supersetId||JSON.stringify([w.exercise,w.weightRole]);
        if(!known.has(key))known.set(key,prev?(prev.exerciseOrder??existing.indexOf(prev)+1):++order);
        w.exerciseOrder=known.get(key);
        w.eaSaved=stamp++;
    }
}
function weightTotals(rows){
    const n=new Set(rows.map(w=>rmKey(w.exercise))).size;
    const sets=rows.reduce((sum,w)=>sum+Number(w.sets||1),0);
    return dlText(n+'종목 · '+sets+'세트',n+' EXERCISES · '+sets+' SETS');
}
// 한 세션의 운동 카드 순서를 메인/보조 보기와 수행순서 보기에 공유한다.
function weightOrderView(parent,groups,draw){
    const role=r=>r.some(w=>w.weightRole==='main')?'main':r.some(w=>w.weightRole==='accessory')?'accessory':'unknown';
    const bar=document.createElement('div'),list=document.createElement('div');
    bar.className='dl-view';
    parent.append(bar,list);
    let grouped=deltaDevLocal.getItem('deltaWeightView')!=='time';
    let ordered=Array.from(groups.values()).sort((a,b)=>(a[0].exerciseOrder??0)-(b[0].exerciseOrder??0));
    function paint(){
        bar.replaceChildren();
        list.replaceChildren();
        for(const [mode,title] of [[true,dlText('분류별','Grouped')],[false,dlText('수행순서별','Chronological')]]){
            const b=document.createElement('button');
            b.type='button';
            b.textContent=title;
            b.setAttribute('aria-pressed',String(mode===grouped));
            // 카드에서 바꾼 보기는 설정의 기본값과 독립적으로 적용한다.
            b.onclick=()=>{grouped=mode;paint();};
            bar.append(b);
        }
        for(const type of grouped?['main','accessory','unknown']:['all']){
            const selected=ordered.filter(r=>type==='all'||role(r)===type);
            if(!selected.length)continue;
            if(grouped){
                const h=document.createElement('h3');
                h.className='weight-role-heading';
                h.textContent={main:'Main',accessory:'Accessory',unknown:'Unclassified'}[type];
                list.append(h);
            }
            const section=document.createElement('div');
            list.append(section);
            selected.forEach((r,i)=>{
                draw(r,section);
                const card=section.lastElementChild,head=card.querySelector('summary');
                const handle=document.createElement('span');
                handle.className='dl-grip';
                handle.textContent=String(i+1).padStart(2,'0')+' ⠿';
                handle.title=dlText('길게 눌러 순서 변경','Hold to reorder');
                handle.tabIndex=0;
                head.prepend(handle);
                if(!grouped){
                    // 슈퍼세트는 조합 순서에 맞춰 각 운동의 분류도 표시한다.
                    const labels=items=>{
                        const roles=[...new Set(items.map(w=>w.weightRole))];
                        return roles.map(k=>k==='main'?dlText('메인','MAIN'):k==='accessory'?dlText('보조','ACC'):dlText('미분류','N/A')).join(' / ');
                    };
                    const addRole=(summary,items)=>{
                        const badge=document.createElement('span');
                        badge.className='dl-role';
                        badge.textContent=labels(items);
                        summary.lastElementChild.before(badge);
                    };
                    addRole(head,r);
                    if(r[0].supersetId){
                        const parts=card.querySelectorAll(':scope > details.weight-summary > summary');
                        const names=[...new Set(r.map(w=>w.exercise))];
                        parts.forEach((part,j)=>addRole(part,r.filter(w=>w.exercise===names[j])));
                    }
                }
                function move(to){
                    if(to===i||to<0||to>=selected.length)return;
                    const next=selected.slice();
                    next.splice(to,0,...next.splice(i,1));
                    const reordered=ordered.map(item=>selected.includes(item)?next.shift():item);
                    const ranks=new Map();
                    reordered.forEach((group,j)=>group.forEach(w=>ranks.set(w.id,j+1)));
                    if(persist(workouts.map(w=>ranks.has(w.id)?{...w,exerciseOrder:ranks.get(w.id)}:w))){
                        ordered=reordered;
                        paint();
                        for(const el of document.querySelectorAll('.dl-view')){
                            if(el!==bar)el.refreshOrder?.(ranks);
                        }
                    }
                }
                handle.onkeydown=e=>{
                    if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();move(i+(e.key==='ArrowUp'?-1:1));}
                };
                head.onpointerdown=e=>{
                    if(e.button!==0)return;
                    const start=e.clientY;
                    let active=false,to=i;
                    const blockScroll=event=>{if(active&&event.cancelable)event.preventDefault();};
                    head.addEventListener('touchmove',blockScroll,{passive:false});
                    const timer=setTimeout(()=>{
                        active=true;
                        head.setPointerCapture(e.pointerId);
                        card.classList.add('dl-moving');
                    },360);
                    head.onpointermove=ev=>{
                        if(!active){if(Math.abs(ev.clientY-start)>8)clearTimeout(timer);return;}
                        let best=Infinity;
                        [...section.children].forEach((c,j)=>{
                            const rect=c.firstElementChild.getBoundingClientRect();
                            const dist=Math.abs(ev.clientY-rect.top-rect.height/2);
                            if(dist<best){best=dist;to=j;}
                            c.classList.remove('dl-target');
                        });
                        section.children[to].classList.add('dl-target');
                    };
                    function finish(ev){
                        clearTimeout(timer);
                        head.removeEventListener('touchmove',blockScroll);
                        head.onpointermove=head.onpointerup=head.onpointercancel=head.onlostpointercapture=null;
                        card.classList.remove('dl-moving');
                        for(const c of section.children)c.classList.remove('dl-target');
                        if(active&&ev.type==='pointerup'){
                            head.addEventListener('click',event=>event.preventDefault(),{once:true});
                            setTimeout(()=>move(to),0);
                        }
                    }
                    head.onpointerup=head.onpointercancel=head.onlostpointercapture=finish;
                };
            });
        }
    }
    bar.refreshOrder=ranks=>{
        if(!ordered.some(g=>ranks.has(g[0].id)))return;
        ordered.sort((a,b)=>ranks.get(a[0].id)-ranks.get(b[0].id));
        paint();
    };
    paint();
}
let workouts = load('trainingWorkouts', []), profile = load('trainingProfile', {}), editingId = null, period = 0, selectedDate = today(), currentMonth = new Date();
// 기존 종목명 호환 처리
function normalizeCategory(w){return {...w,category:({'\uC2A4\uD53C\uB4DC':'Speed','\uC6E8\uC774\uD2B8':'Weights','\uD2B8\uB799':'Running','\uB2EC\uB9AC\uAE30':'Running','\uBCFC\uB354\uB9C1':'Bouldering','\uAE30\uD0C0':'Other'}[w.category]||w.category)};}
if (!Array.isArray(workouts)) workouts=[]; else workouts=workouts.map(normalizeCategory);

// 훈련 기록 저장
function persist(next) {
    try {
        accountStore.setItem('trainingWorkouts', JSON.stringify(next));
        // 신규 또는 수정된 웨이트 기록의 최고 중량을 1RM에 반영
        const previous = new Map(workouts.map(w=>[String(w.id),w]));
        const history=rmHistory(); let changed=false;
        // 훈련 날짜 기준으로 최고 중량 갱신 (과거 기록은 미래 기준에 영향 없음)
        for(const w of [...next].sort((a,b)=>String(a.date).localeCompare(String(b.date)))){const old=previous.get(String(w.id)),k=rmKey(w.exercise),v=Number(w.weight);if(w.category!=='Weights'||Number(w.reps)!==1||!k||!w.date||!Number.isFinite(v)||v<=0||(old&&old.weight===w.weight&&old.exercise===w.exercise&&old.date===w.date&&old.category===w.category))continue;const base=rmAt(k,w.date,history);if(v>(base||0)){rmPut(history,k,w.date,v,'auto');changed=true;}}
        workouts = next;
        if(changed){try{saveRMHistory(history);}catch(e){alert('Workout saved, but 1RM update failed.');}}
        return true;
    }
    catch {
        alert('Unable to save. Check browser storage.');
        return false;
    }
}
const opts = a => a.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
$('category').innerHTML = opts(categories);
$('searchCategory').innerHTML = '<option value="">All categories</option>' + opts(categories);

const pages=['home','statistics','entryPage','search','profile'];
const labels=['Home','Summary','Add workout','Search','Profile'];
const icons=['<path d="M3 10L12 3L21 10V21H15V14H9V21H3Z"/>','<path d="M4 20V4M4 20H21M8 16V12M13 16V7M18 16V3"/>','<path d="M12 5V19M5 12H19"/>','<circle cx="10" cy="10" r="6"/><path d="M15 15L21 21"/>','<circle cx="12" cy="8" r="4"/><path d="M4 21C4 12 20 12 20 21"/>'];
$('nav').innerHTML=pages.map((p,i)=>`<button type="button" class="nav-button ${i===0?'active':''}" data-page="${p}" aria-label="${labels[i]}" title="${labels[i]}" onclick="openPage('${p}')"><svg aria-hidden="true" viewBox="0 0 24 24">${icons[i]}</svg>${p==='profile'?'<img id="navAvatar" hidden alt="">':''}</button>`).join('');
// 페이지 전환
// 이전 화면의 검색 조건, 펼침 상태 및 스크롤 위치 보존
let entryOrigin=null;
function captureOrigin(){const page=document.querySelector('.page.active');if(!page||page.id==='entryPage')return;entryOrigin={id:page.id,y:window.scrollY,selectedDate,currentMonth:new Date(currentMonth),details:[...page.querySelectorAll('details')].map(d=>d.open)};}
function openPage(p) {
    if(p==='entryPage')captureOrigin();
    if(p==='profile' && $('renameExercise')) refreshRename();
    document.querySelectorAll('.page').forEach(e => e.classList.toggle('active', e.id === p));
    document.querySelectorAll('.nav-button').forEach(e => e.classList.toggle('active', e.dataset.page === p));
    renderAll();
    window.scrollTo(0, 0);
}

for (const id of [
    'exercise', 'failurePosition'
])
    $(id).addEventListener('input', e => e.target.value = e.target.value.toUpperCase().replace(/[^\x20-\x7E]/g, ''));
for (const id of [
    'reps', 'sets', 'reaction'
])
    $(id).addEventListener('input', e => {
        e.target.value = e.target.value.replace(/\D/g, '');
        calculateNetTime();
    });
for (const id of [
    'weight', 'rpe', 'profileHeight', 'profileWeight'
])
    $(id).addEventListener('input', e => {
        let [a, ...b] = e.target.value.replace(/,/g, '.').replace(/[^0-9.]/g, '').split('.');
        e.target.value = a + (b.length ? '.' + b.join('') : '');
        calculateNetTime();
    });

// 반응속도 변환: 18은 0.180초, 184는 0.184초
function rtSeconds(n){return n===null?null:n<100?n/100:n/1000;}
// 풀런 6초 이상 통계 제외 조건
function excludedTime(w){return w.category==='Speed'&&typeOf(w)==='full'&&w.time>=6;}
// FNS 상태 코드 판별 및 숫자 기록 변환
function speedCode(v){return /^[FNS]$/i.test(v.trim())?v.trim().replace(/\s+/g,' ').toUpperCase():null;}
function speedValue(v){return speedCode(v)||!v.trim()?null:Number(v);}
$('time').addEventListener('input',()=>{if($('category').value==='Speed')$('time').value=$('time').value.toUpperCase();calculateNetTime();});
// 순기록 자동 계산
function calculateNetTime(){
 const s=$('category').value==='Speed', code=s?speedCode($('time').value):null,t=speedValue($('time').value),r=num('reaction');
 $('failurePosition').disabled=code!=='F'; $('reaction').disabled=!!code;
 if(code)$('reaction').value='';
 $('netTime').value=s&&!code&&Number.isFinite(t)&&Number.isFinite(r)&&r>=0&&t>rtSeconds(r)?(t-rtSeconds(r)).toFixed(3):'';
}
let speedQueue=[];
// 종목 및 유형에 따른 입력 필드 표시
function updateFields() {
    const c = $('category').value, s = c === 'Speed';
    $('weightFields').hidden = c !== 'Weights'; $('speedBatch').hidden = !s; $('queuedSpeed').hidden = !s; $('speedCodeHelp').hidden=!s;
    $('weightRoleWrap').hidden = c !== 'Weights';
    $('timeFields').hidden = !s;
    $('firstAttemptNumber').hidden = !s; $('mainTimeLabel').textContent = s ? '1 · Time (s)' : 'Time (s)';
    for (const id of [
        'reactionField', 'netTimeField', 'failureFields', 'speedTypeFields'
    ])
        $(id).hidden = !s;
    $('timeRow').style.gridTemplateColumns = s ? 'repeat(3,minmax(0,1fr))' : '1fr';
    $('time').type='text'; $('time').inputMode='decimal';
    $('time').placeholder=s?'5.450 / F / N / S':'Time (s)';
    $('time').disabled=false; if(document.querySelector('#timeFields .speed-code-buttons'))document.querySelector('#timeFields .speed-code-buttons').style.display=s?'flex':'none';
    calculateNetTime();
}
$('category').onchange = () => {
    if(speedQueue.length && $('category').value!=='Speed'){if(!confirm('Discard queued speed attempts?')){$('category').value='Speed';return;}speedQueue=[];renderSpeedQueue();}
    $('exercise').value = '';
    updateFields();
    updateSpeedSub();
};


// 입력 폼 초기화
function resetForm(date = today(), category = 'Speed', type = 'full', sub = '', session = '1', daypart = 'Morning') {
    editingId = null;
    $('workoutForm').reset();
    clearWeightRows(); speedQueue=[]; renderSpeedQueue();
    $('date').value = date;
    $('sessionNumber').value = session; $('sessionPeriod').value = workouts.find(w=>w.date===date&&String(w.sessionNumber)===session)?.sessionPeriod || daypart;
    $('category').value = category;
    $('speedType').value = [
        'partial', 'tempo'
    ].includes(type) ? type : 'full';
    $('formTitle').textContent = 'New workout';
    $('saveButton').textContent = 'Save workout';
    $('cancelButton').hidden = true;
    updateFields();
    updateSpeedSub(sub);
    draftErrors=[];
    $('errorStatus').value='unknown';
    $('errorExpand').open=false;
    renderDraftErrors();
    syncSleep();
    window.race44?.loadAttempt(null);
}
$('cancelButton').onclick = () => resetForm();
// 훈련 저장 이벤트: 입력 검증 및 기록 생성
$('workoutForm').onsubmit = e => {
    e.preventDefault();
    
    const category = $('category').value, exercise = $('exercise').value.trim().replace(/\s+/g,' ').toUpperCase(), code = category==='Speed'?speedCode($('time').value):null, failed = code==='F', time = category==='Speed'?speedValue($('time').value):num('time'), reaction = code || num('reaction') === null ? null : rtSeconds(num('reaction')), weight = num('weight'), reps = num('reps'), sets = num('sets'), rpe = num('rpe');
    if(category==='Weights' && !['main','accessory'].includes($('weightRole').value)) return alert('Select Main or Accessory.');
    if(category==='Weights' && !$('supersetFields').hidden && !['main','accessory'].includes($('partnerRole').value)) return alert('Select the superset exercise type.');
    if (!exercise)
        return alert('Enter an exercise name.');
    if (category === 'Speed' && ![
        'full', 'partial', 'tempo'
    ].includes($('speedType').value))
        return alert('Select a speed training type.');
    if (rpe !== null && (!Number.isFinite(rpe) || rpe < 1 || rpe > 10))
        return alert('Enter an RPE between 1 and 10.');
    if (category === 'Weights' && (!Number.isFinite(weight) || weight < 0 || !Number.isInteger(reps) || reps < 1 || !Number.isInteger(sets) || sets < 1))
        return alert('Check weight, reps and sets.');
    if ((category === 'Running' || (category === 'Speed' && time !== null)) && !failed && (!Number.isFinite(time) || time <= 0))
        return alert('Enter a valid positive time (optional for Speed).');
    if (category === 'Speed' && reaction !== null && (!Number.isFinite(reaction) || reaction < 0 || (!failed && time !== null && reaction >= time)))
        return alert('Check the reaction time.');
    if(category==='Speed' && $('errorStatus').value==='recorded' && !draftErrors.length) return alert('Add an error or select Not analyzed.');
    const w = {
        speedLoadMode: category==='Speed'?loadMode():null, speedLoadKg: category==='Speed'&&loadMode()?Number($('fullLoadKg').value):null,
        sessionNumber: $('sessionNumber').value, sessionPeriod: $('sessionPeriod').value,
        weightRole: category==='Weights' ? $('weightRole').value : null,
        errors: category==='Speed' ? validErrors(draftErrors) : [],
        errorStatus: category==='Speed' ? $('errorStatus').value : 'unknown',
        id: editingId || globalThis.crypto?.randomUUID?.() || Date.now() + Math.random().toString(36), date: $('date').value, category, exercise, speedType: category === 'Speed' ? $('speedType').value : null, speedSub: category === 'Speed' ? $('speedSub').value : '', attemptCode: category==='Speed'?(code||(time===null?'N':null)):null, failed, failurePosition: failed ? (draftErrors.map(e=>e.hold).join(', ') || $('failurePosition').value.trim()) : '', weight: category === 'Weights' ? weight : 0, reps: category === 'Weights' ? reps : 0, sets: category === 'Weights' ? sets : 0, time: [
            'Speed', 'Running'
        ].includes(category) && !failed ? time : 0, reaction: category === 'Speed' ? reaction : null, netTime: category === 'Speed' && !failed && time !== null && reaction !== null ? Number((time - reaction).toFixed(3)) : null, rpe: rpe ?? null, memo: $('memo').value
    };
    if(category==='Speed'&&loadMode()&&(!$('fullLoadKg').value||Number($('fullLoadKg').value)<0))return alert('Enter load (kg).');
    let batch=[w];
    if(category==='Speed') {
      const extra=[];
      for(const row of $('queuedSpeed').children){
        const get=k=>row.querySelector('[data-field='+k+']');
        const t=get('time').value.trim(), r=get('reaction').value.trim(), code=speedCode(t), f=code==='F';
        const time=speedValue(t), rt=code||r===''?null:rtSeconds(Number(r));
        if((!f&&time!==null&&(!Number.isFinite(time)||time<=0))||(rt!==null&&(!Number.isFinite(rt)||rt<0||(!f&&time!==null&&rt>=time))))return alert('Check additional attempt times.');
        if(get('status').value==='recorded'&&!row.failureErrors.length)return alert('Add an error or select Not analyzed.');
        extra.push({...w,id:newWeightId(),attemptCode:code||(time===null?'N':null),time:f?0:time,reaction:rt,netTime:!f&&time!==null&&rt!==null?Number((time-rt).toFixed(3)):null,failed:f,failurePosition:f?row.failureErrors.map(e=>e.hold).join(', '):'',errors:validErrors(row.failureErrors),errorStatus:get('status').value,rpe:0,memo:get('memo').value});
      }
      batch=[w,...extra];
      if(isFull(w)&&!window.race44.assign(batch))return;
      if(typeOf(w)==='full'){const old=workouts.find(x=>String(x.id)===String(editingId));const offset=Math.max(0,...fullMembers(w).map(fullNumber));const same=old&&fullKey(old)===fullKey(w);batch.forEach((x,i)=>x.fullAttempt=i===0&&same?fullNumber(old):offset+i+(same?0:1));}
    }
    if(category==='Weights'){
      const rows=[{weight,reps,sets,weightEA:$('weightEA').checked,repsEA:$('repsEA').checked,maxPercent:readRest($('maxPercent')),restSeconds:readRest($('restSeconds'))},...Array.from($('extraWeightRows').children).map(readWeightRow)];
      const paired=!$('supersetFields').hidden;
      const partner=$('supersetExercise').value.trim().replace(/\s+/g,' ').toUpperCase();
      const partners=Array.from($('supersetRows').children).map((el,i)=>({...readWeightRow(el),sets:rows[i].sets,restSeconds:rows[i].restSeconds}));
      if(!rows.every(validWeightRow)|| (paired&&(!partner||partner===exercise.toUpperCase()||partners.length!==rows.length||!partners.every(validWeightRow))))return alert('Check additional weights, reps, sets and the superset exercise name.');
      batch=rows.flatMap((row,i)=>{const group=paired?newWeightId():null;const a={...w,...row,id:i===0?w.id:newWeightId(),...(paired?{supersetId:group,supersetPartner:partner,supersetOrder:1}:{})};return paired?[a,{...w,...partners[i],id:newWeightId(),exercise:partner,weightRole:$('partnerRole').value,supersetId:group,supersetPartner:exercise,supersetOrder:2}]:[a];});
      if(editingId&&!paired){const old=workouts.find(x=>x.id===editingId);if(old?.supersetId)Object.assign(batch[0],{supersetId:old.supersetId,supersetPartner:old.supersetPartner,supersetOrder:old.supersetOrder});}
    }
    if(category==='Weights'){
        const extra=readCards(w);
        if(!extra)return;
        batch.push(...extra);
        sequenceWeights(batch,w);
        if(!editingId)batch=batch.map(rmFill);
    }
    const retained=workouts.filter(x=>String(x.id)!==String(editingId)).map(x=>x.date===w.date&&String(x.sessionNumber)===w.sessionNumber?{...x,sessionPeriod:w.sessionPeriod}:x);
    if(category==='Weights'){
        const position=editingId?workouts.findIndex(x=>String(x.id)===String(editingId)):retained.length;
        retained.splice(position<0?retained.length:position,0,...batch);
    }else retained.unshift(...batch);
    if(!persist(retained))
        return;
    selectedDate = w.date;
    currentMonth = new Date(w.date + 'T12:00:00');
    resetForm(w.date, category, w.speedType, w.speedSub, w.sessionNumber, w.sessionPeriod);
    renderAll();
};

// 기존 훈련 수정
function editWorkout(id) {
    const w = workouts.find(x => String(x.id) === String(id));
    if (!w)
        return;
    if (editingId && editingId !== id && !confirm('Discard current edits?'))
        return;
    openPage('entryPage');
    editingId = id;
    clearWeightRows(); speedQueue=[]; renderSpeedQueue(); $('restSeconds').value=w.restSeconds??'';$('maxPercent').value=w.maxPercent??'';
    setEA($('weight').closest('.row'),w);    $('sessionNumber').value = w.sessionNumber || '1'; $('sessionPeriod').value = w.sessionPeriod || 'Morning';
    $('weightRole').value=['main','accessory'].includes(w.weightRole)?w.weightRole:'';
    for (const k of [
        'date', 'category', 'exercise', 'memo'
    ])
        $(k).value = w[k] ?? '';
    for (const k of [
        'weight', 'reps', 'sets', 'time', 'rpe'
    ])
        $(k).value = w[k] || (k === 'weight' && w.category === 'Weights' ? 0 : '');
    $('reaction').value = w.reaction == null ? '' : (w.reaction * 100).toFixed(1).replace(/\.0$/, "");
    $('speedType').value = typeOf(w);
    if(w.category==='Speed')$('time').value=w.failed?'F':(['N','S'].includes(w.attemptCode)?w.attemptCode:(w.time||'N'));
    $('failurePosition').value = w.failurePosition || '';
    $('formTitle').textContent = 'Edit workout';
    $('saveButton').textContent = 'Save changes';
    $('cancelButton').hidden = false;
    updateFields();
    updateSpeedSub(subOf(w));
    draftErrors=validErrors(w.errors);
    $('errorStatus').value=draftErrors.length?'recorded':w.errorStatus==='clean'?'clean':'unknown';
    $('errorExpand').open=!!draftErrors.length;
    renderDraftErrors();
    syncSleep();
    window.race44?.loadAttempt(w);
    $('formCard').scrollIntoView({
        behavior: 'smooth'
    });
}
// 최근 훈련 카드에 표시된 기록만 일괄 삭제 (다른 세션과 날짜는 유지)
// 최근 훈련 선택 상태: 모든 렌더링 함수에서 공유

window.refreshRecentBulk=function(){const b=$('recentBulkDelete');if(b){b.textContent=`DELETE SELECTED (${window.recentSelected.size})`;b.disabled=!window.recentSelected.size;}}
window.addRecentDelete=function(body,rows){
    const ids=new Set(rows.map(w=>String(w.id)));
    if(window.recentBulk){
        const card=body.closest('details');const head=card&&card.querySelector(':scope > summary');
        if(head){const label=document.createElement('label');label.className='recent-bulk-check';const check=document.createElement('input');check.type='checkbox';check.checked=[...ids].every(id=>window.recentSelected.has(id));
        check.addEventListener('click',e=>e.stopPropagation());label.addEventListener('click',e=>e.stopPropagation());
        check.onchange=()=>{for(const id of ids){if(check.checked)window.recentSelected.add(id);else window.recentSelected.delete(id);}window.refreshRecentBulk();};label.append(check);head.prepend(label);}
        return;
    }
    const b=document.createElement('button');
    b.type='button';b.className='recent-delete-button';
    b.textContent=document.documentElement.lang==='ko'?'훈련 삭제':'Delete workout';
    b.onclick=()=>{
        const count=workouts.filter(w=>ids.has(String(w.id))).length;
        if(!count)return;
        const ko=document.documentElement.lang==='ko';
        if(!confirm(ko?`이 훈련의 기록 ${count}개를 삭제할까?`:`Delete all ${count} records in this workout?`))return;
        if(!persist(workouts.filter(w=>!ids.has(String(w.id)))))return;
        for(const id of ids)selectedRecords.delete(id);
        if(ids.has(String(editingId)))resetForm();
        renderAll();
    };
    body.append(b);
}
// 훈련 삭제
function deleteWorkout(id) {
    if (confirm('Delete this workout?') && persist(workouts.filter(w => String(w.id) !== String(id)))) {
        if (editingId === id)
            resetForm();
        renderAll();
    }
}

const metric = (l, v, cls = '') => `<div class="metric"><div class="metric-label">${l}</div><div class="metric-value ${cls}">${v}</div></div>`;
const sorted = a => [
    ...a
].sort((a, b) => b.date.localeCompare(a.date));
let bulkMode=false; const selectedRecords=new Set();
// 부분 훈련은 실제 저장 그룹과 세트 번호가 같은 기록만 묶는다.
// 풀루트는 날짜, 세션, 훈련 시각 및 훈련 이름으로 통합한다.
function loadMode(){return $("speedLoadMode")?.value||null;}
function fullKey(w){return JSON.stringify([w.meetId||'',w.speedLoadMode||"normal",w.date,String(w.sessionNumber||'1'),w.sessionPeriod||'Morning',String(w.speedSub||w.exercise||'').trim().replace(/\s+/g,' ').toUpperCase(),String(w.exercise||'').trim().replace(/\s+/g,' ').toUpperCase()]);}
function isFull(w){return w.category==='Speed'&&typeOf(w)==='full';}
function fullMembers(w){return workouts.filter(x=>isFull(x)&&fullKey(x)===fullKey(w));}
function fullNumber(w){const rows=fullMembers(w);return Number(w.fullAttempt)||Math.max(1,rows.length-rows.findIndex(x=>String(x.id)===String(w.id)));}
function partTrainingKey(w){return JSON.stringify([w.speedLoadMode||"normal",w.date,String(w.sessionNumber||"1"),w.sessionPeriod||"Morning",String(w.speedSub||w.exercise||"").trim().replace(/\s+/g,' ').toUpperCase(),String(w.partStart||String(w.speedSub||w.exercise||"").split("-")[0]||"").trim().replace(/\s+/g,' ').toUpperCase(),String(w.partEnd||String(w.speedSub||w.exercise||"").split("-")[1]||"").trim().replace(/\s+/g,' ').toUpperCase()]);}
function partSetKey(w){return JSON.stringify([w.date,w.sessionNumber,w.sessionPeriod,w.partGroup??w.id,w.partSet,w.exercise,w.partStart,w.partEnd]);}
function isPartRecord(w){return w.category==='Speed'&&typeOf(w)==='partial'&&w.partSet!=null;}
function partSetMembers(w){return workouts.filter(x=>isPartRecord(x)&&partSetKey(x)===partSetKey(w)).sort((a,b)=>Number(a.partRep)-Number(b.partRep));}
let editingPartSet=null;
function renderPartSet(rows,el,displaySet){
 rows=[...rows].sort((a,b)=>Number(a.partRep)-Number(b.partRep));const w=rows[0];
 const result=x=>x.failed?'F':(['N','S'].includes(x.attemptCode)?x.attemptCode:x.time==null?'N':fmt(x.time));
 const pick=x=>(el.id==='searchResults'||el.dataset.searchChild==='1')&&bulkMode?`<input type="checkbox" data-pick="${esc(x.id)}" ${selectedRecords.has(String(x.id))?'checked':''}>`:'';
 // 세트 요약은 한 줄로 표시하고 상세 정보는 선택할 때만 펼친다.
 return `<details class="compact-set"><summary><span class="compact-label">SET ${esc(displaySet??w.partSet)}</span><span class="compact-results">${rows.map(x=>`<span class="compact-result result-${result(x)==='F'?'f':result(x)==='S'?'s':'n'}">${esc(el.dataset.speedBlock==='1'&& !['N','F','S'].includes(result(x))?'●':result(x))}</span>`).join('')}</span></summary><div class="compact-detail">${`<div class="workout part-set-summary"><p>SET ${esc(displaySet??w.partSet)} · ${rows.length} REPS</p><div class="part-result-grid">${rows.map(x=>`<div class="metric">${pick(x)}<div class="metric-label">REP ${esc(x.partRep)}</div><div class="metric-value ${x.failed?'failure-text':''}">${esc(result(x))}</div></div>`).join('')}</div><details><summary>View details</summary>${rows.map(x=>`<p>REP ${esc(x.partRep)} · <span>Error analysis</span>: <span>${validErrors(x.errors).length?esc(validErrors(x.errors).map(e=>e.hold+' · '+e.type).join(' / ')):x.errorStatus==='clean'?'No errors':'Not analyzed'}</span></p>${x.memo?`<p>${esc(x.memo)}</p>`:''}<div class="actions"><button class="edit" data-edit="${esc(x.id)}">Edit REP</button><button class="delete" data-delete="${esc(x.id)}">Delete REP</button></div>`).join('')}</details><div class="actions"><button class="edit" data-set-edit="${esc(w.id)}">Edit SET</button><button class="delete" data-set-delete="${esc(w.id)}">Delete SET</button></div></div>`}</div></details>`;
}
// 저장된 훈련 목록 렌더링
// 웨이트 요약: 슈퍼세트 ID를 기준으로 묶고 운동별 상세 기록은 접어 둔다.
// 웨이트 세트 카드 및 기존 세션에 세트 추가
function renderWeightSummary(rows,parent){
 const ko=document.documentElement.lang==='ko', t=(k,e)=>ko?k:e;
 const count=r=>r.reduce((n,w)=>n+(Number(w.sets)||1),0);
 const groups=new Map();
 for(const w of rows){const pair=w.supersetId?rows.filter(x=>x.supersetId===w.supersetId):[];const key=w.supersetId?'super:'+JSON.stringify(pair.map(x=>[x.exercise,x.weightRole]).sort()):'exercise:'+JSON.stringify([w.weightRole,w.exercise.toUpperCase()]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(w);}
 function addButton(box,templates){const btn=document.createElement('button');btn.type='button';btn.className='speed-add-button';btn.textContent=t('＋ 세트 추가','＋ Add SET');btn.onclick=()=>addWeightSaved(templates);box.append(btn);}
 function exercise(r,box,paired){const d=document.createElement('details');d.className='weight-summary';const h=document.createElement('summary');h.innerHTML='<span class="weight-exercise-name">'+esc(r[0].exercise)+'</span><span>'+count(r)+t('세트',' SETS')+'</span>';d.append(h);box.append(d);let n=1;
 for(const w of r){const size=Number(w.sets)||1, label=size===1?'SET '+n:'SET '+n+'–'+(n+size-1);n+=size;const item=document.createElement('details');item.className='compact-set weight-set-row';item.innerHTML=`<summary><span class="compact-label">${label}</span><span class="weight-set-values"><b>${esc(w.weight)} kg${w.weightEA?' EA':''}</b><span>${esc(w.reps)} REP${w.repsEA?' EA':''}</span>${size>1?`<span>${size} SETS</span>`:''}</span></summary><div class="compact-detail">${w.rpe?`<p>RPE ${esc(w.rpe)}</p>`:''}${w.maxPercent!=null?`<p>1RM ${esc(w.maxPercent)}%</p>`:''}${w.restSeconds!=null?`<p>${t('휴식','Rest')} ${esc(w.restSeconds)} s</p>`:''}${w.memo?`<p>${esc(w.memo)}</p>`:''}<div class="actions"><button type="button" class="edit">${t('수정','Edit')}</button><button type="button" class="delete">${t('삭제','Delete')}</button></div></div>`;item.querySelector('.edit').onclick=()=>editWorkout(w.id);item.querySelector('.delete').onclick=()=>deleteWorkout(w.id);d.append(item);}
 if(!paired)addButton(d,[r[r.length-1]]);}
 weightOrderView(parent,groups,(r,parent)=>{if(!r[0].supersetId){exercise(r,parent,false);return;}const d=document.createElement('details');d.className='weight-summary';const h=document.createElement('summary');const exercises=new Map();for(const w of r){const k=String(w.supersetOrder||'')+'|'+w.exercise;if(!exercises.has(k))exercises.set(k,[]);exercises.get(k).push(w);}const rr=[...exercises.values()];h.innerHTML='<span>SUPERSET</span><span class="weight-exercise-name">'+esc(rr.map(x=>x[0].exercise).join(' + '))+'</span><span>'+count(r)+t('세트',' SETS')+'</span>';d.append(h);parent.append(d);for(const x of rr)exercise(x,d,true);if(rr.length===2)addButton(d,rr.map(x=>x[x.length-1]));});
}
function addWeightSaved(templates){
 const ko=document.documentElement.lang==='ko',t=(k,e)=>ko?k:e;const d=document.createElement('dialog');d.className='weight-add-dialog';const form=document.createElement('form');d.append(form);form.innerHTML='<h2>'+t('세트 추가','Add SET')+'</h2>'+templates.map((w,i)=>`<fieldset><legend>${esc(w.exercise)}</legend><label>${t('중량 (kg)','Weight (kg)')}<input name="weight${i}" type="number" min="0" step="any" required value="${esc(w.weight)}"><span class="ea-check"><input type="checkbox" name="weightEA${i}" ${w.weightEA?'checked':''}>EA</span></label><label>REP<input name="reps${i}" type="number" min="1" step="1" required value="${esc(w.reps)}"><span class="ea-check"><input type="checkbox" name="repsEA${i}" ${w.repsEA?'checked':''}>EA</span></label><label>${t('최대 중량 대비 (%)','% of 1RM')}<input name="percent${i}" type="number" min="0" step="any" inputmode="decimal"></label></fieldset>`).join('')+`<label>${t('세트','Sets')}<input name="sets" type="number" min="1" step="1" required value="${esc(templates[0].sets||1)}"></label><label>${t('휴식 (초)','Rest (s)')}<input name="rest" type="number" min="0" step="1"></label><button class="primary" type="submit">${t('저장','Save')}</button><button class="cancel-button" type="button">${t('취소','Cancel')}</button>`;document.body.append(d);d.addEventListener('close',()=>d.remove());form.querySelector('.cancel-button').onclick=()=>d.close();form.onsubmit=e=>{e.preventDefault();const f=new FormData(form),sets=Number(f.get('sets')),rest=f.get('rest')===''?null:Number(f.get('rest')),pair=templates.length===2?newWeightId():null;const batch=templates.map((w,i)=>({...w,id:newWeightId(),weightEA:f.has('weightEA'+i),repsEA:f.has('repsEA'+i),eaSaved:Date.now()+i,weight:Number(f.get('weight'+i)),reps:Number(f.get('reps'+i)),sets,maxPercent:f.get('percent'+i)===''?null:Number(f.get('percent'+i)),restSeconds:rest,rpe:0,memo:'',...(pair?{supersetId:pair}: {})}));if(!batch.every(validWeightRow))return;if(persist([...workouts,...batch])){d.close();renderAll();}};d.showModal();
}
function renderWorkouts(list, el) {
    const seenParts=new Set();
    el.innerHTML = sorted(list).map(w => {
        if(isPartRecord(w)){const key=partTrainingKey(w);if(seenParts.has(key))return '';seenParts.add(key);const all=(el.dataset.speedBlock==='1'?list:workouts).filter(x=>isPartRecord(x)&&partTrainingKey(x)===key);const keys=[...new Set([...all].reverse().map(partSetKey))].sort((a,b)=>{const x=all.find(v=>partSetKey(v)===a),y=all.find(v=>partSetKey(v)===b);return Number(x.partSet)-Number(y.partSet);});const visible=list.filter(x=>isPartRecord(x)&&partTrainingKey(x)===key);return `<section class="part-training-group">${keys.map((k,i)=>{const rows=visible.filter(x=>partSetKey(x)===k);return rows.length?renderPartSet(rows,el,i+1):'';}).join('')}<button type="button" class="speed-add-button" data-part-continue="${esc(w.id)}">＋ Add SET</button></section>`;}
        let d = '';
        if (w.category === 'Speed')
            d = metric('Total time', w.failed ? 'F' : (['N','S'].includes(w.attemptCode)?w.attemptCode:(excludedTime(w)?'NULL':w.time==null?'N':fmt(w.time))), w.failed ? 'failure-text' : '') + metric('Reaction time (ms)', w.reaction == null ? '--' : Math.round(w.reaction * 1000)) + (w.failed ? metric('F Location', esc(w.failurePosition || '--')) : metric('Net time', excludedTime(w)?'NULL':fmt(w.netTime), 'highlight'));
        if (w.category === 'Weights')
            d = metric('Weight (kg)', esc(w.weight)+(w.weightEA?' EA':'')) + metric('Reps', esc(w.reps)+(w.repsEA?' EA':'')) + metric('Sets', esc(w.sets)) + (w.maxPercent!=null?metric('% of 1RM',esc(w.maxPercent)):'') + (w.restSeconds!=null?metric('Rest (s)',esc(w.restSeconds)):'');
        if(w.category==='Plyometrics') d=metric('Height (cm)',esc(w.height??'--'))+metric('Distance (m)',esc(w.distance??'--'))+metric('Weight (kg)',esc(w.plyoWeight??'--'))+metric('Reps',esc(w.reps))+metric('Sets',esc(w.sets))+metric('Rest (s)',esc(w.restSeconds??'--'));
        if (w.category === 'Running') d = metric('Distance (m)',w.distance??'--') + metric('Time (s)',w.attemptCode==='N'?'N':fmt(w.time)) + (w.runType==='RUNNING'?metric('Avg pace / km',paceText(w.time,w.distance)):'');
        if(w.partSet) d=metric('Set',w.partSet)+metric('Rep',w.partRep)+metric('Section',esc(w.partStart+' → '+w.partEnd))+d;
        return `<div class="workout">${(el.id==='searchResults'||el.dataset.searchChild==='1')&&bulkMode?`<label style="display:flex;align-items:center;gap:8px"><input style="width:22px;height:22px;margin:0" type="checkbox" data-pick="${esc(w.id)}" ${selectedRecords.has(String(w.id))?'checked':''}> Select record</label>`:''}<div class="badge" style="color:${colors[w.category] || '#aaa'}">${esc(w.date)} · ${w.sessionNumber ? `Session ${esc(w.sessionNumber)} · ${esc(w.sessionPeriod||'')}` : 'Unassigned session'} · ${esc(w.category)} ${w.category === 'Speed' ? '· ' + ({
            full: 'FULL RUN', partial: 'PART', tempo: 'TEMPO RUN', unknown: 'Unclassified'
        }[typeOf(w)]) : ''}</div><div class="workout-title">${esc(w.exercise)}${historicalBadge(w)}</div>${w.category==='Weights'?`<p>${({main:'Main',accessory:'Accessory'}[w.weightRole]||'Unclassified')}</p>`:''}${w.supersetId?`<p class="superset-tag">SUPERSET · ${esc(w.supersetPartner||'')} · ${w.supersetOrder===1?'A':'B'}</p>`:''}<div class="metrics">${d}</div>${w.category==='Speed' ? `<p>Error analysis: ${validErrors(w.errors).length ? validErrors(w.errors).map(e=>`${e.hold} · ${e.limb==='H'?'Hand':'Foot'} · ${e.type}`).join(' / ') : w.errorStatus==='clean'?'No errors':'Not analyzed'}</p>` : ''}${w.rpe ? `<p>RPE ${esc(w.rpe)}</p>` : ''}${w.memo ? `<p>${esc(w.memo)}</p>` : ''}<div class="actions"><button class="edit" data-edit="${esc(w.id)}">Edit</button><button class="delete" data-delete="${esc(w.id)}">Delete</button></div></div>`;
    }).join('') || '<p>No workouts recorded.</p>';
    // 러닝·플라이오 기록의 기존 상세 및 수정/삭제 버튼 보존
    const visible=new Map(list.map(w=>[String(w.id),w]));
    let runNo=0,plyoNo=0;
    [...el.children].filter(x=>x.classList.contains('workout')).forEach((card,i)=>{
      const w=visible.get(card.querySelector('[data-edit]')?.dataset.edit);if(!w||!['Running','Plyometrics'].includes(w.category))return;
      const run=w.category==='Running', n=run?++runNo:plyoNo+1, size=Number(w.sets)||1;if(!run)plyoNo+=size;
      const d=document.createElement('details');d.className='compact-set unified-record';
      const h=document.createElement('summary');h.innerHTML=`<span class="compact-label">${run?'RUN':'SET'} ${n}${!run&&size>1?'–'+(n+size-1):''}</span><span class="compact-results">${run?esc(w.distance??'--')+' m · '+(w.attemptCode==='N'?'N':fmt(w.time)+' s'):esc(w.reps)+' REP'+(size>1?' · '+size+' SETS':'')}</span>`;
      const body=document.createElement('div');body.className='compact-detail';card.replaceWith(d);body.append(card);d.append(h,body);
    });
    el.querySelectorAll('[data-part-continue]').forEach(b=>b.onclick=()=>continuePart(b.dataset.partContinue));
    el.querySelectorAll('[data-set-edit]').forEach(b=>b.onclick=()=>editPartSet(b.dataset.setEdit));
    el.querySelectorAll('[data-set-delete]').forEach(b=>b.onclick=()=>{const w=workouts.find(x=>String(x.id)===b.dataset.setDelete);if(!w||!confirm('Delete this entire SET?'))return;const ids=new Set(partSetMembers(w).map(x=>String(x.id)));if(persist(workouts.filter(x=>!ids.has(String(x.id))))){if(ids.has(String(editingId)))resetForm();renderAll();}});
    el.querySelectorAll('[data-pick]').forEach(b=>b.onchange=()=>{if(b.checked)selectedRecords.add(b.dataset.pick);else selectedRecords.delete(b.dataset.pick);updateBulkCount();});
    el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => editWorkout(b.dataset.edit));
    el.querySelectorAll('[data-delete]').forEach(b => b.onclick = () => deleteWorkout(b.dataset.delete));
}

// 검색 결과 일괄 선택 및 삭제
function updateBulkCount(){ $('bulkDelete').textContent=`Delete selected (${selectedRecords.size})`; $('bulkDelete').disabled=!selectedRecords.size; }
function setBulkMode(on){bulkMode=on;selectedRecords.clear();$('bulkTools').hidden=!on;renderSearch();updateBulkCount();}
function selectVisible(on){$('searchResults').querySelectorAll('[data-pick]').forEach(b=>{b.checked=on;if(on)selectedRecords.add(b.dataset.pick);else selectedRecords.delete(b.dataset.pick);});updateBulkCount();}
function deleteSelected(){const ids=new Set(selectedRecords);if(!ids.size||!confirm(`Delete ${ids.size} selected workout records? This cannot be undone.`))return;if(persist(workouts.filter(w=>!ids.has(String(w.id))))){if(ids.has(String(editingId)))resetForm();selectedRecords.clear();renderAll();updateBulkCount();}}
function recentGroup(parent,title,open=false){const d=document.createElement('details'),h=document.createElement('summary'),b=document.createElement('div');d.open=open;h.textContent=title;d.append(h,b);parent.append(d);return b;}
function renderRecent(){const el=$('recentWorkouts');el.replaceChildren();const dates=[...new Set(sorted(workouts).map(w=>w.date))].slice(0,7);if(!dates.length){el.textContent='No workouts recorded.';return;}for(const [i,date] of dates.entries()){const day=workouts.filter(w=>w.date===date),body=recentGroup(el,`${date} · ${day.length} records`,i===0);for(const session of ['1','2','3','unassigned']){const rows=day.filter(w=>String(w.sessionNumber||'unassigned')===session);if(!rows.length)continue;const sb=recentGroup(body,session==='unassigned'?'Unassigned session':`Session ${session} · ${[...new Set(rows.map(w=>w.sessionPeriod).filter(Boolean))].join(' / ')}`,i===0);for(const cat of categories){const group=rows.filter(w=>w.category===cat);if(!group.length)continue;const cb=recentGroup(sb,`${cat} · ${group.length} records`);renderWorkouts(group,cb);}}}}

// 홈 화면 갱신
function renderHome() {
    $('totalDays').textContent = new Set(workouts.map(w => w.date)).size;
    $('totalRecords').textContent = countDays('Weights'); $('runRecords').textContent = countDays('Running');
    $('speedRecords').textContent = countDays('Speed');
    renderRecent();
}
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

const periods = [
    7, 30, 90, 180, 365, 0
];
$('periods').innerHTML = periods.map((n, i) => `<button class="period-button ${n === 0 ? 'active' : ''}" data-period="${n}">${[
    '1 week', '1 month', '3 months', '6 months', '1 year ', 'All'
][i]}</button>`).join('');
let customRange=null;
$('periods').onclick = e => {
    if (!e.target.matches('button[data-period]'))
        return;
    customRange=null;
    period = Number(e.target.dataset.period);
    $('periods').querySelectorAll('button').forEach(b => b.classList.toggle('active', b === e.target));
    renderStatistics();
};
// 통계 기간 필터
function filtered() { 
    const sport=$('summarySport').value;
    const source=sport?workouts.filter(w=>w.category===sport):workouts;
    if(customRange)return source.filter(w=>w.date>=customRange[0]&&w.date<=customRange[1]);
    if (!period)
        return source;
    let d = new Date();
    d.setDate(d.getDate() - period + 1);
    return source.filter(w => w.date >= dateString(d) && w.date <= today());
}

// 통계 그룹 집계
function group(a, get, mode = 'sum') {
    const m = new Map();
    for (const w of a) {
        const v = get(w);
        if (!Number.isFinite(v))
            continue;
        if (!m.has(w.date))
            m.set(w.date, []);
        m.get(w.date).push(v);
    }
    return [
        ...m
    ].sort((a, b) => a[0].localeCompare(b[0])).map(([date, v]) => ({
        date, value: mode === 'avg' ? avg(v) : mode === 'max' ? Math.max(...v) : v.reduce((s, n) => s + n, 0)
    }));
}
// SVG 차트 그리기
function draw(id, data, color, digits = 2) {
    const svg = $(id), a = data.filter(p => Number.isFinite(p.value));
    svg.setAttribute('viewBox', '0 0 340 210');
    if (!a.length) {
        svg.innerHTML = '<text x="170" y="105" text-anchor="middle" fill="#8e8e93" font-size="13">No data available.</text>';
        return;
    }
    let lo = Math.min(...a.map(p => p.value)), hi = Math.max(...a.map(p => p.value)), pad = (hi - lo) * .1 || Math.abs(lo) * .05 || 1;
    lo -= pad;
    hi += pad;
    const x = i => a.length === 1 ? 190 : 50 + i / (a.length - 1) * 278, y = v => 15 + (hi - v) / (hi - lo) * 165;
    let h = '';
    for (let i = 0; i <= 4; i++) {
        let yy = 15 + i * 165 / 4;
        h += `<line x1="50" x2="328" y1="${yy}" y2="${yy}" stroke="#3a3a3c" stroke-dasharray="3 4"/><text x="45" y="${yy + 4}" text-anchor="end" fill="#8e8e93" font-size="10">${(hi - (hi - lo) * i / 4).toFixed(digits)}</text>`;
    }
    if (a.length > 1)
        h += `<polyline points="${a.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="2.5"/>`;
    a.forEach((p, i) => h += `<circle cx="${x(i)}" cy="${y(p.value)}" r="${a.length > 40 ? 2 : 3.5}" fill="${color}"><title>${esc(p.date)}: ${fmt(p.value, digits)}</title></circle>`);
    for (const i of new Set([
        0, Math.floor((a.length - 1) / 2), a.length - 1
    ]))
        h += `<text x="${x(i)}" y="202" text-anchor="${a.length === 1 ? 'middle' : i === 0 ? 'start' : i === a.length - 1 ? 'end' : 'middle'}" fill="#8e8e93" font-size="10">${esc(a[i].date.slice(5))}</text>`;
    svg.innerHTML = h;
}
// 스피드 전용 반응형 차트: 실제 날짜 간격과 빈 기간을 유지한다.
function drawSpeedTrend(id,rows,get,all){
 const svg=$(id), ko=document.documentElement.lang==='ko', tr=(a,b)=>ko?b:a;
 const mode=period&&period<=31?'day':period&&period<=186?'week':'month';
 const key=d=>{if(mode==='month')return d.slice(0,7)+'-01';if(mode==='day')return d;const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()-(t.getUTCDay()+6)%7);return t.toISOString().slice(0,10);};
 const m=new Map();for(const w of rows){const v=get(w);if(!Number.isFinite(v))continue;const k=key(w.date);if(!m.has(k))m.set(k,[]);m.get(k).push(v);}
 const a=[...m].sort((x,y)=>x[0].localeCompare(y[0])).map(([date,v])=>({date,best:Math.min(...v),mean:avg(v)}));
 const W=Math.max(280,Math.round(svg.getBoundingClientRect().width||340)),H=200,L=43,R=W-12,T=12,B=151;
 svg.style.height='200px';svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
 if(!a.length){svg.innerHTML=`<text x="${W/2}" y="90" text-anchor="middle" fill="var(--secondary)">${tr('No data available.','기록 없음')}</text>`;return;}
 const pbv=all.map(get).filter(Number.isFinite),pb=pbv.length?Math.min(...pbv):Math.min(...a.map(p=>p.best));
 const values=a.flatMap(p=>[p.best,p.mean]).concat(pb);let lo=Math.min(...values),hi=Math.max(...values);const pad=(hi-lo)*.12||.05;lo-=pad;hi+=pad;
 const ts=d=>Date.parse(d+'T00:00:00Z'),first=ts(a[0].date),last=ts(a.at(-1).date),x=d=>first===last?(L+R)/2:L+(ts(d)-first)/(last-first)*(R-L),y=v=>T+(hi-v)/(hi-lo)*(B-T);
 let h='';for(let i=0;i<=4;i++){const yy=T+(B-T)*i/4;h+=`<line x1="${L}" x2="${R}" y1="${yy}" y2="${yy}" stroke="var(--border)" stroke-dasharray="3 4"/><text x="${L-5}" y="${yy+4}" text-anchor="end" font-size="10" fill="var(--secondary)">${(hi-(hi-lo)*i/4).toFixed(2)}</text>`;}
 h+=`<line x1="${L}" x2="${R}" y1="${y(pb)}" y2="${y(pb)}" stroke="#929298" stroke-dasharray="5 4"/>`;
 const next=d=>{const t=new Date(ts(d));if(mode==='month')t.setUTCMonth(t.getUTCMonth()+1);else t.setUTCDate(t.getUTCDate()+(mode==='week'?7:1));return t.toISOString().slice(0,10);};
 for(const [k,c] of [['best','#1678e8'],['mean','#64c9a6']]){let run=[];const flush=()=>{if(run.length>1)h+=`<polyline points="${run.map(p=>`${x(p.date)},${y(p[k])}`).join(' ')}" fill="none" stroke="${c}" stroke-width="2"/>`;else if(run.length)h+=`<circle cx="${x(run[0].date)}" cy="${y(run[0][k])}" r="2.5" fill="${c}"/>`;run=[];};for(const p of a){/* 기록 없는 기간은 실제 날짜 간격을 유지하며 다음 기록과 연결 */run.push(p);}flush();}
 const ticks=Math.min(a.length,W>600?6:3);for(let i=0;i<ticks;i++){const p=a[ticks===1?0:Math.round(i*(a.length-1)/(ticks-1))];h+=`<text x="${x(p.date)}" y="168" text-anchor="${ticks===1?'middle':i===0?'start':i===ticks-1?'end':'middle'}" fill="var(--secondary)" font-size="10">${mode==='month'?p.date.slice(0,7):p.date}</text>`;}
 // 범례 선과 글자를 같은 높이에 배치한다.
 h+=`<line x1="${L}" x2="${L+15}" y1="186.5" y2="186.5" stroke="#1678e8" stroke-width="2"/><text x="${L+20}" y="190" font-size="10" fill="#1678e8">${tr('Best','최고')}</text><line x1="${L+65}" x2="${L+80}" y1="186.5" y2="186.5" stroke="#64c9a6" stroke-width="2"/><text x="${L+85}" y="190" font-size="10" fill="#64c9a6">${tr('Average','평균')}</text><line x1="${L+145}" x2="${L+160}" y1="186.5" y2="186.5" stroke="#929298" stroke-dasharray="4 3"/><text x="${L+165}" y="190" font-size="10" fill="var(--secondary)">PB ${pb.toFixed(2)}</text>`;
 svg.innerHTML=h;const info=document.createElement('div');info.style.cssText='font-size:12px;color:var(--secondary);min-height:18px;text-align:center';info.textContent=tr('Tap chart for details','그래프를 터치해 기록 확인');svg.after(info);
 svg.onclick=e=>{const r=svg.getBoundingClientRect(),xx=(e.clientX-r.left)*W/r.width;const p=a.reduce((b,p)=>Math.abs(x(p.date)-xx)<Math.abs(x(b.date)-xx)?p:b);info.textContent=`${mode==='month'?p.date.slice(0,7):p.date} · ${tr('Best','최고')} ${p.best.toFixed(3)}s · ${tr('Average','평균')} ${p.mean.toFixed(3)}s`;};
}
const chartCard = (id, title, headline = '', sub = '') => `<div class="card"><h2>${title}</h2>${headline ? `<div class="number">${headline}</div>` : ''}${sub ? `<p>${sub}</p>` : ''}<svg id="${id}" class="chart"></svg></div>`;
const bar = (label, p, color) => `<div>${label}</div><div class="bar-track"><div class="bar" style="width:${p}%;background:${color}"></div></div>`;
function choose(el, names, empty) {
    let old = el.value;
    el.innerHTML = names.length ? opts(names) : `<option value="">${empty}</option>`;
    if (names.includes(old))
        el.value = old;
}

// 통계 계산 및 화면 갱신
// 과거 가져오기 ID를 기준으로 기존 기록도 자동 분류 (날짜만으로 판별하지 않음)
function isHistorical(w){return w.category==='Speed' && (w.historical===true || /^historical-speed-\d{4}-\d{2}-\d{2}$/.test(String(w.id)));}
function historicalBadge(w){return isHistorical(w)?' <span class="historical-badge">HISTORICAL</span>':'';}
function renderStatistics() {
    const data = filtered(), type = $('speedFilter').value;
    let a = data.filter(w => w.category === 'Speed' && !w.speedLoadMode && typeOf(w) === type);
    $('partialFilterWrap').hidden = type === 'full';
    if (type !== 'full') {
        choose($('partialFilter'), [
            ...new Set([
                ...(speedGroups[type] || []), ...a.map(subOf)
            ])
        ], 'No records');
        a = a.filter(w => subOf(w) === $('partialFilter').value);
    }
    renderErrorHeat(data.filter(w=>w.category==='Speed'));
    a = a.slice().sort((a, b) => a.date.localeCompare(b.date));
    // 기록 시간 통계는 전체 유지, 시도 결과 통계만 과거 기록 제외
    const actual=a.filter(w=>!isHistorical(w)), f=actual.filter(w=>w.failed===true), slips=actual.filter(w=>w.attemptCode==='S'&&!w.failed), s=a.filter(w=>!w.failed&&Number.isFinite(w.time)&&w.time>0&&!excludedTime(w)), n=actual.length, success=n-f.length-slips.length, p=n?success/n*100:0;
    const timed=actual.filter(w=>!w.failed&&w.attemptCode!=='S'&&Number.isFinite(w.time)&&w.time>0&&!excludedTime(w)).length;
    const rate=k=>n?k/n*100:0, label=k=>n?rate(k).toFixed(1)+'%':'--';
    $('attemptStats').innerHTML=`<div class="metrics">${metric('Total attempts',n)}${metric('Success',success,'highlight')+metric('Untimed',success-timed)}${metric('F',f.length,'failure-text')}${metric('S',slips.length)}</div><br>${bar('Success rate '+label(success),p,'#79b4ff')}${bar('Failure rate '+label(f.length),rate(f.length),'#ff6961')}${bar('Slip rate '+label(slips.length),rate(slips.length),'#ff9f43')}${a.length>n?'<p>HISTORICAL · '+(a.length-n)+' records excluded from attempt statistics.</p>':''}`;
    const positions = new Map();
    for (const w of f) {
        let k = w.failurePosition || 'Not specified';
        positions.set(k, (positions.get(k) || 0) + 1);
    }
    const pos = [
        ...positions
    ].sort((a, b) => b[1] - a[1]);
    $('failureStats').innerHTML = `<p>Most frequent failure location</p><div class="number failure-text">${esc(pos.find(x => x[0] !== 'Not specified')?.[0] || '--')}</div><br>` + (pos.map(([k, v]) => bar(`${esc(k)} · ${v} times · ${(v / f.length * 100).toFixed(1)}%`, v / f.length * 100, '#ff6961')).join('') || '<p>F No records found.</p>');
    // 기록 차트: 기간별 최고/평균 집계, 반응속도는 평균만 표시
    const specs=[['speedChart','Best speed time',w=>w.time],['netChart','Best net time',w=>w.netTime]];
    if(type==='partial')specs.pop();
    
    $('speedCharts').innerHTML=specs.map(([id,title,get])=>{
        const v=s.map(get).filter(Number.isFinite);
        return chartCard(id,title,v.length?fmt(Math.min(...v),3)+' sec':'--',v.length?'Average '+fmt(avg(v),3)+' sec':'Average --');
    }).join('');
    for(const [id,title,get] of specs)drawSpeedTrend(id,s,get,workouts.filter(w=>w.category==='Speed'&&!w.speedLoadMode&&typeOf(w)===type&&(type==='full'||subOf(w)===$('partialFilter').value)&&!w.failed&&Number.isFinite(w.time)&&w.time>0&&!excludedTime(w)));
    const weights = data.filter(w => w.category === 'Weights');
    choose($('strengthExercise'), [
        ...new Set(weights.map(w => w.exercise))
    ].sort(), 'No workouts');
    const chosen = weights.filter(w => w.exercise === $('strengthExercise').value);
    $('bestWeight').textContent = chosen.length ? Math.max(...chosen.map(w => w.weight)) + ' kg' : '--';
    draw('strengthChart', group(chosen, w => w.weight, 'max'), '#64a8ff', 1);
    const volume = weightVolume, rpe = data.filter(w => Number.isFinite(w.rpe) && w.rpe > 0);
    $('otherCharts').innerHTML = chartCard('volumeChart', 'Weight training volume', weights.reduce((s, w) => s + volume(w), 0).toLocaleString() + ' kg', 'Weight × Reps × Sets · EA ×2') + chartCard('rpeChart', 'Average RPE', fmt(avg(rpe.map(w => w.rpe)), 1)) + chartCard('frequencyChart', 'Training frequency');
    draw('volumeChart', group(weights, volume), '#bf8cff', 0);
    draw('rpeChart', group(rpe, w => w.rpe, 'avg'), '#ff6961', 1);
    draw('frequencyChart', group(data, () => 1), '#a2f4d2', 0);
    $('categoryStats').innerHTML = categories.filter(c=>!$('summarySport').value||c===$('summarySport').value).map(c => {
        let k = data.filter(w => w.category === c).length;
        return bar(`${c} · ${k} records`, data.length ? k / data.length * 100 : 0, colors[c]);
    }).join('');
    if(typeof filterStats==='function')filterStats();
    window.race44?.stats();
}
for (const id of [
    'speedFilter', 'partialFilter', 'strengthExercise'
])
    $(id).onchange = renderStatistics;
/* ========================================
   29. Search
======================================== */
// 검색 결과 필터링
function renderSearch() {
    const q = $('searchInput').value.toLowerCase(), c = $('searchCategory').value, o = $('searchOutcome').value;
    const a = workouts.filter(w => (!c || w.category === c) && (!o || (w.category === 'Speed' && (o === 'F' ? w.failed === true : !w.failed))) && [
        w.exercise, w.category, w.date, w.memo, w.failurePosition, w.failed ? 'F' : (w.attemptCode||''), w.speedType, w.speedSub
    ].join(' ').toLowerCase().includes(q));
    $('searchCount').textContent = `Search results: ${a.length}`;
    renderWorkouts(a, $('searchResults'));
}
$('searchInput').oninput = renderSearch;
$('searchCategory').onchange = renderSearch;
$('searchOutcome').onchange = renderSearch;
/* ========================================
   30. Profile
======================================== */
// 운동별 1RM: 계정 프로필에 저장하여 백업 및 동기화에 포함
function rmKey(v){return String(v||'').trim().replace(/\s+/g,' ').toUpperCase();}
// 날짜별 기준 중량: 기존 날짜 미상 값은 오늘 기준으로 이전
function rmHistory(){const h=JSON.parse(JSON.stringify(profile.oneRMHistory||{}));for(const [k,v] of Object.entries(profile.oneRM||{})){if(!Object.prototype.hasOwnProperty.call(h,k)&&Number(v)>0)h[k]=[{date:today(),value:Number(v),source:'legacy'}];}return h;}
function rmAt(k,date,h=rmHistory()){return (h[rmKey(k)]||[]).filter(x=>x.date<=date).sort((a,b)=>b.date.localeCompare(a.date))[0]?.value??null;}
function rmPut(h,k,date,value,source){h[k]=[...(h[k]||[]).filter(x=>x.date!==date),{date,value,source}].sort((a,b)=>a.date.localeCompare(b.date));}
function saveRMHistory(h){const maxima={};for(const k of Object.keys(h)){const v=rmAt(k,today(),h);if(v!=null)maxima[k]=v;}const p={...profile,oneRM:maxima,oneRMHistory:h};accountStore.setItem('trainingProfile',JSON.stringify(p));profile=p;}
function renderOneRM(){
 const list=$('rmList');if(!list)return;const ko=document.documentElement.lang==='ko',t=(k,e)=>ko?k:e,h=rmHistory();
 $('rmTitle').textContent=t('운동별 1RM','Exercise 1RM');$('rmNameLabel').textContent=t('운동 이름','Exercise');$('rmDateLabel').textContent=t('적용 날짜','Effective date');$('rmSave').textContent=t('1RM 저장','Save 1RM');if(!$('rmDate').value)$('rmDate').value=today();
 const keys=Object.keys(h).sort();$('rmExercises').replaceChildren(...[...new Set([...keys,...workouts.filter(w=>w.category==='Weights').map(w=>rmKey(w.exercise)).filter(Boolean)])].map(k=>{const o=document.createElement('option');o.value=k;return o;}));
 list.replaceChildren();for(const k of keys){const rows=h[k];if(!rows.length)continue;const d=document.createElement('details'),head=document.createElement('summary');head.style.cssText='padding:14px 0;font-weight:700';head.textContent=k+' · '+(rmAt(k,today(),h)??'—')+' kg · PB '+Math.max(...rows.map(x=>x.value))+' kg';d.append(head);for(const x of [...rows].reverse()){const row=document.createElement('div');row.style.cssText='display:flex;align-items:center;gap:8px;padding:8px 0';const label=document.createElement('span');label.style.flex='1';label.textContent=x.date+' · '+x.value+' kg · '+(x.source==='auto'?t('자동','Auto'):x.source==='legacy'?t('기존값 (날짜 미상)','Legacy (date unknown)'):t('수동','Manual'));const edit=document.createElement('button');edit.type='button';edit.className='secondary-button';edit.textContent=t('수정','Edit');edit.onclick=()=>{$('rmName').value=k;$('rmDate').value=x.date;$('rmValue').value=x.value;$('rmValue').focus();};row.append(label,edit);d.append(row);}list.append(d);}
}
$('rmSave').onclick=()=>{const k=rmKey($('rmName').value),v=Number($('rmValue').value),date=$('rmDate').value;if(!k||!date||date>today()||!Number.isFinite(v)||v<=0)return alert('Check exercise, date and weight.');try{const h=rmHistory();rmPut(h,k,date,v,'manual');saveRMHistory(h);renderOneRM();}catch(e){alert('Unable to save 1RM.');}};
$('rmName').addEventListener('change',()=>{$('rmValue').value=rmAt($('rmName').value,$('rmDate').value)??'';});
// 자동 비율은 입력칸의 제안값으로 표시하고 수동 입력을 우선 저장
function rmSuggest(){const date=$('date').value;const pairs=[[$('weight'),$('maxPercent'),$('exercise').value],...Array.from($('extraWeightRows').children).map(el=>[el.querySelector('[data-field=weight]'),el.querySelector('[data-field=percent]'),$('exercise').value]),...Array.from($('supersetRows').children).map(el=>[el.querySelector('[data-field=weight]'),el.querySelector('[data-field=percent]'),$('supersetExercise').value])];for(const [w,p,k] of pairs){const base=rmAt(k,date),v=Number(w.value);p.placeholder=base&&w.value&&Number.isFinite(v)?(v/base*100).toFixed(1)+'% (AUTO)':'EX. 80';}}
function rmFill(w){if(w.category==='Weights'&&w.maxPercent==null){const base=rmAt(w.exercise,w.date);if(base)w.maxPercent=Number((w.weight/base*100).toFixed(1));}return w;}
document.addEventListener('input',rmSuggest);document.addEventListener('change',rmSuggest);
// 언어 변경 시 1RM 카드 갱신
new MutationObserver(renderOneRM).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
// 프로필 불러오기
function loadProfile() {
    renderOneRM();
    for (const k of [
        'Name', 'Height', 'Weight', 'Goal'
    ])
        $('profile' + k).value = profile[k.toLowerCase()] ?? '';
}
// 프로필 저장
function saveProfile() {
    const p = {...profile};
    for (const k of [
        'Name', 'Height', 'Weight', 'Goal'
    ])
        p[k.toLowerCase()] = $('profile' + k).value;
    try {
        accountStore.setItem('trainingProfile', JSON.stringify(p));
        profile = p;
        alert('Profile saved.');
    }
    catch {
        alert('Unable to save profile.');
    }
}

// JSON 백업 내보내기
function exportData() {
    const u = URL.createObjectURL(new Blob([
        JSON.stringify({
            version: 8, workouts, profile, sleepRecords
        }, null, 2)
    ], {
        type: 'application/json'
    })), a = document.createElement('a');
    a.href = u;
    a.download = `training-backup-${today()}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
}
// 수면 전용 병합: 기존 훈련 및 프로필을 변경하지 않고 계정 저장소로 동기화
function parseSleepCSV(text){
 const rows=[];let row=[],cell='',quoted=false; text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(!quoted&&c===','){row.push(cell);cell='';}else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}else cell+=c;}
 if(quoted)throw Error('Invalid CSV');if(cell||row.length){row.push(cell);rows.push(row);}const headers=(rows.shift()||[]).map(x=>x.trim());return rows.filter(r=>r.some(x=>x.trim())).map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]??''])));
}
function normalizeSleepImport(data){
 const source=data.sleepRecords??data.sleep??data.records??data;const rows=Array.isArray(source)?source:Object.entries(source).map(([date,r])=>({...r,date}));
 const result={};let skipped=0,duplicates=0;const num=v=>v==null||String(v).trim()===''?null:Number(v);
 for(const raw of rows){if(!raw||typeof raw!=='object'){skipped++;continue;}const r=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k.toLowerCase().replace(/[ _-]/g,''),v]));const date=String(r.date??r['날짜']??'').trim();const dt=new Date(date+'T00:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(+dt)||dt.toISOString().slice(0,10)!==date){skipped++;continue;}
 let score=num(r.score??r.sleepscore??r['수면점수']);let minutes=num(r.minutes??r.sleepminutes??r.durationminutes??r.sleepdurationminutes??r['수면시간(분)']);const hours=num(r.hours??r.sleephours??r.durationhours??r['수면시간(시간)']);if(minutes===null&&hours!==null)minutes=Math.round(hours*60);if(score!==null&&(!Number.isInteger(score)||score<0||score>100))score=null;if(minutes!==null&&(!Number.isInteger(minutes)||minutes<0||minutes>1440))minutes=null;if(score===null&&minutes===null){skipped++;continue;}if(result[date])duplicates++;result[date]={...result[date],...(score!==null?{score}:{}),...(minutes!==null?{minutes}:{})};}
 return {result,skipped,duplicates};
}
function mergeSleepImport(data){
 const {result,skipped,duplicates}=normalizeSleepImport(data);const overwrite=$('sleepImportPolicy').value==='overwrite',ko=document.documentElement.lang==='ko';const next={...sleepRecords};let added=0,updated=0,unchanged=0;
 for(const [date,r] of Object.entries(result)){const old=next[date];const value={...old};for(const k of ['score','minutes'])if(r[k]!=null&&(overwrite||value[k]==null))value[k]=r[k];if(!old)added++;else if(JSON.stringify(old)!==JSON.stringify(value))updated++;else unchanged++;next[date]=value;}
 const msg=ko?`신규 ${added}일 / 수정 ${updated}일 / 유지 ${unchanged}일 / 제외 ${skipped}행 / 파일 내 중복 ${duplicates}행`:`New ${added} / Updated ${updated} / Kept ${unchanged} / Skipped ${skipped} / File duplicates ${duplicates}`;
 if(!added&&!updated)return alert(msg);if(!confirm(msg+'\n'+(ko?'수면 데이터만 병합할까?':'Merge sleep data only?')))return;
 accountStore.setItem('athlogSleep',JSON.stringify(next));sleepRecords=next;renderAll();alert(msg);
}
$('sleepImportFile').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;const text=await f.text();mergeSleepImport(/\.csv$/i.test(f.name)?parseSleepCSV(text):JSON.parse(text.replace(/^\uFEFF/,'')));}catch(err){alert('Sleep import failed: '+err.message);}finally{e.target.value='';}};
function sleepImportLanguage(){const ko=document.documentElement.lang==='ko';$('sleepImportLabel').textContent=ko?'수면 데이터 가져오기 (CSV / JSON)':'Import sleep data (CSV / JSON)';$('sleepImportPolicy').options[0].textContent=ko?'기존 값 유지':'Keep existing values';$('sleepImportPolicy').options[1].textContent=ko?'기존 값 덮어쓰기':'Overwrite existing values';}new MutationObserver(sleepImportLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});sleepImportLanguage();
$('importFile').onchange = async (e) => {
    try {
        const file = e.target.files[0];
        if (!file)
            return;
        const d = JSON.parse((await file.text()).replace(/^\uFEFF/,''));
        if (!Array.isArray(d.workouts) && (d.sleepRecords || d.sleep || d.importMode === 'sleep')) { mergeSleepImport(d); return; }
        if(Array.isArray(d.workouts)) d.workouts=d.workouts.map(normalizeCategory);
        if (!Array.isArray(d.workouts) || !d.workouts.every(w => w && (typeof w.id === 'string' || typeof w.id === 'number') && typeof w.exercise === 'string' && typeof w.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w.date) && categories.includes(w.category) && [
            'weight', 'reps', 'sets', 'time', 'rpe'
        ].every(k => (k === 'time' && w.category === 'Speed' && w[k] === null) || (Number.isFinite(w[k]) && w[k] >= 0)) && (w.failed == null || typeof w.failed === 'boolean') && (!w.failed || (w.category === 'Speed' && w.time === 0)) && (w.reaction == null || (Number.isFinite(w.reaction) && w.reaction >= 0 && (w.failed || w.time === null || w.reaction < w.time)))))
            throw Error();
        // 과거 기록 병합: 기존 프로필과 수면 데이터는 변경하지 않음
        if (d.importMode === 'merge') {
            const seen = new Set(workouts.map(w => String(w.id)));
            const added = d.workouts.filter(w => { const id=String(w.id); if(seen.has(id)) return false; seen.add(id); return true; });
            if (!confirm(`Add ${added.length} records? Skip ${d.workouts.length-added.length} duplicates. Existing data will be kept.`)) return;
            if (!added.length) return alert('No new records.');
            if (!persist([...added, ...workouts])) return;
            renderAll();
            alert(`Imported ${added.length} records.`);
            return;
        }
        if (!confirm('Replace current data with this backup?'))
            return;
        const next = d.workouts.map(w => ({
            ...w, failed: w.failed === true, failurePosition: w.failed ? String(w.failurePosition || '') : '', reaction: w.reaction ?? null, netTime: w.category === 'Speed' && !w.failed && Number.isFinite(w.time) && w.reaction != null ? Number((w.time - w.reaction).toFixed(3)) : null
        }));
        if (!persist(next))
            return;
        sleepRecords = d.sleepRecords && typeof d.sleepRecords === 'object' && !Array.isArray(d.sleepRecords) ? d.sleepRecords : {}; accountStore.setItem('athlogSleep', JSON.stringify(sleepRecords));
        profile = d.profile && typeof d.profile === 'object' ? d.profile : {};
        accountStore.setItem('trainingProfile', JSON.stringify(profile));
        resetForm();
        loadProfile();
        renderAll();
        alert('Data restored.');
    }
    catch {
        alert('Check the backup file or browser storage.');
    }
    finally {
        e.target.value = '';
    }
};

// 전체 화면 갱신
function renderAll() {
    window.race44?.refresh();
    renderOneRM();
    renderHome();
    renderCalendar();
    renderStatistics();
    renderSearch();
    $('profileRecordCount').textContent = `Saved workouts: ${workouts.length}`;
}


// 루트 홀드 좌표: 히트맵과 실수 입력에 사용
const errorPoints = [
  {
    "id": "H01",
    "x": 430,
    "y": 1590
  },
  {
    "id": "H02",
    "x": 445,
    "y": 1555
  },
  {
    "id": "H03",
    "x": 347,
    "y": 1457
  },
  {
    "id": "H04",
    "x": 248,
    "y": 1345
  },
  {
    "id": "H05",
    "x": 316,
    "y": 1250
  },
  {
    "id": "H06",
    "x": 360,
    "y": 1180
  },
  {
    "id": "H07",
    "x": 308,
    "y": 1090
  },
  {
    "id": "H08",
    "x": 379,
    "y": 974
  },
  {
    "id": "H09",
    "x": 411,
    "y": 879
  },
  {
    "id": "H10",
    "x": 269,
    "y": 798
  },
  {
    "id": "H11",
    "x": 294,
    "y": 718
  },
  {
    "id": "H12",
    "x": 232,
    "y": 684
  },
  {
    "id": "H13",
    "x": 313,
    "y": 570
  },
  {
    "id": "H14",
    "x": 248,
    "y": 495
  },
  {
    "id": "H15",
    "x": 300,
    "y": 430
  },
  {
    "id": "H16",
    "x": 282,
    "y": 391
  },
  {
    "id": "H17",
    "x": 185,
    "y": 312
  },
  {
    "id": "H18",
    "x": 346,
    "y": 215
  },
  {
    "id": "H19",
    "x": 412,
    "y": 135
  },
  {
    "id": "H20",
    "x": 314,
    "y": 87
  },
  {
    "id": "F01",
    "x": 430,
    "y": 1734
  },
  {
    "id": "F02",
    "x": 349,
    "y": 1635
  },
  {
    "id": "F03",
    "x": 249,
    "y": 1554
  },
  {
    "id": "F04",
    "x": 380,
    "y": 1314
  },
  {
    "id": "F05",
    "x": 267,
    "y": 1010
  },
  {
    "id": "F06",
    "x": 413,
    "y": 1002
  },
  {
    "id": "F07",
    "x": 313,
    "y": 924
  },
  {
    "id": "F08",
    "x": 214,
    "y": 910
  },
  {
    "id": "F09",
    "x": 359,
    "y": 494
  },
  {
    "id": "F10",
    "x": 415,
    "y": 425
  },
  {
    "id": "F11",
    "x": 349,
    "y": 361
  },
  {
    "id": "W01",
    "x": 348,
    "y": 1550
  },
  {
    "id": "W02",
    "x": 271,
    "y": 876
  },
  {"id": "TOP", "x": 335, "y": -42},
  {
    "id": "W03",
    "x": 271,
    "y": 266
  }
];
let draftErrors = [], heatRecords = [], errorSelected = null, heatSelected = null;
let errorLimb = '', errorType = '';
// 실수 기록 유효성 확인
function validErrors(a) {
    return Array.isArray(a) ? a.filter(e => e && errorPoints.some(p => p.id === e.hold) && ['H','F'].includes(e.limb) && (e.hold !== 'TOP' || e.limb === 'H') && ['MISS','SLIP'].includes(e.type) && (!e.hold.startsWith('W') || (e.limb === 'F' && e.type === 'SLIP'))).map(e => ({hold:e.hold,limb:e.limb,type:e.type})) : [];
}
// 루트 SVG 초기화
function initErrorWall(id) {
    const root = $('errorWallTemplate').content.cloneNode(true);
    // Expand image references to avoid browser-specific SVG use rendering.
    const svg = root.querySelector('svg');
    for (const use of svg.querySelectorAll('use')) {
        const asset = svg.querySelector(use.getAttribute('href'));
        if (!asset) continue;
        const img = asset.cloneNode(true);
        img.removeAttribute('id');
        img.setAttribute('transform', use.getAttribute('transform'));
        img.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', asset.getAttribute('href'));
        use.replaceWith(img);
    }
    // Two columns: lower route on left, upper route on right.
    const ns = 'http://www.w3.org/2000/svg';
    const make = (tag, attrs) => {
        const el = document.createElementNS(ns, tag);
        for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
        return el;
    };
    svg.setAttribute('viewBox', '0 0 844 1037');
    const left = make('g', {transform:'translate(-130 -755)'});
    const right = make('g', {transform:'translate(304 85)'});
    const children = [...svg.children];
    for (const el of children) {
        if (el.localName === 'defs' || el.id === 'targets') continue;
        if (el.localName === 'path' || (el.localName === 'rect' && el.getAttribute('height') === '1792')) {
            el.remove(); continue;
        }
        const t = el.getAttribute('transform') || '';
        const match = t.match(/translate\(\s*[-.\d]+[ ,]+([-.\d]+)/);
        const y = match ? Number(match[1]) : Number(el.getAttribute('y'));
        (y >= 755 ? left : right).append(el);
    }
    const bg = (x,h) => make('rect',{x,y:0,width:410,height:h,rx:8,fill:id==='errorHeatWall'?'var(--heat-wall)':'var(--card)'});
    const targets = svg.querySelector('#targets');
    svg.insertBefore(bg(0,1037),targets);
    svg.insertBefore(bg(434,840),targets);
    svg.insertBefore(left,targets);
    svg.insertBefore(right,targets);
    right.prepend(make('rect',{x:285,y:-72,width:100,height:60,rx:5,fill:'#00a6ed'}));
    const topLabel = make('text',{x:335,y:-32,'text-anchor':'middle','font-size':28,'font-weight':700,fill:'white'});
    topLabel.textContent = 'TOP';
    right.append(topLabel);
    const map = new Map();
    root.querySelectorAll('[id]').forEach(e => {
        map.set(e.id, id + '-' + e.id);
        e.id = id + '-' + e.id;
    });
    root.querySelectorAll('*').forEach(e => {
        for (const a of [...e.attributes]) {
            let v = a.value;
            for (const [old, next] of map) {
                if (v === '#' + old) v = '#' + next;
                v = v.replaceAll('url(#' + old + ')', 'url(#' + next + ')');
            }
            if (v !== a.value) e.setAttribute(a.name, v);
        }
    });
    $(id).append(root);
}
// 홀드 색상 및 클릭 처리
function paintErrorWall(id, source, click) {
    const target = $(id+'-targets');
    target.innerHTML = errorPoints.map(p => {
        const n = source.filter(e => e.hold===p.id).length;
        const custom=id==='errorHeatWall'&&source.heatMetrics?.[p.id];
        const c = custom ? custom.color : ['transparent','#ffd60a','#ff9500','#ff453a'][Math.min(3,n)];
        const label=custom?custom.label:n;
        const transform = p.y >= 755 ? 'translate(-130 -755)' : 'translate(304 85)';
        if (p.id === 'TOP') return `<g data-id="TOP" role="button" tabindex="0" aria-label="TOP" transform="${transform}"><rect x="285" y="-72" width="100" height="60" rx="5" fill="${c}" fill-opacity=".65"/>${label?`<text x="390" y="-42" fill="white" font-size="24">${label}</text>`:''}</g>`;
        return `<g transform="${transform}" data-id="${p.id}" role="button" tabindex="0" aria-label="${p.id}"><circle cx="${p.x}" cy="${p.y}" r="${p.id[0]==='F'?15:25}" fill="${c}" fill-opacity=".65"/><circle cx="${p.x}" cy="${p.y}" r="${p.id[0]==='F'?19:27}" fill="transparent"/>${label?`<text pointer-events="none" x="${p.x}" y="${p.y-24}" fill="white" stroke="black" stroke-width=".7" font-size="18" text-anchor="middle">${label}</text>`:''}</g>`;
    }).join('');
    target.querySelectorAll('g').forEach(g=>{g.onclick=()=>click(g.dataset.id);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click(g.dataset.id);}}});
}
// 초기화 이전에 공통 실패 정보 함수를 전역 스크립트에 선언한다.
// V34.2 실패 정보 버튼: 저장용 select 값과 선택 색상을 동기화한다.
function syncFailureButtons(select, box){if(!box || !box.classList.contains('failure-status-buttons'))return;box.querySelectorAll('button').forEach(b=>{const active=b.dataset.status===select.value;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});}
function makeFailureButtons(select, change){const box=document.createElement('div');box.className='error-controls failure-status-buttons';for(const [v,l] of [['unknown','NOT ANALYZED'],['clean','CLEAN'],['recorded','FAILURE LOCATION']]){const b=document.createElement('button');b.type='button';b.dataset.status=v;b.textContent=l;b.onclick=()=>{select.value=v;change();syncFailureButtons(select,box);};box.append(b);}select.after(box);select.hidden=true;syncFailureButtons(select,box);return box;}
// 추가 시도마다 독립적인 실패 정보와 홀드 기록을 유지한다.
function setupQueuedFailure(row){
 const get=k=>row.querySelector('[data-field='+k+']'), select=get('status'), details=get('errorDetails');
 row.failureErrors=[];const wall=get('wall');wall.id='queued-error-'+newWeightId();initErrorWall(wall.id);
 row.renderFailure=()=>{syncFailureButtons(select,select.nextElementSibling);get('errorCount').textContent=row.failureErrors.length;get('errors').replaceChildren();row.failureErrors.forEach((e,i)=>{const li=document.createElement('li');li.textContent=e.hold+' · '+e.limb+' · '+e.type+' ';const b=document.createElement('button');b.type='button';b.className='delete';b.textContent='Delete';b.onclick=()=>{row.failureErrors.splice(i,1);row.renderFailure();};li.append(b);get('errors').append(li);});paintErrorWall(wall.id,row.failureErrors,id=>openErrorDialog(id,row));};
 makeFailureButtons(select,()=>{if(select.value!=='recorded'&&row.failureErrors.length){if(!confirm('Clear recorded errors?'))select.value='recorded';else row.failureErrors=[];}details.open=select.value==='recorded';row.renderFailure();});row.renderFailure();
}
// 입력 중인 실수 목록 표시
function renderDraftErrors() {
    $('errorSection').hidden = $('category').value !== 'Speed' || $('speedType').value === 'partial';
    syncFailureButtons($('errorStatus'), $('errorStatus').nextElementSibling);
    $('errorCount').textContent=draftErrors.length;
    $('errorEntries').innerHTML=draftErrors.map((e,i)=>`<li>${e.hold} · ${e.limb==='H'?'Hand':'Foot'} · ${e.type} <button type="button" class="delete" data-index="${i}">Delete</button></li>`).join('');
    $('errorEntries').querySelectorAll('button').forEach(b=>b.onclick=()=>{draftErrors.splice(Number(b.dataset.index),1);renderDraftErrors();});
    paintErrorWall('errorInputWall',draftErrors,openErrorDialog);
}
// 실수 유형 및 사용 부위 선택
function errorChoices(id, values, current, set) {
    $(id).replaceChildren();
    for(const v of values){const b=document.createElement('button');b.type='button';b.textContent=({H:'Hand',F:'Foot'}[v]||v);b.classList.toggle('active',v===current);b.onclick=()=>{set(v);refreshErrorChoices();};$(id).append(b);}
}
function refreshErrorChoices(){const wall=errorSelected.startsWith('W');errorChoices('errorLimbs',wall?['F']:errorSelected==='TOP'?['H']:['H','F'],errorLimb,v=>errorLimb=v);errorChoices('errorTypes',wall?['SLIP']:['MISS','SLIP'],errorType,v=>errorType=v);}
let queuedErrorTarget=null;
function openErrorDialog(id, target=null){queuedErrorTarget=target;errorSelected=id;errorLimb=id.startsWith('W')?'F':id==='TOP'?'H':'';errorType=id.startsWith('W')?'SLIP':'';$('errorTitle').textContent=id;refreshErrorChoices();$('errorDialog').showModal();}
$('errorAdd').onclick=()=>{if(!errorLimb||!errorType)return alert('Select a body part and error type.');if(queuedErrorTarget){queuedErrorTarget.failureErrors.push({hold:errorSelected,limb:errorLimb,type:errorType});queuedErrorTarget.querySelector('[data-field=status]').value='recorded';queuedErrorTarget.renderFailure();queuedErrorTarget=null;$('errorDialog').close();return;}draftErrors.push({hold:errorSelected,limb:errorLimb,type:errorType});$('errorStatus').value='recorded';$('errorDialog').close();renderDraftErrors();};
$('errorCancel').onclick=()=>{queuedErrorTarget=null;$('errorDialog').close();};
$('errorStatus').onchange=()=>{if($('errorStatus').value!=='recorded'&&draftErrors.length){if(!confirm('Clear recorded errors?')){$('errorStatus').value='recorded';renderDraftErrors();return;}draftErrors=[];}$('errorExpand').open=$('errorStatus').value==='recorded';renderDraftErrors();};
// 실수 히트맵 집계 및 표시
// 히트맵: 명시적으로 확인된 홀드 도달 기록만 분모에 사용한다.
function renderErrorHeat(records=heatRecords){
 heatRecords=records;
 const ko=document.documentElement.lang==='ko', t=(a,b)=>ko?a:b;
 const days=Number($('heatPeriod').value), cutoff=new Date();cutoff.setDate(cutoff.getDate()-days+1);
 const rows=(customRange?filtered():workouts).filter(w=>w.category==='Speed'&&(customRange||!days||(w.date>=dateString(cutoff)&&w.date<=today()))&&($('heatLoad').value==='ALL'||(w.speedLoadMode||'normal')===$('heatLoad').value)&&($('heatKind').value==='ALL'||typeOf(w)===$('heatKind').value));
 const analyzed=w=>w.errorStatus==='clean'||w.errorStatus==='recorded'&&validErrors(w.errors).length>0||validErrors(w.errors).length>0;
 const match=e=>($('errorLimbFilter').value==='ALL'||e.limb===$('errorLimbFilter').value)&&($('errorTypeFilter').value==='ALL'||e.type===$('errorTypeFilter').value);
 const rate=$('heatMode').value==='rate', all=rows.flatMap(w=>validErrors(w.errors).filter(match));
 function calc(id,rs){const eligible=rs.filter(w=>analyzed(w)&&Array.isArray(w.heatReached)&&w.heatReached.includes(id));const hits=eligible.filter(w=>validErrors(w.errors).some(e=>e.hold===id&&match(e))).length;const events=rs.flatMap(w=>validErrors(w.errors).filter(e=>e.hold===id&&match(e)));return {n:eligible.length,hits,events,p:eligible.length?100*hits/eligible.length:null};}
 const colors=['#777','#60a5fa','#34d399','#ffd60a','#ff9500','#ff453a','#bf5af2'];const color=p=>p===null?'transparent':colors[p===0?0:p<5?1:p<10?2:p<20?3:p<30?4:p<50?5:6];
 const metrics=Object.fromEntries(errorPoints.map(({id})=>[id,calc(id,rows)]));all.heatMetrics=Object.fromEntries(Object.entries(metrics).map(([id,m])=>[id,{color:rate?color(m.p):['transparent','#ffd60a','#ff9500','#ff453a'][Math.min(3,m.events.length)],label:rate?(m.p===null?'':m.p.toFixed(0)+'%'):m.events.length}]));
 // 실제 히트맵 색상과 동일한 범례 표시
 const legend=rate?[["transparent",t('미확인','Unknown')],...colors.map((c,i)=>[c,['0%','0–<5%','5–<10%','10–<20%','20–<30%','30–<50%','≥50%'][i]])]:[['#ffd60a',t('1회','1')],['#ff9500',t('2회','2')],['#ff453a',t('3회 이상','3+')]];
 $('heatLegend').replaceChildren(...legend.map(([c,label])=>{const item=document.createElement('span');item.className='heat-key';const dot=document.createElement('i');dot.style.backgroundColor=c;item.append(dot,document.createTextNode(label));return item;}));
 $('errorSummary').textContent=`${t('분석된 시도','Analyzed attempts')} ${rows.filter(analyzed).length}/${rows.length} · ${t('도달 확인','Reach verified')} ${rows.filter(w=>Array.isArray(w.heatReached)&&analyzed(w)).length} · ${t('실수','Errors')} ${all.length}`;
 const pct=p=>p===null?'—':p.toFixed(1)+'%';
 function detail(id){heatSelected=id;const m=metrics[id];if(!m)return;const sample=m.n===0?t('데이터 없음','No data'):m.n<10?t('표본 부족','Small sample'):m.n<30?t('참고 가능','Indicative'):m.n<100?t('표본 확보','Moderate sample'):t('충분한 표본','Large sample');const now=new Date(),d30=new Date(now),d60=new Date(now);d30.setDate(now.getDate()-29);d60.setDate(now.getDate()-59);const recent=calc(id,rows.filter(w=>w.date>=dateString(d30)&&w.date<=today())),prior=calc(id,rows.filter(w=>w.date>=dateString(d60)&&w.date<dateString(d30)));const weeks=new Map();for(const w of rows){const d=new Date(w.date+'T12:00:00');d.setDate(d.getDate()-(d.getDay()+6)%7);const k=dateString(d);if(!weeks.has(k))weeks.set(k,[]);weeks.get(k).push(w);}const trend=[...weeks].sort().map(([k,v])=>[k,calc(id,v)]).filter(x=>x[1].p!==null);$('errorDetail').innerHTML=`<h3>${esc(id)}</h3><div class="metrics">${metric(t('도달','Reached'),m.n)}${metric(t('실수 횟수','Errors'),m.events.length)}${metric(t('실수율','Error rate'),pct(m.p))}</div><p>MISS ${m.events.filter(e=>e.type==='MISS').length} · SLIP ${m.events.filter(e=>e.type==='SLIP').length} · ${sample}</p><p>${t('최근 30일','Recent 30 days')} ${pct(recent.p)} / ${t('이전 30일','Previous 30 days')} ${pct(prior.p)} · ${recent.p===null||prior.p===null?'—':(recent.p-prior.p).toFixed(1)+'%p'}</p><h4>${t('주차별 실수율','Weekly error rate')}</h4>${trend.map(([k,v])=>bar(k+' · '+pct(v.p)+' ('+v.n+')',v.p,'#79b4ff')).join('')||'—'}`;}
 paintErrorWall('errorHeatWall',all,detail);if(heatSelected)detail(heatSelected);
 const ranked=Object.entries(metrics).filter(([id,m])=>rate?m.n>=10&&m.hits:m.events.length).sort((a,b)=>rate?b[1].p-a[1].p:b[1].events.length-a[1].events.length);$('heatRanking').innerHTML='<h3>'+t('취약 홀드 순위','Weak hold ranking')+'</h3>'+ (rate?'<p>'+t('도달 10회 이상만 순위에 포함','Minimum 10 verified reaches')+'</p>':'')+(ranked.slice(0,10).map(([id,m],i)=>`<p>${i+1}. ${esc(id)} · ${rate?pct(m.p):m.events.length} · MISS ${m.events.filter(e=>e.type==='MISS').length} / SLIP ${m.events.filter(e=>e.type==='SLIP').length}</p>`).join('')||'—');
 const sel=$('heatAttempt'),old=sel.value;sel.replaceChildren(new Option(t('시도 선택','Select attempt'),''));rows.slice().sort((a,b)=>b.date.localeCompare(a.date)).forEach((w,i)=>sel.add(new Option(`${w.date} · ${w.speedSub||typeOf(w)} · ${w.time||w.attemptCode||'—'} · #${i+1}`,String(w.id))));if([...sel.options].some(o=>o.value===old))sel.value=old;
}
for(const id of ['heatMode','heatLoad','heatKind','heatPeriod'])$(id).onchange=()=>renderErrorHeat();
$('heatEdit').onclick=()=>{const w=workouts.find(x=>String(x.id)===$('heatAttempt').value);if(!w)return;const d=document.createElement('dialog');d.style.cssText='background:#1c1c1e;color:white;border:1px solid #555;border-radius:16px;width:min(90%,500px);max-height:85vh';const reached=new Set(w.heatReached||[]),errors=validErrors(w.errors);d.innerHTML='<h3>Reached holds</h3><p>Select only attempted holds, including error locations.</p><div style="display:grid;grid-template-columns:repeat(4,1fr)">'+errorPoints.map(p=>`<label><input style="width:auto" type="checkbox" value="${p.id}" ${reached.has(p.id)?'checked':''}>${p.id}</label>`).join('')+'</div><h3>실수 / Errors</h3><select data-hold>'+errorPoints.map(p=>`<option>${p.id}</option>`).join('')+'</select><select data-limb><option>H</option><option>F</option></select><select data-type><option>MISS</option><option>SLIP</option></select><button type="button" class="secondary-button" data-add>＋</button><div data-errors></div><label><input type="checkbox" style="width:auto" data-confirm>실수 분석 완료 / Analysis complete</label><button type="button" class="primary" data-save>Save / 저장</button><button type="button" class="cancel-button" data-cancel>Cancel</button>';const q=x=>d.querySelector(x);function list(){q('[data-errors]').replaceChildren(...errors.map((e,i)=>{const b=document.createElement('button');b.type='button';b.className='secondary-button';b.textContent=e.hold+' '+e.limb+' '+e.type+' ×';b.onclick=()=>{errors.splice(i,1);list();};return b;}));}list();q('[data-confirm]').checked=analyzedForEdit(w);q('[data-add]').onclick=()=>{const e={hold:q('[data-hold]').value,limb:q('[data-limb]').value,type:q('[data-type]').value};if(!validErrors([e]).length)return alert('Invalid hold / error combination');errors.push(e);list();};q('[data-save]').onclick=()=>{const ids=[...d.querySelectorAll('input[value]:checked')].map(x=>x.value);if(errors.some(e=>!ids.includes(e.hold)))return alert('Select all error holds as reached.');const next={...w,heatReached:ids,errors,errorStatus:errors.length?'recorded':q('[data-confirm]').checked?'clean':'unknown'};if(persist(workouts.map(x=>x===w?next:x))){d.close();renderAll();}};q('[data-cancel]').onclick=()=>d.close();d.onclose=()=>d.remove();document.body.append(d);d.showModal();};
function analyzedForEdit(w){return w.errorStatus==='clean'||validErrors(w.errors).length>0;}
$('errorLimbFilter').onchange=()=>renderErrorHeat();
$('errorTypeFilter').onchange=()=>renderErrorHeat();
initErrorWall('errorInputWall');initErrorWall('errorHeatWall');
$('category').addEventListener('change',renderDraftErrors);

let sleepRecords=load('athlogSleep',{}),calendarMode='training';
// 종목별 운동 일수 및 수면 표시
function countDays(c){return new Set(workouts.filter(w=>w.category===c).map(w=>w.date)).size;}
function sleepBadge(r,mode){const score=mode==='score',v=score?r.score:r.minutes;const limits=score?[90,80,70]:[480,420,360];if(v==null)return '--';const i=v>=limits[0]?0:v>=limits[1]?1:v>=limits[2]?2:3;return `<span class="sleep-tone tone-${i}">${score?esc(r.score)+' pts':sleepText(r)}</span>`;}
function sleepText(r){return `${Math.floor(r.minutes/60)}h ${r.minutes%60}m`;}
function syncSleep(force=false){const r=sleepRecords[$('date').value];$('sleepScore').value=r?.score??'';$('sleepHours').value=r?.minutes!=null?Math.floor(r.minutes/60):'';$('sleepMinutes').value=r?.minutes!=null?r.minutes%60:'';if($('dailyWeight'))$('dailyWeight').value=r?.weight??'';const locked=force||(!r&&!editingId);$('sleepGate').hidden=!locked;$('sessionFields').hidden=locked;$('sleepEdit').hidden=locked;}
$('date').addEventListener('change',()=>syncSleep());
$('sleepEdit').onclick=()=>syncSleep(true);
$('sleepContinue').onclick=()=>{const d=$('date').value,score=num('sleepScore'),h=num('sleepHours'),m=num('sleepMinutes');if(num('dailyWeight')!==null&&num('dailyWeight')<=0)return alert('Check body weight');if(!d||![score,h,m].every(v=>v===null||Number.isInteger(v))||score<0||score>100||h<0||m<0||m>59||h*60+m>1440)return alert('Enter a valid sleep score and duration.');const next={...sleepRecords,[d]:{...sleepRecords[d],score,weight:num('dailyWeight'),minutes:h===null&&m===null?null:(h??0)*60+(m??0)}};try{accountStore.setItem('athlogSleep',JSON.stringify(next));}catch{return alert('Unable to save sleep record.');}sleepRecords=next;syncSleep();renderCalendar();};
$('calendarModes').onclick=e=>{if(!e.target.dataset.mode)return;calendarMode=e.target.dataset.mode;for(const b of $('calendarModes').children)b.classList.toggle('active',b===e.target);renderCalendar();};

// 웨이트 세트 식별자 및 입력값 처리
function newWeightId(){return globalThis.crypto?.randomUUID?.()||Date.now()+Math.random().toString(36);}
function readRest(el){const v=el?.value.trim();return v?Number(v):null;}
function validWeightRow(r){return (r.maxPercent==null||(Number.isFinite(r.maxPercent)&&r.maxPercent>=0))&&(r.restSeconds==null||(Number.isInteger(r.restSeconds)&&r.restSeconds>=0))&&Number.isFinite(r.weight)&&r.weight>=0&&Number.isInteger(r.reps)&&r.reps>0&&Number.isInteger(r.sets)&&r.sets>0;}
function readWeightRow(el){const val=k=>{const v=el.querySelector(`[data-field="${k}"]`)?.value.trim();return v?Number(v):NaN;};return {weightEA:el.querySelector('[data-ea=weight]').checked,repsEA:el.querySelector('[data-ea=reps]').checked,weight:val('weight'),reps:val('reps'),sets:val('sets'),maxPercent:readRest(el.querySelector('[data-field=percent]')),restSeconds:readRest(el.querySelector('[data-field=rest]'))};}
function makeWeightRow(paired=false){const el=document.createElement('div');el.className='weight-extra';el.innerHTML=`<div class="row"><label>Weight (kg)<input inputmode="decimal" data-field="weight"></label><label>Reps<input inputmode="numeric" data-field="reps"></label>${paired?'':'<label>Sets<input inputmode="numeric" data-field="sets"></label>'}</div><div class="row"><label>% of 1RM<input type="number" min="0" step="any" inputmode="decimal" data-field="percent"></label>${paired?'':'<label>Rest between sets (s)<input type="number" min="0" step="1" inputmode="numeric" data-field="rest"></label>'}</div>${paired?'':'<button type="button" class="secondary-button">Delete</button>'}`;for(const k of ['weight','reps'])eaFlag(el.querySelector('[data-field='+k+']'),k);return el;}
// 웨이트 추가 입력 초기화
function clearWeightRows(){
 $('dlExercises').replaceChildren();
 setEA($('weight').closest('.row'),null);
 $('maxPercent').value='';$('restSeconds').value='';$('extraWeightRows').replaceChildren();$('supersetRows').replaceChildren();$('supersetFields').hidden=true;$('supersetExercise').value='';$('partnerRole').value='';$('toggleSuperset').textContent='＋ Add superset exercise';}
$('addWeightRow').onclick=()=>{
 const row=makeWeightRow(),partner=makeWeightRow(true);
 copyWeightRow(row,$('extraWeightRows').lastElementChild);
 if(!$('supersetFields').hidden)copyWeightRow(partner,$('supersetRows').lastElementChild);
 $('extraWeightRows').append(row);if(!$('supersetFields').hidden)$('supersetRows').append(partner);row.querySelector('button').onclick=()=>{const i=Array.from($('extraWeightRows').children).indexOf(row);$('supersetRows').children[i+1]?.remove();row.remove();};};
$('toggleSuperset').onclick=()=>{if(editingId)return alert('Edit existing records individually. Add new supersets in New workout.');const el=$('supersetFields');el.hidden=!el.hidden;$('toggleSuperset').textContent=el.hidden?'＋ Add superset exercise':'Cancel superset';$('supersetRows').replaceChildren();if(!el.hidden)for(let i=0;i<=$('extraWeightRows').children.length;i++)$('supersetRows').append(makeWeightRow(true));};

// 풀런 FNS 버튼 생성: 클릭 및 입력 연결
function addSpeedCodeButtons(input){
 const box=document.createElement('div');box.style.cssText='display:flex;gap:4px;margin-top:5px';box.className='speed-code-buttons';
 for(const code of ['F','N','S']){const b=document.createElement('button');b.type='button';b.textContent=code;b.style.cssText='flex:1;padding:6px 2px;min-height:30px';b.onclick=()=>{input.value=code;input.dispatchEvent(new Event('input',{bubbles:true}));};box.append(b);}input.closest('.row').after(box); const sync=()=>{const code=speedCode(input.value);for(const b of box.children)b.classList.toggle('active',b.textContent===code);}; input.addEventListener('input',sync);input.addEventListener('change',sync);sync();return box;
}
const mainSpeedButtons=addSpeedCodeButtons($('time'));
$('category').addEventListener('change',()=>{mainSpeedButtons.style.display=$('category').value==='Speed'?'flex':'none';});
// 추가 풀런 시도 번호 갱신
function renumberSpeedAttempts(){Array.from($('queuedSpeed').children).forEach((row,i)=>{row.querySelector('.attempt-number').textContent='ATTEMPT '+(i+2);row.querySelector('.attempt-time-label').textContent=(i+2)+' · Time (s)';});}
function renderSpeedQueue(){ $('queuedSpeed').replaceChildren(); }
$('addSpeedAttempt').onclick=()=>{
 const row=document.createElement('div');row.className='weight-extra';
 row.innerHTML=`<div class="attempt-number">ATTEMPT</div><div class="row"><label><span class="attempt-time-label">Time (s)</span><input data-field="time" type="text" inputmode="decimal" autocomplete="off" autocorrect="off" autocapitalize="characters" placeholder="5.450 / F / N / S"></label><label>Reaction time (0.01 s)<input data-field="reaction" inputmode="numeric" placeholder="18"></label><label>Net time (sec)<input data-field="net" readonly placeholder="Auto-calculated"></label></div><input type="hidden" data-field="location"><label>Failure info</label><select data-field="status"><option value="unknown">Not analyzed</option><option value="clean">Clean</option><option value="recorded">Failure location</option></select><details data-field="errorDetails"><summary>ERROR LOG (<span data-field="errorCount">0</span>)</summary><div class="error-wall" data-field="wall"></div><ul data-field="errors"></ul></details><label>Notes<input data-field="memo"></label><button type="button" class="secondary-button">Remove attempt</button>`;
 const get=k=>row.querySelector('[data-field='+k+']');
 const update=()=>{const t=get('time'),r=get('reaction'),code=speedCode(t.value);t.value=t.value.toUpperCase();r.disabled=!!code;if(code)r.value='';get('location').disabled=code!=='F';const a=Number(t.value),b=rtSeconds(Number(r.value));get('net').value=!code&&t.value.trim()&&r.value.trim()&&a>0&&b>=0&&b<a?(a-b).toFixed(3):'';};
 row.addEventListener('input',update);row.addEventListener('change',update);
 const marker={};speedQueue.push(marker);row.querySelector('.secondary-button').onclick=()=>{speedQueue.splice(speedQueue.indexOf(marker),1);row.remove();renumberSpeedAttempts();};
 $('queuedSpeed').append(row);window.race44.makeFields(row);setupQueuedFailure(row);renumberSpeedAttempts();addSpeedCodeButtons(get('time'));get('time').focus();
};
resetForm();
loadProfile();
renderAll();


// 운동 이름 자동완성
function installExerciseSuggestions(id, partner=false){
 const input=typeof id==='string'?$(id):id, box=document.createElement('div');
 box.className='exercise-suggestions'; box.hidden=true; input.after(box);
 input.setAttribute('autocomplete','off'); input.setAttribute('aria-autocomplete','list');
 let matches=[], active=-1;
 function close(){box.hidden=true;active=-1;}
 function choose(name){input.value=name;input.dispatchEvent(new Event('change',{bubbles:true}));close();}
 function paint(){box.replaceChildren();matches.forEach((name,i)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.className=i===active?'suggest-active':'';b.addEventListener('pointerdown',e=>e.preventDefault());b.onclick=()=>choose(name);box.append(b);});box.hidden=!matches.length;}
 function refresh(){const q=input.value.trim().replace(/\s+/g,' ').toUpperCase();active=-1;if(!q){close();return;}const category=partner?'Weights':$('category').value;matches=[...new Set(workouts.filter(w=>w.category===category).map(w=>String(w.exercise||'').trim().replace(/\s+/g,' ').toUpperCase()))].filter(n=>n.startsWith(q)&&n!==q).sort().slice(0,8);paint();}
 input.addEventListener('input',refresh);input.addEventListener('focus',refresh);input.addEventListener('blur',()=>setTimeout(close,150));
 input.addEventListener('keydown',e=>{if(box.hidden)return;if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();active=(active+(e.key==='ArrowDown'?1:active<0?0:-1)+matches.length)%matches.length;paint();}else if(e.key==='Enter'&&active>=0){e.preventDefault();choose(matches[active]);}else if(e.key==='Escape'){close();}});
 if(typeof id!=='string')return; $('category').addEventListener('change',close);$('workoutForm').addEventListener('reset',close);
}
installExerciseSuggestions('exercise');installExerciseSuggestions('supersetExercise',true);


function refreshRename(){const el=$('renameExercise'),old=el.value;el.replaceChildren(new Option('Select an exercise',''));const keys=[...new Set(workouts.filter(w=>w.category!=='Speed').map(w=>JSON.stringify([w.category,w.exercise])))].sort();for(const k of keys){const [c,n]=JSON.parse(k);el.add(new Option(c+' · '+n,k));}if(keys.includes(old))el.value=old;}
$('renameButton').onclick=()=>{const key=$('renameExercise').value,n=$('renameName').value.trim().replace(/\s+/g,' ').toUpperCase();if(!key||!n||!/^[\x20-\x7E]+$/.test(n))return alert('Select an exercise and enter a valid new name.');const [c,old]=JSON.parse(key);if(!confirm('Rename all matching records to '+n+'?'))return;const next=workouts.map(w=>w.category===c?{...w,exercise:w.exercise===old?n:w.exercise,...(w.supersetPartner===old?{supersetPartner:n}:{})}:w);if(persist(next)){if(editingId)resetForm();$('renameName').value='';renderAll();refreshRename();}};
refreshRename();
$('sessionNumber').addEventListener('change',()=>{const n=$('sessionNumber').value; $('sessionPeriod').value=workouts.find(w=>w.date===$('date').value&&String(w.sessionNumber)===n)?.sessionPeriod||({1:'Morning',2:'Afternoon',3:'Evening'}[n]);});
$('date').addEventListener('change',()=>{$('sessionNumber').dispatchEvent(new Event('change'));});

// Supabase 연결 설정: 인증 및 클라우드 데이터 연결
// 로그인 유지 설정: 켜면 로컬 저장소, 끄면 현재 브라우저 세션에만 인증 저장
const staySwitch=document.getElementById('staySignedIn');
staySwitch.checked=deltaDevLocal.getItem('deltaStaySignedIn')!=='0';
let staySignedIn=staySwitch.checked;
staySwitch.addEventListener('change',()=>{staySignedIn=staySwitch.checked;deltaDevLocal.setItem('deltaStaySignedIn',staySignedIn?'1':'0');if(!staySignedIn)deltaDevLocal.removeItem('deltaOfflineUser');deltaDevSession.removeItem('deltaOfflineUser');});
const authStorage={getItem(key){return (staySignedIn?deltaDevLocal:deltaDevSession).getItem(key);},setItem(key,value){const target=staySignedIn?deltaDevLocal:deltaDevSession;const other=staySignedIn?deltaDevSession:deltaDevLocal;target.setItem(key,value);other.removeItem(key);},removeItem(key){deltaDevLocal.removeItem(key);deltaDevSession.removeItem(key);}};
const client=window.supabase?.createClient('https://xoytsxtcenvcnedajkro.supabase.co','sb_publishable_Zzs8VYG2tjsaxJUDuQ_n6Q_3XXF5Dkj',{auth:{storageKey:"delta-dev-auth",storage:authStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
let signup=false, timer, channel, epoch=0, recovery=false;
const message=t=>$('authMessage').textContent=t, status=t=>{$('cloudStatus').textContent=t;$('resolveConflict').hidden=!conflict;$('cloudStatus').style.color=t==='Synced'?'#9ee4bd':'#e9c68a';};
// 동기화용 데이터 스냅샷
function snapshot(){return {workouts:load('trainingWorkouts',[]),profile:load('trainingProfile',{}),sleepRecords:load('athlogSleep',{})};}
function refreshData(){workouts=load('trainingWorkouts',[]).map(normalizeCategory);profile=load('trainingProfile',{});sleepRecords=load('athlogSleep',{});resetForm();loadProfile();renderAll();refreshRename();}
// 서버 데이터 로컬 적용
function applyRemote(row){applying=true;try{const d=row?.data||{};for(const [k,v] of Object.entries({trainingWorkouts:d.workouts||[],trainingProfile:d.profile||{},athlogSleep:d.sleepRecords||{}}))accountStore.setItem(k,JSON.stringify(v));stamp=row?.updated_at||null;deltaDevLocal.setItem(scoped('stamp'),JSON.stringify(stamp));dirty=false;deltaDevLocal.removeItem(scoped('dirty'));refreshData();}finally{applying=false;}}
// 동기화 예약 및 실행
function scheduleSync(){clearTimeout(timer);timer=setTimeout(sync,700);}
async function sync(){if(!approved||!activeUser||syncBusy||conflict)return;if(!navigator.onLine){status('Offline · saved on this device');return;}const e=epoch;syncBusy=true;status('Syncing');try{const {data:ok,error:ae}=await client.rpc('is_approved');if(e!==epoch)return;if(ae)throw ae;if(!ok){deltaDevLocal.removeItem('deltaOfflineUser');deltaDevSession.removeItem('deltaOfflineUser');lock();message('Approval required.');return;}if(dirty){const g=generation;const {data,error}=await client.rpc('save_training_snapshot',{payload:snapshot(),expected:stamp});if(e!==epoch)return;if(error){if(error.message.includes('SYNC_CONFLICT')){conflict=true;status('Conflict · local changes preserved. Export a backup before resolving.');return;}throw error;}stamp=data;deltaDevLocal.setItem(scoped('stamp'),JSON.stringify(stamp));if(g===generation){dirty=false;deltaDevLocal.removeItem(scoped('dirty'));}else scheduleSync();}else{const {data,error}=await client.from('training_data').select('data,updated_at').eq('user_id',activeUser.id).maybeSingle();if(e!==epoch)return;if(error)throw error;if(!dirty&&data?.updated_at!==stamp&&data)applyRemote(data);}if(!dirty)deltaDevLocal.setItem(scoped('lastSync'),new Date().toISOString());status(dirty?'Pending sync':'Synced');}catch(err){status('Sync failed · '+err.message);}finally{syncBusy=false;}}
// 로그인 잠금 및 승인 확인
function lock(){ $('authForm').hidden=false;$('authLinks').hidden=false;$('approvalActions').hidden=true;epoch++;document.body.classList.remove('authorized');approved=false;activeUser=null;workouts=[];profile={};sleepRecords={};clearTimeout(timer);if(channel){client.removeChannel(channel);channel=null;}dirty=false;conflict=false;stamp=null;}
// 인증 성공 후 회원 확인이 끝날 때까지 입력창 유지
async function enter(sessionOverride){if(!client)return message('Connection library unavailable. Reopen online.');lock();document.body.classList.add('auth-checking');const e=epoch;const cachedId=(staySignedIn?deltaDevLocal:deltaDevSession).getItem('deltaOfflineUser');const result=(!navigator.onLine&&cachedId)?{data:{session:{user:{id:cachedId}}}}:sessionOverride?.user?{data:{session:sessionOverride}}:await client.auth.getSession();if(result.error)throw result.error;const session=result.data.session;if(e!==epoch||!session){document.body.classList.remove('auth-checking');return;}document.body.classList.remove('auth-checking');activeUser=session.user;$('authForm').hidden=true;$('authLinks').hidden=true;$('approvalActions').hidden=false;message('Checking membership…');let member;try{if(!navigator.onLine)throw Error('Offline');const r=await client.rpc('register_member');if(r.error)throw r.error;const q=await client.from('members').select('*').eq('user_id',activeUser.id).single();if(q.error)throw q.error;member=q.data;if(e!==epoch)return;if(member.status!=='approved'){deltaDevLocal.removeItem('deltaOfflineUser');deltaDevSession.removeItem('deltaOfflineUser');deltaDevLocal.removeItem(scoped('approved'));return message('Membership status: '+member.status);}deltaDevLocal.setItem(scoped('approved'),JSON.stringify(member));(staySignedIn?deltaDevLocal:deltaDevSession).setItem('deltaOfflineUser',activeUser.id);}catch(err){if(navigator.onLine)return message('Membership check failed: '+err.message);member=JSON.parse(deltaDevLocal.getItem(scoped('approved'))||'null');if(!member||member.status!=='approved')return message('Connect online to verify approval.');}if(e!==epoch)return;approved=true;dirty=deltaDevLocal.getItem(scoped('dirty'))==='1';stamp=JSON.parse(deltaDevLocal.getItem(scoped('stamp'))||'null');refreshData();$('accountName').textContent=member.name;$('avatarFallback').textContent=(member.name||'?').slice(0,1).toUpperCase();$('memberIdentity').textContent=member.team+' · '+member.email;$('removePhoto').hidden=!member.avatar;$('resolveConflict').hidden=!conflict;$('memberAvatar').hidden=!member.avatar;if(member.avatar)$('memberAvatar').src=member.avatar;document.body.classList.add('authorized');openPage('home');$('authForm').hidden=true;$('authLinks').hidden=true;$('adminPanel').hidden=true;if(navigator.onLine){const a=await client.rpc('is_admin');if(e!==epoch)return;$('adminPanel').hidden=!a.data;if(a.data)$('refreshMembers').click();channel=client.channel('training-'+activeUser.id).on('postgres_changes',{event:'*',schema:'public',table:'training_data',filter:'user_id=eq.'+activeUser.id},()=>scheduleSync()).subscribe();}await sync();}
// 회원가입 및 로그인 이벤트
$('authToggle').onclick=()=>{signup=!signup;$('signupFields').hidden=!signup;$('authSubmit').textContent=signup?'Create account':'Sign in';$('authToggle').textContent=signup?'Back to sign in':'Create account';$('authPassword').autocomplete=signup?'new-password':'current-password';message(signup?'Create your account.':'Please sign in to your account.');};
// 로그인 요청 중 중복 제출 방지 및 오류 안내
let authBusy=false;
$('authForm').noValidate=true;
// 로그인 버튼은 기본 폼 제출 없이 인증 함수만 실행한다.
async function submitAuthentication(e){
 e.preventDefault(); if(authBusy)return;
 const email=$('authEmail').value.trim(),password=$('authPassword').value;
 if(!email||!$('authEmail').validity.valid||!password)return message('Please check your email and password.');
 if(signup&&password.length<6)return message('Password must be at least 6 characters.');
 if(!client)return message('Connection library unavailable. Reopen online.');
 if(!navigator.onLine)return message('Check your internet connection.');
 const creating=signup, button=$('authSubmit');
 const name=$('memberName').value.trim(),team=$('memberTeam').value.trim();
 if(creating&&(!name||!team))return message('Name and team required.');
 authBusy=true;button.disabled=true;$('authToggle').disabled=true;
 button.textContent=creating?'Creating account…':'Signing in…';message(button.textContent);
 try{
  const r=creating?await client.auth.signUp({email,password,options:{data:{name,team},emailRedirectTo:location.origin+location.pathname}}):await client.auth.signInWithPassword({email,password});
  if(r.error){const invalid=!creating&&(r.error.code==='invalid_credentials'||/invalid login credentials|invalid email or password/i.test(r.error.message||''));return message(invalid?'Please check your email and password.':r.error.message);}
  if(creating&&!r.data.session)return message('Check your email, then sign in after confirming your email.');
  await enter(r.data.session);
  if(approved)$('authPassword').value='';
 }catch(err){message('Login failed: '+(err?.message||String(err)));console.error('Authentication error',err);}
 finally{authBusy=false;button.disabled=false;$('authToggle').disabled=false;button.textContent=signup?'Create account':'Sign in';}
}
$('authForm').onsubmit=e=>{e.preventDefault();return submitAuthentication(e);};
$('authSubmit').onclick=submitAuthentication;
$('authForm').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();submitAuthentication(e);}});
$('forgotPassword').onclick=async()=>{const email=$('authEmail').value.trim();if(!email)return message('Enter your email first.');const r=await client.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});message(r.error?.message||'Check your email.');};
async function logout(){if(dirty&&!confirm('Unsynced changes remain on this device. Sign out?'))return;deltaDevLocal.removeItem('deltaOfflineUser');deltaDevSession.removeItem('deltaOfflineUser');lock();await client.auth.signOut({scope:'local'});message('Signed out.');}
$('gateLogout').onclick=$('accountLogout').onclick=logout;$('retryAuth').onclick=()=>enter().catch(err=>message('Login failed: '+err.message));$('syncNow').onclick=sync;
// 동기화 충돌 처리 및 회원 관리
$('resolveConflict').onclick=async()=>{if(!conflict)return alert('No sync conflict.');if(!confirm('Export a backup of local changes first?'))return;exportData();if(!confirm('Replace local data with the server version? Your exported backup can be restored manually.'))return;const r=await client.from('training_data').select('data,updated_at').eq('user_id',activeUser.id).maybeSingle();if(r.error)return alert(r.error.message);applyRemote(r.data);conflict=false;status('Synced');};
$('refreshMembers').onclick=async()=>{const r=await client.from('members').select('user_id,name,team,email,status,created_at').order('created_at',{ascending:false});if(r.error)return alert(r.error.message);const box=$('memberList');box.replaceChildren();for(const m of r.data){const div=document.createElement('div');div.textContent=m.name+' · '+m.team+' · '+m.email+' · '+m.status;if(m.user_id!==activeUser.id)for(const st of ['approved','rejected','suspended']){const b=document.createElement('button');b.textContent=st;b.onclick=async()=>{const x=await client.rpc('set_member_status',{target:m.user_id,new_status:st});if(x.error)alert(x.error.message);else $('refreshMembers').click();};div.append(b);}box.append(div);}};
// 프로필 사진 처리
async function photo(v){const r=await client.rpc('update_member_photo',{photo:v});if(r.error)return alert(r.error.message);$('memberAvatar').hidden=!v;$('removePhoto').hidden=!v;if(v)$('memberAvatar').src=v;}
$('removePhoto').onclick=()=>photo(null);$('photoInput').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const im=await createImageBitmap(f);const d=document.createElement('dialog');d.style.cssText='width:min(92vw,400px);background:#202124;color:white;border:0;border-radius:20px';d.innerHTML='<h2>ADJUST PHOTO</h2><canvas width="512" height="512" style="width:100%;border-radius:50%;touch-action:none"></canvas><label>ZOOM<input type="range" min="1" max="4" step=".01" value="1"></label><button type="button">SAVE</button><button type="button">CANCEL</button>';document.body.append(d);const c=d.querySelector('canvas'),z=d.querySelector('input'),ctx=c.getContext('2d');let x=0,y=0,last=null;function draw(){const k=512/Math.min(im.width,im.height)*Number(z.value),w=im.width*k,h=im.height*k;x=Math.max(-(w-512)/2,Math.min((w-512)/2,x));y=Math.max(-(h-512)/2,Math.min((h-512)/2,y));ctx.clearRect(0,0,512,512);ctx.drawImage(im,(512-w)/2+x,(512-h)/2+y,w,h);}z.oninput=draw;c.onpointerdown=e=>{last=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId);};c.onpointermove=e=>{if(!last)return;const k=512/c.getBoundingClientRect().width;x+=(e.clientX-last[0])*k;y+=(e.clientY-last[1])*k;last=[e.clientX,e.clientY];draw();};c.onpointerup=c.onpointercancel=()=>last=null;d.querySelectorAll('button')[0].onclick=async()=>{await photo(c.toDataURL('image/jpeg',.75));d.close();};d.querySelectorAll('button')[1].onclick=()=>d.close();d.onclose=()=>{im.close();d.remove();};draw();d.showModal();}catch{alert('Unable to read image.');}};
window.addEventListener('online',()=>approved?sync():enter());window.addEventListener('offline',()=>status('Offline'));setInterval(()=>{if(approved)sync();},15000);
if(client){client.auth.onAuthStateChange((event)=>{if(event==='PASSWORD_RECOVERY'){recovery=true;setTimeout(async()=>{const p=prompt('New password (at least 6 characters)');if(p&&p.length>=6){const r=await client.auth.updateUser({password:p});message(r.error?.message||'Password updated.');}recovery=false;enter();},0);}});setTimeout(()=>{if(!recovery&&!authBusy)enter().catch(err=>{message('Login failed. Check your connection and try again.');console.error(err);});},300);}else message('Unable to load connection library.');

