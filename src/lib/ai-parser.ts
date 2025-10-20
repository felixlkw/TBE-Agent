import type { ParsedTechSpec, ParsedBidSpec } from '../types';

/**
 * AI 기반 문서 파싱 서비스
 * 
 * 이 서비스는 외부 AI API를 호출하여 문서를 분석합니다.
 * 실제 배포 시에는 .dev.vars 파일에 AI_API_KEY를 설정해야 합니다.
 * 
 * 지원 가능한 AI API:
 * - Google Gemini (추천: 멀티모달, 문서 분석 특화)
 * - OpenAI GPT-4 Vision
 * - Anthropic Claude
 */
export class AIParserService {
  private apiKey: string;
  private apiEndpoint: string;
  private provider: string;

  constructor(apiKey?: string, provider?: string) {
    // 환경변수에서 API 키 가져오기
    this.apiKey = apiKey || '';
    this.provider = provider || 'openai'; // 기본값을 openai로 설정
    
    // API 엔드포인트 설정
    if (this.provider === 'openai') {
      this.apiEndpoint = 'https://api.openai.com/v1/chat/completions';
    } else {
      this.apiEndpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';
    }
  }

  /**
   * 기술규격서 파싱 (.pptx, .pdf, .txt)
   * 
   * @param fileContent - 파일 바이너리 데이터
   * @param fileName - 파일명
   * @returns ParsedTechSpec - 파싱된 규격 데이터
   */
  async parseTechSpec(fileContent: ArrayBuffer, fileName: string): Promise<ParsedTechSpec> {
    const mimeType = this.getMimeType(fileName);
    
    // 텍스트 파일인 경우 직접 텍스트로 변환
    const isTextFile = mimeType === 'text/plain';
    
    const prompt = `
다음은 설비/자재 구매를 위한 기술규격서 문서입니다.

이 문서를 분석하여 다음 정보를 JSON 형식으로 추출해주세요:

1. 문서에 포함된 모든 규격 항목을 카테고리별로 분류
2. 각 규격 항목의 이름과 값을 정확히 추출
3. 카테고리는 "일반", "설비종류1", "설비종류2" 등으로 구분

응답 형식 (JSON):
{
  "specifications": [
    {
      "category": "일반",
      "items": [
        {
          "name": "규격 항목명",
          "value": "규격 값",
          "order": 1
        }
      ]
    },
    {
      "category": "설비종류1",
      "items": [
        {
          "name": "규격 항목명",
          "value": "규격 값",
          "order": 1
        }
      ]
    }
  ]
}

반드시 유효한 JSON만 응답하세요. 다른 설명은 포함하지 마세요.
`;

    try {
      let response: string;
      
      console.log(`[AI Parser] Parsing tech spec: ${fileName}, MIME: ${mimeType}, isText: ${isTextFile}`);
      console.log(`[AI Parser] API Provider: ${this.provider}, API Key exists: ${!!this.apiKey}`);
      
      if (isTextFile) {
        // 텍스트 파일은 직접 디코딩해서 전달
        const decoder = new TextDecoder('utf-8');
        const text = decoder.decode(fileContent);
        console.log(`[AI Parser] Text length: ${text.length} chars`);
        response = await this.callAIAPIText(prompt, text);
      } else {
        // 바이너리 파일은 base64 인코딩 후 이미지로 처리
        const base64 = this.arrayBufferToBase64(fileContent);
        response = await this.callAIAPI(prompt, base64, mimeType);
      }
      
      console.log(`[AI Parser] Got response, length: ${response.length}`);
      return this.parseJSONResponse<ParsedTechSpec>(response);
    } catch (error) {
      console.error('[AI Parser] Tech spec parsing error:', error);
      console.error('[AI Parser] Error details:', error instanceof Error ? error.message : String(error));
      // 파싱 실패 시 더미 데이터 반환 (개발용)
      return this.getDummyTechSpec();
    }
  }

