// Cloudflare Bindings
export type Bindings = {
  DB: D1Database;
  STORAGE: R2Bucket;
  AI_API_KEY?: string;
  AI_API_PROVIDER?: string;
}

// Project types
export type ProjectStatus = 'draft' | 'in_review' | 'completed';

export interface Project {
  id: number;
  name: string;
  description?: string;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
}

// Document types
export type DocumentType = 'tech_spec' | 'po' | 'bid_spec' | 'bid_price';

export interface Document {
  id: number;
  project_id: number;
  document_type: DocumentType;
  vendor_name?: string;
  file_name: string;
  file_path: string;
  file_size?: number;
  mime_type?: string;
  file_content?: string; // base64 encoded content (fallback when R2 is not available)
  uploaded_at: string;
  parsed_at?: string;
}

// Specification types
export interface Specification {
  id: number;
  project_id: number;
  document_id: number;
  category?: string;
  item_name: string;
  item_value: string;
  item_order: number;
  created_at: string;
}

// Bid Response types
export interface BidResponse {
  id: number;
  project_id: number;
  document_id: number;
  specification_id: number;
  vendor_name: string;
  response_value?: string;
  is_compliant?: boolean;
  deviation_note?: string;
  created_at: string;
}

// Evaluation Result types
export type EvaluationResult = 'compliant' | 'non_compliant';

export interface EvaluationResultRecord {
  id: number;
  project_id: number;
  vendor_name: string;
  vendor_address?: string;
  overall_result: EvaluationResult;
  summary_note?: string;
  generated_at: string;
}

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// Parsed Document Content
export interface ParsedTechSpec {
  specifications: Array<{
    category: string;
    items: Array<{
      name: string;
      value: string;
      order: number;
    }>;
  }>;
}

export interface ParsedBidSpec {
  vendor_name: string;
  vendor_address?: string;
  specifications: Array<{
    item_name: string;
    response_value: string;
    notes?: string;
  }>;
}
