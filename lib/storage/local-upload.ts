
import fs from 'fs';
import path from 'path';

/**
 * Get the storage base path - uses /app/storage on production (Railway volume)
 * or public folder locally for development
 */
export function getStorageBasePath(): string {
    // In production with Railway volume, use /app/storage
    // Locally, fall back to public folder
    const storagePath = process.env.STORAGE_PATH || (
        process.env.NODE_ENV === 'production'
            ? path.join(process.cwd(), 'storage')
            : path.join(process.cwd(), 'public')
    );
    return storagePath;
}

/**
 * Saves a buffer or string to the storage directory.
 * Returns the API URL path to access the file.
 */
export async function saveToLocalStorage(
    data: Buffer | string,
    filename: string,
    subfolder = 'transcripts'
): Promise<string> {
    const basePath = getStorageBasePath();
    const uploadDir = path.join(basePath, 'uploads', subfolder);

    // Ensure directory exists
    await fs.promises.mkdir(uploadDir, { recursive: true });

    const filePath = path.join(uploadDir, filename);

    if (typeof data === 'string') {
        await fs.promises.writeFile(filePath, data, 'utf-8');
    } else {
        await fs.promises.writeFile(filePath, data);
    }

    // Return API route URL that will serve the file
    return `/api/storage/uploads/${subfolder}/${filename}`;
}

/**
 * Save output file (like processed clips)
 */
export async function saveOutputFile(
    data: Buffer,
    videoId: string,
    filename: string
): Promise<string> {
    const basePath = getStorageBasePath();
    const outputDir = path.join(basePath, 'outputs', videoId);

    await fs.promises.mkdir(outputDir, { recursive: true });

    const filePath = path.join(outputDir, filename);
    await fs.promises.writeFile(filePath, data);

    return `/api/storage/outputs/${videoId}/${filename}`;
}

/**
 * Get full file path for a storage URL
 */
export function getStorageFilePath(urlPath: string): string {
    const basePath = getStorageBasePath();
    // Remove /api/storage prefix if present
    const cleanPath = urlPath.replace('/api/storage/', '').replace(/^\//, '');
    return path.join(basePath, cleanPath);
}

/**
 * Check if a storage file exists
 */
export function storageFileExists(urlPath: string): boolean {
    const fullPath = getStorageFilePath(urlPath);
    return fs.existsSync(fullPath);
}
