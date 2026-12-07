# MIMS V3 — INFINITY DIRECTORATE
GitHub Pages + Supabase. No always-on local server. Public static files contain no real names, passwords or private keys.

## 설치 (새 Supabase 프로젝트 권장)
1. https://supabase.com/dashboard 에서 새 프로젝트 생성. SQL Editor에서 `schema.sql` 전체를 한 번 실행. 기존 V2 SQLite와 자동 호환되지 않음. 기존 DB 백업 권장.
2. Supabase Authentication → Providers → Email 사용. 이메일 인증 사용을 권장. Authentication → URL Configuration에서 최종 GitHub Pages URL (예: `https://USERNAME.github.io/mims/`)을 Site URL과 Redirect URLs에 등록.
3. Project Settings / API Keys에서 Project URL 및 **publishable key** (또는 legacy anon key) 복사. `config.js`의 빈 문자열을 채우기. secret/service_role 키는 절대 브라우저에 넣지 않음.
4. GitHub에서 새 저장소 `mims` 생성. ZIP 내부의 파일들을 저장소 루트에 업로드 (`.nojekyll` 포함). Settings → Pages → Build and deployment → Deploy from a branch → main / (root) 선택. Pages에 표시된 HTTPS URL로 접속.
5. 웹사이트에서 본인 이메일로 회원가입 및 인증. Supabase SQL Editor에서 다음을 실행하여 본인 계정만 ROOT로 승격 (이메일 수정):

```sql
update public.profiles
set role='root', status='approved'
where id=(select id from auth.users where email='YOUR_EMAIL@example.com');
```

6. 다시 로그인 → 관리자 통제실 → 초대 코드 생성. 코드 원문은 생성 직후 한 번만 표시. 회원은 각자 이메일로 가입하고 인증 후 코드를 사용하거나 ROOT의 승인을 받는다. ROOT가 권한·상태 버튼으로 ADMIN 부여/회수 가능.
7. 관계자 동의 후 SQL Editor에서 기록관 이름 입력. 공개 GitHub에는 아래 SQL을 실제 이름으로 수정해 올리지 않는다.

```sql
update public.leaders set name='1대 이름' where generation=1;
update public.leaders set name='2대 이름' where generation=2;
update public.leaders set name='3대 이름' where generation=3;
update public.leaders set name='4대 이름' where generation=4;
```

2대는 `classified=true` 유지. 일반 회원은 DB에서 해당 행을 읽을 수 없다. 관리자가 기록관 버튼을 누를 때 가져오며, 권한 변경 확인 주기는 약 3초. 이미 열람/복사한 정보는 회수할 수 없다. 일반 채팅 변경 신호만 Realtime으로 전달하며, 실제 메시지는 RLS 보호 쿼리로 읽는다. 관리자 채널과 Realtime 실패 시에는 3초 폴링으로 갱신. 

## 제공 기능
인증/가입 승인/초대, 역할 제어, 기밀 기록, 중앙 관제실, 채널/채팅/답장/수정/삭제/반응/최근 100개 검색, 구성원, 출석/포인트/순위, 공지, 건의 및 답변, 투표, 일정 목록, 프로젝트 상태 보드, 아이디어, 점검 모드, 핵심 감사 로그 JSON 내보내기, 테마/저사양 모드/명령 팔레트.

## 미구현 또는 제한 사항
온라인 Presence/입력 중 표시, 업적, 멘션 알림, 신고, 예약 공지, 캘린더 격자, 세부 프로젝트 태스크, SQLite 자동 이전, 메시지 전체 검색/페이지네이션, 관리자용 교주 수정 UI는 포함되지 않음. 감사 로그는 가입/권한/포인트 작업을 기록하며 모든 작업을 기록하지는 않음. 통계는 열람 권한 내 데이터 기준, 일부 목록은 조회 상한 있음. 익명 투표 결과는 실시간 집계이므로 소규모 구성원에서는 선택 추정 가능. 학교 내부 운영 목적, 실제 이름 사용 시 동의 및 외부 공개 금지 권장.

## 배포 후 테스트 체크리스트 (실제 프로젝트 연결 필요)
- ROOT와 별개 MEMBER 계정 생성; 초대 코드 만료/사용횟수 및 승인 확인.
- MEMBER 브라우저/REST API에서 leaders generation=2 및 restricted channels/messages SELECT 차단 확인.
- ROOT가 MEMBER→ADMIN→MEMBER로 변경, 기밀 열람 및 회수 확인. 회수 후 API 재요청 차단 확인.
- 일반 회원의 manage_user / adjust_points RPC 및 직접 UPDATE 차단 확인.
- 두 계정에서 채팅 전송/수정/삭제/반응, 비공개 건의, 투표, 출석 중복 방지 확인.
- 점검 모드, 로그아웃, 세션 복원, 비밀번호 재설정, 모바일 UI 확인.

실제 Supabase 프로젝트 연결 및 GitHub 배포는 이 패키지에 포함되지 않음. JavaScript 문법 및 로컬 브라우저 렌더링 테스트와 실 DB 통합 테스트는 구별해야 함.