  /**
   * 규격입찰서 파싱 (.hwpx, .pdf, .xlsx, .txt 등)
   * 
   * @param fileContent - 파일 바이너리 데이터
   * @param fileName - 파일명
   * @param techSpec - 기준이 되는 기술규격서 데이터
   * @returns ParsedBidSpec - 파싱된 입찰서 데이터
   */
  async parseBidSpec(
    fileContent: ArrayBuffer, 
    fileName: string,
    techSpec: ParsedTechSpec
  ): Promise<ParsedBidSpec> {
    const mimeType = this.getMimeType(fileName);
    const isTextFile = mimeType === 'text/plain';
    
    // 기술규격서의 모든 항목을 텍스트로 변환
    const specItems = techSpec.specifications
      .flatMap(cat => cat.items.map(item => `- ${item.name}: ${item.value}`))
      .join('\n');

    const prompt = `
다음은 협력업체가 제출한 규격입찰서입니다.

이 문서를 분석하여 다음 정보를 JSON 형식으로 추출해주세요:

1. 업체명 (vendor_name)
2. 업체 주소 (vendor_address)
3. 각 규격 항목에 대한 업체의 응답 값

**기준 규격 항목:**
${specItems}

위 규격 항목들에 대해 업체가 제시한 값을 찾아 매칭해주세요.

응답 형식 (JSON):
{
  "vendor_name": "업체명",
  "vendor_address": "업체 주소",
  "specifications": [
    {
      "item_name": "규격 항목명 (기준 규격과 동일하게)",
      "response_value": "업체가 제시한 값",
      "notes": "특이사항이 있다면 기재"
    }
  ]
}

반드시 유효한 JSON만 응답하세요. 다른 설명은 포함하지 마세요.
`;

    try {
      let response: string;
      
      if (isTextFile) {
        // 텍스트 파일은 직접 디코딩해서 전달
        const decoder = new TextDecoder('utf-8');
        const text = decoder.decode(fileContent);
        response = await this.callAIAPIText(prompt, text);
      } else {
        // 바이너리 파일은 base64 인코딩 후 이미지로 처리
        const base64 = this.arrayBufferToBase64(fileContent);
        response = await this.callAIAPI(prompt, base64, mimeType);
      }
      
      return this.parseJSONResponse<ParsedBidSpec>(response);
    } catch (error) {
      console.error('Bid spec parsing error:', error);
      // 파싱 실패 시 텍스트 파일을 간단 파싱 시도 (개발용)
      try {
        return this.parseTextFileFallback(fileContent, techSpec);
      } catch (fallbackError) {
        console.error('Fallback parsing error:', fallbackError);
        return this.getDummyBidSpec();
      }
    }
  }

  /**
   * 텍스트 파일 간단 파싱 (AI API 없을 때 대체용)
   */
  private parseTextFileFallback(fileContent: ArrayBuffer, techSpec: ParsedTechSpec): ParsedBidSpec {
    // ArrayBuffer를 텍스트로 변환
    const decoder = new TextDecoder('utf-8');
    const text = decoder.decode(fileContent);
    
    // 업체명 추출
    const vendorMatch = text.match(/업체명[:\s]*([^\n]+)/);
    const vendorName = vendorMatch ? vendorMatch[1].trim() : '알 수 없는 업체';
    
    // 주소 추출
    const addressMatch = text.match(/주소[:\s]*([^\n]+)/);
    const vendorAddress = addressMatch ? addressMatch[1].trim() : '';
    
    // 규격 항목별 응답 추출
    const specifications = techSpec.specifications
      .flatMap(cat => cat.items)
      .map(item => {
        // 항목명으로 값 찾기
        const regex = new RegExp(`${item.name}[:\\s]*([^\\n]+)`, 'i');
        const match = text.match(regex);
        const responseValue = match ? match[1].trim() : '';
        
        return {
          item_name: item.name,
          response_value: responseValue,
          notes: ''
        };
      });
    
    return {
      vendor_name: vendorName,
      vendor_address: vendorAddress,
      specifications
    };
  }

  /**
   * AI API 호출 - 텍스트 전용
   */
  private async callAIAPIText(prompt: string, text: string): Promise<string> {
    if (!this.apiKey) {
      throw new Error('AI API key not configured');
    }

    if (this.provider === 'openai') {
      return await this.callOpenAIText(prompt, text);
    } else {
      return await this.callGeminiText(prompt, text);
    }
  }

  /**
   * AI API 호출 - 이미지/바이너리
   */
  private async callAIAPI(prompt: string, base64Data: string, mimeType: string): Promise<string> {
    if (!this.apiKey) {
      throw new Error('AI API key not configured');
    }

    if (this.provider === 'openai') {
      return await this.callOpenAI(prompt, base64Data, mimeType);
    } else {
      return await this.callGemini(prompt, base64Data, mimeType);
    }
  }

