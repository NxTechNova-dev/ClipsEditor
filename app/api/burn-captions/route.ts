import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import util from 'util';
import { generateASS } from '@/utils/subtitleUtils';

const execPromise = util.promisify(exec);

// Ensure temp directory exists with proper permissions
const tempDir = path.join(process.cwd(), 'public', 'temp');
try {
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true, mode: 0o755 });
    console.log(`📁 Created temp directory: ${tempDir}`);
  }
  // Test write permissions
  const testFile = path.join(tempDir, '.permission-test');
  fs.writeFileSync(testFile, 'test');
  fs.unlinkSync(testFile);
  console.log(`✅ Temp directory is writable: ${tempDir}`);
} catch (error) {
  console.error(`❌ Failed to initialize temp directory: ${tempDir}`, error);
}

async function findFFmpeg(): Promise<string> {
  console.log('🔍 Starting ffmpeg detection...');
  const strategies = [
    { name: 'Nix store', cmd: 'find /nix/store -path "*/bin/ffmpeg" -type f -executable 2>/dev/null | head -1' },
    { name: 'Nix profile', paths: ['/nix/var/nix/profiles/default/bin/ffmpeg', '/root/.nix-profile/bin/ffmpeg'] },
    { name: 'PATH', cmd: 'which ffmpeg 2>&1' },
    { name: 'System paths', paths: ['/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg', '/bin/ffmpeg'] }
  ];

  for (const strategy of strategies) {
    console.log(`🔍 ${strategy.name}...`);
    if (strategy.cmd) {
      try {
        const { stdout } = await execPromise(strategy.cmd);
        const foundPath = stdout.trim();
        if (foundPath && !foundPath.includes('not found')) {
          const { stdout: ver } = await execPromise(`${foundPath} -version 2>&1`);
          console.log(`✅ Found: ${foundPath} - ${ver.split('\n')[0]}`);
          return foundPath;
        }
      } catch (e) { console.log(`   ❌ Failed`); }
    }
    if (strategy.paths) {
      for (const testPath of strategy.paths) {
        try {
          await execPromise(`test -x ${testPath}`);
          const { stdout: ver } = await execPromise(`${testPath} -version 2>&1`);
          console.log(`✅ Found: ${testPath} - ${ver.split('\n')[0]}`);
          return testPath;
        } catch {}
      }
    }
  }
  throw new Error('FFmpeg not found');
}

