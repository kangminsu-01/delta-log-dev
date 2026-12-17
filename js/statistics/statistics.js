const periods = [
    7, 30, 90, 180, 365, 0
];
$('periods').innerHTML = periods.map((n, i) => `<button class="period-button ${n === 0 ? 'active' : ''}" data-period="${n}">${[
    '1 week', '1 month', '3 months', '6 months', '1 year ', 'All'
][i]}</button>`).join('');
let customRange=null;
$('periods').onclick = e => {
    if (!e.target.matches('button[data-period]'))
        return;
    customRange=null;
    period = Number(e.target.dataset.period);
    $('periods').querySelectorAll('button').forEach(b => b.classList.toggle('active', b === e.target));
    renderStatistics();
};
// 통계 기간 필터
function filtered() { 
    const sport=$('summarySport').value;
    const source=sport?workouts.filter(w=>w.category===sport):workouts;
    if(customRange)return source.filter(w=>w.date>=customRange[0]&&w.date<=customRange[1]);
    if (!period)
        return source;
    let d = new Date();
    d.setDate(d.getDate() - period + 1);
    return source.filter(w => w.date >= dateString(d) && w.date <= today());
}

// 통계 그룹 집계
function group(a, get, mode = 'sum') {
    const m = new Map();
    for (const w of a) {
        const v = get(w);
        if (!Number.isFinite(v))
            continue;
        if (!m.has(w.date))
            m.set(w.date, []);
        m.get(w.date).push(v);
    }
    return [
        ...m
    ].sort((a, b) => a[0].localeCompare(b[0])).map(([date, v]) => ({
        date, value: mode === 'avg' ? avg(v) : mode === 'max' ? Math.max(...v) : v.reduce((s, n) => s + n, 0)
    }));
}
// SVG 차트 그리기
function draw(id, data, color, digits = 2) {
    const svg = $(id), a = data.filter(p => Number.isFinite(p.value));
    svg.setAttribute('viewBox', '0 0 340 210');
    if (!a.length) {
        svg.innerHTML = '<text x="170" y="105" text-anchor="middle" fill="#8e8e93" font-size="13">No data available.</text>';
        return;
    }
    let lo = Math.min(...a.map(p => p.value)), hi = Math.max(...a.map(p => p.value)), pad = (hi - lo) * .1 || Math.abs(lo) * .05 || 1;
    lo -= pad;
    hi += pad;
    const x = i => a.length === 1 ? 190 : 50 + i / (a.length - 1) * 278, y = v => 15 + (hi - v) / (hi - lo) * 165;
    let h = '';
    for (let i = 0; i <= 4; i++) {
        let yy = 15 + i * 165 / 4;
        h += `<line x1="50" x2="328" y1="${yy}" y2="${yy}" stroke="#3a3a3c" stroke-dasharray="3 4"/><text x="45" y="${yy + 4}" text-anchor="end" fill="#8e8e93" font-size="10">${(hi - (hi - lo) * i / 4).toFixed(digits)}</text>`;
    }
    if (a.length > 1)
        h += `<polyline points="${a.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="2.5"/>`;
    a.forEach((p, i) => h += `<circle cx="${x(i)}" cy="${y(p.value)}" r="${a.length > 40 ? 2 : 3.5}" fill="${color}"><title>${esc(p.date)}: ${fmt(p.value, digits)}</title></circle>`);
    for (const i of new Set([
        0, Math.floor((a.length - 1) / 2), a.length - 1
    ]))
        h += `<text x="${x(i)}" y="202" text-anchor="${a.length === 1 ? 'middle' : i === 0 ? 'start' : i === a.length - 1 ? 'end' : 'middle'}" fill="#8e8e93" font-size="10">${esc(a[i].date.slice(5))}</text>`;
    svg.innerHTML = h;
}
// 스피드 전용 반응형 차트: 실제 날짜 간격과 빈 기간을 유지한다.
function drawSpeedTrend(id,rows,get,all){
 const svg=$(id), ko=document.documentElement.lang==='ko', tr=(a,b)=>ko?b:a;
 const mode=period&&period<=31?'day':period&&period<=186?'week':'month';
 const key=d=>{if(mode==='month')return d.slice(0,7)+'-01';if(mode==='day')return d;const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()-(t.getUTCDay()+6)%7);return t.toISOString().slice(0,10);};
 const m=new Map();for(const w of rows){const v=get(w);if(!Number.isFinite(v))continue;const k=key(w.date);if(!m.has(k))m.set(k,[]);m.get(k).push(v);}
 const a=[...m].sort((x,y)=>x[0].localeCompare(y[0])).map(([date,v])=>({date,best:Math.min(...v),mean:avg(v)}));
 const W=Math.max(280,Math.round(svg.getBoundingClientRect().width||340)),H=200,L=43,R=W-12,T=12,B=151;
 svg.style.height='200px';svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
 if(!a.length){svg.innerHTML=`<text x="${W/2}" y="90" text-anchor="middle" fill="var(--secondary)">${tr('No data available.','기록 없음')}</text>`;return;}
 const pbv=all.map(get).filter(Number.isFinite),pb=pbv.length?Math.min(...pbv):Math.min(...a.map(p=>p.best));
 const values=a.flatMap(p=>[p.best,p.mean]).concat(pb);let lo=Math.min(...values),hi=Math.max(...values);const pad=(hi-lo)*.12||.05;lo-=pad;hi+=pad;
 const ts=d=>Date.parse(d+'T00:00:00Z'),first=ts(a[0].date),last=ts(a.at(-1).date),x=d=>first===last?(L+R)/2:L+(ts(d)-first)/(last-first)*(R-L),y=v=>T+(hi-v)/(hi-lo)*(B-T);
 let h='';for(let i=0;i<=4;i++){const yy=T+(B-T)*i/4;h+=`<line x1="${L}" x2="${R}" y1="${yy}" y2="${yy}" stroke="var(--border)" stroke-dasharray="3 4"/><text x="${L-5}" y="${yy+4}" text-anchor="end" font-size="10" fill="var(--secondary)">${(hi-(hi-lo)*i/4).toFixed(2)}</text>`;}
 h+=`<line x1="${L}" x2="${R}" y1="${y(pb)}" y2="${y(pb)}" stroke="#929298" stroke-dasharray="5 4"/>`;
 const next=d=>{const t=new Date(ts(d));if(mode==='month')t.setUTCMonth(t.getUTCMonth()+1);else t.setUTCDate(t.getUTCDate()+(mode==='week'?7:1));return t.toISOString().slice(0,10);};
 for(const [k,c] of [['best','#1678e8'],['mean','#64c9a6']]){let run=[];const flush=()=>{if(run.length>1)h+=`<polyline points="${run.map(p=>`${x(p.date)},${y(p[k])}`).join(' ')}" fill="none" stroke="${c}" stroke-width="2"/>`;else if(run.length)h+=`<circle cx="${x(run[0].date)}" cy="${y(run[0][k])}" r="2.5" fill="${c}"/>`;run=[];};for(const p of a){/* 기록 없는 기간은 실제 날짜 간격을 유지하며 다음 기록과 연결 */run.push(p);}flush();}
 const ticks=Math.min(a.length,W>600?6:3);for(let i=0;i<ticks;i++){const p=a[ticks===1?0:Math.round(i*(a.length-1)/(ticks-1))];h+=`<text x="${x(p.date)}" y="168" text-anchor="${ticks===1?'middle':i===0?'start':i===ticks-1?'end':'middle'}" fill="var(--secondary)" font-size="10">${mode==='month'?p.date.slice(0,7):p.date}</text>`;}
 // 범례 선과 글자를 같은 높이에 배치한다.
 h+=`<line x1="${L}" x2="${L+15}" y1="186.5" y2="186.5" stroke="#1678e8" stroke-width="2"/><text x="${L+20}" y="190" font-size="10" fill="#1678e8">${tr('Best','최고')}</text><line x1="${L+65}" x2="${L+80}" y1="186.5" y2="186.5" stroke="#64c9a6" stroke-width="2"/><text x="${L+85}" y="190" font-size="10" fill="#64c9a6">${tr('Average','평균')}</text><line x1="${L+145}" x2="${L+160}" y1="186.5" y2="186.5" stroke="#929298" stroke-dasharray="4 3"/><text x="${L+165}" y="190" font-size="10" fill="var(--secondary)">PB ${pb.toFixed(2)}</text>`;
 svg.innerHTML=h;const info=document.createElement('div');info.style.cssText='font-size:12px;color:var(--secondary);min-height:18px;text-align:center';info.textContent=tr('Tap chart for details','그래프를 터치해 기록 확인');svg.after(info);
 svg.onclick=e=>{const r=svg.getBoundingClientRect(),xx=(e.clientX-r.left)*W/r.width;const p=a.reduce((b,p)=>Math.abs(x(p.date)-xx)<Math.abs(x(b.date)-xx)?p:b);info.textContent=`${mode==='month'?p.date.slice(0,7):p.date} · ${tr('Best','최고')} ${p.best.toFixed(3)}s · ${tr('Average','평균')} ${p.mean.toFixed(3)}s`;};
}
const chartCard = (id, title, headline = '', sub = '') => `<div class="card"><h2>${title}</h2>${headline ? `<div class="number">${headline}</div>` : ''}${sub ? `<p>${sub}</p>` : ''}<svg id="${id}" class="chart"></svg></div>`;
const bar = (label, p, color) => `<div>${label}</div><div class="bar-track"><div class="bar" style="width:${p}%;background:${color}"></div></div>`;
function choose(el, names, empty) {
    let old = el.value;
    el.innerHTML = names.length ? opts(names) : `<option value="">${empty}</option>`;
    if (names.includes(old))
        el.value = old;
}

