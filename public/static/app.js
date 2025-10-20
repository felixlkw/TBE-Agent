// API Base URL
const API_BASE = '/api';

// 전역 상태
let currentProjectId = null;
let projects = [];

// 페이지 로드 시 초기화
document.addEventListener('DOMContentLoaded', () => {
  loadProjects();
});

// 탭 전환
function switchTab(tabName) {
  // 모든 탭 버튼 비활성화
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.remove('text-blue-600', 'border-b-2', 'border-blue-600');
    btn.classList.add('text-gray-600');
  });
  
  // 모든 탭 컨텐츠 숨기기
  document.querySelectorAll('.tab-content').forEach(content => {
    content.classList.remove('active');
  });
  
  // 선택한 탭 활성화
  const selectedBtn = document.getElementById(`tab-${tabName}`);
  selectedBtn.classList.add('text-blue-600', 'border-b-2', 'border-blue-600');
  selectedBtn.classList.remove('text-gray-600');
  
  const selectedContent = document.getElementById(`content-${tabName}`);
  selectedContent.classList.add('active');
  
  // 탭 전환 시 데이터 로드
  if (tabName === 'upload') {
    loadProjectsForSelect('upload-project-select');
  } else if (tabName === 'evaluation') {
    loadProjectsForSelect('eval-project-select');
  }
}

// 프로젝트 목록 로드
async function loadProjects() {
  try {
    const response = await axios.get(`${API_BASE}/projects`);
    projects = response.data.data || [];
    
    const listContainer = document.getElementById('projects-list');
    
    if (projects.length === 0) {
      listContainer.innerHTML = `
        <div class="text-center py-8 text-gray-500">
          <i class="fas fa-folder-open text-5xl mb-3"></i>
          <p>프로젝트가 없습니다. 새 프로젝트를 생성하세요.</p>
        </div>
      `;
      return;
    }
    
    listContainer.innerHTML = projects.map(project => `
      <div class="border border-gray-200 rounded-lg p-4 hover:shadow-md transition">
        <div class="flex justify-between items-start">
          <div class="flex-1">
            <h3 class="text-lg font-bold text-gray-800">${escapeHtml(project.name)}</h3>
            <p class="text-gray-600 text-sm mt-1">${escapeHtml(project.description || '설명 없음')}</p>
            <div class="flex items-center gap-4 mt-3 text-sm text-gray-500">
              <span>
                <i class="fas fa-calendar mr-1"></i>
                ${new Date(project.created_at).toLocaleDateString('ko-KR')}
              </span>
              <span class="px-2 py-1 rounded ${getStatusColor(project.status)}">
                ${getStatusText(project.status)}
              </span>
            </div>
          </div>
          <button onclick="selectProject(${project.id})" class="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
            <i class="fas fa-arrow-right"></i>
          </button>
        </div>
      </div>
    `).join('');
  } catch (error) {
    console.error('Failed to load projects:', error);
    showError('프로젝트 목록을 불러오는데 실패했습니다.');
  }
}

// 프로젝트 선택
function selectProject(projectId) {
  currentProjectId = projectId;
  document.getElementById('upload-project-select').value = projectId;
  document.getElementById('eval-project-select').value = projectId;
  switchTab('upload');
  loadDocuments(projectId);
}

// 프로젝트 선택 드롭다운 로드
function loadProjectsForSelect(selectId) {
  const select = document.getElementById(selectId);
  select.innerHTML = '<option value="">프로젝트를 선택하세요</option>';
  
  projects.forEach(project => {
    const option = document.createElement('option');
    option.value = project.id;
    option.textContent = project.name;
    select.appendChild(option);
  });
  
  if (currentProjectId) {
    select.value = currentProjectId;
  }
}

// 프로젝트 생성 모달 표시
function showCreateProjectModal() {
  document.getElementById('create-project-modal').classList.remove('hidden');
}

// 프로젝트 생성 모달 숨기기
function hideCreateProjectModal() {
  document.getElementById('create-project-modal').classList.add('hidden');
  document.getElementById('new-project-name').value = '';
  document.getElementById('new-project-description').value = '';
}

// 프로젝트 생성
async function createProject() {
  const name = document.getElementById('new-project-name').value.trim();
  const description = document.getElementById('new-project-description').value.trim();
  
  if (!name) {
    showError('프로젝트명을 입력하세요.');
    return;
  }
  
  try {
    const response = await axios.post(`${API_BASE}/projects`, {
      name,
      description
    });
    
    if (response.data.success) {
      showSuccess('프로젝트가 생성되었습니다.');
      hideCreateProjectModal();
      loadProjects();
    }
  } catch (error) {
    console.error('Failed to create project:', error);
    showError('프로젝트 생성에 실패했습니다.');
  }
}