export async function POST(req: NextRequest) {
  const timestamp = Date.now();
  const inputPath = path.join(tempDir, `input-${timestamp}.mp4`);
  const outputPath = path.join(tempDir, `output-${timestamp}.mp4`);
  const assPath = path.join(tempDir, `subtitles-${timestamp}.ass`);

  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await req.json();
    const { videoUrl, wordTimestamps, preset } = data;

    console.log(`📥 Processing video: ${videoUrl}`);

    // Handle video URL conversion
    let fetchUrl = videoUrl;
    if (videoUrl.startsWith('/api/external/clips/')) {
      const parts = videoUrl.split('/');
      if (parts.length >= 5) {
        const apiBase = process.env.EXTERNAL_API_BASE_URL || process.env.NEXT_PUBLIC_API_ENDPOINT || 'http://localhost:8000';
        fetchUrl = `${apiBase}/api/download/clips/${parts[4]}/${encodeURIComponent(parts[5])}`;
        console.log(`🔄 Converted to external URL: ${fetchUrl}`);
      }
    } else if (videoUrl.startsWith('/')) {
      const host = req.headers.get('host');
      const protocol = req.headers.get('x-forwarded-proto') || 'http';
      fetchUrl = `${protocol}://${host}${videoUrl}`;
      console.log(`🔗 Made absolute: ${fetchUrl}`);
    }

    // Download video
    console.log(`⬇️ Downloading video...`);
    const videoResponse = await fetch(fetchUrl, { headers: { 'Accept': 'video/*' } });
    if (!videoResponse.ok) {
      throw new Error(`Failed to fetch video: ${videoResponse.status}`);
    }
    const videoBuffer = await videoResponse.arrayBuffer();
    fs.writeFileSync(inputPath, Buffer.from(videoBuffer));
    console.log(`✅ Video saved: ${fs.statSync(inputPath).size} bytes`);

    // Generate ASS subtitle file
    console.log(`📝 Generating subtitles...`);
    const assContent = generateASS(wordTimestamps, preset);
    fs.writeFileSync(assPath, assContent);
    console.log(`✅ Subtitles saved: ${fs.statSync(assPath).size} bytes`);
    console.log(`📝 ASS preview:\n${assContent.substring(0, 500)}`);

    // Find FFmpeg
    const ffmpegCmd = await findFFmpeg();
    console.log(`🎬 Using FFmpeg: ${ffmpegCmd}`);

    // Prepare paths
    const fontsDir = path.join(process.cwd(), 'public', 'fonts');
    
    // Check if fonts directory exists
    if (!fs.existsSync(fontsDir)) {
      console.log(`⚠️ Fonts directory not found, creating: ${fontsDir}`);
      fs.mkdirSync(fontsDir, { recursive: true });
    }
    console.log(`🔠 Fonts directory: ${fontsDir}`);
    console.log(`🔠 Fonts available: ${fs.existsSync(fontsDir) ? fs.readdirSync(fontsDir).join(', ') : 'none'}`);
    
    const normalizePath = (p: string) => p.replace(/\\/g, '/');
    
    const ffInput = normalizePath(inputPath);
    const ffOutput = normalizePath(outputPath);
    const ffASS = normalizePath(assPath);

    console.log(`📂 Paths:
  Input: ${ffInput}
  Output: ${ffOutput}
  ASS: ${ffASS}
  Fonts: ${fontsDir}`);

    // Build and execute FFmpeg command
    // Test if ASS file is valid first
    console.log(`📋 ASS file validation:`);
    const assLines = assContent.split('\n');
    console.log(`   Lines: ${assLines.length}`);
    console.log(`   Has [Events]: ${assContent.includes('[Events]')}`);
    console.log(`   Dialogue count: ${assContent.split('Dialogue:').length - 1}`);
    
    // Use subtitles filter instead of ass - more reliable and doesn't need fonts
    const cmd = [
      ffmpegCmd,
      '-y',
      '-i', `"${ffInput}"`,
      '-vf', `"subtitles='${ffASS}':force_style='Fontname=Arial'"`,
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '23',
      '-c:a', 'copy',
      `"${ffOutput}"`,
      '2>&1'
    ].join(' ');
    
    console.log(`🚀 Command:\n${cmd}`);
    console.log(`📂 Working directory: ${process.cwd()}`);
    console.log(`📂 Output directory exists: ${fs.existsSync(path.dirname(outputPath))}`);
    console.log(`📂 Output directory writable: ${(() => {
      try {
        const test = path.join(path.dirname(outputPath), '.test-write');
        fs.writeFileSync(test, 'test');
        fs.unlinkSync(test);
        return 'YES';
      } catch { return 'NO'; }
    })()}`);

    console.log(`📁 Before: ${fs.readdirSync(tempDir).filter(f => f.includes(`${timestamp}`)).join(', ')}`);

    let output = '';
    let execFailed = false;
    try {
      const result = await execPromise(cmd, { 
        maxBuffer: 50 * 1024 * 1024, 
        timeout: 300000,
        cwd: process.cwd(),
        shell: '/bin/bash'
      });
      output = result.stdout + result.stderr;
      console.log(`✅ FFmpeg completed successfully`);
    } catch (execError: any) {
      execFailed = true;
      output = (execError.stdout || '') + (execError.stderr || '') + (execError.message || '');
      console.error(`❌ FFmpeg error (code ${execError.code}): ${execError.message}`);
      console.error(`📝 stdout: ${execError.stdout || 'empty'}`);
      console.error(`📝 stderr: ${execError.stderr || 'empty'}`);
      
      // FFmpeg errors are often in stderr even on success, check if output exists
      if (execError.code === 1 || execError.code === 255) {
        console.log(`⚠️ FFmpeg returned error code but may have succeeded, checking output...`);
      }
    }

    console.log(`📝 FFmpeg output (${output.length} chars):\n${output || '(empty)'}`);
    console.log(`📁 After: ${fs.readdirSync(tempDir).filter(f => f.includes(`${timestamp}`)).join(', ')}`);
    
    // If FFmpeg failed, try simpler approach without ASS filter
    if (execFailed || !fs.existsSync(outputPath)) {
      console.log(`⚠️ First attempt failed, trying alternative method...`);
      
      // Try copying video first to see if basic operation works
      const testCmd = `${ffmpegCmd} -y -i ${ffInput} -c copy ${ffOutput} 2>&1`;
      console.log(`🧪 Test command: ${testCmd}`);
      
      try {
        const testResult = await execPromise(testCmd, { maxBuffer: 50 * 1024 * 1024, timeout: 60000 });
        console.log(`✅ Basic copy works: ${testResult.stdout + testResult.stderr}`);
        
        if (fs.existsSync(outputPath)) {
          fs.unlinkSync(outputPath);
        }
      } catch (testError: any) {
        console.error(`❌ Even basic copy failed:`, testError.message);
      }
      
      // Try with subtitles filter using absolute paths
      const altCmd = `${ffmpegCmd} -y -i "${ffInput}" -vf "subtitles='${ffASS}'" -c:a copy "${ffOutput}" 2>&1`;
      console.log(`🔄 Alternative command:\n${altCmd}`);
      
      try {
        const altResult = await execPromise(altCmd, { maxBuffer: 50 * 1024 * 1024, timeout: 300000 });
        output = altResult.stdout + altResult.stderr;
        console.log(`📝 Alternative output:\n${output}`);
      } catch (altError: any) {
        output = (altError.stdout || '') + (altError.stderr || '');
        console.error(`❌ Alternative also failed:`, altError.message);
        console.error(`📝 Output: ${output}`);
      }
    }

    // Validate output
    if (!fs.existsSync(outputPath)) {
      const error = {
        message: 'Output file not created',
        input: inputPath,
        inputExists: fs.existsSync(inputPath),
        inputSize: fs.existsSync(inputPath) ? fs.statSync(inputPath).size : 0,
        output: outputPath,
        tempDir: fs.readdirSync(tempDir),
        ffmpegOutput: output.slice(-3000),
        assContent: assContent.substring(0, 1000),
        cwd: process.cwd(),
        command: cmd.substring(0, 500)
      };
      console.error(`❌ FAILURE:`, JSON.stringify(error, null, 2));
      throw new Error(`FFmpeg failed: ${output.substring(0, 500) || 'No output captured'}`);
    }

    const outputSize = fs.statSync(outputPath).size;
    console.log(`✅ Output created: ${outputSize} bytes`);

    if (outputSize === 0) {
      throw new Error('Output file is empty');
    }

    const videoData = fs.readFileSync(outputPath);
    console.log(`🎉 Success! Returning ${videoData.length} bytes`);

    return new NextResponse(videoData, {
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Disposition': 'attachment; filename="captioned-video.mp4"',
      },
    });

  } catch (error) {
    console.error(`❌ Error:`, error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: 'Processing failed', details: message }, { status: 500 });
  } finally {
    // Cleanup
    [inputPath, outputPath, assPath].forEach(file => {
      try {
        if (fs.existsSync(file)) fs.unlinkSync(file);
      } catch (e) {
        console.warn(`Failed to cleanup ${file}:`, e);
      }
    });
  }
}
