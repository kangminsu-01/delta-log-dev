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