  /**
   * OpenAI API 호출 - 텍스트 전용
   */
  private async callOpenAIText(prompt: string, text: string): Promise<string> {
    const response = await fetch(this.apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          {
            role: 'user',
            content: `${prompt}\n\n문서 내용:\n${text}`
          }
        ],
        temperature: 0.1,
        max_tokens: 4096
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`OpenAI API error: ${response.statusText} - ${JSON.stringify(errorData)}`);
    }

    const result = await response.json();
    return result.choices?.[0]?.message?.content || '';
  }

  /**
   * OpenAI GPT-4 Vision API 호출 - 이미지
   */
  private async callOpenAI(prompt: string, base64Data: string, mimeType: string): Promise<string> {
    const response = await fetch(this.apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o', // gpt-4o는 이미지와 텍스트를 모두 처리 가능
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: prompt
              },
              {
                type: 'image_url',
                image_url: {
                  url: `data:${mimeType};base64,${base64Data}`
                }
              }
            ]
          }
        ],
        temperature: 0.1,
        max_tokens: 4096
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`OpenAI API error: ${response.statusText} - ${JSON.stringify(errorData)}`);
    }

    const result = await response.json();
    return result.choices?.[0]?.message?.content || '';
  }

  /**
   * Google Gemini API 호출 - 텍스트 전용
   */
  private async callGeminiText(prompt: string, text: string): Promise<string> {
    const response = await fetch(`${this.apiEndpoint}?key=${this.apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `${prompt}\n\n문서 내용:\n${text}`
          }]
        }]
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`Gemini API error: ${response.statusText} - ${JSON.stringify(errorData)}`);
    }

    const result = await response.json();
    return result.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }

  /**
   * Google Gemini API 호출 - 이미지
   */
  private async callGemini(prompt: string, base64Data: string, mimeType: string): Promise<string> {
    const response = await fetch(`${this.apiEndpoint}?key=${this.apiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: prompt },
            {
              inline_data: {
                mime_type: mimeType,
                data: base64Data
              }
            }
          ]
        }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 8192
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.statusText}`);
    }

    const result = await response.json();
    return result.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }

  /**
   * JSON 응답 파싱
   */
  private parseJSONResponse<T>(response: string): T {
    // 코드 블록 제거 (```json ... ```)
    const cleaned = response.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    return JSON.parse(cleaned);
  }

  /**
   * ArrayBuffer를 Base64로 변환
   */
  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  /**
   * 파일 확장자에서 MIME 타입 추론
   */
  private getMimeType(fileName: string): string {
    const ext = fileName.split('.').pop()?.toLowerCase();
    const mimeTypes: Record<string, string> = {
      'txt': 'text/plain',
      'pdf': 'application/pdf',
      'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'xls': 'application/vnd.ms-excel',
      'hwpx': 'application/vnd.hancom.hwpx',
      'hwp': 'application/x-hwp',
      'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'doc': 'application/msword',
      'png': 'image/png',
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg'
    };
    return mimeTypes[ext || ''] || 'application/octet-stream';
  }

  /**
   * 개발용 더미 데이터 - 기술규격서
   */
  private getDummyTechSpec(): ParsedTechSpec {
    return {
      specifications: [
        {
          category: '일반',
          items: [
            { name: '제조사', value: 'ABC Company 또는 동등 이상', order: 1 },
            { name: '원산지', value: '한국 또는 일본', order: 2 },
            { name: '품질인증', value: 'ISO 9001 필수', order: 3 }
          ]
        },
        {
          category: '설비종류1',
          items: [
            { name: '용량', value: '100kW 이상', order: 1 },
            { name: '효율', value: '95% 이상', order: 2 },
            { name: '전압', value: '380V', order: 3 }
          ]
        }
      ]
    };
  }

  /**
   * 개발용 더미 데이터 - 규격입찰서
   */
  private getDummyBidSpec(): ParsedBidSpec {
    return {
      vendor_name: '샘플 협력업체',
      vendor_address: '서울시 강남구 테헤란로 123',
      specifications: [
        { item_name: '제조사', response_value: 'ABC Company', notes: '' },
        { item_name: '원산지', response_value: '한국', notes: '' },
        { item_name: '품질인증', response_value: 'ISO 9001', notes: '' },
        { item_name: '용량', response_value: '120kW', notes: '규격 초과' },
        { item_name: '효율', response_value: '96%', notes: '' },
        { item_name: '전압', response_value: '380V', notes: '' }
      ]
    };
  }
}
