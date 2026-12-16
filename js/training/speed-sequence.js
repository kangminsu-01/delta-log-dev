
// 저장 순서대로 연속된 스피드 기록만 묶는다. 이전 기록은 저장 배열의 역순으로 복원한다.
let continuedSpeedId=null;
function speedOrderIndex(){
    return new Map([...workouts].reverse().map((w,i)=>[String(w.id),w.speedSummaryOrder??i+1]));
}
function speedBlocks(list){
    const order=speedOrderIndex(), blocks=[];
    for(const w of [...list].reverse().sort((a,b)=>order.get(String(a.id))-order.get(String(b.id)))){
        const key=isFull(w)?'full:'+fullKey(w):isPartRecord(w)?'part:'+partTrainingKey(w):'speed:'+typeOf(w)+':'+subOf(w);
        const last=blocks.at(-1);
        if(last?.key===key)last.rows.push(w);
        else blocks.push({key,rows:[w]});
    }
    return blocks;
}
function sessionSpeed(w){
    return workouts.filter(x=>x.category==='Speed'&&x.date===w.date&&String(x.sessionNumber||'1')===String(w.sessionNumber||'1'));
}
function continuationBlock(w){
    const blocks=speedBlocks(sessionSpeed(w));
    if(continuedSpeedId)return blocks.find(b=>b.rows.some(x=>String(x.id)===continuedSpeedId));
    return blocks.at(-1);
}
function nextPartNumber(w,rows=[],index=0){
    const key=partTrainingKey(w);
    const old=continuationBlock(w)?.rows||[];
    const matching=old.filter(x=>isPartRecord(x)&&partTrainingKey(x)===key);
    // 표시된 세트 개수와 저장 번호 중 큰 값을 기준으로 추가한다.
    return Math.max(new Set(matching.map(partSetKey)).size,0,...matching.map(x=>Number(x.partSet)||0))+index+1;
}
// 편집은 원래 위치를 유지하고, 카드에서 추가한 기록은 해당 카드 끝에 저장한다.
const persistSpeedOrder=persist;
persist=function(next){
    if(!submitActive)return persistSpeedOrder(next);
    const order=speedOrderIndex(), byId=new Map(workouts.map(w=>[String(w.id),w]));
    let last=0;
    for(const n of order.values())last=Math.max(last,n);
    const anchor=byId.get(continuedSpeedId)|| (editingPartSet?byId.get(String(editingId)):null);
    const block=continuedSpeedId&&anchor?continuationBlock(anchor):null;
    const anchorOrder=block?Math.max(...block.rows.map(w=>order.get(String(w.id)))):order.get(String(anchor?.id));
    return persistSpeedOrder(next.map(w=>{
        if(w.category!=='Speed')return w;
        const old=byId.get(String(w.id));
        const sameBlock=anchor&&(isFull(w)&&isFull(anchor)&&fullKey(w)===fullKey(anchor)||isPartRecord(w)&&isPartRecord(anchor)&&partTrainingKey(w)===partTrainingKey(anchor));
        const sameSession=old?.category==='Speed'&&old.date===w.date&&old.sessionNumber===w.sessionNumber;
        const sequence=(sameSession?order.get(String(w.id)):null)??(sameBlock?anchorOrder:null)??++last;
        return {...w,speedSummaryOrder:sequence};
    }));
};
function continuePart(id){const w=workouts.find(x=>String(x.id)===String(id));if(!w)return;openPage('entryPage');resetForm(w.date,'Speed','partial',w.speedSub||w.exercise,String(w.sessionNumber||'1'),w.sessionPeriod||'Morning');$('exercise').value=w.exercise;$('sessionPeriod').value=w.sessionPeriod||'Morning';const sub=$('partFields').querySelector('[data-k=sub]');if(sub){const v=w.speedSub||w.exercise;if(![...sub.options].some(o=>o.value===v))sub.add(new Option(v,v));sub.value=v;}continuedSpeedId=String(w.id);updatePartLabels();}
function updatePartLabels(){if($('category').value!=='Speed'||$('speedType').value!=='partial')return;const base={date:$('date').value,sessionNumber:$('sessionNumber').value,sessionPeriod:$('sessionPeriod').value};[...$('partFields').querySelectorAll('[data-k=sub]')].forEach((sub,i)=>{const [partStart,partEnd]=sub.value.split('-');const h=sub.closest('.weight-extra').querySelector('strong');if(h){const old=workouts.find(x=>String(x.id)===String(editingId));h.textContent='SET '+(editingPartSet?Number(editingPartSet.set)+i:old&&i===0?old.partSet:nextPartNumber({...base,speedSub:sub.value,partStart,partEnd},[],i));}});}
$('workoutForm').addEventListener('change',updatePartLabels);$('addPart').addEventListener('click',updatePartLabels);
// 저장 성공 여부는 기존 persist 반환값으로 판정한다. 서버 동기화 방식은 변경하지 않는다.
/* 종목 연속 입력: 저장 성공 시 입력 화면 유지 */
let continueWeightEntry=false;
let submitActive=false,submitSaved=false;const originalPersist35=persist;persist=function(next){const ok=originalPersist35(next);if(submitActive&&ok)submitSaved=true;return ok;};
const submit35base=$('workoutForm').onsubmit;const submit35=function(e){if($('category').value==='Plyometrics')return savePlyo(e);return submit35base.call(this,e);};$('workoutForm').onsubmit=function(e){const wasEdit=!!editingId;submitActive=true;submitSaved=false;try{submit35.call(this,e);}finally{submitActive=false;}if(!submitSaved)return;if(continueWeightEntry){return;}const origin=entryOrigin;entryOrigin=null;if(origin){selectedDate=origin.selectedDate;currentMonth=origin.currentMonth;openPage(origin.id);const page=$(origin.id);[...page.querySelectorAll('details')].forEach((d,i)=>{if(i<origin.details.length)d.open=origin.details[i];});requestAnimationFrame(()=>window.scrollTo(0,origin.y));}else openPage('home');document.querySelector('.save-toast')?.remove();const t=document.createElement('div');t.className='save-toast';t.setAttribute('role','status');t.textContent=document.documentElement.lang==='ko'?(wasEdit?'훈련 기록이 수정되었습니다.':'훈련 기록이 저장되었습니다.'):(wasEdit?'Workout updated.':'Workout saved.');document.body.append(t);setTimeout(()=>t.remove(),2400);};
