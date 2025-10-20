-- 파일 내용을 저장하기 위한 컬럼 추가
ALTER TABLE documents ADD COLUMN file_content TEXT;

-- 파일 내용 컬럼에 대한 설명:
-- R2를 사용할 수 없는 경우 파일 내용을 base64로 인코딩하여 여기에 저장
-- R2가 활성화되면 file_path를 우선적으로 사용하고 이 컬럼은 백업용으로 사용
