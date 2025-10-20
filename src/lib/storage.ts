export class StorageService {
  constructor(private storage?: R2Bucket) {}

  /**
   * R2가 사용 가능한지 확인
   */
  private hasR2(): boolean {
    return !!this.storage;
  }

  /**
   * 파일 업로드 (R2 우선, D1 fallback)
   */
  async uploadFile(key: string, file: ArrayBuffer, metadata?: Record<string, string>): Promise<string> {
    if (this.hasR2()) {
      await this.storage!.put(key, file, {
        httpMetadata: metadata
      });
    }
    // R2가 없으면 key만 반환 (실제 파일은 D1에 저장됨)
    return key;
  }

  /**
   * 파일 가져오기 (R2만 지원)
   */
  async getFile(key: string): Promise<R2ObjectBody | null> {
    if (this.hasR2()) {
      return await this.storage!.get(key);
    }
    // R2가 없으면 null 반환 (D1에서 직접 읽어야 함)
    return null;
  }

  /**
   * 파일 삭제 (R2만 지원)
   */
  async deleteFile(key: string): Promise<void> {
    if (this.hasR2()) {
      await this.storage!.delete(key);
    }
  }

  /**
   * 파일 목록 (R2만 지원)
   */
  async listFiles(prefix?: string): Promise<R2Objects | null> {
    if (this.hasR2()) {
      return await this.storage!.list({ prefix });
    }
    return null;
  }

  /**
   * 파일 키 생성
   */
  generateKey(projectId: number, documentType: string, fileName: string): string {
    const timestamp = Date.now();
    const sanitized = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
    return `projects/${projectId}/${documentType}/${timestamp}_${sanitized}`;
  }
}
