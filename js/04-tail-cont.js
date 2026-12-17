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

