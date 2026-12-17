
// 계정 상태 및 동기화 상태 변수
let activeUser=null, approved=false, applying=false, dirty=false, stamp=null, syncBusy=false, conflict=false, generation=0;
// 저장 키: 변경하면 기존 데이터 접근에 영향을 줄 수 있음
const keys=['trainingWorkouts','trainingProfile','athlogSleep'];
const scoped=k=>'kangplayer:v19:'+activeUser.id+':'+k;
const accountStore={getItem(k){return activeUser&&approved?deltaDevLocal.getItem(scoped(k)):null},setItem(k,v){if(!activeUser||!approved)throw Error('Sign in required');deltaDevLocal.setItem(scoped(k),v);if(!applying){dirty=true;deltaDevLocal.setItem(scoped('dirty'),'1');generation++;scheduleSync();}}};


