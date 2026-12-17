# DELTA LOG DEV

개발 전용 환경 · v3.10.7 (기준 v3.10.6)

운영 저장소 delta-log와 별개로 관리한다. 개발 Supabase, 인증 세션, 브라우저 저장 키, 오프라인 캐시를 분리한다.

## 파일
- index.html: 앱 본체
- sw.js: 개발용 오프라인 캐시
- manifest.json: 개발용 PWA 설정
- icon-dev-*.png: 개발용 아이콘

## 배포
압축을 풀고 delta-log-dev 저장소 루트에 파일을 복사한다. GitHub Desktop에서 현재 저장소를 확인한 뒤 Commit, Push origin을 실행한다. Pages 배포 후 개발 URL에서 로그인 및 동기화를 검증한다. 운영 저장소에는 이 파일들을 복사하지 않는다. 비밀번호, 비밀 키, 개인 기록 백업은 공개 저장소에 올리지 않는다.

## 기본 분리
CSS와 JS는 기존 실행 순서대로 번호를 부여했다. 기능별 통합은 후속 버전에서 진행한다. 모든 파일을 함께 배포한다.

## 공통 및 데이터베이스 분리
- js/core/account-state.js: 계정 상태와 저장소
- js/core/common.js: 공통 DOM, 날짜, 숫자, 데이터 읽기 도구
- js/core/database.js: Supabase 연결 및 동기화
- js/core/auth.js: 인증, 회원 관리, 사진, 동기화 이벤트
- js/04.js: 나머지 기존 기능. classic script 실행 순서 유지.

## 훈련 기능 분리
- js/training/: 운동 도구, 입력·수정·삭제, 러닝·파트, 스피드 순서, 플라이오, 임시저장.
- js/04.js 및 js/04-cont.js: 기존 공통 상태와 나머지 기능. 실행 순서 유지.
- 기존 07/10/12/13.js는 빈 호환 파일이며 HTML에서 로드하지 않는다.

## 캘린더 분리
- js/calendar/calendar.js: 기본 캘린더 및 날짜 이동
- js/calendar/day-overview.js: 날짜 상세 및 관련 훈련 표시
- js/04-tail.js: 기존 후속 코드, 실행 순서 유지
- js/11.js: 호환용 빈 파일

## 통계 분리
- js/statistics/: 기본 통계, 히트맵, 월별 요약, 홈 및 중량 통계.
- 기존 IIFE 및 실행 순서 유지. 14/21.js는 경로 호환용.

DEV 관리자 별칭 admin 지원. 비밀번호는 Supabase에서 별도로 변경.

## 프로필 및 설정 분리
- js/profile/: 사진 동기화, 신체 기록, 기록 하위 페이지, 데스크톱 탐색.
- js/settings/settings.js: 설정 및 업데이트 확인.
- 기존 실행 순서와 인증 모듈 유지. 번호형 파일은 호환용으로 유지.

## 다국어 및 디자인 분리
- js/localization/: 번역 및 영문 표기.
- js/design/: 초기 테마 및 화면 모드.
- css/design/: 기본 스타일 및 테마.
- assets/brand-logo.png: 기존 로고 원본.
- 기존 실행 순서 유지, 번호형 파일은 호환용으로 유지.

## 안정화
- version.json: 온라인 버전 확인.
- 새 서비스 워커는 전체 앱 셸 준비 후 사용자 승인으로 활성화.
- 작성 중 또는 미동기화 상태에서는 새로고침하지 않음.
- 이전 캐시와 호환 파일은 롤백을 위해 보존.
- 향후 배포 시 version.json, 앱 표시 버전, 서비스 워커 캐시 이름을 함께 갱신.
