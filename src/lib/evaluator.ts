import type { Specification, ParsedBidSpec, BidResponse } from '../types';

/**
 * 기술평가 서비스
 * 
 * 기술규격서와 규격입찰서를 비교하여 적합/부적합을 판단합니다.
 */
export class EvaluatorService {
  /**
   * 규격과 입찰서 응답을 비교하여 평가
   * 
   * @param specifications - 기준 규격 목록
   * @param bidSpec - 파싱된 입찰서 데이터
   * @returns 평가 결과 객체 배열
   */
  evaluateBid(specifications: Specification[], bidSpec: ParsedBidSpec): {
    responses: Array<{
      specification_id: number;
      response_value: string;
      is_compliant: boolean;
      deviation_note: string;
    }>;
    overall_result: 'compliant' | 'non_compliant';
    summary_note: string;
  } {
    const responses: Array<{
      specification_id: number;
      response_value: string;
      is_compliant: boolean;
      deviation_note: string;
    }> = [];

    const nonCompliantItems: string[] = [];

    // 각 규격 항목에 대해 입찰서 응답 매칭 및 평가
    for (const spec of specifications) {
      // 입찰서에서 해당 규격 항목 찾기
      const bidItem = bidSpec.specifications.find(
        item => this.normalizeItemName(item.item_name) === this.normalizeItemName(spec.item_name)
      );

      if (!bidItem) {
        // 입찰서에 해당 항목이 없는 경우
        responses.push({
          specification_id: spec.id,
          response_value: '',
          is_compliant: false,
          deviation_note: '미제출'
        });
        nonCompliantItems.push(`${spec.item_name}: 미제출`);
        continue;
      }

      // 규격 만족 여부 판단
      const evaluation = this.evaluateCompliance(spec.item_value, bidItem.response_value);

      responses.push({
        specification_id: spec.id,
        response_value: bidItem.response_value,
        is_compliant: evaluation.is_compliant,
        deviation_note: evaluation.deviation_note
      });

      if (!evaluation.is_compliant) {
        nonCompliantItems.push(`${spec.item_name}: ${evaluation.deviation_note}`);
      }
    }

    // 전체 평가 결과
    const overall_result: 'compliant' | 'non_compliant' = 
      nonCompliantItems.length === 0 ? 'compliant' : 'non_compliant';

    // 요약 노트 생성
    const summary_note = nonCompliantItems.length === 0
      ? '모든 규격을 만족함'
      : nonCompliantItems.join('; ');

    return {
      responses,
      overall_result,
      summary_note
    };
  }

  /**
   * 개별 규격 항목의 적합성 평가
   * 
   * @param specValue - 기준 규격 값
   * @param responseValue - 입찰서 응답 값
   * @returns 평가 결과
   */
  private evaluateCompliance(specValue: string, responseValue: string): {
    is_compliant: boolean;
    deviation_note: string;
  } {
    // 정규화된 값으로 비교
    const normalizedSpec = this.normalizeValue(specValue);
    const normalizedResponse = this.normalizeValue(responseValue);

    // 1. 완전 일치 확인
    if (normalizedSpec === normalizedResponse) {
      return {
        is_compliant: true,
        deviation_note: 'OK'
      };
    }

    // 2. "또는 동등 이상" 패턴 확인
    if (this.isOrEquivalentPattern(specValue)) {
      return {
        is_compliant: true,
        deviation_note: 'OK (동등 제품)'
      };
    }

    // 3. 수치 비교 (이상/이하 패턴)
    const numericResult = this.evaluateNumericCompliance(specValue, responseValue);
    if (numericResult) {
      return numericResult;
    }

    // 4. 포함 관계 확인 (부분 일치)
    if (normalizedResponse.includes(normalizedSpec) || normalizedSpec.includes(normalizedResponse)) {
      return {
        is_compliant: true,
        deviation_note: 'OK'
      };
    }

    // 5. 불일치
    return {
      is_compliant: false,
      deviation_note: responseValue
    };
  }

