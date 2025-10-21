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
    const normalizePath = (p: string) => p.replace(/\\/g, '/');
    
    const ffInput = normalizePath(inputPath);
    const ffOutput = normalizePath(outputPath);
    const ffASS = normalizePath(assPath);
    const ffFonts = normalizePath(fontsDir);

    console.log(`📂 Paths:
  Input: ${ffInput}
  Output: ${ffOutput}
  ASS: ${ffASS}
  Fonts: ${ffFonts}`);

    // Build and execute FFmpeg command
    const cmd = `${ffmpegCmd} -y -i "${ffInput}" -vf "ass='${ffASS}':fontsdir='${ffFonts}'" -c:v libx264 -preset fast -crf 23 -c:a copy "${ffOutput}" 2>&1`;
    console.log(`🚀 Command:\n${cmd}`);

    console.log(`📁 Before: ${fs.readdirSync(tempDir).filter(f => f.includes(`${timestamp}`)).join(', ')}`);

    let output = '';
    try {
      const result = await execPromise(cmd, { maxBuffer: 50 * 1024 * 1024, timeout: 300000 });
      output = result.stdout + result.stderr;
    } catch (execError: any) {
      output = (execError.stdout || '') + (execError.stderr || '');
      console.error(`❌ FFmpeg error (code ${execError.code}): ${execError.message}`);
    }

    console.log(`📝 FFmpeg output:\n${output.slice(-1000)}`);
    console.log(`📁 After: ${fs.readdirSync(tempDir).filter(f => f.includes(`${timestamp}`)).join(', ')}`);

    // Validate output
    if (!fs.existsSync(outputPath)) {
      const error = {
        message: 'Output file not created',
        input: inputPath,
        output: outputPath,
        tempDir: fs.readdirSync(tempDir),
        ffmpegOutput: output.slice(-2000),
        cwd: process.cwd()
      };
      console.error(`❌ FAILURE:`, JSON.stringify(error, null, 2));
      throw new Error('FFmpeg failed to create output file');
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
