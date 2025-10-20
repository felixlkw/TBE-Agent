export class StorageService {
  constructor(private storage: R2Bucket) {}

  async uploadFile(key: string, file: ArrayBuffer, metadata?: Record<string, string>): Promise<string> {
    await this.storage.put(key, file, {
      httpMetadata: metadata
    });
    return key;
  }

  async getFile(key: string): Promise<R2ObjectBody | null> {
    return await this.storage.get(key);
  }

  async deleteFile(key: string): Promise<void> {
    await this.storage.delete(key);
  }

  async listFiles(prefix?: string): Promise<R2Objects> {
    return await this.storage.list({ prefix });
  }

  generateKey(projectId: number, documentType: string, fileName: string): string {
    const timestamp = Date.now();
    const sanitized = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
    return `projects/${projectId}/${documentType}/${timestamp}_${sanitized}`;
  }
}
