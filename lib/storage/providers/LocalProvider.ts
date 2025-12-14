
import fs from 'fs';
import path from 'path';
import { IStorageProvider, UploadResult } from '../types';

export class LocalProvider implements IStorageProvider {
    private uploadDir: string;
    private baseUrl: string;

    constructor() {
        // In Next.js, 'public' is served at root
        this.uploadDir = path.join(process.cwd(), 'public', 'uploads');
        this.baseUrl = '/uploads';

        // Ensure upload directory exists
        if (!fs.existsSync(this.uploadDir)) {
            fs.mkdirSync(this.uploadDir, { recursive: true });
        }
    }

    async upload(file: Buffer | Blob, filePath: string, mimeType: string): Promise<UploadResult> {
        try {
            // Ensure the directory for the file path exists
            const fullPath = path.join(this.uploadDir, filePath);
            const dir = path.dirname(fullPath);

            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }

            let buffer: Buffer;
            if (file instanceof Blob) {
                const arrayBuffer = await file.arrayBuffer();
                buffer = Buffer.from(arrayBuffer);
            } else {
                buffer = file;
            }

            await fs.promises.writeFile(fullPath, buffer);

            return {
                url: `${this.baseUrl}/${filePath}`,
                key: filePath,
                provider: 'local'
            };
        } catch (error) {
            console.error('Local upload failed', error);
            throw new Error(`Local upload failed: ${(error as Error).message}`);
        }
    }

    async delete(key: string): Promise<void> {
        try {
            const fullPath = path.join(this.uploadDir, key);
            if (fs.existsSync(fullPath)) {
                await fs.promises.unlink(fullPath);
            }
        } catch (error) {
            console.error('Local delete failed', error);
            // Don't throw if file doesn't exist, just log
        }
    }

    async getUrl(key: string): Promise<string> {
        return `${this.baseUrl}/${key}`;
    }
}
