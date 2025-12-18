
import fs from 'fs';
import path from 'path';

/**
 * Saves a buffer or string to the local public uploads directory.
 * Returns the relative URL path.
 */
export async function saveToLocalStorage(
    data: Buffer | string,
    filename: string,
    subfolder = 'transcripts'
): Promise<string> {
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', subfolder);

    // Ensure directory exists
    await fs.promises.mkdir(uploadDir, { recursive: true });

    const filePath = path.join(uploadDir, filename);

    if (typeof data === 'string') {
        await fs.promises.writeFile(filePath, data, 'utf-8');
    } else {
        await fs.promises.writeFile(filePath, data);
    }

    return `/uploads/${subfolder}/${filename}`;
}
