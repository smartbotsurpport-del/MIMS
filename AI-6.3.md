# MIMS AI 6.3 — 운영 안내

## 관리자 즉시 사용 (별도 서버 없음)
1. https://openrouter.ai/keys 에서 별도 MIMS용 API 키를 생성한다. 가능하면 키/계정의 유료 사용을 제한하고 사용량을 확인한다.
2. MIMS portal.html에 ADMIN 또는 ROOT로 로그인한다.
3. 관리자 통제실 → OpenRouter 설정에서 키와 무료 모델을 선택하고 저장한다.
4. MIMS AI 또는 일반 채팅 채널의 AI 버튼을 사용한다.
키는 해당 관리자 탭의 메모리에만 보관되며 새로고침/로그아웃/권한 변경 시 사라진다. 일반 회원에게 공유되지 않는다. 브라우저 직접 호출은 OpenRouter CORS 정책 및 제공자 상태에 따라 실패할 수 있다.

## 일반 회원도 사용할 수 있도록 공용 AI 서버 배포
Cloudflare Workers Free의 SQLite Durable Object를 사용하는 옵션이다. 사용량 제한 및 서비스 정책은 각 서비스에서 확인한다. 현재 저장소에는 배포 코드만 있으며 Worker는 아직 배포되지 않았다.

Windows PowerShell, Git 및 Node.js가 설치된 환경에서:
```powershell
git clone https://github.com/smartbotsurpport-del/MIMS.git
cd MIMS
npx wrangler login
npx wrangler deploy
npx wrangler secret put KEY_ENCRYPTION_SECRET
```
마지막 명령은 32바이트 난수를 Base64로 변환한 암호화 비밀을 입력받는다. 별도의 터미널에서 생성한다:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```
이 값은 공개 저장소, 채팅, AI API 키 입력란에 넣지 않는다. 분실/교체 시 기존 암호화 키 데이터는 복구할 수 없으므로 안전하게 관리한다.
배포 결과의 실제 HTTPS *.workers.dev 주소를 ai-config.js에 설정하고 GitHub에 커밋한다. 경로나 슬래시 이외의 접미사 없이 origin만 입력한다.
```js
window.MIMS_AI_PROXY = 'https://YOUR-DEPLOYED-WORKER.workers.dev';
```
관리자 통제실에서 OpenRouter API 키를 등록한다. 키는 서버의 AES-GCM 암호화 저장소에 저장되고 상태 API는 등록 여부와 모델만 반환한다. 서버는 Firebase ID 토큰을 Firestore REST API로 검증하고 실제 프로필과 점검 상태를 확인한다. 승인된 사용자만 AI 이용 가능, ADMIN/ROOT만 키 등록/교체/삭제 가능.
서버 제한: UTC 일일 공용 최대 1,000회, 분당 최대 20회. 별도 사용자별 5회 제한은 제거했다. 실제 OpenRouter 계정의 한도가 우선한다. 관리자 임시 모드의 탭별 15회 제한도 제거했다. 관리자 통제실에서 연결·한도 확인으로 실제 무료 요청 한도를 확인할 수 있다. 요청 실패도 예약된 한도를 소비한다. 별도 계정이나 기타 서비스에서의 OpenRouter 사용량은 포함하지 않는다. OpenRouter의 자체 제한이 우선한다.

## 모델
- 기본: nvidia/nemotron-3-ultra-550b-a55b:free
- 대안: google/gemma-4-31b-it:free
- 자동: openrouter/free
무료 제공자 가용성은 변동한다. 기본 요청은 data_collection:deny 및 zdr:true를 요구하며, 무료 모델 간 자동 대체를 시도한다. 채팅에서 가져온 자료는 엄격한 모드만 허용한다. 별도 AI 화면의 공개 자료 전용 옵션은 공개 정보·가상 예시에만 사용할 수 있고 제공자 저장/학습 가능성을 별도 확인한다. 로컬 규칙 기반 핵심 문장 추출은 외부 전송 없이 동작한다. 모든 모델 경로에는 0 가격 상한을 설정한다. 유료 모델로 자동 전환하지 않는다. 계정/제공자의 실제 데이터 정책과 사용 조건은 별도로 확인한다.

## 개인정보 및 기밀
일반 채팅(1~5)에서만 최근 화면에 표시된 텍스트 최대 50건을 편집 가능한 입력란으로 가져온다. 작성자명은 가명으로 바꾸고 일부 이메일/전화번호/학번 패턴을 가리지만 본문 개인정보 완전 제거를 보장하지 않는다. 검토·동의 후에만 외부 전송한다. 관리자 전용 채널, 지원서, 기밀 기록관, 이미지를 자동 가져오지 않는다. 개인 정보나 기밀은 직접 붙여넣지도 말아야 한다. AI 결과는 텍스트로만 표시하고 자동 공지/권한 변경/DB 저장을 하지 않는다. 다른 구성원의 동의를 받은 자료만 전송한다.

## V6.3.1 배포
공용 Worker를 이미 사용 중이면 새 ai-worker.js로 다시 배포해야 한다. GitHub Pages만 사용하는 경우 새로고침 후 관리자 키를 다시 등록한다.

## 배포 후 확인할 사항 (실제 통합 테스트 미실시)
- 관리자 임시 모드, 새로고침 시 키 삭제
- 일반 회원 키 설정 차단, 공용 Worker 연결 후 승인된 회원 요청 성공
- 잘못된 Firebase ID 토큰, 승인되지 않은/정지된 계정, 관리자 아닌 사용자의 키 설정 차단
- 공용 상태 조회에서 키 미반환, 무료 모델 외 거절, 한도 초과 시 거절
- 채팅 요약 버튼에서 관리자 채널 제외, 외부 전송 전 검토/동의, 이미지 미포함
- AI 응답 오류/취소/시간 초과/모델 제공자 부재 처리
- 공개 페이지 및 기존 채팅/이미지/입부 신청 회귀 테스트

Firestore 규칙 변경은 필요 없다. 기존 V6.1 이미지 및 V5 입부 신청 규칙은 유지한다.
