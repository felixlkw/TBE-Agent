import type { Bindings, Project, Document, Specification, BidResponse, EvaluationResultRecord } from '../types';

export class DatabaseService {
  constructor(private db: D1Database) {}

  // Projects
  async createProject(name: string, description?: string): Promise<number> {
    const result = await this.db.prepare(
      'INSERT INTO projects (name, description) VALUES (?, ?)'
    ).bind(name, description || null).run();
    return result.meta.last_row_id as number;
  }

  async getProject(id: number): Promise<Project | null> {
    const result = await this.db.prepare(
      'SELECT * FROM projects WHERE id = ?'
    ).bind(id).first<Project>();
    return result;
  }

  async listProjects(): Promise<Project[]> {
    const result = await this.db.prepare(
      'SELECT * FROM projects ORDER BY created_at DESC'
    ).all<Project>();
    return result.results || [];
  }

  async updateProjectStatus(id: number, status: string): Promise<void> {
    await this.db.prepare(
      'UPDATE projects SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).bind(status, id).run();
  }

  // Documents
  async createDocument(data: {
    project_id: number;
    document_type: string;
    vendor_name?: string;
    file_name: string;
    file_path: string;
    file_size?: number;
    mime_type?: string;
    file_content?: string; // base64 encoded file content
  }): Promise<number> {
    const result = await this.db.prepare(`
      INSERT INTO documents (project_id, document_type, vendor_name, file_name, file_path, file_size, mime_type, file_content)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      data.project_id,
      data.document_type,
      data.vendor_name || null,
      data.file_name,
      data.file_path,
      data.file_size || null,
      data.mime_type || null,
      data.file_content || null
    ).run();
    return result.meta.last_row_id as number;
  }
  
  /**
   * 파일 내용 가져오기 (D1에서)
   */
  async getDocumentContent(id: number): Promise<ArrayBuffer | null> {
    const result = await this.db.prepare(
      'SELECT file_content FROM documents WHERE id = ?'
    ).bind(id).first<{ file_content: string | null }>();
    
    if (!result || !result.file_content) {
      return null;
    }
    
    // base64 디코딩
    const binaryString = atob(result.file_content);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  }

  async getDocument(id: number): Promise<Document | null> {
    const result = await this.db.prepare(
      'SELECT * FROM documents WHERE id = ?'
    ).bind(id).first<Document>();
    return result;
  }

  async listDocuments(projectId: number): Promise<Document[]> {
    const result = await this.db.prepare(
      'SELECT * FROM documents WHERE project_id = ? ORDER BY uploaded_at DESC'
    ).bind(projectId).all<Document>();
    return result.results || [];
  }

  async updateDocumentParsed(id: number): Promise<void> {
    await this.db.prepare(
      'UPDATE documents SET parsed_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).bind(id).run();
  }

  // Specifications
  async createSpecification(data: {
    project_id: number;
    document_id: number;
    category?: string;
    item_name: string;
    item_value: string;
    item_order?: number;
  }): Promise<number> {
    const result = await this.db.prepare(`
      INSERT INTO specifications (project_id, document_id, category, item_name, item_value, item_order)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(
      data.project_id,
      data.document_id,
      data.category || null,
      data.item_name,
      data.item_value,
      data.item_order || 0
    ).run();
    return result.meta.last_row_id as number;
  }

  async listSpecifications(projectId: number): Promise<Specification[]> {
    const result = await this.db.prepare(
      'SELECT * FROM specifications WHERE project_id = ? ORDER BY category, item_order'
    ).bind(projectId).all<Specification>();
    return result.results || [];
  }

  // Bid Responses
  async createBidResponse(data: {
    project_id: number;
    document_id: number;
    specification_id: number;
    vendor_name: string;
    response_value?: string;
    is_compliant?: boolean;
    deviation_note?: string;
  }): Promise<number> {
    const result = await this.db.prepare(`
      INSERT INTO bid_responses (project_id, document_id, specification_id, vendor_name, response_value, is_compliant, deviation_note)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(
      data.project_id,
      data.document_id,
      data.specification_id,
      data.vendor_name,
      data.response_value || null,
      data.is_compliant !== undefined ? (data.is_compliant ? 1 : 0) : null,
      data.deviation_note || null
    ).run();
    return result.meta.last_row_id as number;
  }

  async listBidResponses(projectId: number, vendorName?: string): Promise<BidResponse[]> {
    let query = 'SELECT * FROM bid_responses WHERE project_id = ?';
    const params: any[] = [projectId];
    
    if (vendorName) {
      query += ' AND vendor_name = ?';
      params.push(vendorName);
    }
    
    query += ' ORDER BY vendor_name, specification_id';
    
    const result = await this.db.prepare(query).bind(...params).all<BidResponse>();
    return result.results || [];
  }

  // Evaluation Results
  async createEvaluationResult(data: {
    project_id: number;
    vendor_name: string;
    vendor_address?: string;
    overall_result: string;
    summary_note?: string;
  }): Promise<number> {
    const result = await this.db.prepare(`
      INSERT INTO evaluation_results (project_id, vendor_name, vendor_address, overall_result, summary_note)
      VALUES (?, ?, ?, ?, ?)
    `).bind(
      data.project_id,
      data.vendor_name,
      data.vendor_address || null,
      data.overall_result,
      data.summary_note || null
    ).run();
    return result.meta.last_row_id as number;
  }

  async listEvaluationResults(projectId: number): Promise<EvaluationResultRecord[]> {
    const result = await this.db.prepare(
      'SELECT * FROM evaluation_results WHERE project_id = ? ORDER BY vendor_name'
    ).bind(projectId).all<EvaluationResultRecord>();
    return result.results || [];
  }

  async getVendorEvaluation(projectId: number, vendorName: string): Promise<EvaluationResultRecord | null> {
    const result = await this.db.prepare(
      'SELECT * FROM evaluation_results WHERE project_id = ? AND vendor_name = ?'
    ).bind(projectId, vendorName).first<EvaluationResultRecord>();
    return result;
  }
}
