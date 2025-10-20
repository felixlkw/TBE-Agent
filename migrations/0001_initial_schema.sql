-- 입찰 프로젝트 테이블
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'draft', -- draft, in_review, completed
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 문서 테이블 (기술규격서, PO, 규격입찰서)
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  document_type TEXT NOT NULL, -- tech_spec, po, bid_spec, bid_price
  vendor_name TEXT, -- 규격입찰서인 경우 업체명
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL, -- R2 storage path
  file_size INTEGER,
  mime_type TEXT,
  uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  parsed_at DATETIME,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

-- 파싱된 규격 항목 테이블
CREATE TABLE IF NOT EXISTS specifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  document_id INTEGER NOT NULL, -- 기술규격서 문서 ID
  category TEXT, -- general, equipment_type_1, equipment_type_2 등
  item_name TEXT NOT NULL, -- 규격 항목명
  item_value TEXT NOT NULL, -- 규격 값
  item_order INTEGER DEFAULT 0, -- 표시 순서
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
);

-- 파싱된 입찰서 응답 테이블
CREATE TABLE IF NOT EXISTS bid_responses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  document_id INTEGER NOT NULL, -- 규격입찰서 문서 ID
  specification_id INTEGER NOT NULL, -- 해당 규격 항목 ID
  vendor_name TEXT NOT NULL,
  response_value TEXT, -- 업체가 제출한 값
  is_compliant BOOLEAN, -- 규격 만족 여부 (true: OK, false: 부적합)
  deviation_note TEXT, -- 규격 불일치 시 내용
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
  FOREIGN KEY (specification_id) REFERENCES specifications(id) ON DELETE CASCADE
);

-- 기술평가 결과 테이블
CREATE TABLE IF NOT EXISTS evaluation_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  vendor_name TEXT NOT NULL,
  vendor_address TEXT,
  overall_result TEXT NOT NULL, -- compliant (적합), non_compliant (부적합)
  summary_note TEXT, -- 평가 결과 요약 (한 문장)
  generated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

-- 인덱스 생성
CREATE INDEX IF NOT EXISTS idx_documents_project ON documents(project_id);
CREATE INDEX IF NOT EXISTS idx_documents_type ON documents(document_type);
CREATE INDEX IF NOT EXISTS idx_specifications_project ON specifications(project_id);
CREATE INDEX IF NOT EXISTS idx_specifications_document ON specifications(document_id);
CREATE INDEX IF NOT EXISTS idx_bid_responses_project ON bid_responses(project_id);
CREATE INDEX IF NOT EXISTS idx_bid_responses_vendor ON bid_responses(vendor_name);
CREATE INDEX IF NOT EXISTS idx_evaluation_project ON evaluation_results(project_id);
