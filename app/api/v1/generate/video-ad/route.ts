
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
                description: `UGC Ad for ${productName}. Type: ${adType}`,
                status: 'PROCESSING',
                originalUrl: '',
                uploadPath: '',
                duration: 0,
                fileSize: 0,
                aspectRatio: '9:16',
            }
        });

        // 2. Async Processing
        (async () => {
            try {
                const fs = require('fs');
                const path = require('path');
                const { spawn } = require('child_process');

                const tmpDir = path.join(process.cwd(), 'tmp', video.id);
                if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });

                // HANDLE UPLOADS (Save to tmp for stitching)
                let logoPath = null;
                let productPath = null;

                if (logoFile) {
                    const buffer = Buffer.from(await logoFile.arrayBuffer());
                    logoPath = path.join(tmpDir, `logo_${logoFile.name}`);
                    fs.writeFileSync(logoPath, buffer);
                }

                if (productShotFile) {
                    const buffer = Buffer.from(await productShotFile.arrayBuffer());
                    productPath = path.join(tmpDir, `prod_${productShotFile.name}`);
                    fs.writeFileSync(productPath, buffer);
                }

                // GATHER SCENES
                const finalScenes = [];
                for (let i = 0; i < scenes.length; i++) {
                    const scene = scenes[i];

                    // Stock Search
                    const searchQ = `${productName} ${scene.script}`.substring(0, 50);
                    let visualUrl = "https://files.vidstack.io/sprite-fight/720p.mp4";

                    // IF we have a product shot and this is the "Solution" scene, use the product shot as visual loop? 
                    // No, keeping it simple: overlays handle product shot. Stock is background.

                    try {
                        const stock = await StockMediaService.searchVideo(scene.script); // Use script as query
                        if (stock && stock.length > 0) visualUrl = stock[0].url;
                    } catch (e) { }

                    finalScenes.push({
                        visual: visualUrl,
                        audio: null, // No TTS for now
                        text: scene.script
                    });
                }

                const manifestPath = path.join(tmpDir, 'manifest.json');
                fs.writeFileSync(manifestPath, JSON.stringify({ scenes: finalScenes }));

                const outputPath = path.join(tmpDir, 'output.mp4');

                // STITCH
                const args = [
                    'scripts/video_ad_stitch.py',
                    '--manifest', manifestPath,
                    '--output', outputPath
                ];

                if (logoPath) args.push('--logo', logoPath);
                if (productPath) args.push('--product', productPath);

                // Spawn
                const pythonProcess = spawn('python3', args);

                // Await completion (simple promise wrapper)
                await new Promise((resolve, reject) => {
                    pythonProcess.on('close', (code: number) => {
                        if (code === 0) resolve(true);
                        else reject(new Error(`Code ${code}`));
                    });
                });

                // Move to public
                const publicDir = path.join(process.cwd(), 'public', 'generated');
                if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });

                const finalFilename = `ad_${video.id}.mp4`;
                const publicPath = path.join(publicDir, finalFilename);
                fs.copyFileSync(outputPath, publicPath);
                const finalUrl = `/generated/${finalFilename}`;

                await prisma.video.update({
                    where: { id: video.id },
                    data: {
                        status: 'COMPLETED',
                        originalUrl: finalUrl,
                        duration: 30
                    }
                });

                // Cleanup
                fs.rmSync(tmpDir, { recursive: true, force: true });

            } catch (err: any) {
                console.error("Ad Gen Failed", err);
                await prisma.video.update({ where: { id: video.id }, data: { status: 'FAILED', error: err.message } });
            }
        })();

        return NextResponse.json({ jobId: video.id, status: 'PROCESSING' });

    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
