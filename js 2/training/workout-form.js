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

