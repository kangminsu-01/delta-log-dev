
/* 기존 설정 DOM을 이동하여 이벤트 및 저장 기능 유지 */
(()=>{const p=$('profile'),settings=document.createElement('section');settings.id='deltaSettings';settings.hidden=true;settings.innerHTML='<button type="button" class="secondary-button" id="deltaSettingsBack">‹ Back</button><h1 id="deltaSettingsTitle">Settings</h1><div class="card" id="deltaSyncCard"><h2 id="deltaSyncTitle"></h2><p id="deltaSyncDetail"></p><button class="secondary-button" id="deltaCheckUpdate"></button></div>';p.append(settings);const gear=document.createElement('button');gear.id='deltaSettingsGear';gear.type='button';gear.textContent='⚙';gear.setAttribute('aria-label','Settings');$('accountBox').after(gear);gear.innerHTML='<span><svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 26 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M12 2.5h2l.6 2.6 1.8.8 2.3-1.4 2.8 2.8-1.4 2.3.8 1.8 2.6.6v2l-2.6.6-.8 1.8 1.4 2.3-2.8 2.8-2.3-1.4-1.8.8-.6 2.6h-4l-.6-2.6-1.8-.8-2.3 1.4-2.8-2.8 1.4-2.3-.8-1.8L.5 14v-2l2.6-.6.8-1.8-1.4-2.3 2.8-2.8 2.3 1.4 1.8-.8.6-2.6z"/><circle cx="12" cy="13" r="3.5"/></svg></span><span id=deltaGearLabel>Settings</span><span>›</span>';
for(const el of [$('displayLanguage')?.closest('.card'),$('deltaAppearance')?.closest('.card'),$('renameExercise')?.closest('.card'),$('importFile')?.closest('.card'),$('deltaChangelog')])if(el)settings.append(el);
// 기존 기기에 저장된 보기 방식을 초기 기본값으로 사용한다.
const viewCard=document.createElement('div');
viewCard.className='card';
viewCard.innerHTML='<h2><label for="weightDefault" id="weightDefaultTitle"></label></h2><select id="weightDefault"></select>';
$('deltaAppearance').closest('.card').after(viewCard);
const viewSelect=$('weightDefault');
function viewSettings(){
    $('weightDefaultTitle').textContent=dlText('웨이트 기본 보기','Default weight view');
    viewSelect.replaceChildren(new Option(dlText('분류별','Grouped'),'group'),new Option(dlText('수행순서별','Chronological'),'time'));
    viewSelect.value=deltaDevLocal.getItem('deltaWeightView')==='time'?'time':'group';
}
viewSettings();
new MutationObserver(viewSettings).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
viewSelect.onchange=()=>{
    deltaDevLocal.setItem('deltaWeightView',viewSelect.value);
    renderHome();
    renderCalendar();
};
const syncCard=$('deltaSyncCard');for(const id of ['cloudStatus','syncNow','resolveConflict']){const el=$(id);if(el)syncCard.append(el);}
/* 관리자 기능은 일반 설정과 분리하고 기존 권한 확인을 유지한다. */
const adminEntry=$('deltaAdminEntry'),adminPanel=$('adminPanel'),adminPage=$('adminPage');
const adminScreen=document.createElement('section');adminScreen.id='deltaAdminScreen';adminScreen.hidden=true;adminScreen.innerHTML='<button type="button" class="secondary-button" id="deltaAdminBack">‹ Back</button><h1 id="deltaAdminTitle">Admin Panel</h1>';adminScreen.append(adminPanel);p.append(adminScreen);settings.append(adminEntry);adminEntry.className='secondary-button';adminEntry.onclick=()=>{if(adminPanel.hidden)return;settings.hidden=true;adminScreen.hidden=false;p.classList.add('admin-open');p.scrollTop=0;};
function closeAdmin(){adminScreen.hidden=true;p.classList.remove('admin-open');settings.hidden=false;p.scrollTop=0;}
$('deltaAdminBack').onclick=closeAdmin;new MutationObserver(()=>{if(adminPanel.hidden&&p.classList.contains('admin-open'))closeAdmin();}).observe(adminPanel,{attributes:true,attributeFilter:['hidden']});

function show(){if(p.classList.contains('settings-open'))return;p.classList.add('settings-open');settings.hidden=false;p.scrollTop=0;history.pushState({...history.state,deltaSettings:true},'');refresh();}
window.deltaSettingsClose=(back=true)=>{if(!p.classList.contains('settings-open'))return;if(p.classList.contains('admin-open')){closeAdmin();if(back)return;}p.classList.remove('settings-open');settings.hidden=true;p.scrollTop=0;if(back&&history.state?.deltaSettings)history.back();};gear.onclick=show;$('deltaSettingsBack').onclick=()=>window.deltaSettingsClose();
const badge=document.createElement('button');badge.id='deltaSyncBadge';badge.type='button';$('home').prepend(badge);badge.onclick=()=>{openPage('profile');show();};let ready=false;function refresh(){const ko=document.documentElement.lang==='ko';$('deltaSettingsTitle').textContent=ko?'설정':'Settings';$('deltaGearLabel').textContent=ko?'설정':'Settings';adminEntry.textContent=ko?'관리자 패널  ›':'Admin Panel  ›';$('deltaAdminTitle').textContent=ko?'관리자 패널':'Admin Panel';$('deltaAdminBack').textContent=ko?'‹ 설정':'‹ Settings';$('deltaSyncTitle').textContent=ko?'데이터 및 동기화':'Data & sync';$('deltaCheckUpdate').textContent=ko?'업데이트 확인':'Check for updates';const pending=!!(approved&&dirty),last=approved&&activeUser?deltaDevLocal.getItem(scoped('lastSync')):null;const state=!navigator.onLine?(ko?'오프라인':'Offline'):conflict?(ko?'동기화 충돌':'Sync conflict'):syncBusy?(ko?'동기화 중':'Syncing'):pending?(ko?'미동기화 변경 있음':'Pending changes'):(ko?'온라인':'Online');badge.textContent=(navigator.onLine?'● ':'○ ')+state;$('deltaSyncDetail').textContent=(ko?'오프라인 준비: ':'Offline ready: ')+(ready?(ko?'완료':'Ready'):(ko?'미확인':'Not verified'))+' · '+(ko?'마지막 동기화: ':'Last sync: ')+(last?new Date(last).toLocaleString():'—')+' · '+(pending?(ko?'미동기화 변경 있음':'Pending changes'):(ko?'대기 변경 없음':'No pending changes'));}
function mark(){for(const b of document.querySelectorAll('#workoutForm button'))if(/add (set|rep|attempt|weight)|세트 추가|시도 추가|반복 추가/i.test(b.textContent))b.classList.add('delta-add');}new MutationObserver(mark).observe($('workoutForm'),{childList:true,subtree:true});mark();setInterval(refresh,1500);refresh();
/* 새 버전 확인은 캐시되지 않는 버전 파일을 사용한다. 작성 중인 기록은 강제 새로고침하지 않는다. */
let registration=null, checking=false, applyingUpdate=false, offered='';
const updateText=(ko,en)=>document.documentElement.lang==='ko'?ko:en;
function safeToReload(){return !dirty&&!syncBusy&&!conflict&&!$('entryPage').classList.contains('active')&&!document.querySelector('dialog[open]');}
async function check(manual=false){if(checking)return;if(!navigator.onLine){if(manual)alert(updateText('인터넷 연결이 필요합니다.','Internet connection required.'));return;}checking=true;try{
 const r=await fetch('./version.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw Error('version');const info=await r.json();if(info.environment!=='DEV')throw Error('environment');
 if(registration)await registration.update();
 if(info.version==='3.10.7'){if(manual)alert(updateText('현재 최신 버전입니다.','Current version.'));return;}
 if(!manual&&offered===info.version)return;
 if(!safeToReload()){if(manual)alert(updateText('훈련 작성 및 동기화를 완료한 후 업데이트하세요.','Finish editing and syncing before updating.'));return;}
 offered=info.version;
 if(!confirm(updateText('새 버전 적용: ','Apply update: ')+info.version))return;
 if(!safeToReload())return;
 if(registration?.waiting){applyingUpdate=true;registration.waiting.postMessage({type:'DELTA_DEV_ACTIVATE'});}else{offered='';alert(updateText('업데이트 준비 중입니다. 잠시 후 다시 확인하세요.','Preparing update. Check again shortly.'));}
 }catch(e){if(manual)alert(updateText('업데이트 확인 실패','Update check failed'));}finally{checking=false;}}
$('deltaCheckUpdate').onclick=()=>check(true);
if('serviceWorker' in navigator&&location.protocol==='https:'){
 navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='DELTA_DEV_READY'){ready=!!e.data.ready;refresh();}});
 navigator.serviceWorker.addEventListener('controllerchange',()=>{navigator.serviceWorker.controller?.postMessage({type:'DELTA_DEV_PREPARE'});if(applyingUpdate&&safeToReload())location.reload();});
 navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(r=>{registration=r;return navigator.serviceWorker.ready;}).then(r=>r.active?.postMessage({type:'DELTA_DEV_PREPARE'})).catch(console.error);
}
window.addEventListener('online',()=>{refresh();check();});window.addEventListener('offline',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});setTimeout(()=>check(),5000);setInterval(()=>{if(!document.hidden)check();},120000);
})();
