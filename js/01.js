/* 개발 환경 전용 저장소: 운영 키를 읽거나 수정하지 않음 */
const deltaDevStorage = kind => ({getItem(k){return window[kind].getItem('delta-dev:'+k)},setItem(k,v){window[kind].setItem('delta-dev:'+k,v)},removeItem(k){window[kind].removeItem('delta-dev:'+k)}});
const deltaDevLocal=deltaDevStorage('localStorage'),deltaDevSession=deltaDevStorage('sessionStorage');
