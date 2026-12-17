
// V1.38.0: 기간별 홈 통계 및 중량 훈련
(function(){
const summary=$('totalDays').closest('.summary'), panel=document.createElement('div');panel.id='homePeriod';summary.before(panel);panel.innerHTML='<h2>Training statistics</h2><div class="period-selector" style="margin:0"><button class="period-button" data-p="day">Daily</button><button class="period-button" data-p="week">Weekly</button><button class="period-button active" data-p="month">Monthly</button><button class="period-button" data-p="year">Yearly</button></div><div id="homeRange"><button class="secondary-button" type="button" id="homePrev">‹</button><strong id="homeDate"></strong><button class="secondary-button" type="button" id="homeNext">›</button></div>';panel.append(summary);
let mode='month',anchor=new Date();function bounds(){let a=new Date(anchor.getFullYear(),anchor.getMonth(),anchor.getDate()),b=new Date(a);if(mode==='week'){a.setDate(a.getDate()-(a.getDay()+6)%7);b=new Date(a);b.setDate(b.getDate()+7);}else if(mode==='month'){a.setDate(1);b=new Date(a);b.setMonth(b.getMonth()+1);}else if(mode==='year'){a.setMonth(0,1);b=new Date(a);b.setFullYear(b.getFullYear()+1);}else b.setDate(b.getDate()+1);return [a,b];}const key=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');function homeStats(){const [a,b]=bounds(),end=new Date(b);end.setDate(end.getDate()-1);$('homeDate').textContent=mode==='month'?key(a).slice(0,7):mode==='year'?String(a.getFullYear()):mode==='day'?key(a):key(a)+' – '+key(end);const rows=workouts.filter(w=>w.date>=key(a)&&w.date<key(b));$('totalDays').innerHTML=new Set(rows.map(w=>w.date)).size+'<small>/'+Math.round((Date.UTC(b.getFullYear(),b.getMonth(),b.getDate())-Date.UTC(a.getFullYear(),a.getMonth(),a.getDate()))/86400000)+'</small>';for(const [id,c] of [['speedRecords','Speed'],['totalRecords','Weights'],['runRecords','Running']])$(id).textContent=new Set(rows.filter(w=>w.category===c).map(w=>w.date+'|'+(w.sessionNumber||'1'))).size;}
const home=renderHome;renderHome=function(){home();homeStats();};panel.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{mode=b.dataset.p;anchor=new Date();panel.querySelectorAll('[data-p]').forEach(x=>x.classList.toggle('active',x===b));homeStats();});function move(n){anchor=bounds()[0];if(mode==='month')anchor.setMonth(anchor.getMonth()+n);else if(mode==='year')anchor.setFullYear(anchor.getFullYear()+n);else anchor.setDate(anchor.getDate()+n*(mode==='week'?7:1));homeStats();}$('homePrev').onclick=()=>move(-1);$('homeNext').onclick=()=>move(1);
$('speedTypeFields').insertAdjacentHTML('afterbegin','<label>Speed mode<select id="speedLoadMode"><option value="">Normal speed</option><option value="accelerate">Accelerate</option><option value="weighted">Weighted speed</option></select></label><label id="fullLoadLabel" hidden><span></span><input id="fullLoadKg" type="number" min="0" step="any" inputmode="decimal"></label>');
function sync(){const m=loadMode(),part=$('speedType').value==='partial',label=m==='accelerate'?'Assisted weight (kg)':'Added weight (kg)';$('fullLoadLabel').hidden=!m||part;$('fullLoadLabel').querySelector('span').textContent=label;$('fullLoadKg').disabled=!m||part;document.querySelectorAll('[data-load-label]').forEach(e=>{e.hidden=!m;e.firstChild.textContent=label;e.querySelector('input').disabled=!m;});} $('speedLoadMode').onchange=sync;$('speedType').addEventListener('change',sync);$('addPart').addEventListener('click',sync);const reset=resetForm;resetForm=function(...a){reset(...a);$('speedLoadMode').value='';$('fullLoadKg').value='';sync();};const edit=editWorkout;editWorkout=function(id){edit(id);const w=workouts.find(x=>String(x.id)===String(id));if(w){$('speedLoadMode').value=w.speedLoadMode||'';$('fullLoadKg').value=w.speedLoadKg??'';sync();window.race44?.syncForm();}};
// 독립 중량 통계: 기간 및 구간별 집계
const stats=document.createElement('div');stats.className='card';stats.innerHTML='<h2>Load statistics</h2><select id="loadStatMode"><option value="accelerate">Accelerate</option><option value="weighted">Weighted speed</option></select><select id="loadStatType"><option value="full">Full</option><option value="partial">Part</option></select><select id="loadStatSegment"></select><div id="loadStatResults"></div>'; $('speedCharts').after(stats);function loadStats(){const type=$('loadStatType').value;let rows=filtered().filter(w=>w.category==='Speed'&&w.speedLoadMode===$('loadStatMode').value&&typeOf(w)===type);const sel=$('loadStatSegment'),old=sel.value;sel.replaceChildren(new Option('All segments',''));for(const v of new Set(rows.map(w=>w.speedSub).filter(Boolean)))sel.add(new Option(v,v));sel.value=[...sel.options].some(x=>x.value===old)?old:'';sel.hidden=type==='full';if(!sel.hidden&&sel.value)rows=rows.filter(w=>w.speedSub===sel.value);const groups=new Map();for(const w of rows){if(w.speedLoadKg==null)continue;const k=Number(w.speedLoadKg);if(!groups.has(k))groups.set(k,[]);if(!w.failed&&Number.isFinite(w.time)&&w.time>0&&!excludedTime(w))groups.get(k).push(w.time);}const entries=[...groups].sort((a,b)=>a[0]-b[0]),max=Math.max(1,...entries.flatMap(x=>x[1]));$('loadStatResults').innerHTML=entries.map(([k,v])=>`<h3>${k} kg</h3><div class="metrics">${metric('Best',v.length?fmt(Math.min(...v),3):'--')}${metric('Average',v.length?fmt(avg(v),3):'--')}${metric('Timed attempts',v.length)}</div>${v.length?bar('Average '+fmt(avg(v),3)+' s',avg(v)/max*100,'#64a8ff'):''}`).join('')||'<p>No records found.</p>'; }for(const id of ['loadStatMode','loadStatType','loadStatSegment'])$(id).onchange=loadStats;const stat=renderStatistics;renderStatistics=function(){stat();loadStats();};
// 버전별 업데이트 안내 (브라우저당 한 번)
// 업데이트 내역: 언어별 원문을 분리하고 자동 번역 대상에서 제외한다.
const releaseNotes=[
 ['3.10.7',['오프라인 캐시 및 업데이트 관리 개선'],['Improve offline cache and update management']],
 ['3.10.6',['다국어 및 디자인 리소스 분리'],['Separate localization and design resources']],
 ['3.10.5',['프로필 및 설정 모듈 분리'],['Separate profile and settings modules']],
 ['3.10.4.1',['DEV 관리자 아이디 로그인 지원'],['DEV administrator ID sign-in']],
 ['3.10.4',['통계 및 히트맵 모듈 분리'],['Separate statistics and heatmap modules']],
 ['3.10.3',['캘린더 및 날짜 상세 모듈 분리'],['Separate calendar and day overview modules']],
 ['3.10.2',['훈련 입력 및 종목별 훈련 모듈 분리'],['Separate workout entry and sport-specific training modules']],
 ['3.10.1',['공통 도구, 계정 저장소, 데이터베이스 및 인증 코드 분리'],['Separate common utilities, account storage, database and authentication']],
 ['3.10.0',['HTML·CSS·JS 기본 분리 및 오프라인 캐시 확장'],['HTML, CSS and JS separation; offline cache expansion']],
 ['3.9.9',['설정 SVG 아이콘 및 영문 표기 개선','운동명 정규화'],['Settings SVG icon and English labels','Exercise name normalization']],
 ['3.9.8',['PC 사이드바 실제 로고 적용','PC 프로필 및 설정 본문 전환'],['Original desktop brand logo','Desktop profile and settings content layout']],
 ['3.9.7',['PC 사이드바 500px부터 표시 및 메뉴 글씨 수정','ABOUT DELTA LOG 기존 브랜드 로고 적용'],['Desktop sidebar from 500px and visible menu labels','Original brand logo in ABOUT DELTA LOG']],
 ['3.9.6',['PC 좌측 네비게이션 및 설정 바로가기','모바일 하단 네비게이션 유지'],['Desktop expandable sidebar and settings shortcut','Mobile bottom navigation retained']],
 ['3.9.5',['프로필 사진 확대 및 좌측 정렬','기록 및 계정 정보 간격 개선'],['Larger left-aligned profile photo','Compact record and account layout']],
 ['3.9.4',['웨이트 1RM PB·SB 조회 및 등록','프로필 사진 정렬 및 로그아웃 개선'],['Weight 1RM PB/SB management','Profile alignment and logout improvements']],
 ['3.9.3',['프로필 뒤로가기 오류 수정'],['Fix profile back navigation']],
 ['3.9.2',['프로필 및 최고기록 관리 페이지 개편'],['Profile and record management pages']],
 ['3.9.1',['프로필, 체중 통계, 인바디 관리, 앱 정보 및 업데이트 이력 보완'],['Profile, weight statistics, InBody management, app information and changelog refinements']],
 ['3.9.0',['PC 사이드바, 신체 기록, 순기록 PB·SB 및 앱 정보'],['Desktop sidebar, body records, net PB/SB and app information']],
 ['3.8.0',['프로필 PB·SB 및 훈련 일괄 수정'],['Profile PB/SB and bulk workout editing']],
 ['1.45.1',['수면 CSV·JSON 병합 및 중복 처리'],['Sleep CSV/JSON merge and duplicate policy']],
 ['1.45.0',['이달의 요약 카드 간소화','풀루트 4열 입력과 PB 수행률','훈련·공식 PB 이력','다일 대회 일정, D-DAY, 라운드별 기록과 연도별 성적'],['Compact monthly cards','Full route time, RT, net and PB %','Training and official PB history','Multi-day events, countdowns, rounds and annual results']],
 ['1.43.3',['세트 카드 통일','요약 번역 개선','사용자 지정 기간'],['Unified set cards','Summary language improvements','Custom date range']],
 ['1.43.2',['수행순서별 메인·보조 표시와 기본 보기 설정','캘린더 아래 해당 월 요약 펼치기'],['Exercise roles and default weight view','Collapsible summary for the displayed calendar month']],
 ['1.43.1',['월별 훈련 요약과 종목 필터','여러 종목 한 번에 저장 · 세트와 EA 복사 및 기억','EA 볼륨 계산 · 운동 순서 변경 · 분류별/수행순서별 보기','종목·세트 합계와 캘린더 색상 개선'],['Monthly workouts and sport filters','Batch exercise entry, set copying and EA memory','EA volume, drag reordering and grouped or chronological views','Exercise and set totals, calendar colors']], ['1.42.17',['웨이트 종목 연속 추가'],['Save and add another weight exercise']],
 ['1.42.16',['날짜 상세 좌우 스와이프 및 날짜 선택'],['Swipe and date picker in daily details']],
 ['1.42.15',['날짜 상세에서 전날·다음날 이동'],['Previous and next day navigation in daily details']],
 ['1.42.14',['설정 위치 및 관리자 화면 복원','데이터 내보내기·불러오기 명칭 변경'],['Restore settings and admin screen','Rename data export and import']],
 ['1.42.13',['날짜별 1RM 이력 및 수동 강도 입력'],['Dated 1RM history and manual intensity']],
 ['1.42.12',['운동별 1RM 등록 및 신규 최고 중량 자동 갱신'],['Register exercise 1RM and automatically update new maximum loads']],
 ['1.42.11',['웨이트 최대 중량 대비 비율 선택 입력 추가'],['Optional weight percentage of 1RM']],
 ['1.42.10',['다크 모드 F/N/S 버튼 글자 대비 및 굵기 개선'],['Improve dark mode F/N/S button contrast and weight']],
 ['1.42.9',['기록 없는 기간에도 그래프 선 연결'],['Connect chart lines across missing periods']],
 ['1.42.8',['평균 반응속도 삭제','차트 범례 정렬 및 단독 기록 표시 개선'],['Remove average reaction time','Align chart legend and improve isolated points']],
 ['1.42.7',['스피드 차트 기간별 집계 및 디자인 개선','최고 반응속도 삭제'],['Responsive grouped speed charts','Remove best reaction time']],
 ['1.42.6',['과거 기록 성공률 집계 제외 및 배지 표시','반응속도 추이 삭제'],['Exclude historical attempts from outcome statistics; add badge','Remove reaction trend']],
 ['1.42.5',['과거 훈련 기록 병합 가져오기'],['Merge historical workouts']],
 ['1.42.4',['설정 버튼 위치 조정','관리자 패널을 설정 하위 화면으로 분리'],['Repositioned settings button','Separate admin screen within settings']],
 ['1.42.3',['웨이트 세트 카드 간소화','기존 훈련에 세트 추가'],['Compact weight set cards','Add sets to existing workouts']],
 ['1.42.2',['로그인 유지 스위치 수정','다크모드 흰색 로고 적용'],['Fix stay signed in switch','White logo in dark mode']],
 ['1.42.1',['업데이트 공지에 현재 버전만 표시'],['Show only the current version in update notices']],
 ['1.42.0',['영문 표시 개선','버전별 업데이트 내역','웨이트 및 슈퍼세트 접이식 표시','프로필 사진 개선'],['English display fixes','Expandable release history','Expandable weights and supersets','Profile photo improvements']],
 ['1.41.0',['오프라인 실행 및 동기화 상태','설정 화면 분리','세트 추가 버튼 개선'],['Offline launch and sync status','Separate settings screen','Improved add-set buttons']],
 ['1.40.0',['라이트·다크·시스템 모드','프로필 스와이프 시트','관리자 및 훈련 기록 가독성 개선','부분 구간 추가 및 정렬','히트맵 및 홈 색상 개선'],['Light, dark and system appearance','Swipe-to-dismiss profile sheet','Improved admin and workout readability','Updated and sorted speed segments','Heatmap and home color improvements']],
 ['1.39.3',['최근 훈련 및 캘린더 상세 기록 가독성 개선'],['Improved recent workout and calendar detail readability']],
 ['1.39.2',['하단 프로필 탭 복원 및 선택 버튼 색상 통일'],['Restored profile tab and unified selected button colors']],
 ['1.39.1',['하단 글라스 내비게이션','프로필 뒤로가기 및 사진 변경 개선'],['Glass navigation','Profile back button and photo picker improvements']],
 ['1.39.0',['새 로고 적용','라이트 모드 및 홈 프로필 버튼'],['New logo','Light mode and home profile button']],
 ['1.38.2',['업데이트 안내 버튼 색상 통일','업데이트 내역 언어별 표시'],['Unified update button color','Language-specific changelog']],
 ['1.38.1',['훈련일수 기간 대비 표시 및 히트맵 범례 개선'],['Training days relative to period length and improved heatmap legend']],
 ['1.38.0',['실수 히트맵 개편: 도달 여부 확인, 실수율, 필터 및 추세 분석'],['Error heatmap: verified reach, error rates, filters and trends']],
 ['1.37.3',['성공 통계 파란색 적용'],['Blue success statistics']],
 ['1.37.2',['선택된 캘린더 탭과 날짜만 파란색 적용'],['Blue selected calendar tab and date only']],
 ['1.37.0',['기간별 훈련 통계','엑셀레이트 및 웨이트 스피드','중량별 통계','업데이트 내역 및 안내'],['Period-based training statistics','Accelerate and weighted speed','Load statistics','Changelog and update notice']]
];
const card=document.createElement('div');card.className='card';card.id='deltaChangelog';card.innerHTML='<details><summary></summary><div class="release-notes"></div></details>';$('profile').append(card);
const dialog=document.createElement('dialog');dialog.id='deltaUpdate';dialog.innerHTML='<h2>DELTA LOG V3.10.7</h2><div class="release-notes"></div><button class="primary" type="button"></button>';document.body.append(dialog);
function renderReleaseNotes(){const ko=document.documentElement.lang==='ko';const notes=releaseNotes.map(([v,k,e])=>'<details class=release-version><summary>V'+v+'</summary><ul>'+ (ko?k:e).map(t=>'<li>'+t+'</li>').join('')+'</ul></details>').join('');card.querySelector('summary').textContent=(ko?'업데이트 내역':'Changelog')+' · V3.10.7';card.querySelector('.release-notes').innerHTML='<details open><summary>GEN 03 · DELTA LOG</summary>'+notes+'</details><details><summary>GEN 02 · KANGPLAYER LOG</summary><p>2026.12.13 이전 / Before rebrand · 상세 이력 미확인 / Unverified history</p></details><details><summary>GEN 01 · ATHLOG</summary><p>2026.12.05 · 상세 이력 미확인 / Unverified history</p></details>';/* 공지는 최신 버전만, 설정의 히스토리는 전체 유지 */const [currentVersion,currentKo,currentEn]=releaseNotes[0];dialog.querySelector('.release-notes').innerHTML='<ul>'+ (ko?currentKo:currentEn).map(t=>'<li>'+t+'</li>').join('')+'</ul>';dialog.querySelector('button').textContent=ko?'확인':'OK';}
renderReleaseNotes();new MutationObserver(renderReleaseNotes).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
dialog.querySelector('button').onclick=()=>{deltaDevLocal.setItem('deltaSeenVersion','3.10.7');dialog.close();};try{if(deltaDevLocal.getItem('deltaSeenVersion')!=='3.10.7')dialog.showModal();}catch(e){}
sync();homeStats();loadStats();
})();