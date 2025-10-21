import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import util from 'util';
import { generateASS } from '@/utils/subtitleUtils';

const execPromise = util.promisify(exec);

// Ensure temp directory exists
const tempDir = path.join(process.cwd(), 'public', 'temp');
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
    const ffmpegOutputPath = outputPath.replace(/\\/g, '/');
    const ffmpegASS = toFFmpegPath(assPath);
    const ffmpegFonts = toFFmpegPath(fontsDir);
    
    // Find ffmpeg using multiple strategies with detailed logging
    let ffmpegCmd = '';
    let ffmpegFound = false;
    
    console.log('🔍 Starting ffmpeg detection...');
    
    try {
      // Strategy 1: Direct nix store search (most reliable for Railway/Nixpacks)
      console.log('Strategy 1: Searching nix store directly...');
      try {
        const { stdout } = await execPromise('find /nix/store -path "*/bin/ffmpeg" -type f -executable 2>/dev/null | head -1');
        const foundPath = stdout.trim();
        if (foundPath && foundPath.length > 0) {
          ffmpegCmd = foundPath;
          ffmpegFound = true;
          console.log(`✅ Found in nix store: ${ffmpegCmd}`);
        }
      } catch (e) {
        console.log(`Strategy 1 failed: ${e}`);
      }
      
      // Strategy 2: Check nix profile default
      if (!ffmpegFound) {
        console.log('Strategy 2: Checking nix profile default...');
        const nixPaths = [
          '/nix/var/nix/profiles/default/bin/ffmpeg',
          '/root/.nix-profile/bin/ffmpeg'
        ];
        
        for (const nixPath of nixPaths) {
          try {
            const { stdout } = await execPromise(`test -x ${nixPath} && echo "${nixPath}"`);
            if (stdout.trim()) {
              ffmpegCmd = nixPath;
              ffmpegFound = true;
              console.log(`✅ Found at nix profile: ${ffmpegCmd}`);
              break;
            }
          } catch {}
        }
      }
      
      // Strategy 3: Check PATH
      if (!ffmpegFound) {
        console.log('Strategy 3: Checking PATH...');
        try {
          const { stdout } = await execPromise('which ffmpeg 2>&1');
          const foundPath = stdout.trim();
          if (foundPath && !foundPath.includes('not found') && !foundPath.includes('no ffmpeg')) {
            ffmpegCmd = foundPath;
            ffmpegFound = true;
            console.log(`✅ Found via PATH: ${ffmpegCmd}`);
          }
        } catch (e) {
          console.log(`Strategy 3 failed: ${e}`);
        }
      }
      
      // Strategy 4: Common system paths
      if (!ffmpegFound) {
        console.log('Strategy 4: Testing common system paths...');
        const commonPaths = [
          '/usr/local/bin/ffmpeg',
          '/usr/bin/ffmpeg',
          '/bin/ffmpeg',
        ];
        
        for (const testPath of commonPaths) {
          try {
            await execPromise(`test -x ${testPath}`);
            ffmpegCmd = testPath;
            ffmpegFound = true;
            console.log(`✅ Found at: ${ffmpegCmd}`);
            break;
          } catch {}
        }
      }
      
      // Final verification
      if (!ffmpegFound || !ffmpegCmd) {
        throw new Error('ffmpeg executable not found in any location');
      }
      
      // Verify ffmpeg actually works
      const { stdout: versionOutput } = await execPromise(`${ffmpegCmd} -version 2>&1`);
      console.log(`✅ ffmpeg verified working at: ${ffmpegCmd}`);
      console.log(`Version: ${versionOutput.split('\n')[0]}`);
      
    } catch (error) {
      console.error(`❌ FFMPEG DETECTION FAILED`);
      console.error(`Error: ${error}`);
      
      const errorDetails = {
        message: 'ffmpeg not found or not executable',
        searchedPaths: [
          'Nix store /nix/store/*/bin/ffmpeg',
          'Nix profile /nix/var/nix/profiles/default/bin/ffmpeg',
          'PATH lookup via which',
          '/usr/local/bin/ffmpeg',
          '/usr/bin/ffmpeg',
          '/bin/ffmpeg'
        ],
        systemInfo: {
          platform: process.platform,
          arch: process.arch,
          railwayEnv: !!process.env.RAILWAY_ENVIRONMENT,
          nodeVersion: process.version,
          cwd: process.cwd()
        },
        troubleshooting: [
          'Check if ffmpeg-full is in nixpacks.toml',
          'Verify nixpacks build logs show ffmpeg installation',
          'Railway may need service restart after config change'
        ]
      };
      
      console.error('Diagnostic:', JSON.stringify(errorDetails, null, 2));
      throw new Error(`ffmpeg not found. Details: ${JSON.stringify(errorDetails)}`);
    }
    
    console.log(`🎬 Using ffmpeg: ${ffmpegCmd}`);
    
    // Ensure output directory is writable
    const outputDir = path.dirname(outputPath);
    console.log(`📁 Output directory: ${outputDir}`);
    console.log(`📁 Output path: ${outputPath}`);
    
    // Test write permissions
    try {
      const testFile = path.join(outputDir, '.write-test');
      fs.writeFileSync(testFile, 'test');
      fs.unlinkSync(testFile);
      console.log('✅ Output directory is writable');
    } catch (err) {
      console.error('❌ Output directory is not writable:', err);
      throw new Error(`Output directory ${outputDir} is not writable`);
    }
    
    const ffmpegCommand = `${ffmpegCmd} -y -i "${ffmpegInput}" -vf "ass=${ffmpegASS}:fontsdir=${ffmpegFonts}" -c:a copy "${ffmpegOutputPath}" 2>&1`;
    

    console.log(`🚀 Running FFmpeg:\n${ffmpegCommand}`);
    console.log(`📂 Input file size: ${fs.statSync(inputPath).size} bytes`);
    console.log(`📂 ASS file size: ${fs.statSync(assPath).size} bytes`);
    console.log(`📂 Temp directory contents before FFmpeg:`);
    const filesBefore = fs.readdirSync(tempDir);
    console.log(filesBefore);
    
    let commandOutput = '';
    let commandError = '';
    try {
      const result = await execPromise(ffmpegCommand, {
        maxBuffer: 10 * 1024 * 1024 // 10MB buffer for ffmpeg output
      });
      commandOutput = result.stdout || '';
      commandError = result.stderr || '';
    } catch (execError: any) {
      console.error('❌ FFmpeg execution error:', execError.message);
      console.error('FFmpeg output:', execError.stdout || '');
      console.error('FFmpeg error output:', execError.stderr || '');
      commandOutput = execError.stdout || '';
      commandError = execError.stderr || execError.message;
    }
    
    console.log('✅ FFmpeg command completed.');
    console.log('FFmpeg full output:');
    console.log(commandOutput + commandError);
    console.log(`📂 Temp directory contents after FFmpeg:`);
    const filesAfter = fs.readdirSync(tempDir);
    console.log(filesAfter);

    // Check if output file exists and has content
    if (!fs.existsSync(outputPath)) {
      console.error(`❌ Output file not found at: ${outputPath}`);
      console.error(`📂 Files in temp directory:`, fs.readdirSync(tempDir));
      console.error(`🔍 FFmpeg output:`, commandOutput);
      console.error(`🔍 FFmpeg error:`, commandError);
      throw new Error('FFmpeg processing failed — output file not found.');
    }
    
    const outputStats = fs.statSync(outputPath);
    console.log(`📂 Output file size: ${outputStats.size} bytes`);
    
    if (outputStats.size === 0) {
      console.error(`❌ Output file is empty: ${outputPath}`);
      console.error(`🔍 FFmpeg output:`, commandOutput + commandError);
      throw new Error('FFmpeg processing failed — output file is empty.');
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
