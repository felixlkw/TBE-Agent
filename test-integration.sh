#!/bin/bash

# 통합 테스트: 전체 시나리오 자동 테스트
# 더미 파일과 더미 데이터로 전체 프로세스 검증

BASE_URL="http://localhost:3000/api"

echo "=========================================="
echo "입찰 기술평가 시스템 - 엔드투엔드 테스트"
echo "=========================================="
echo ""

# 임시 디렉토리 생성
TMP_DIR=$(mktemp -d)
echo "📁 임시 디렉토리: $TMP_DIR"
echo ""

# 1. 프로젝트 생성
echo "1️⃣  프로젝트 생성..."
PROJECT_RESPONSE=$(curl -s -X POST "$BASE_URL/projects" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "2025년 산업용 펌프 구매 입찰",
    "description": "100kW 이상 펌프 설비 구매"
  }')

PROJECT_ID=$(echo "$PROJECT_RESPONSE" | jq -r '.data.id')
echo "   프로젝트 ID: $PROJECT_ID"

if [ -z "$PROJECT_ID" ] || [ "$PROJECT_ID" == "null" ]; then
  echo "   ❌ 실패"
  exit 1
fi
echo "   ✅ 성공"
echo ""

# 2. 더미 기술규격서 파일 생성
echo "2️⃣  더미 기술규격서 생성..."
cat > "$TMP_DIR/tech_spec.txt" << 'EOF'
기술규격서 - 산업용 펌프

[일반 규격]
- 제조사: ABC Company 또는 동등 이상
- 원산지: 한국/일본
- 품질인증: ISO 9001 필수

[성능 규격]
- 용량: 100kW 이상
- 효율: 95% 이상
- 전압: 380V
EOF
echo "   ✅ 파일 생성 완료: tech_spec.txt"
echo ""

# 3. 기술규격서 업로드
echo "3️⃣  기술규격서 업로드..."
TECH_DOC_RESPONSE=$(curl -s -X POST "$BASE_URL/documents/upload" \
  -F "file=@$TMP_DIR/tech_spec.txt" \
  -F "project_id=$PROJECT_ID" \
  -F "document_type=tech_spec")

TECH_DOC_ID=$(echo "$TECH_DOC_RESPONSE" | jq -r '.data.id')
echo "   문서 ID: $TECH_DOC_ID"

if [ -z "$TECH_DOC_ID" ] || [ "$TECH_DOC_ID" == "null" ]; then
  echo "   ❌ 실패"
  echo "   응답: $TECH_DOC_RESPONSE"
  exit 1
fi
echo "   ✅ 업로드 성공"
echo ""

# 4. 기술규격서 파싱 (더미 데이터로 자동 처리됨)
echo "4️⃣  기술규격서 파싱..."
PARSE_RESPONSE=$(curl -s -X POST "$BASE_URL/documents/$TECH_DOC_ID/parse-tech-spec")
echo "   응답: $(echo $PARSE_RESPONSE | jq -r '.message')"

PARSE_SUCCESS=$(echo "$PARSE_RESPONSE" | jq -r '.success')
if [ "$PARSE_SUCCESS" != "true" ]; then
  echo "   ❌ 파싱 실패"
  echo "   상세: $PARSE_RESPONSE"
else
  echo "   ✅ 파싱 성공"
fi
echo ""

# 5. 규격 항목 확인
echo "5️⃣  저장된 규격 항목 확인..."
curl -s "$BASE_URL/documents/project/$PROJECT_ID" | jq .
echo ""

# 6. 더미 규격입찰서 생성 (3개 업체)
echo "6️⃣  규격입찰서 생성 (3개 업체)..."

# A업체 (적합)
cat > "$TMP_DIR/bid_a.txt" << 'EOF'
규격입찰서 - A업체

업체명: A산업(주)
주소: 서울시 강남구 테헤란로 100

[제안 사양]
- 제조사: ABC Company
- 원산지: 한국
- 품질인증: ISO 9001
- 용량: 120kW
- 효율: 96%
- 전압: 380V
EOF

# B업체 (용량 미달)
cat > "$TMP_DIR/bid_b.txt" << 'EOF'
규격입찰서 - B업체

업체명: B엔지니어링
주소: 경기도 성남시 분당구 판교로 200

[제안 사양]
- 제조사: ABC Company
- 원산지: 한국
- 품질인증: ISO 9001
- 용량: 90kW
- 효율: 97%
- 전압: 380V
EOF

# C업체 (효율 미달)
cat > "$TMP_DIR/bid_c.txt" << 'EOF'
규격입찰서 - C업체

업체명: C테크놀로지
주소: 인천시 연수구 송도대로 300

[제안 사양]
- 제조사: XYZ Company (동등품)
- 원산지: 일본
- 품질인증: ISO 9001
- 용량: 110kW
- 효율: 94%
- 전압: 380V
EOF

echo "   ✅ 3개 업체 입찰서 생성 완료"
echo ""

# 7-9. 각 업체 입찰서 업로드 및 평가
for vendor in "A산업(주)" "B엔지니어링" "C테크놀로지"; do
  vendor_code=$(echo "$vendor" | cut -c1)
  
  echo "📋 $vendor 입찰서 처리..."
  
  # 업로드
  BID_DOC_RESPONSE=$(curl -s -X POST "$BASE_URL/documents/upload" \
    -F "file=@$TMP_DIR/bid_${vendor_code,,}.txt" \
    -F "project_id=$PROJECT_ID" \
    -F "document_type=bid_spec" \
    -F "vendor_name=$vendor")
  
  BID_DOC_ID=$(echo "$BID_DOC_RESPONSE" | jq -r '.data.id')
  echo "   문서 ID: $BID_DOC_ID"
  
  if [ -z "$BID_DOC_ID" ] || [ "$BID_DOC_ID" == "null" ]; then
    echo "   ❌ 업로드 실패"
    continue
  fi
  
  # 파싱 및 평가
  BID_EVAL_RESPONSE=$(curl -s -X POST "$BASE_URL/documents/$BID_DOC_ID/parse-bid-spec")
  BID_EVAL_SUCCESS=$(echo "$BID_EVAL_RESPONSE" | jq -r '.success')
  
  if [ "$BID_EVAL_SUCCESS" == "true" ]; then
    echo "   ✅ 평가 완료"
  else
    echo "   ❌ 평가 실패"
    echo "   상세: $BID_EVAL_RESPONSE"
  fi
  echo ""
done

# 10. 평가 결과 확인
echo "=========================================="
echo "📊 최종 평가 결과"
echo "=========================================="
curl -s "$BASE_URL/evaluations/project/$PROJECT_ID" | jq '.data[] | {vendor: .vendor_name, result: .overall_result, note: .summary_note}'
echo ""

# 11. 정리
echo "=========================================="
echo "🧹 정리 중..."
rm -rf "$TMP_DIR"
echo "✅ 테스트 완료"
echo "=========================================="
