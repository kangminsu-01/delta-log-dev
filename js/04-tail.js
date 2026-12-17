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
