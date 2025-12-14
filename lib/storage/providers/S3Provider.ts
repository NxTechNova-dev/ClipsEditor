
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { IStorageProvider, UploadResult } from "../types";

export class S3Provider implements IStorageProvider {
    private client: S3Client;
    private bucket: string;
    private region: string;

    constructor(region: string, accessKeyId: string, secretAccessKey: string, bucket: string) {
        this.region = region;
        this.bucket = bucket;

        if (!region || !accessKeyId || !secretAccessKey || !bucket) {
            throw new Error("Missing S3 configuration: region, accessKeyId, secretAccessKey, and bucket are required.");
        }

        this.client = new S3Client({
            region,
            credentials: {
                accessKeyId,
                secretAccessKey,
            },
        });
    }

    async upload(file: Buffer | Blob, path: string, mimeType: string): Promise<UploadResult> {
        try {
            let buffer: Buffer;
            if (file instanceof Blob) {
                const arrayBuffer = await file.arrayBuffer();
                buffer = Buffer.from(arrayBuffer);
            } else {
                buffer = file;
            }

            const command = new PutObjectCommand({
                Bucket: this.bucket,
                Key: path,
                Body: buffer,
                ContentType: mimeType,
                // ACL: 'public-read', // Optional: Use if you want public file access and bucket allows it
            });

            await this.client.send(command);

            // Construct URL (Assuming standard AWS S3 format, can be overridden for custom endpoints)
            const url = `https://${this.bucket}.s3.${this.region}.amazonaws.com/${path}`;

            return {
                url,
                key: path,
                provider: 's3'
            };
        } catch (error) {
            console.error("S3 Upload Error:", error);
            throw new Error(`S3 upload failed: ${(error as Error).message}`);
        }
    }

    async delete(key: string): Promise<void> {
        try {
            const command = new DeleteObjectCommand({
                Bucket: this.bucket,
                Key: key,
            });
            await this.client.send(command);
        } catch (error) {
            console.error("S3 Delete Error:", error);
            // Don't throw to avoid blocking UI if cleanup fails
        }
    }

    async getUrl(key: string): Promise<string> {
        // Return public URL by default. If private, generate signed URL:
        // const command = new GetObjectCommand({ Bucket: this.bucket, Key: key });
        // return getSignedUrl(this.client, command, { expiresIn: 3600 });
        return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
    }
}
