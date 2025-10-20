import { Hono } from 'hono';
import type { Bindings, ApiResponse } from '../types';
import { DatabaseService } from '../lib/db';
import { EvaluatorService } from '../lib/evaluator';

const evaluations = new Hono<{ Bindings: Bindings }>();

// 프로젝트의 평가 결과 목록 조회
evaluations.get('/project/:projectId', async (c) => {
  const projectId = parseInt(c.req.param('projectId'));
  const db = new DatabaseService(c.env.DB);
  
  const results = await db.listEvaluationResults(projectId);
  
  return c.json<ApiResponse>({
    success: true,
    data: results
  });
});

// 특정 업체의 상세 평가 결과 조회
evaluations.get('/project/:projectId/vendor/:vendorName', async (c) => {
  const projectId = parseInt(c.req.param('projectId'));
  const vendorName = decodeURIComponent(c.req.param('vendorName'));
  
  const db = new DatabaseService(c.env.DB);
  
  // 업체의 전체 평가 결과
  const evaluation = await db.getVendorEvaluation(projectId, vendorName);
  
  if (!evaluation) {
    return c.json<ApiResponse>({
      success: false,
      error: 'Evaluation not found'
    }, 404);
  }
  
  // 업체의 개별 응답 내역
  const responses = await db.listBidResponses(projectId, vendorName);
  
  // 규격 정보
  const specifications = await db.listSpecifications(projectId);
  
  return c.json<ApiResponse>({
    success: true,
    data: {
      evaluation,
      responses,
      specifications
    }
  });
});

// Excel 형식 데이터 생성 (기술평가서)
evaluations.get('/project/:projectId/export', async (c) => {
  const projectId = parseInt(c.req.param('projectId'));
  const db = new DatabaseService(c.env.DB);
  const evaluator = new EvaluatorService();
  
  // 모든 평가 결과 가져오기
  const evaluationResults = await db.listEvaluationResults(projectId);
  const specifications = await db.listSpecifications(projectId);
  
  const exportData = [];
  
  for (const evalResult of evaluationResults) {
    const responses = await db.listBidResponses(projectId, evalResult.vendor_name);
    
    const formattedData = evaluator.formatForExcel(
      evalResult.vendor_name,
      evalResult.vendor_address || '',
      specifications,
      responses.map(r => ({
        specification_id: r.specification_id,
        response_value: r.response_value || '',
        is_compliant: r.is_compliant || false,
        deviation_note: r.deviation_note || ''
      })),
      evalResult.overall_result as 'compliant' | 'non_compliant',
      evalResult.summary_note || ''
    );
    
    exportData.push(formattedData);
  }
  
  return c.json<ApiResponse>({
    success: true,
    data: {
      project_id: projectId,
      vendors: exportData
    }
  });
});

// 업체별 비교 데이터 조회
evaluations.get('/project/:projectId/compare', async (c) => {
  const projectId = parseInt(c.req.param('projectId'));
  const db = new DatabaseService(c.env.DB);
  
  const evaluationResults = await db.listEvaluationResults(projectId);
  const specifications = await db.listSpecifications(projectId);
  
  // 카테고리별로 규격 그룹화
  const specsByCategory = specifications.reduce((acc, spec) => {
    const category = spec.category || '일반';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(spec);
    return acc;
  }, {} as Record<string, typeof specifications>);
  
  // 업체별 응답 데이터 구성
  const comparisonData = [];
  
  for (const evalResult of evaluationResults) {
    const responses = await db.listBidResponses(projectId, evalResult.vendor_name);
    
    const vendorData = {
      vendor_name: evalResult.vendor_name,
      overall_result: evalResult.overall_result,
      categories: {} as Record<string, Array<{
        item_name: string;
        spec_value: string;
        response_value: string;
        is_compliant: boolean;
      }>>
    };
    
    for (const [category, specs] of Object.entries(specsByCategory)) {
      vendorData.categories[category] = specs.map(spec => {
        const response = responses.find(r => r.specification_id === spec.id);
        return {
          item_name: spec.item_name,
          spec_value: spec.item_value,
          response_value: response?.response_value || '',
          is_compliant: response?.is_compliant || false
        };
      });
    }
    
    comparisonData.push(vendorData);
  }
  
  return c.json<ApiResponse>({
    success: true,
    data: {
      specifications: specsByCategory,
      vendors: comparisonData
    }
  });
});

export default evaluations;
