# MIMS AI V7.0 — 공용 AI 운영 및 설치
## 중요
V7은 일반 회원과 관리자 모두 서버 토큰 잔액이 필요합니다. 기존 브라우저 직접 OpenRouter 호출은 제거되었습니다. 현재 GitHub Pages 프런트엔드와 Worker 코드가 저장소에 있지만 Worker를 배포하고 URL을 연결하기 전까지 AI는 작동하지 않습니다.
## 최초 배포 (Windows PowerShell)
1. Firebase Console → Firestore → Rules에서 저장소의 firestore.rules 전체 내용을 기존 운영 규칙과 비교한 뒤 게시합니다.
2. Git, Node.js가 설치된 PC에서 저장소를 복제합니다. 이미 복제한 경우 git pull을 실행합니다.
```powershell
git clone https://github.com/smartbotsurpport-del/MIMS.git
cd MIMS
npx wrangler login
npx wrangler deploy
npx wrangler secret put KEY_ENCRYPTION_SECRET
```
암호화 비밀은 32바이트 난수의 Base64입니다. 다음 명령으로 생성해 secret 명령의 입력란에 붙여넣으세요. 기존 배포에서 사용하던 비밀이 있다면 그대로 유지하세요.
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```
비밀을 GitHub에 커밋하거나 채팅에 공유하지 마세요. Cloudflare의 실제 무료 할당량과 가입 조건은 별도로 확인해야 합니다.
3. 실제 배포 URL을 ai-config.js에 입력하고 GitHub에 커밋합니다.
```js
window.MIMS_AI_PROXY = 'https://실제-worker-이름.계정이름.workers.dev';
```
4. MIMS 관리자 통제실 → 공용 OpenRouter 및 토큰 관리 → 공통 키 또는 모델별 키 등록. 공통 키 하나로 모든 모델을 사용할 수 있습니다. 키가 여러 개라면 각각 모델에 등록합니다.
5. 승인된 구성원을 선택하여 토큰을 지급합니다. 관리자도 최초 잔액은 0T입니다.
6. MIMS AI에서 모델과 추론 노력, 비용을 확인하고 질문합니다.
## 보안과 저장 위치
- API 키는 Worker에서 AES-GCM으로 암호화합니다. Firestore ai_config/openrouter에는 모델 목록, 기본 모델 및 암호문만 저장됩니다. 일반 회원은 이 문서를 읽을 수 없습니다. 운영 Worker Durable Object에도 암호문을 저장합니다. Firestore 백업 복원 버튼은 동일한 암호화 비밀을 사용하는 Worker로만 복원합니다.
- 토큰 지갑과 최근 30개 거래 내역은 Durable Object에 저장됩니다. Firestore 백업은 키 설정만 포함하며 토큰 지갑 복구 기능은 아닙니다.
- 서버는 Firebase 인증과 승인 상태를 검증하고 관리자만 지급/회수할 수 있게 합니다. 사용자가 비용을 정할 수 없으며 서버가 모델과 노력에 따라 계산합니다. 실제 OpenRouter API 사용량과 별도의 동아리용 토큰입니다.
- 질문마다 원자적으로 비용을 예약하고 성공 시 차감 확정, 공급자 실패 시 예약을 취소합니다. 서버 응답이 불명확하면 잔액을 새로고침하세요. 브라우저에서 중단하더라도 이미 처리된 서버 요청은 성공할 수 있습니다. 10분 이상 남은 미완료 예약은 이후 지갑 조회 시 환급됩니다.
- 상위 20/15/10T, 중간 8/7/6T, 하위 5/3/1T. 실제 모델의 추론 노력 지원은 제공자마다 다르므로 요청된 옵션이 지원되지 않으면 실패하며 토큰은 환급합니다. 무료 모델 및 0 가격 상한을 사용합니다.
- 서버 대기 240초, 브라우저 대기 270초. 자동 유료 전환 또는 다른 등급 모델로 전환하지 않습니다. OpenRouter 실제 사용 한도와 무료 모델 가용성은 별개입니다.
- 내부 채팅/기밀/학생 개인정보는 공개 질문 모드에 입력하지 않습니다. 업무 도구의 채팅 가져오기는 엄격한 개인정보 보호 모드를 유지합니다.
## 검증
JS 문법과 모의 저장소/모의 API 테스트: 토큰 부족, 회원 지급 차단, 관리자 지급, 성공 차감 및 실패 환급, 9개 요금 일치. 실제 Worker 배포, Firestore 규칙 컴파일/권한 테스트, OpenRouter 응답, 브라우저 동작은 별도 검증 필요.
