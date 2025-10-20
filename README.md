# 입찰 기술평가 자동화 시스템

## 프로젝트 개요

AI 기반 입찰 기술평가 자동화 시스템입니다. 설비 또는 자재 구매를 위한 입찰 프로세스에서 협력업체가 제출한 규격입찰서를 자동으로 분석하고, 기술규격서와 비교하여 적합/부적합 여부를 판단하는 웹 애플리케이션입니다.

## 🌐 데모 URL

**개발 서버**: https://3000-iv90jowk915z220xxhrk0-5634da27.sandbox.novita.ai

> 참고: 이 URL은 개발용 샌드박스 환경입니다. 실제 배포 시 Cloudflare Pages URL로 변경됩니다.

### 주요 기능

- ✅ **프로젝트 관리**: 입찰 프로젝트 생성 및 관리
- 📄 **문서 업로드**: 기술규격서(.pptx, .pdf), 규격입찰서(.hwpx, .pdf, .xlsx 등) 업로드
- 🤖 **AI 문서 파싱**: AI를 활용한 다양한 형식의 문서 자동 분석
- ✔️ **자동 기술평가**: 규격 항목 자동 매칭 및 적합성 평가
- 📊 **평가 결과 시각화**: 업체별 평가 결과 대시보드
- 📥 **결과 내보내기**: 기술평가 결과지 데이터 내보내기

## 기술 스택

- **Backend**: Hono (Cloudflare Workers)
- **Frontend**: Vanilla JavaScript + TailwindCSS
- **Database**: Cloudflare D1 (SQLite)
- **Storage**: Cloudflare R2 (파일 저장소)
- **AI**: Google Gemini API (문서 파싱, 변경 가능)
- **Deployment**: Cloudflare Pages

## 프로젝트 구조

```
webapp/
├── src/
│   ├── index.tsx              # 메인 애플리케이션
│   ├── types/
│   │   └── index.ts           # TypeScript 타입 정의
│   ├── lib/
│   │   ├── db.ts              # 데이터베이스 서비스
│   │   ├── storage.ts         # R2 스토리지 서비스
│   │   ├── ai-parser.ts       # AI 문서 파싱 서비스
│   │   └── evaluator.ts       # 기술평가 로직
│   └── routes/
│       ├── projects.ts        # 프로젝트 API
│       ├── documents.ts       # 문서 API
│       └── evaluations.ts     # 평가 결과 API
├── public/static/
│   └── app.js                 # 프론트엔드 JavaScript
├── migrations/
│   └── 0001_initial_schema.sql # 데이터베이스 스키마
├── wrangler.jsonc             # Cloudflare 설정
├── ecosystem.config.cjs       # PM2 설정 (로컬 개발용)
└── package.json
```

## 데이터 모델

### 주요 테이블

1. **projects**: 입찰 프로젝트 정보
2. **documents**: 업로드된 문서 (기술규격서, 규격입찰서)
3. **specifications**: 파싱된 기술규격 항목
4. **bid_responses**: 업체별 규격 응답
5. **evaluation_results**: 업체별 전체 평가 결과

### 데이터 흐름

```
기술규격서 업로드 → AI 파싱 → specifications 테이블 저장
     ↓
규격입찰서 업로드 → AI 파싱 → specifications와 매칭 → 평가
     ↓
bid_responses + evaluation_results 테이블 저장
```

## 로컬 개발 환경 설정

### 1. 의존성 설치

```bash
cd /home/user/webapp
npm install
```

### 2. D1 데이터베이스 생성 및 마이그레이션

```bash
# 로컬 D1 마이그레이션 적용
npm run db:migrate:local
```

### 3. 환경변수 설정

프로젝트 루트에 `.dev.vars` 파일을 생성하고 AI API 키를 설정하세요:

```bash
# .dev.vars
AI_API_KEY=your_gemini_api_key_here
```

**AI API 키 발급 방법:**
- Google Gemini: https://makersuite.google.com/app/apikey
- 다른 AI API 사용 시 `src/lib/ai-parser.ts` 파일 수정 필요

### 4. 빌드

```bash
npm run build
```

### 5. 로컬 서버 시작

```bash
# 포트 정리
npm run clean-port

# PM2로 서버 시작
pm2 start ecosystem.config.cjs

# 로그 확인
pm2 logs --nostream
```

### 6. 서버 확인

```bash
curl http://localhost:3000/api/health
```

브라우저에서 http://localhost:3000 접속

## API 엔드포인트

### 프로젝트 관리

- `GET /api/projects` - 프로젝트 목록 조회
- `POST /api/projects` - 프로젝트 생성
- `GET /api/projects/:id` - 프로젝트 상세 조회
- `PATCH /api/projects/:id/status` - 프로젝트 상태 업데이트

### 문서 관리

- `GET /api/documents/project/:projectId` - 프로젝트의 문서 목록
- `POST /api/documents/upload` - 문서 업로드
- `POST /api/documents/:documentId/parse-tech-spec` - 기술규격서 파싱
- `POST /api/documents/:documentId/parse-bid-spec` - 규격입찰서 파싱 및 평가
- `GET /api/documents/:documentId/download` - 문서 다운로드

### 평가 결과

- `GET /api/evaluations/project/:projectId` - 프로젝트의 평가 결과 목록
- `GET /api/evaluations/project/:projectId/vendor/:vendorName` - 업체별 상세 평가
- `GET /api/evaluations/project/:projectId/export` - Excel 형식 데이터 내보내기
- `GET /api/evaluations/project/:projectId/compare` - 업체별 비교 데이터

## 사용 방법

### 1. 프로젝트 생성
- 메인 화면에서 "새 프로젝트" 버튼 클릭
- 프로젝트명과 설명 입력

