# OpenAI (ChatGPT) API 설정 가이드

## 1. API 키 발급받기

1. **OpenAI 플랫폼 접속**: https://platform.openai.com/
2. **로그인** 또는 **회원가입**
3. **API Keys 메뉴** 클릭: https://platform.openai.com/api-keys
4. **"Create new secret key"** 버튼 클릭
5. 키 이름 입력 (예: "bid-evaluation-system")
6. **생성된 API 키 복사** (한 번만 표시되므로 반드시 복사!)

## 2. 로컬 개발 환경 설정

### `.dev.vars` 파일 생성

```bash
cd /home/user/webapp

# .dev.vars.example을 복사하여 .dev.vars 파일 생성
cp .dev.vars.example .dev.vars
```

### API 키 설정

`.dev.vars` 파일을 열어서 다음과 같이 수정:

```bash
# API Provider 설정 (OpenAI 사용)
AI_API_PROVIDER=openai

# 발급받은 OpenAI API 키 입력
AI_API_KEY=sk-proj-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

**중요**: 
- `AI_API_KEY`에 복사한 실제 API 키를 붙여넣으세요
- `.dev.vars` 파일은 `.gitignore`에 포함되어 있어 Git에 커밋되지 않습니다
- **절대 API 키를 코드에 직접 입력하거나 공개 저장소에 올리지 마세요!**

## 3. 애플리케이션 재빌드 및 재시작

```bash
cd /home/user/webapp

# 기존 프로세스 종료
pm2 delete all 2>/dev/null || true

# 재빌드
npm run build

# 서비스 재시작
pm2 start ecosystem.config.cjs

# 서비스 확인
pm2 logs --nostream
```

## 4. API 동작 확인

애플리케이션에서 문서를 업로드하고 파싱할 때 OpenAI API가 자동으로 호출됩니다:

1. **프로젝트 생성**
2. **기술규격서 업로드** (.pdf 또는 .pptx)
3. **"기술규격 파싱" 버튼 클릭** → OpenAI API 호출
4. **규격입찰서 업로드** (.hwpx, .pdf 등)
5. **"입찰 평가 수행" 버튼 클릭** → OpenAI API 호출

## 5. 프로덕션 배포 설정

프로덕션 환경 (Cloudflare Pages)에 배포할 때:

```bash
# API 키를 Cloudflare 시크릿에 저장
npx wrangler pages secret put AI_API_KEY
# 프롬프트가 나오면 API 키 입력

# Provider 설정
npx wrangler pages secret put AI_API_PROVIDER
# 프롬프트가 나오면 'openai' 입력

# 배포
npm run deploy
```

## 6. 비용 관리

OpenAI API는 사용량에 따라 비용이 발생합니다:

- **모델**: gpt-4o (Vision 지원)
- **비용**: 입력 토큰당 $0.005 / 1K tokens, 출력 토큰당 $0.015 / 1K tokens
- **예상 비용**: 문서 1개 파싱 시 약 $0.01 ~ $0.05 (문서 복잡도에 따라 다름)

**비용 확인**: https://platform.openai.com/usage

**사용량 제한 설정**:
1. OpenAI 플랫폼 → Settings → Billing
2. "Usage limits" 설정하여 예산 초과 방지

## 7. 트러블슈팅

### API 키 오류

```
Error: Invalid API key
```

**해결**: 
- API 키가 올바르게 입력되었는지 확인
- OpenAI 계정에 결제 수단이 등록되어 있는지 확인
- API 키가 활성화 상태인지 확인

### 할당량 초과

```
Error: You exceeded your current quota
```

**해결**:
- OpenAI 계정에 크레딧이 있는지 확인
- 무료 할당량을 초과했다면 결제 수단 추가

### 네트워크 오류

```
Error: Failed to fetch
```

**해결**:
- 인터넷 연결 확인
- Cloudflare Workers 환경에서 외부 API 호출 제한 확인

## 8. Google Gemini로 전환하기 (선택사항)

비용 절감을 원하면 Google Gemini로 전환 가능:

```bash
# .dev.vars 파일 수정
AI_API_PROVIDER=gemini
AI_API_KEY=your_gemini_api_key_here
```

Gemini API 키 발급: https://makersuite.google.com/app/apikey

## 9. 지원되는 문서 형식

OpenAI gpt-4o 모델은 다음 형식을 지원합니다:

- **이미지**: PDF를 이미지로 변환하여 처리
- **텍스트**: 직접 텍스트 추출 가능
- **지원 파일**: .pdf, .pptx, .hwpx, .xlsx, .txt 등

시스템은 파일 형식에 따라 자동으로 적절한 처리 방식을 선택합니다.
