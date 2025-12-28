
import fs from 'fs';
import path from 'path';
import { IStorageProvider, UploadResult } from '../types';

// Storage base path - use /app/storage for Railway volume in production
const STORAGE_BASE = process.env.STORAGE_PATH || 
    (process.env.NODE_ENV === 'production' ? '/app/storage' : path.join(process.cwd(), 'public', 'storage'));

export class LocalProvider implements IStorageProvider {
    private uploadDir: string;
    private baseUrl: string;

    constructor() {
        // Use Railway volume in production, public/storage locally
        this.uploadDir = path.join(STORAGE_BASE, 'uploads');
        
        // In production, files are served via /api/files/ route
        // In development, files are served directly from /storage/
        this.baseUrl = process.env.NODE_ENV === 'production' 
            ? '/api/files/uploads'
            : '/storage/uploads';

        // Ensure upload directory exists
        if (!fs.existsSync(this.uploadDir)) {
            fs.mkdirSync(this.uploadDir, { recursive: true });
        }
        
        console.log(`[LocalProvider] Upload dir: ${this.uploadDir}, Base URL: ${this.baseUrl}`);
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
            
            const url = `${this.baseUrl}/${filePath}`;
            console.log(`[LocalProvider] Uploaded: ${fullPath} -> ${url}`);

            return {
                url,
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
                console.log(`[LocalProvider] Deleted: ${fullPath}`);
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