// 문서 업로드
async function uploadDocument(documentType) {
  const projectId = document.getElementById('upload-project-select').value;
  
  if (!projectId) {
    showError('프로젝트를 먼저 선택하세요.');
    return;
  }
  
  let fileInput, statusDiv, vendorName;
  
  if (documentType === 'tech_spec') {
    fileInput = document.getElementById('tech-spec-file');
    statusDiv = document.getElementById('tech-spec-status');
  } else {
    fileInput = document.getElementById('bid-spec-file');
    statusDiv = document.getElementById('bid-spec-status');
    vendorName = document.getElementById('vendor-name').value.trim();
    
    // 업체명은 선택사항 (파일에서 자동 추출 가능)
  }
  
  const file = fileInput.files[0];
  if (!file) {
    showError('파일을 선택하세요.');
    return;
  }
  
  statusDiv.innerHTML = '<i class="fas fa-spinner fa-spin text-blue-600"></i> 업로드 중...';
  
  try {
    // 파일 업로드
    const formData = new FormData();
    formData.append('file', file);
    formData.append('project_id', projectId);
    formData.append('document_type', documentType);
    if (vendorName) {
      formData.append('vendor_name', vendorName);
    }
    
    const uploadResponse = await axios.post(`${API_BASE}/documents/upload`, formData);
    
    if (uploadResponse.data.success) {
      const documentId = uploadResponse.data.data.id;
      statusDiv.innerHTML = '<i class="fas fa-check text-green-600"></i> 업로드 완료. 파싱 중...';
      
      // 문서 파싱
      let parseEndpoint;
      if (documentType === 'tech_spec') {
        parseEndpoint = `${API_BASE}/documents/${documentId}/parse-tech-spec`;
      } else {
        parseEndpoint = `${API_BASE}/documents/${documentId}/parse-bid-spec`;
      }
      
      const parseResponse = await axios.post(parseEndpoint);
      
      if (parseResponse.data.success) {
        statusDiv.innerHTML = '<i class="fas fa-check-circle text-green-600"></i> 완료!';
        showSuccess(documentType === 'tech_spec' ? '기술규격서 파싱 완료' : '규격입찰서 평가 완료');
        
        // 파일 입력 초기화
        fileInput.value = '';
        if (vendorName) {
          document.getElementById('vendor-name').value = '';
        }
        
        // 문서 목록 새로고침
        loadDocuments(projectId);
        
        setTimeout(() => {
          statusDiv.innerHTML = '';
        }, 3000);
      }
    }
  } catch (error) {
    console.error('Upload error:', error);
    statusDiv.innerHTML = '<i class="fas fa-times-circle text-red-600"></i> 실패';
    showError('문서 처리에 실패했습니다: ' + (error.response?.data?.error || error.message));
  }
}

// 문서 목록 로드
async function loadDocuments(projectId) {
  try {
    const response = await axios.get(`${API_BASE}/documents/project/${projectId}`);
    const documents = response.data.data || [];
    
    const tableContainer = document.getElementById('documents-table');
    
    if (documents.length === 0) {
      tableContainer.innerHTML = '<p class="text-gray-500">업로드된 문서가 없습니다.</p>';
      return;
    }
    
    tableContainer.innerHTML = `
      <table class="min-w-full border border-gray-200">
        <thead class="bg-gray-50">
          <tr>
            <th class="px-4 py-2 text-left text-sm font-medium text-gray-700">문서 유형</th>
            <th class="px-4 py-2 text-left text-sm font-medium text-gray-700">파일명</th>
            <th class="px-4 py-2 text-left text-sm font-medium text-gray-700">업체명</th>
            <th class="px-4 py-2 text-left text-sm font-medium text-gray-700">업로드 일시</th>
            <th class="px-4 py-2 text-left text-sm font-medium text-gray-700">파싱 상태</th>
          </tr>
        </thead>
        <tbody>
          ${documents.map(doc => `
            <tr class="border-t border-gray-200">
              <td class="px-4 py-2 text-sm">${getDocumentTypeText(doc.document_type)}</td>
              <td class="px-4 py-2 text-sm">${escapeHtml(doc.file_name)}</td>
              <td class="px-4 py-2 text-sm">${escapeHtml(doc.vendor_name || '-')}</td>
              <td class="px-4 py-2 text-sm">${new Date(doc.uploaded_at).toLocaleString('ko-KR')}</td>
              <td class="px-4 py-2 text-sm">
                ${doc.parsed_at ? '<span class="text-green-600"><i class="fas fa-check"></i> 완료</span>' : '<span class="text-gray-400">대기중</span>'}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } catch (error) {
    console.error('Failed to load documents:', error);
  }
}