  /**
   * 수치 기반 규격 평가 (예: "100kW 이상")
   */
  private evaluateNumericCompliance(specValue: string, responseValue: string): {
    is_compliant: boolean;
    deviation_note: string;
  } | null {
    // "XXX 이상" 패턴
    const minPattern = /(\d+(?:\.\d+)?)\s*([a-zA-Z%]*)\s*이상/;
    const minMatch = specValue.match(minPattern);
    
    if (minMatch) {
      const minValue = parseFloat(minMatch[1]);
      const unit = minMatch[2];
      
      // 응답 값에서 숫자 추출
      const responseNumMatch = responseValue.match(/(\d+(?:\.\d+)?)/);
      if (responseNumMatch) {
        const responseNum = parseFloat(responseNumMatch[1]);
        
        if (responseNum >= minValue) {
          return {
            is_compliant: true,
            deviation_note: 'OK'
          };
        } else {
          return {
            is_compliant: false,
            deviation_note: `${responseValue} (규격 미달: ${minValue}${unit} 이상 필요)`
          };
        }
      }
    }

    // "XXX 이하" 패턴
    const maxPattern = /(\d+(?:\.\d+)?)\s*([a-zA-Z%]*)\s*이하/;
    const maxMatch = specValue.match(maxPattern);
    
    if (maxMatch) {
      const maxValue = parseFloat(maxMatch[1]);
      const unit = maxMatch[2];
      
      const responseNumMatch = responseValue.match(/(\d+(?:\.\d+)?)/);
      if (responseNumMatch) {
        const responseNum = parseFloat(responseNumMatch[1]);
        
        if (responseNum <= maxValue) {
          return {
            is_compliant: true,
            deviation_note: 'OK'
          };
        } else {
          return {
            is_compliant: false,
            deviation_note: `${responseValue} (규격 초과: ${maxValue}${unit} 이하 필요)`
          };
        }
      }
    }

    return null;
  }

  /**
   * "또는 동등 이상" 패턴 확인
   */
  private isOrEquivalentPattern(value: string): boolean {
    return /또는\s*동등|또는\s*equivalent|or\s*equivalent/i.test(value);
  }

  /**
   * 항목명 정규화 (비교용)
   */
  private normalizeItemName(name: string): string {
    return name
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/[^a-z0-9가-힣]/g, '');
  }

  /**
   * 값 정규화 (비교용)
   */
  private normalizeValue(value: string): string {
    return value
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * 평가 결과를 Excel 형식으로 변환 (기술평가서 시트용)
   */
  formatForExcel(
    vendorName: string,
    vendorAddress: string,
    specifications: Specification[],
    responses: Array<{
      specification_id: number;
      response_value: string;
      is_compliant: boolean;
      deviation_note: string;
    }>,
    overall_result: 'compliant' | 'non_compliant',
    summary_note: string
  ): {
    header: { vendor_name: string; vendor_address: string };
    general: Array<{ item_name: string; spec_value: string; response: string }>;
    categories: Record<string, Array<{ item_name: string; spec_value: string; response: string }>>;
    evaluation: { result: string; summary: string };
  } {
    const header = {
      vendor_name: vendorName,
      vendor_address: vendorAddress
    };

    // 카테고리별로 분류
    const general: Array<{ item_name: string; spec_value: string; response: string }> = [];
    const categories: Record<string, Array<{ item_name: string; spec_value: string; response: string }>> = {};

    for (const spec of specifications) {
      const response = responses.find(r => r.specification_id === spec.id);
      const responseText = response?.is_compliant ? 'OK' : (response?.deviation_note || '미제출');

      const item = {
        item_name: spec.item_name,
        spec_value: spec.item_value,
        response: responseText
      };

      if (spec.category === '일반' || !spec.category) {
        general.push(item);
      } else {
        if (!categories[spec.category]) {
          categories[spec.category] = [];
        }
        categories[spec.category].push(item);
      }
    }

    const evaluation = {
      result: overall_result === 'compliant' ? '적합' : '부적합',
      summary: summary_note
    };

    return { header, general, categories, evaluation };
  }
}
