
// V36.8: 계정별 기기 내 임시 저장. 정식 기록 및 서버 동기화와 분리.
(function(){
const form=$('workoutForm'), groups=['extraWeightRows','supersetRows','queuedSpeed','runRows','partRows','plyoRows'];
const notice=document.createElement('div');notice.id='draftNotice';notice.className='card';notice.hidden=true;$('home').prepend(notice);
let baseline=null, restoring=false, lastAccount=null;
const key=()=>approved&&activeUser?'kangplayer:draft:v368:'+activeUser.id:null;
const fields=root=>[...root.querySelectorAll('input,select,textarea')].filter(x=>!x.readOnly&&x.type!=='button');
const values=root=>fields(root).map(x=>({v:x.value,c:x.checked}));
function fill(root,vs){fields(root).forEach((x,i)=>{if(!vs[i])return;x.value=vs[i].v;if(x.type==='checkbox'||x.type==='radio')x.checked=vs[i].c;});}
function snapshot(){return {cards:Array.from($('dlExercises').children,card=>({
 name:card.querySelector('.dl-name').value,role:card.querySelector('select').value,
 rows:Array.from(card.querySelector('.dl-rows').children,values)
})),base:[...form.querySelectorAll('input[id],select[id],textarea[id]')].filter(x=>!x.readOnly&&!groups.some(g=>$(g).contains(x))).map(x=>[x.id,x.value,x.checked]),groups:Object.fromEntries(groups.map(g=>[g,[...$(g).children].map(r=>({v:values(r),code:r.dataset.code,errors:r.failureErrors, reps:[...r.querySelectorAll('[data-reps] > *')].map(q=>({code:q.dataset.code,id:q.dataset.originalId}))}))])),errors:draftErrors,super:!$('supersetFields').hidden,edit:editingId,partEdit:editingPartSet,continued:continuedSpeedId};}
function read(){try{return JSON.parse(deltaDevLocal.getItem(key())||'null');}catch{return null;}}
function show(){const d=key()&&read();notice.hidden=!d;if(!d)return;const ko=document.documentElement.lang==='ko';notice.replaceChildren();const t=document.createElement('strong');t.textContent=ko?'작성 중인 훈련이 있습니다':'Unfinished workout';notice.append(t);for(const [label,fn] of [[ko?'이어서 작성':'Resume draft',()=>restore(d)],[ko?'임시 기록 삭제':'Discard draft',()=>{deltaDevLocal.removeItem(key());notice.hidden=true;baseline=null;}]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;notice.append(b);}}
function save(force=false){if(restoring||!key()||!$('entryPage').classList.contains('active')||baseline===null)return false;const d=snapshot();if(force!==true&&JSON.stringify(d)===baseline)return false;try{deltaDevLocal.setItem(key(),JSON.stringify(d));$("draftStatus").textContent=(document.documentElement.lang==='ko'?'저장됨 ':'SAVED ')+new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});return true;}catch{return false;}}
function restore(d){restoring=true;try{openPage('entryPage');const b=Object.fromEntries(d.base.map(([k,v])=>[k,v]));resetForm(b.date,b.category,b.speedType,b.speedSub,b.sessionNumber,b.sessionPeriod);for(const [id,v,c] of d.base){const x=$(id);if(x){x.value=v;if(x.type==='checkbox')x.checked=c;}}updateFields();updateSpeedSub(b.speedSub);if(d.super&&$('supersetFields').hidden)$('toggleSuperset').click();
for(const [g,button] of [['extraWeightRows','addWeightRow'],['queuedSpeed','addSpeedAttempt'],['runRows','addRun'],['partRows','addPart'],['plyoRows','addPlyo']]){const box=$(g),rows=d.groups[g]||[];while(box.children.length<rows.length){const n=box.children.length;$(button).click();if(box.children.length===n)break;}while(box.children.length>rows.length)box.lastElementChild.remove();}
for(const [g,rows] of Object.entries(d.groups)){rows.forEach((r,i)=>{const el=$(g).children[i];if(!el)return;if(g==='partRows'){const box=el.querySelector('[data-reps]');while(box.children.length<r.reps.length)el.querySelector('[data-add]').click();while(box.children.length>r.reps.length)box.lastElementChild.remove();}if(['extraWeightRows','supersetRows'].includes(g)&&r.v.length===fields(el).length-2){
 const old=r.v.slice();
 fill(el,fields(el).map(x=>x.dataset.ea?{c:false,v:'on'}:old.shift()));
 }else if(g==='queuedSpeed'&&r.v.length===fields(el).length-3){
 const previous=r.v.slice();
 fill(el,fields(el).map(x=>x.dataset.race?{v:x.value}:previous.shift()));
 }else fill(el,r.v);
 if(g==='queuedSpeed')el.querySelector('[data-field=time]').dispatchEvent(new Event('input',{bubbles:true}));
 if(r.code!==undefined)el.dataset.code=r.code;for(const [j,q] of r.reps.entries()){const rep=el.querySelector('[data-reps]').children[j];if(q.code!==undefined)rep.dataset.code=q.code;if(q.id)rep.dataset.originalId=q.id;rep.querySelectorAll('.speed-code-buttons button').forEach(b=>b.classList.toggle('active',b.textContent===q.code));}if(r.errors){el.failureErrors=r.errors;el.renderFailure?.();}el.refresh?.();});}
for(const card of d.cards||[])addExerciseCard(card);for(const [id,v] of d.base)if($(id))$(id).value=v;editingId=d.edit;editingPartSet=d.partEdit;continuedSpeedId=d.continued;draftErrors=d.errors||[];renderDraftErrors();calculateNetTime();updatePartLabels();refreshFullLabels();window.race44?.syncForm();if(editingId){$('cancelButton').hidden=false;$('saveButton').textContent='Update workout';}notice.hidden=true;
}finally{restoring=false;}}
const open=openPage;openPage=function(p){if(p!=='entryPage')save();open(p);if(p==='entryPage'&&!restoring)baseline=JSON.stringify(snapshot());if(p==='home')show();};
const reset=resetForm;resetForm=function(...a){reset(...a);if(!restoring&&$('entryPage').classList.contains('active'))baseline=JSON.stringify(snapshot());};
const submit=form.onsubmit;form.onsubmit=function(e){submit.call(this,e);if(submitSaved&&key()){deltaDevLocal.removeItem(key());notice.hidden=true;baseline=continueWeightEntry?JSON.stringify(snapshot()):null;}};
$('manualDraft').onclick=()=>{if(save(true))show();};
window.addEventListener('beforeunload',e=>{if(save()){e.preventDefault();e.returnValue='';}});window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
setInterval(()=>{if(key()!==lastAccount){lastAccount=key();show();}save();},30000);
})();