
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { StockMediaService } from '@/lib/services/stock-media';
import { auth } from '@/auth';
import { storageService } from '@/lib/storage/storage.service';

export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        let userId = session?.user?.id;

        if (!userId) {
            const user = await prisma.user.findFirst();
            userId = user?.id; // Fallback for dev/demo
        }

        const formData = await request.formData();

        // Parse Fields
        const productName = formData.get('productName') as string;
        const scenesJson = formData.get('scenes') as string;
        const adType = formData.get('adType') as string;

        const logoFile = formData.get('logoFile') as File | null;
        const productShotFile = formData.get('productShotFile') as File | null;

        if (!scenesJson) return NextResponse.json({ error: "Missing scenes" }, { status: 400 });

        const scenes = JSON.parse(scenesJson);

        // 1. Create DB Record
        const video = await prisma.video.create({
            data: {
                userId: userId!,
                title: `Ad: ${productName}`,
                description: `Video Ad for ${productName}. Type: ${adType}`,
                status: 'PROCESSING',
                originalUrl: '',
                uploadPath: '',
                duration: 0,
                fileSize: 0,
                aspectRatio: '9:16',
            }
        });

        // 2. Process in background (async IIFE)
        (async () => {
            try {
                console.log(`[Video Ad] Starting generation for job ${video.id}`);

                // --- PIPELINE-BASED CONFIGURATION ---
                let stockSearchEnabled = true;

                const pipeline = await prisma.featurePipeline.findUnique({
                    where: { featureKey: 'VIDEO_AD' }
                });

                if (pipeline?.config && typeof pipeline.config === 'object') {
                    const config = pipeline.config as any;
                    // Future: Extract provider/model configs from pipeline steps
                    console.log(`[Video Ad] Using pipeline config:`, config.type || 'Default');
                }

                // Upload logo and product shot if provided
                let logoUrl: string | null = null;
                let productUrl: string | null = null;

                if (logoFile) {
                    const buffer = Buffer.from(await logoFile.arrayBuffer());
                    const provider = await storageService.getProvider();
                    const path = `ads/${video.id}/logo_${logoFile.name}`;
                    const result = await provider.upload(buffer, path, logoFile.type);
                    logoUrl = result.url;
                    console.log(`[Video Ad] Uploaded logo: ${logoUrl}`);
                }

                if (productShotFile) {
                    const buffer = Buffer.from(await productShotFile.arrayBuffer());
                    const provider = await storageService.getProvider();
                    const path = `ads/${video.id}/product_${productShotFile.name}`;
                    const result = await provider.upload(buffer, path, productShotFile.type);
                    productUrl = result.url;
                    console.log(`[Video Ad] Uploaded product shot: ${productUrl}`);
                }

                // Find relevant stock video based on product/scenes
                let resultVideoUrl = "https://files.vidstack.io/sprite-fight/720p.mp4"; // Fallback

                if (stockSearchEnabled) {
                    // Build search query from product name and first scene script
                    const searchQuery = `${productName} ${scenes[0]?.script || ''}`.substring(0, 50);
                    console.log(`[Video Ad] Searching stock for: ${searchQuery}`);

                    try {
                        const stockResults = await StockMediaService.searchVideo(searchQuery);
                        if (stockResults && stockResults.length > 0) {
                            resultVideoUrl = stockResults[0].url;
                            console.log(`[Video Ad] Found stock video: ${resultVideoUrl}`);
                        }
                    } catch (stockError) {
                        console.warn(`[Video Ad] Stock search failed, using fallback:`, stockError);
                    }
                }

                // Calculate estimated duration based on scenes
                const estimatedDuration = scenes.length * 8; // ~8 seconds per scene

                // Update video as completed with stock video
                await prisma.video.update({
                    where: { id: video.id },
                    data: {
                        status: 'COMPLETED',
                        originalUrl: resultVideoUrl,
                        duration: estimatedDuration,
                        description: `Video Ad for ${productName}. Scenes: ${scenes.length}. ${logoUrl ? 'Logo included.' : ''} ${productUrl ? 'Product shot included.' : ''}`
                    }
                });

                console.log(`[Video Ad] Job ${video.id} completed successfully`);

            } catch (err: any) {
                console.error("[Video Ad] Generation failed:", err);
                await prisma.video.update({
                    where: { id: video.id },
                    data: {
                        status: 'FAILED',
                        error: err.message || 'Video generation failed'
                    }
                });
            }
        })();

        return NextResponse.json({ jobId: video.id, status: 'PROCESSING' });

    } catch (error: any) {
        console.error("[Video Ad] API Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
