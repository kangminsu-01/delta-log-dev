
// PC에서는 프로필/설정 사이를 직접 이동하고 모바일의 시트 동작은 변경하지 않는다.
(()=>{const desktop=matchMedia('(min-width:500px) and (hover:hover) and (pointer:fine)'),p=$('profile'),nav=$('nav');
const profileButton=nav.querySelector('[data-page="profile"]');
profileButton?.addEventListener('click',e=>{if(!desktop.matches||!p.classList.contains('delta-sheet'))return;if(p.classList.contains('record-subpage')){e.stopImmediatePropagation();window.deltaRecordBack?.();}else if(p.classList.contains('settings-open')){e.stopImmediatePropagation();window.deltaSettingsClose?.();}},true);
const settings=$('desktopSettings396');settings?.addEventListener('click',e=>{if(!desktop.matches||!p.classList.contains('record-subpage'))return;e.stopImmediatePropagation();window.deltaRecordBack?.();const openSettings=()=>{$('deltaSettingsGear').click();};window.addEventListener('popstate',openSettings,{once:true});},true);
})();
