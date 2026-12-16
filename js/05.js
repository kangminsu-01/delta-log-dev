
// Normalize user-entered Latin letters, excluding authentication credentials.
(function(){
// 텍스트 대문자 입력 적용 범위
 function eligible(el){return (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && ['text','search'].includes(el.type))) && !el.closest('#authGate') && !/email|password/i.test(el.id) && !el.readOnly;}
 function normalize(el){if(!eligible(el))return;const v=el.value.replace(/[a-z]/g,c=>c.toUpperCase());if(v===el.value)return;const a=el.selectionStart,b=el.selectionEnd;el.value=v;if(a!==null)el.setSelectionRange(a,b);}
 document.addEventListener('input',e=>{if(!e.isComposing)normalize(e.target);},true);
 document.addEventListener('compositionend',e=>normalize(e.target),true);
 document.addEventListener('change',e=>normalize(e.target),true);
 document.addEventListener('focusin',e=>{if(eligible(e.target))e.target.setAttribute('autocapitalize','characters');});
})();