// 평가 결과 로드
async function loadEvaluations() {
  const projectId = document.getElementById('eval-project-select').value;
  
  if (!projectId) {
    return;
  }
  
  const resultsContainer = document.getElementById('evaluation-results');
  resultsContainer.innerHTML = '<div class="text-center py-8"><i class="fas fa-spinner fa-spin text-3xl text-blue-600"></i></div>';
  
  try {
    // 비교 데이터 API로 모든 정보 가져오기
    const response = await axios.get(`${API_BASE}/evaluations/project/${projectId}/compare`);
    const compareData = response.data.data;
    
    if (!compareData || !compareData.vendors || compareData.vendors.length === 0) {
      resultsContainer.innerHTML = `
        <div class="text-center py-8 text-gray-500">
          <i class="fas fa-clipboard-list text-5xl mb-3"></i>
          <p>평가 결과가 없습니다. 규격입찰서를 업로드하세요.</p>
        </div>
      `;
      return;
    }
    
    const specifications = compareData.specifications;
    const vendors = compareData.vendors;
    
    // 표 형태로 평가 결과 표시
    let tableHTML = `
      <div class="overflow-x-auto">
        <h3 class="text-xl font-bold mb-4">업체별 규격 비교표</h3>
        <table class="min-w-full border border-gray-300">
          <thead class="bg-gray-100">
            <tr>
              <th class="px-4 py-3 text-left text-sm font-bold text-gray-700 border-r border-gray-300">카테고리</th>
              <th class="px-4 py-3 text-left text-sm font-bold text-gray-700 border-r border-gray-300">규격 항목</th>
              <th class="px-4 py-3 text-left text-sm font-bold text-gray-700 border-r border-gray-300" style="min-width: 200px;">요구 규격</th>
    `;
    
    // 업체명 헤더
    vendors.forEach(vendor => {
      const resultClass = vendor.overall_result === 'compliant' ? 'text-green-700' : 'text-red-700';
      const resultIcon = vendor.overall_result === 'compliant' ? '✓' : '✗';
      tableHTML += `
        <th class="px-4 py-3 text-center text-sm font-bold ${resultClass} border-r border-gray-300" style="min-width: 150px;">
          ${escapeHtml(vendor.vendor_name)}<br>
          <span class="text-xs font-normal">${resultIcon} ${vendor.overall_result === 'compliant' ? '적합' : '부적합'}</span>
        </th>
      `;
    });
    
    tableHTML += `
            </tr>
          </thead>
          <tbody>
    `;
    
    // 카테고리별로 행 생성
    for (const [category, specs] of Object.entries(specifications)) {
      specs.forEach((spec, index) => {
        tableHTML += `<tr class="border-t border-gray-300 hover:bg-gray-50">`;
        
        // 카테고리 (첫 번째 항목에만 표시, rowspan 사용)
        if (index === 0) {
          tableHTML += `
            <td rowspan="${specs.length}" class="px-4 py-3 text-sm font-medium text-gray-700 border-r border-gray-300 align-top bg-gray-50">
              ${escapeHtml(category)}
            </td>
          `;
        }
        
        // 규격 항목명
        tableHTML += `
          <td class="px-4 py-3 text-sm text-gray-700 border-r border-gray-300">
            ${escapeHtml(spec.item_name)}
          </td>
        `;
        
        // 요구 규격
        tableHTML += `
          <td class="px-4 py-3 text-sm font-medium text-gray-900 border-r border-gray-300">
            ${escapeHtml(spec.item_value)}
          </td>
        `;
        
        // 각 업체의 응답
        vendors.forEach(vendor => {
          const vendorSpec = vendor.categories[category]?.find(v => v.item_name === spec.item_name);
          if (vendorSpec) {
            const isCompliant = vendorSpec.is_compliant === 1 || vendorSpec.is_compliant === true;
            const bgClass = isCompliant ? 'bg-green-50' : 'bg-red-50';
            const textClass = isCompliant ? 'text-green-700' : 'text-red-700';
            const icon = isCompliant ? '✓' : '✗';
            
            tableHTML += `
              <td class="px-4 py-3 text-sm ${bgClass} ${textClass} border-r border-gray-300 text-center">
                <span class="mr-1">${icon}</span>
                ${escapeHtml(vendorSpec.response_value || '-')}
              </td>
            `;
          } else {
            tableHTML += `
              <td class="px-4 py-3 text-sm text-gray-400 border-r border-gray-300 text-center">
                -
              </td>
            `;
          }
        });
        
        tableHTML += `</tr>`;
      });
    }
    
    tableHTML += `
          </tbody>
        </table>
      </div>
      
      <div class="mt-6 p-4 bg-blue-50 rounded-lg">
        <h4 class="font-bold text-gray-800 mb-2">평가 요약</h4>
        <div class="space-y-1 text-sm">
    `;
    
    // 평가 요약
    vendors.forEach(vendor => {
      const isCompliant = vendor.overall_result === 'compliant';
      const icon = isCompliant ? '✓' : '✗';
      const color = isCompliant ? 'text-green-700' : 'text-red-700';
      
      // 부적합 항목 수집
      let nonCompliantItems = [];
      for (const [category, specs] of Object.entries(vendor.categories)) {
        specs.forEach(spec => {
          if (spec.is_compliant !== 1 && spec.is_compliant !== true) {
            nonCompliantItems.push(`${spec.item_name}: ${spec.response_value}`);
          }
        });
      }
      
      tableHTML += `
        <p class="${color} font-medium">
          ${icon} <strong>${escapeHtml(vendor.vendor_name)}</strong>: 
          ${isCompliant ? '적합 (모든 규격 만족)' : '부적합 (' + nonCompliantItems.join(', ') + ')'}
        </p>
      `;
    });
    
    tableHTML += `
        </div>
      </div>
      
      <div class="mt-6 flex justify-end gap-2">
        <button onclick="exportEvaluations(${projectId})" class="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700">
          <i class="fas fa-file-excel mr-2"></i>Excel 다운로드
        </button>
      </div>
    `;
    
    resultsContainer.innerHTML = tableHTML;
  } catch (error) {
    console.error('Failed to load evaluations:', error);
    resultsContainer.innerHTML = '<p class="text-red-600">평가 결과를 불러오는데 실패했습니다.</p>';
  }
}

