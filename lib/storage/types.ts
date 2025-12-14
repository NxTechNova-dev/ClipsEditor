
export interface StorageConfig {
    provider: 'local' | 's3' | 'gcs' | 'azure';
    s3?: {
        bucket: string;
        region: string;
        accessKey: string;
        secretKey: string;
    };
    gcs?: {
        bucket: string;
        authJson: string; // JSON string of service account
    };
}

export interface UploadResult {
    url: string;
    key: string; // Internal identifier (path)
    provider: string;
}

export interface IStorageProvider {
    /**
     * Upload a file to storage
     * @param file - The file buffer or stream
     * @param path - The target path (e.g., "users/123/avatar.png")
     * @param mimeType - Content type
     */
    upload(file: Buffer | Blob, path: string, mimeType: string): Promise<UploadResult>;

    /**
     * Delete a file from storage
     * @param key - The file key/path
     */
    delete(key: string): Promise<void>;

    /**
     * Get a public or signed URL for the file
     * @param key - The file key
     */
    getUrl(key: string): Promise<string>;
}
