
import { Storage } from "@google-cloud/storage";
import { IStorageProvider, UploadResult } from "../types";

export class GCSProvider implements IStorageProvider {
    private storage: Storage;
    private bucketName: string;

    constructor(bucketName: string, authJson: string) {
        this.bucketName = bucketName;

        if (!bucketName || !authJson) {
            throw new Error("Missing GCS configuration: bucketName and authJson are required.");
        }

        let credentials;
        try {
            credentials = JSON.parse(authJson);
        } catch (e) {
            throw new Error("Invalid GCS Auth JSON format.");
        }

        this.storage = new Storage({
            credentials,
            projectId: credentials.project_id,
        });
    }

    async upload(file: Buffer | Blob, path: string, mimeType: string): Promise<UploadResult> {
        try {
            const bucket = this.storage.bucket(this.bucketName);
            const fileObj = bucket.file(path);

            let buffer: Buffer;
            if (file instanceof Blob) {
                const arrayBuffer = await file.arrayBuffer();
                buffer = Buffer.from(arrayBuffer);
            } else {
                buffer = file;
            }

            await fileObj.save(buffer, {
                contentType: mimeType,
                metadata: {
                    cacheControl: 'public, max-age=31536000',
                },
            });

            // Make public (Optional: If bucket allows fine-grained ACL)
            // await fileObj.makePublic(); 

            const url = `https://storage.googleapis.com/${this.bucketName}/${path}`;

            return {
                url,
                key: path,
                provider: 'gcs'
            };
        } catch (error) {
            console.error("GCS Upload Error:", error);
            throw new Error(`GCS upload failed: ${(error as Error).message}`);
        }
    }

    async delete(key: string): Promise<void> {
        try {
            await this.storage.bucket(this.bucketName).file(key).delete();
        } catch (error) {
            console.error("GCS Delete Error:", error);
        }
    }

    async getUrl(key: string): Promise<string> {
        return `https://storage.googleapis.com/${this.bucketName}/${key}`;
    }
}
