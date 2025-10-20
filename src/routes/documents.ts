import { Hono } from 'hono';
import type { Bindings, ApiResponse } from '../types';
import { DatabaseService } from '../lib/db';
import { StorageService } from '../lib/storage';
import { AIParserService } from '../lib/ai-parser';
import { EvaluatorService } from '../lib/evaluator';

const documents = new Hono<{ Bindings: Bindings }>();

// 프로젝트의 문서 목록 조회
documents.get('/project/:projectId', async (c) => {
  const projectId = parseInt(c.req.param('projectId'));
  const db = new DatabaseService(c.env.DB);
  const docList = await db.listDocuments(projectId);
  
  return c.json<ApiResponse>({
    success: true,
    data: docList
  });
});

// 문서 업로드
documents.post('/upload', async (c) => {
  try {
    const formData = await c.req.formData();
    const file = formData.get('file') as File;
    const projectId = parseInt(formData.get('project_id') as string);
    const documentType = formData.get('document_type') as string;
    let vendorName = formData.get('vendor_name') as string | undefined;
    
    if (!file || !projectId || !documentType) {
      return c.json<ApiResponse>({
        success: false,
        error: 'Missing required fields'
      }, 400);
    }
    
    // 파일 내용 읽기
    const fileContent = await file.arrayBuffer();
    
    // 파일을 R2 스토리지에 업로드 시도 (R2가 있는 경우)
    const storage = new StorageService(c.env.STORAGE);
    const fileKey = storage.generateKey(projectId, documentType, file.name);
    
    try {
      await storage.uploadFile(fileKey, fileContent, {
        'Content-Type': file.type,
        'Content-Length': file.size.toString()
      });
    } catch (e) {
      console.log('R2 upload skipped (R2 not available), using D1 fallback');
    }
    
    // 파일 내용을 base64로 인코딩 (D1 저장용)
    const bytes = new Uint8Array(fileContent);
    let binaryString = '';
    for (let i = 0; i < bytes.length; i++) {
      binaryString += String.fromCharCode(bytes[i]);
    }
    const base64Content = btoa(binaryString);
    
    // 규격입찰서인 경우 업체명이 없으면 파일에서 추출 시도
    if (documentType === 'bid_spec' && !vendorName) {
      try {
        const decoder = new TextDecoder('utf-8');
        const text = decoder.decode(fileContent);
        const vendorMatch = text.match(/업체명[:\s]*([^\n]+)/);
        vendorName = vendorMatch ? vendorMatch[1].trim() : undefined;
      } catch (e) {
        console.log('Failed to extract vendor name from file:', e);
      }
    }
    
    // 데이터베이스에 문서 정보 및 내용 저장
    const db = new DatabaseService(c.env.DB);
    const documentId = await db.createDocument({
      project_id: projectId,
      document_type: documentType,
      vendor_name: vendorName,
      file_name: file.name,
      file_path: fileKey,
      file_size: file.size,
      mime_type: file.type,
      file_content: base64Content // D1에 파일 내용 저장
    });
    
    const document = await db.getDocument(documentId);
    
    return c.json<ApiResponse>({
      success: true,
      data: document,
      message: 'Document uploaded successfully'
    }, 201);
  } catch (error) {
    console.error('Upload error:', error);
    return c.json<ApiResponse>({
      success: false,
      error: 'Failed to upload document'
    }, 500);
  }
});

// 기술규격서 파싱
documents.post('/:documentId/parse-tech-spec', async (c) => {
  try {
    const documentId = parseInt(c.req.param('documentId'));
    const db = new DatabaseService(c.env.DB);
    const storage = new StorageService(c.env.STORAGE);
    
    // 문서 정보 가져오기
    const document = await db.getDocument(documentId);
    if (!document) {
      return c.json<ApiResponse>({
        success: false,
        error: 'Document not found'
      }, 404);
    }
    
    // 파일 내용 가져오기 (R2 우선, D1 fallback)
    let fileContent: ArrayBuffer;
    
    const fileObject = await storage.getFile(document.file_path);
    if (fileObject) {
      // R2에서 파일 가져오기
      fileContent = await fileObject.arrayBuffer();
    } else {
      // R2가 없으면 D1에서 가져오기
      const content = await db.getDocumentContent(documentId);
      if (!content) {
        return c.json<ApiResponse>({
          success: false,
          error: 'File content not found'
        }, 404);
      }
      fileContent = content;
    }
    
    // AI 파싱 (환경변수에서 API 키 가져오기)
    // 실제 배포 시 .dev.vars 파일에 AI_API_KEY, AI_API_PROVIDER 설정 필요
    const aiParser = new AIParserService(c.env.AI_API_KEY, c.env.AI_API_PROVIDER || 'openai');
    const parsed = await aiParser.parseTechSpec(fileContent, document.file_name);
    
    // 파싱된 규격을 데이터베이스에 저장
    for (const category of parsed.specifications) {
      for (const item of category.items) {
        await db.createSpecification({
          project_id: document.project_id,
          document_id: documentId,
          category: category.category,
          item_name: item.name,
          item_value: item.value,
          item_order: item.order
        });
      }
    }
    
    // 문서를 파싱 완료로 표시
    await db.updateDocumentParsed(documentId);
    
    return c.json<ApiResponse>({
      success: true,
      data: parsed,
      message: 'Tech spec parsed successfully'
    });
  } catch (error) {
    console.error('Parse error:', error);
    return c.json<ApiResponse>({
      success: false,
      error: 'Failed to parse tech spec'
    }, 500);
  }
});

