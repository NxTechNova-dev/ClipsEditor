import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import util from 'util';
import { generateASS } from '@/utils/subtitleUtils';

const execPromise = util.promisify(exec);

// Ensure temp directory exists
const tempDir = path.join(process.cwd(), '/public/temp');
if (!fs.existsSync(tempDir)) {
  fs.mkdirSync(tempDir, { recursive: true });
}

export async function POST(req: NextRequest) {
  const timestamp = Date.now();
  const inputPath = path.join(tempDir, `input-${timestamp}.mp4`);
  const outputPath = path.join(tempDir, `output-${timestamp}.mp4`);
  const assPath = path.join(tempDir, `subtitles-${timestamp}.ass`);

  // Log system information for debugging
  console.log('=== SYSTEM DIAGNOSTICS ===');
  try {
    const { stdout: memInfo } = await execPromise('free -h 2>/dev/null || echo "Memory info not available"');
    console.log('Memory Info:', memInfo);
  } catch {}
  
  try {
    const { stdout: diskInfo } = await execPromise('df -h /app 2>/dev/null || echo "Disk info not available"');
    console.log('Disk Info:', diskInfo);
  } catch {}
  
  try {
    const { stdout: pathInfo } = await execPromise('echo $PATH');
    console.log('System PATH:', pathInfo);
  } catch {}
  
  try {
    const { stdout: nixInfo } = await execPromise('ls -la /nix 2>/dev/null || echo "No /nix directory"');
    console.log('Nix directory:', nixInfo);
  } catch {}
  
  console.log('=== END DIAGNOSTICS ===');

  try {
    // Check if user is authenticated
    const session = await auth();
    if (!session || !session.user) {
      return NextResponse.json(
        { error: "Unauthorized access" },
        { status: 401 }
      );
    }
    const data = await req.json();
    const { videoUrl, wordTimestamps, preset } = data;

    console.log(`⬇️ Downloading video from: ${videoUrl}`);
    
    // Handle different types of video URLs
    let fetchUrl = videoUrl;
    
    // Check if this is an internal proxy URL that we should convert to direct external API call
    if (videoUrl.startsWith('/api/external/clips/')) {
      // Extract processingId and filename from internal proxy URL
      // Format: /api/external/clips/{processingId}/{filename}
      const urlParts = videoUrl.split('/');
      if (urlParts.length >= 5) {
        const processingId = urlParts[4];
        const filename = urlParts[5];
        
        // Get external API base URL from environment
        const externalApiBaseUrl = process.env.EXTERNAL_API_BASE_URL || process.env.NEXT_PUBLIC_API_ENDPOINT || 'http://localhost:8000';
        
        // Construct direct external API URL
        const encodedFilename = encodeURIComponent(filename);
        fetchUrl = `${externalApiBaseUrl}/api/download/clips/${processingId}/${encodedFilename}`;
        
        console.log(`🔄 Converting internal proxy URL to direct external API:`);
        console.log(`  - Internal URL: ${videoUrl}`);
        console.log(`  - External URL: ${fetchUrl}`);
      }
    } else if (videoUrl.startsWith('/')) {
      // For other relative URLs, convert to absolute URLs
      const host = req.headers.get('host');
      const protocol = req.headers.get('x-forwarded-proto') || 'http';
      fetchUrl = `${protocol}://${host}${videoUrl}`;
      console.log(`🔗 Converted relative URL to: ${fetchUrl}`);
    }
    
    const videoResponse = await fetch(fetchUrl, {
      headers: {
        'Accept': 'video/*'
      }
    });
    
    if (!videoResponse.ok) {
      throw new Error(`Failed to fetch video: ${videoResponse.status} ${videoResponse.statusText}`);
    }
    
    const videoBuffer = await videoResponse.arrayBuffer();
    fs.writeFileSync(inputPath, Buffer.from(videoBuffer));
    console.log(`✅ Video saved at: ${inputPath}`);

    console.log('📝 Generating ASS subtitle file...');
    const assContent = generateASS(wordTimestamps, preset);
    fs.writeFileSync(assPath, assContent);
    console.log(`✅ Subtitle file saved at: ${assPath}`);

    const fontsDir = path.join(process.cwd(), 'public/fonts/');

    // Convert all paths to FFmpeg-friendly format (use forward slashes)
    function toFFmpegPath(filePath: string) {
      // Convert to Windows-safe format for FFmpeg (e.g., C\\:/path/to/file)
      return filePath.replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, drive) => `${drive}\\\\:/`);
    }
    
    const ffmpegInput = inputPath.replace(/\\/g, '/');
    const ffmpegOutput = outputPath.replace(/\\/g, '/');
    const ffmpegASS = toFFmpegPath(assPath);
    const ffmpegFonts = toFFmpegPath(fontsDir);
    
    // Find ffmpeg using multiple strategies with detailed logging
    let ffmpegCmd = 'ffmpeg';
    let ffmpegFound = false;
    
    console.log('🔍 Starting ffmpeg detection...');
    
    try {
      // Strategy 1: Check if ffmpeg is in PATH
      try {
        const { stdout } = await execPromise('which ffmpeg 2>&1');
        const foundPath = stdout.trim();
        console.log(`Strategy 1 (which): ${foundPath}`);
        if (foundPath && !foundPath.includes('not found') && !foundPath.includes('no ffmpeg')) {
          ffmpegCmd = foundPath;
          ffmpegFound = true;
          console.log(`✅ Found via which: ${ffmpegCmd}`);
        }
      } catch (e) {
        console.log(`Strategy 1 failed: ${e}`);
      }
      
      // Strategy 2: Test common installation paths
      if (!ffmpegFound) {
        console.log('Strategy 2: Testing common paths...');
        const commonPaths = [
          '/usr/bin/ffmpeg',
          '/usr/local/bin/ffmpeg',
          '/bin/ffmpeg',
        ];
        
        for (const testPath of commonPaths) {
          try {
            await execPromise(`test -x ${testPath}`);
            ffmpegCmd = testPath;
            ffmpegFound = true;
            console.log(`✅ Found at common path: ${ffmpegCmd}`);
            break;
          } catch {}
        }
      }
      
      // Strategy 3: Search in nix store
      if (!ffmpegFound) {
        console.log('Strategy 3: Searching nix store...');
        try {
          const { stdout } = await execPromise('find /nix/store -name ffmpeg -type f -executable 2>/dev/null | head -1');
          const foundPath = stdout.trim();
          if (foundPath && foundPath.length > 0) {
            ffmpegCmd = foundPath;
            ffmpegFound = true;
            console.log(`✅ Found in nix store: ${ffmpegCmd}`);
          }
        } catch (e) {
          console.log(`Strategy 3 failed: ${e}`);
        }
      }
      
      // Strategy 4: Try to install ffmpeg if Railway environment
      if (!ffmpegFound && process.env.RAILWAY_ENVIRONMENT) {
        console.log('Strategy 4: Attempting to use nix-env to ensure ffmpeg...');
        try {
          await execPromise('nix-env -iA nixpkgs.ffmpeg 2>&1');
          const { stdout } = await execPromise('which ffmpeg');
          ffmpegCmd = stdout.trim();
          ffmpegFound = true;
          console.log(`✅ Installed and found: ${ffmpegCmd}`);
        } catch (e) {
          console.log(`Strategy 4 failed: ${e}`);
        }
      }
      
      // Final verification
      if (!ffmpegFound) {
        throw new Error('ffmpeg executable not found in any location');
      }
      
      // Verify ffmpeg actually works
      const { stdout: versionOutput, stderr: versionError } = await execPromise(`${ffmpegCmd} -version 2>&1`);
      console.log(`✅ ffmpeg verified working at: ${ffmpegCmd}`);
      console.log(`Version info: ${versionOutput.split('\n')[0]}`);
      
    } catch (error) {
      console.error(`❌ FFMPEG DETECTION FAILED`);
      console.error(`Error details: ${error}`);
      
      // Provide detailed error information
      const errorDetails = {
        message: 'ffmpeg not found or not executable',
        searchedPaths: [
          'PATH lookup via which',
          '/usr/bin/ffmpeg',
          '/usr/local/bin/ffmpeg',
          '/bin/ffmpeg',
          '/nix/store search'
        ],
        systemInfo: {
          platform: process.platform,
          arch: process.arch,
          railwayEnv: !!process.env.RAILWAY_ENVIRONMENT,
          nodeVersion: process.version
        },
        troubleshooting: 'Ensure ffmpeg is specified in nixpacks.toml under nixpkgs array'
      };
      
      console.error('Full diagnostic:', JSON.stringify(errorDetails, null, 2));
      throw new Error(`ffmpeg not found. Diagnostic info: ${JSON.stringify(errorDetails)}`);
    }
    
    console.log(`🎬 Using ffmpeg: ${ffmpegCmd}`);
    const ffmpegCommand = `${ffmpegCmd} -i "${ffmpegInput}" -vf "ass=${ffmpegASS}:fontsdir=${ffmpegFonts}" -c:a copy "${ffmpegOutput}"`;
    

    console.log(`🚀 Running FFmpeg:\n${ffmpegCommand}`);

    const { stdout, stderr } = await execPromise(ffmpegCommand);
    console.log('✅ FFmpeg finished.');
    if (stderr) console.warn('FFmpeg stderr:', stderr);
    if (stdout) console.log('FFmpeg stdout:', stdout);

    if (!fs.existsSync(outputPath)) {
      throw new Error('FFmpeg processing failed — output file not found.');
    }

    const outputVideo = fs.readFileSync(outputPath);
    console.log('🎉 Returning processed video');

    return new NextResponse(outputVideo, {
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Disposition': 'attachment; filename="captioned-edituranimate.mp4"',
      },
    });
  } catch (error) {
    console.error('❌ Error:', error);
    const message = error instanceof Error ? error.message : 'Unknown error occurred';
    return NextResponse.json({ error: 'Failed to process video', details: message }, { status: 500 });
  } finally {
    // Optional cleanup (uncomment if needed)
    [inputPath, outputPath, assPath].forEach(file => {
      if (fs.existsSync(file)) fs.unlinkSync(file);
    });
  }
}