// 통계 계산 및 화면 갱신
// 과거 가져오기 ID를 기준으로 기존 기록도 자동 분류 (날짜만으로 판별하지 않음)
function isHistorical(w){return w.category==='Speed' && (w.historical===true || /^historical-speed-\d{4}-\d{2}-\d{2}$/.test(String(w.id)));}
function historicalBadge(w){return isHistorical(w)?' <span class="historical-badge">HISTORICAL</span>':'';}
function renderStatistics() {
    const data = filtered(), type = $('speedFilter').value;
    let a = data.filter(w => w.category === 'Speed' && !w.speedLoadMode && typeOf(w) === type);
    $('partialFilterWrap').hidden = type === 'full';
    if (type !== 'full') {
        choose($('partialFilter'), [
            ...new Set([
                ...(speedGroups[type] || []), ...a.map(subOf)
            ])
        ], 'No records');
        a = a.filter(w => subOf(w) === $('partialFilter').value);
    }
    renderErrorHeat(data.filter(w=>w.category==='Speed'));
    a = a.slice().sort((a, b) => a.date.localeCompare(b.date));
    // 기록 시간 통계는 전체 유지, 시도 결과 통계만 과거 기록 제외
    const actual=a.filter(w=>!isHistorical(w)), f=actual.filter(w=>w.failed===true), slips=actual.filter(w=>w.attemptCode==='S'&&!w.failed), s=a.filter(w=>!w.failed&&Number.isFinite(w.time)&&w.time>0&&!excludedTime(w)), n=actual.length, success=n-f.length-slips.length, p=n?success/n*100:0;
    const timed=actual.filter(w=>!w.failed&&w.attemptCode!=='S'&&Number.isFinite(w.time)&&w.time>0&&!excludedTime(w)).length;
    const rate=k=>n?k/n*100:0, label=k=>n?rate(k).toFixed(1)+'%':'--';
    $('attemptStats').innerHTML=`<div class="metrics">${metric('Total attempts',n)}${metric('Success',success,'highlight')+metric('Untimed',success-timed)}${metric('F',f.length,'failure-text')}${metric('S',slips.length)}</div><br>${bar('Success rate '+label(success),p,'#79b4ff')}${bar('Failure rate '+label(f.length),rate(f.length),'#ff6961')}${bar('Slip rate '+label(slips.length),rate(slips.length),'#ff9f43')}${a.length>n?'<p>HISTORICAL · '+(a.length-n)+' records excluded from attempt statistics.</p>':''}`;
    const positions = new Map();
    for (const w of f) {
        let k = w.failurePosition || 'Not specified';
        positions.set(k, (positions.get(k) || 0) + 1);
    }
    const pos = [
        ...positions
    ].sort((a, b) => b[1] - a[1]);
    $('failureStats').innerHTML = `<p>Most frequent failure location</p><div class="number failure-text">${esc(pos.find(x => x[0] !== 'Not specified')?.[0] || '--')}</div><br>` + (pos.map(([k, v]) => bar(`${esc(k)} · ${v} times · ${(v / f.length * 100).toFixed(1)}%`, v / f.length * 100, '#ff6961')).join('') || '<p>F No records found.</p>');
    // 기록 차트: 기간별 최고/평균 집계, 반응속도는 평균만 표시
    const specs=[['speedChart','Best speed time',w=>w.time],['netChart','Best net time',w=>w.netTime]];
    if(type==='partial')specs.pop();
    
    $('speedCharts').innerHTML=specs.map(([id,title,get])=>{
        const v=s.map(get).filter(Number.isFinite);
        return chartCard(id,title,v.length?fmt(Math.min(...v),3)+' sec':'--',v.length?'Average '+fmt(avg(v),3)+' sec':'Average --');
    }).join('');
    for(const [id,title,get] of specs)drawSpeedTrend(id,s,get,workouts.filter(w=>w.category==='Speed'&&!w.speedLoadMode&&typeOf(w)===type&&(type==='full'||subOf(w)===$('partialFilter').value)&&!w.failed&&Number.isFinite(w.time)&&w.time>0&&!excludedTime(w)));
    const weights = data.filter(w => w.category === 'Weights');
    choose($('strengthExercise'), [
        ...new Set(weights.map(w => w.exercise))
    ].sort(), 'No workouts');
    const chosen = weights.filter(w => w.exercise === $('strengthExercise').value);
    $('bestWeight').textContent = chosen.length ? Math.max(...chosen.map(w => w.weight)) + ' kg' : '--';
    draw('strengthChart', group(chosen, w => w.weight, 'max'), '#64a8ff', 1);
    const volume = weightVolume, rpe = data.filter(w => Number.isFinite(w.rpe) && w.rpe > 0);
    $('otherCharts').innerHTML = chartCard('volumeChart', 'Weight training volume', weights.reduce((s, w) => s + volume(w), 0).toLocaleString() + ' kg', 'Weight × Reps × Sets · EA ×2') + chartCard('rpeChart', 'Average RPE', fmt(avg(rpe.map(w => w.rpe)), 1)) + chartCard('frequencyChart', 'Training frequency');
    draw('volumeChart', group(weights, volume), '#bf8cff', 0);
    draw('rpeChart', group(rpe, w => w.rpe, 'avg'), '#ff6961', 1);
    draw('frequencyChart', group(data, () => 1), '#a2f4d2', 0);
    $('categoryStats').innerHTML = categories.filter(c=>!$('summarySport').value||c===$('summarySport').value).map(c => {
        let k = data.filter(w => w.category === c).length;
        return bar(`${c} · ${k} records`, data.length ? k / data.length * 100 : 0, colors[c]);
    }).join('');
    if(typeof filterStats==='function')filterStats();
    window.race44?.stats();
}
for (const id of [
    'speedFilter', 'partialFilter', 'strengthExercise'
])
    $(id).onchange = renderStatistics;