// 규격입찰서 파싱 및 평가
documents.post('/:documentId/parse-bid-spec', async (c) => {
  try {
    const documentId = parseInt(c.req.param('documentId'));
    const db = new DatabaseService(c.env.DB);
    const storage = new StorageService(c.env.STORAGE);
    
    // 문서 정보 가져오기
    const document = await db.getDocument(documentId);
    if (!document) {
      return c.json<ApiResponse>({
        success: false,
        error: 'Document not found'
      }, 404);
    }
    
    // 파일 내용 가져오기 (R2 우선, D1 fallback)
    let fileContent: ArrayBuffer;
    
    const fileObject = await storage.getFile(document.file_path);
    if (fileObject) {
      // R2에서 파일 가져오기
      fileContent = await fileObject.arrayBuffer();
    } else {
      // R2가 없으면 D1에서 가져오기
      const content = await db.getDocumentContent(documentId);
      if (!content) {
        return c.json<ApiResponse>({
          success: false,
          error: 'File content not found'
        }, 404);
      }
      fileContent = content;
    }
    
    // 프로젝트의 기술규격서 가져오기
    const specifications = await db.listSpecifications(document.project_id);
    if (specifications.length === 0) {
      return c.json<ApiResponse>({
        success: false,
        error: 'No tech spec found for this project. Please parse tech spec first.'
      }, 400);
    }
    
    // AI 파싱
    const aiParser = new AIParserService(c.env.AI_API_KEY, c.env.AI_API_PROVIDER || 'openai');
    
    // 기술규격을 ParsedTechSpec 형식으로 변환
    const techSpecData = {
      specifications: specifications.reduce((acc, spec) => {
        const category = spec.category || '일반';
        let cat = acc.find(c => c.category === category);
        if (!cat) {
          cat = { category, items: [] };
          acc.push(cat);
        }
        cat.items.push({
          name: spec.item_name,
          value: spec.item_value,
          order: spec.item_order
        });
        return acc;
      }, [] as Array<{ category: string; items: Array<{ name: string; value: string; order: number }> }>)
    };
    
    const bidSpec = await aiParser.parseBidSpec(fileContent, document.file_name, techSpecData);
    
    // 평가 수행
    const evaluator = new EvaluatorService();
    const evaluation = evaluator.evaluateBid(specifications, bidSpec);
    
    // 평가 결과를 데이터베이스에 저장
    for (const response of evaluation.responses) {
      await db.createBidResponse({
        project_id: document.project_id,
        document_id: documentId,
        specification_id: response.specification_id,
        vendor_name: bidSpec.vendor_name,
        response_value: response.response_value,
        is_compliant: response.is_compliant,
        deviation_note: response.deviation_note
      });
    }
    
    // 전체 평가 결과 저장
    await db.createEvaluationResult({
      project_id: document.project_id,
      vendor_name: bidSpec.vendor_name,
      vendor_address: bidSpec.vendor_address,
      overall_result: evaluation.overall_result,
      summary_note: evaluation.summary_note
    });
    
    // 문서를 파싱 완료로 표시
    await db.updateDocumentParsed(documentId);
    
    return c.json<ApiResponse>({
      success: true,
      data: {
        bid_spec: bidSpec,
        evaluation: evaluation
      },
      message: 'Bid spec parsed and evaluated successfully'
    });
  } catch (error) {
    console.error('Parse bid spec error:', error);
    return c.json<ApiResponse>({
      success: false,
      error: 'Failed to parse bid spec'
    }, 500);
  }
});

// 문서 다운로드
documents.get('/:documentId/download', async (c) => {
  try {
    const documentId = parseInt(c.req.param('documentId'));
    const db = new DatabaseService(c.env.DB);
    const storage = new StorageService(c.env.STORAGE);
    
    const document = await db.getDocument(documentId);
    if (!document) {
      return c.json<ApiResponse>({
        success: false,
        error: 'Document not found'
      }, 404);
    }
    
    const fileObject = await storage.getFile(document.file_path);
    if (!fileObject) {
      return c.json<ApiResponse>({
        success: false,
        error: 'File not found in storage'
      }, 404);
    }
    
    return new Response(fileObject.body, {
      headers: {
        'Content-Type': document.mime_type || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${document.file_name}"`
      }
    });
  } catch (error) {
    return c.json<ApiResponse>({
      success: false,
      error: 'Failed to download document'
    }, 500);
  }
});

export default documents;
