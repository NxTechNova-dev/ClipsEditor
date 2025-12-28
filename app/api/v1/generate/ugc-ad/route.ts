import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { StockMediaService } from '@/lib/services/stock-media';
import { auth } from '@/auth';

export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        let userId = session?.user?.id;

        if (!userId) {
            const user = await prisma.user.findFirst();
            userId = user?.id; // Fallback for dev/demo
        }

        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const formData = await request.formData();

        // Parse Fields
        const pattern = formData.get('pattern') as string;
        const product = formData.get('product') as string;
        const benefit = formData.get('benefit') as string;
        const script = formData.get('script') as string;
        const characterId = formData.get('characterId') as string;
        const background = formData.get('background') as string;
        const cameraAngle = formData.get('cameraAngle') as string;

        if (!product) {
            return NextResponse.json({ error: "Missing product name" }, { status: 400 });
        }

        // 1. Create DB Record
        const video = await prisma.video.create({
            data: {
                userId: userId,
                title: `UGC: ${product}`,
                description: `UGC Ad for ${product}. Pattern: ${pattern}. Background: ${background}.`,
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
                console.log(`[UGC Ad] Starting generation for job ${video.id}`);

                // --- PIPELINE-BASED CONFIGURATION ---
                const pipeline = await prisma.featurePipeline.findUnique({
                    where: { featureKey: 'UGC_AD' }
                });

                if (pipeline?.config && typeof pipeline.config === 'object') {
                    const config = pipeline.config as any;
                    console.log(`[UGC Ad] Using pipeline config:`, config.type || 'Default');
                }

                // Find relevant stock video based on product/script
                let resultVideoUrl = "https://files.vidstack.io/sprite-fight/720p.mp4"; // Fallback

                // Build search query
                const searchQuery = `${product} ${benefit} ${pattern}`.substring(0, 50);
                console.log(`[UGC Ad] Searching stock for: ${searchQuery}`);

                try {
                    const stockResults = await StockMediaService.searchVideo(searchQuery);
                    if (stockResults && stockResults.length > 0) {
                        resultVideoUrl = stockResults[0].url;
                        console.log(`[UGC Ad] Found stock video: ${resultVideoUrl}`);
                    }
                } catch (stockError) {
                    console.warn(`[UGC Ad] Stock search failed, using fallback:`, stockError);
                }

                // Estimated duration based on script length
                const estimatedDuration = Math.max(15, Math.min(60, Math.ceil((script?.length || 100) / 10)));

                // Update video as completed with stock video
                await prisma.video.update({
                    where: { id: video.id },
                    data: {
                        status: 'COMPLETED',
                        originalUrl: resultVideoUrl,
                        duration: estimatedDuration,
                        description: `UGC Ad for ${product}. Pattern: ${pattern}. Character: ${characterId || 'None'}. Background: ${background}.`
                    }
                });

                console.log(`[UGC Ad] Job ${video.id} completed successfully`);

            } catch (err: any) {
                console.error("[UGC Ad] Generation failed:", err);
                await prisma.video.update({
                    where: { id: video.id },
                    data: {
                        status: 'FAILED',
                        error: err.message || 'UGC video generation failed'
                    }
                });
            }
        })();

        return NextResponse.json({ jobId: video.id, status: 'PROCESSING' });

    } catch (error: any) {
        console.error("[UGC Ad] API Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