// 상세 평가 결과 보기
async function viewDetailedEvaluation(projectId, vendorName) {
  try {
    const response = await axios.get(`${API_BASE}/evaluations/project/${projectId}/vendor/${encodeURIComponent(vendorName)}`);
    const data = response.data.data;
    
    // 모달 또는 새 페이지로 상세 정보 표시
    alert(`상세 평가 결과:\n\n업체명: ${vendorName}\n평가 결과: ${data.evaluation.overall_result}\n요약: ${data.evaluation.summary_note}`);
    
    // TODO: 더 나은 UI로 상세 정보 표시
  } catch (error) {
    console.error('Failed to load detailed evaluation:', error);
    showError('상세 정보를 불러오는데 실패했습니다.');
  }
}

// 평가 결과 Excel 내보내기
async function exportEvaluations(projectId) {
  try {
    const response = await axios.get(`${API_BASE}/evaluations/project/${projectId}/export`);
    
    // JSON 데이터를 다운로드
    const dataStr = JSON.stringify(response.data.data, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `evaluation_export_${projectId}_${Date.now()}.json`;
    link.click();
    
    showSuccess('평가 데이터를 다운로드했습니다.');
  } catch (error) {
    console.error('Failed to export evaluations:', error);
    showError('내보내기에 실패했습니다.');
  }
}

// 유틸리티 함수들
function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return String(text).replace(/[&<>"']/g, m => map[m]);
}

function getStatusColor(status) {
  const colors = {
    'draft': 'bg-gray-200 text-gray-700',
    'in_review': 'bg-blue-200 text-blue-700',
    'completed': 'bg-green-200 text-green-700'
  };
  return colors[status] || 'bg-gray-200 text-gray-700';
}

function getStatusText(status) {
  const texts = {
    'draft': '초안',
    'in_review': '검토중',
    'completed': '완료'
  };
  return texts[status] || status;
}

function getDocumentTypeText(type) {
  const texts = {
    'tech_spec': '기술규격서',
    'po': 'PO',
    'bid_spec': '규격입찰서',
    'bid_price': '가격입찰서'
  };
  return texts[type] || type;
}

function showSuccess(message) {
  // 간단한 알림 (실제로는 toast 라이브러리 사용 권장)
  alert('✓ ' + message);
}

function showError(message) {
  alert('✗ ' + message);
}
