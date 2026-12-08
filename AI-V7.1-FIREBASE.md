# MIMS V7.1 — Firebase Direct

Cloudflare Worker 없이 GitHub Pages + Firebase Authentication + Firestore + OpenRouter로 실행합니다.

## 최초 설정
1. 저장소의 firestore.rules 전체를 기존 규칙과 비교한 뒤 Firebase Console에 게시합니다.
2. MIMS에서 ADMIN/ROOT로 로그인하여 관리자 통제실 → 공용 OpenRouter 및 토큰 관리로 이동합니다.
3. OpenRouter에서 MIMS 전용 키를 만들고 지출 제한을 설정합니다. 공통 키 또는 모델별 키를 등록합니다.
4. 공용 AI 활성화에 동의한 뒤 Firebase에 저장합니다.
5. 승인 회원에게 토큰을 지급합니다. 관리자도 최초 0T입니다.
6. AI 메뉴에서 모델과 노력을 선택하고 사용합니다.

## 주의
- 승인 회원은 정상적인 토큰 차감 후 선택한 API 키를 읽을 수 있습니다. 키를 브라우저에서 복사하거나 MIMS 외부에서 사용하면 Firestore의 토큰 시스템으로 제한할 수 없습니다. 이 방식은 보안 프록시를 대체하지 않습니다.
- 키는 ai_client_keys에 원문으로 저장됩니다. 일반 공개 사용자는 읽을 수 없으며 회원은 차감 후 5분 동안 선택된 키만 읽도록 제한합니다. 관리자도 읽을 수 있습니다. GitHub 소스에 키를 넣지 마세요.
- 이미 복사된 키는 Firebase에서 삭제해도 유효할 수 있습니다. OpenRouter에서 폐기해야 합니다.
- ai_client_config에는 활성화 상태와 모델 설정, ai_wallets에는 잔액 및 거래 기록을 저장합니다. 기존 암호화 Worker 백업은 변경하지 않습니다.
- 질문 전 차감합니다. V7.2는 오류/중단 시 원래 차감 거래 ID로 30분 이내 한 번만 자동 환급을 시도합니다. Firestore는 OpenRouter의 실제 실패 여부를 확인할 수 없으므로 악의적인 회원의 거짓 환급 신고를 막을 수 없습니다. 환급 실패 시 관리자에게 거래 ID를 전달하세요. V7.2 규칙 게시가 필요합니다.
- 무료 모델 및 가격 상한을 정상 클라이언트가 요청하지만 복사된 키를 통한 외부 요청은 통제할 수 없습니다. OpenRouter 키 자체의 지출 제한이 중요합니다.
- 실제 Firebase 규칙 게시와 브라우저 API 호출은 운영자가 테스트해야 합니다. Worker 코드는 저장소에 남지만 V7.1 프런트엔드는 사용하지 않습니다.