### 2. 기술규격서 업로드
- "문서 업로드" 탭으로 이동
- 프로젝트 선택
- 기술규격서 파일(.pptx 또는 .pdf) 업로드
- 자동으로 AI가 규격 항목을 파싱하여 저장

### 3. 규격입찰서 업로드 및 평가
- 업체명 입력 (선택사항 - 파일에서 자동 추출)
- 규격입찰서 파일(.hwpx, .pdf, .xlsx, .txt 등) 업로드
- 자동으로 파일에서 업체명 추출
- 자동으로 AI가 입찰서를 분석하고 기술규격과 비교하여 평가

### 4. 평가 결과 확인
- "평가 결과" 탭으로 이동
- 프로젝트 선택
- **표 형태로 업체별 규격 비교** 확인
- 카테고리별, 항목별 적합/부적합 한눈에 확인
- 각 업체의 제출 값과 규격 요구사항 비교

## AI 문서 파싱 로직

### 기술규격서 파싱
- 문서에서 규격 항목과 값을 추출
- 카테고리별로 분류 (일반, 설비종류1, 설비종류2 등)
- 구조화된 JSON 형식으로 저장

### 규격입찰서 파싱
- 업체명, 주소 추출
- 기술규격서의 각 항목에 대한 업체 응답 값 추출
- 다양한 포맷(.hwpx, .pdf, .xlsx)을 통일된 형식으로 변환

### 평가 로직

1. **완전 일치**: 규격 값과 응답 값이 동일 → OK
2. **동등 제품**: "또는 동등 이상" 패턴 → OK
3. **수치 비교**: "100kW 이상" 등의 패턴 → 수치 비교 평가
4. **부분 일치**: 포함 관계 확인 → OK
5. **불일치**: 규격 미달 → 부적합 (응답 값 표시)

## 배포 (Cloudflare Pages)

### 1. Cloudflare D1 데이터베이스 생성

```bash
npx wrangler d1 create webapp-production
```

생성된 `database_id`를 `wrangler.jsonc`에 입력

### 2. 프로덕션 마이그레이션 적용

```bash
npm run db:migrate:prod
```

### 3. Cloudflare R2 버킷 생성

```bash
npx wrangler r2 bucket create webapp-documents
```

### 4. 환경변수 설정 (Secrets)

```bash
npx wrangler pages secret put AI_API_KEY --project-name webapp
```

### 5. 배포

```bash
npm run deploy:prod
```

## 개발 상태

### ✅ 완료된 기능
- 프로젝트 관리 CRUD
- 문서 업로드 (R2 스토리지)
- AI 문서 파싱 프레임워크
- **텍스트 파일 fallback 파서** (AI 없이도 작동)
- **업체명 자동 추출** (파일 내용에서 자동 파싱)
- 기술평가 로직 (규격 매칭, 적합성 판단)
- **수치 비교 로직** (이상/이하 패턴 인식)
- **표 형태 평가 결과** (업체별 비교 표)
- REST API 전체 구현
- **통합 테스트 스크립트** (`test-integration.sh`)

### ✅ 검증된 시나리오
**펌프 설비 입찰 시나리오 통합 테스트 통과:**
- A산업(주): 용량 120kW, 효율 96% → ✅ 적합
- B엔지니어링: 용량 90kW, 효율 97% → ❌ 부적합 (용량 미달)
- C테크놀로지: 용량 110kW, 효율 94% → ❌ 부적합 (효율 미달)

**상세 내용**: `TESTING.md` 참조

### 🚧 개선 필요 사항
- AI API 키 설정 및 실제 PDF/PPTX 파싱 테스트
- Excel 파일 (.xlsx) 자동 생성 기능
- 더 정교한 규격 매칭 알고리즘
- 사용자 인증 및 권한 관리
- 파일 다운로드 UI 개선
- 모바일 반응형 UI 최적화

### 📝 권장 다음 단계
1. `.dev.vars` 파일에 실제 AI API 키 설정
2. 실제 PDF/PPTX 문서로 파싱 테스트
3. 평가 로직 정확도 개선
4. Excel 생성 라이브러리 추가 (예: ExcelJS)
5. 실제 업무 프로세스 피드백 반영

## 🧪 테스트

### 자동화 테스트 실행
```bash
# 전체 통합 테스트 (권장)
./test-integration.sh

# 기본 API 테스트
./test-scenario.sh
```

**테스트 결과 예시:**
```
📊 최종 평가 결과
==========================================
{
  "vendor": "A산업(주)",
  "result": "compliant",
  "note": "모든 규격을 만족함"
}
{
  "vendor": "B엔지니어링",
  "result": "non_compliant",
  "note": "용량: 90kW (규격 미달: 100kW 이상 필요)"
}
{
  "vendor": "C테크놀로지",
  "result": "non_compliant",
  "note": "효율: 94% (규격 미달: 95% 이상 필요)"
}
```

**상세 테스트 가이드**: `TESTING.md` 문서 참조

## 문제 해결

### 문서 파싱이 실패하는 경우
- AI API 키가 올바르게 설정되었는지 확인
- `.dev.vars` 파일 존재 여부 확인
- 개발 중에는 더미 데이터로 테스트 가능 (AI API 키 없어도 작동)

### 파일 업로드 실패
- R2 버킷이 생성되었는지 확인
- 로컬 개발 시 `--r2=STORAGE` 옵션 확인

### 데이터베이스 오류
- 마이그레이션이 적용되었는지 확인: `npm run db:migrate:local`
- 로컬 DB 초기화: `rm -rf .wrangler/state/v3/d1 && npm run db:migrate:local`

## 라이선스

MIT License

## 문의

프로젝트 관련 문의사항이 있으시면 이슈를 등록해주세요.
