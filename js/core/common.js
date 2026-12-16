// 공통 DOM 접근 함수와 종목별 색상
const $ = id => document.getElementById(id), categories = [
    'Speed', 'Weights', 'Running', 'Bouldering', 'Other', 'Plyometrics'
], colors = Object.fromEntries(categories.map((c, i) => [
    c, [
        '#ef4444', '#22c55e', '#fb923c', '#f472b6', '#9ca3af', '#facc15'
    ][i]
]));
// HTML 출력용 문자 이스케이프
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));
// 날짜 및 저장 데이터 읽기
const dateString = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, today = () => dateString(new Date());
const load = (k, f) => {
    try {
        return JSON.parse(accountStore.getItem(k)) ?? f;
    }
    catch {
        return f;
    }
};
// 숫자 표시 및 입력값 변환
const fmt = (v, d = 3) => Number.isFinite(v) ? v.toFixed(d) : '--', avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
const num = id => $(id).value.trim() === '' ? null : Number($(id).value);
