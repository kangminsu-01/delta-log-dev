/* 사진 로드 실패 시 기본 프로필 표시 */
(()=>{const a=document.getElementById('homeAvatar');if(a)a.addEventListener('error',()=>{a.hidden=true;});})();
