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

