#!/bin/bash

# 테스트 시나리오: 펌프 설비 입찰
# 이 스크립트는 API를 직접 호출하여 전체 프로세스를 테스트합니다

BASE_URL="http://localhost:3000/api"

echo "=========================================="
echo "입찰 기술평가 시스템 통합 테스트"
echo "=========================================="
echo ""

# 1. 프로젝트 생성
echo "1. 프로젝트 생성..."
PROJECT_RESPONSE=$(curl -s -X POST "$BASE_URL/projects" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "2025년 산업용 펌프 구매 입찰",
    "description": "100kW 이상 펌프 설비 구매"
  }')

echo "$PROJECT_RESPONSE" | jq .

PROJECT_ID=$(echo "$PROJECT_RESPONSE" | jq -r '.data.id')

if [ -z "$PROJECT_ID" ] || [ "$PROJECT_ID" == "null" ]; then
  echo "❌ 프로젝트 생성 실패"
  exit 1
fi

echo "✅ 프로젝트 생성 성공 (ID: $PROJECT_ID)"
echo ""

# 2. 프로젝트 목록 확인
echo "2. 프로젝트 목록 확인..."
curl -s "$BASE_URL/projects" | jq .
echo ""

# 3. 프로젝트 상세 조회
echo "3. 프로젝트 상세 조회 (ID: $PROJECT_ID)..."
curl -s "$BASE_URL/projects/$PROJECT_ID" | jq .
echo ""

echo "=========================================="
echo "다음 단계:"
echo "1. 브라우저에서 https://3000-iv90jowk915z220xxhrk0-5634da27.sandbox.novita.ai 접속"
echo "2. '문서 업로드' 탭에서 프로젝트 선택"
echo "3. 기술규격서 업로드 (더미 데이터로 테스트됨)"
echo "4. 규격입찰서 업로드 (더미 데이터로 테스트됨)"
echo "=========================================="
