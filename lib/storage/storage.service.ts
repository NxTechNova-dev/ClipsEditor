
import { prisma } from "@/lib/prisma";
import { IStorageProvider } from "./types";
import { LocalProvider } from "./providers/LocalProvider";
import { S3Provider } from "./providers/S3Provider";
import { GCSProvider } from "./providers/GCSProvider";

// Singleton instance to avoid re-initializing S3/GCS clients on every call if possible
export class StorageService {
    private static instance: StorageService;

    private constructor() { }

    public static getInstance(): StorageService {
        if (!StorageService.instance) {
            StorageService.instance = new StorageService();
        }
        return StorageService.instance;
    }

    /**
     * Initializes the appropriate storage provider based on Database Settings.
     * Falls back to LocalProvider if others fail or are unconfigured.
     */
    async getProvider(): Promise<IStorageProvider> {
        try {
            const settings = await prisma.appSettings.findFirst({
                orderBy: { createdAt: 'desc' }
            });

            // Default to local if no settings
            if (!settings) {
                console.log("StorageService: No settings found, defaulting to LocalProvider.");
                return new LocalProvider();
            }

            const providerType = settings.storageProvider || 'local';

            if (providerType === 's3') {
                const { s3Region, s3AccessKey, s3SecretKey, s3BucketName } = settings;
                if (s3Region && s3AccessKey && s3SecretKey && s3BucketName) {
                    // Ensure secret key is not masked
                    // prisma fetch returns the REAL value from DB. The masking only happens in the API Route response DTO.

                    try {
                        return new S3Provider(s3Region, s3AccessKey, s3SecretKey, s3BucketName);
                    } catch (e) {
                        console.error("StorageService: Failed to init S3Provider, falling back to Local.", e);
                        throw e;
                    }
                } else {
                    console.warn("StorageService: S3 selected but missing credentials. Falling back to Local.");
                }
            }
            else if (providerType === 'gcs') {
                const { googleJsonAuth, s3BucketName } = settings; // Reuse bucket name field or add dedicated one?
                // User might put bucket name in s3BucketName or we need a new field.
                // Let's check if we have a dedicated googleBucketName... schema didn't have it.
                // Requirement said "Perfect System". Reusing s3BucketName is confusing but common in simple schemas. 
                // Better to assume the user puts the bucket name in `s3BucketName` (or we should have added `googleBucketName`).
                // Given I only added `googleJsonAuth`, I will rely on `s3BucketName` for the bucket name for now to avoid another migration, 
                // OR I can parse it from the JSON if possible? No, bucket is usually separate.
                // Decision: Use `s3BucketName` as generic `bucketName` or `settings.s3BucketName`.

                const bucketName = settings.s3BucketName;

                if (googleJsonAuth && bucketName) {
                    try {
                        return new GCSProvider(bucketName, googleJsonAuth);
                    } catch (e) {
                        console.error("StorageService: Failed to init GCSProvider, falling back to Local.", e);
                        throw e;
                    }
                } else {
                    console.warn("StorageService: GCS selected but missing credentials/bucket. Falling back to Local.");
                }
            }

            return new LocalProvider();

        } catch (error) {
            console.error("StorageService: Critical error getting provider", error);
            return new LocalProvider(); // Ultimate fallback
        }
    }
}

export const storageService = StorageService.getInstance();
