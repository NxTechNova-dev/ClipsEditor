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
    if (!videoResponse.ok) throw new Error(`Failed to fetch video: ${videoResponse.status}`);
    const videoBuffer = await videoResponse.arrayBuffer();
    fs.writeFileSync(inputPath, Buffer.from(videoBuffer));
    console.log(`✅ Video saved: ${fs.statSync(inputPath).size} bytes`);

    // Generate ASS subtitle file
    console.log(`📝 Generating subtitles...`);
    const assContent = generateASS(wordTimestamps, preset);
    fs.writeFileSync(assPath, assContent);
    console.log(`✅ Subtitles saved: ${fs.statSync(assPath).size} bytes`);

    // Find FFmpeg
    const ffmpegCmd = await findFFmpeg();

    // Prepare paths
    const normalizePath = (p: string) => p.replace(/\\/g, '/');
    const ffInput = normalizePath(inputPath);
    const ffOutput = normalizePath(outputPath);
    const ffASS = normalizePath(assPath);

    console.log(`📋 ASS validation: ${assContent.split('Dialogue:').length - 1} dialogue lines`);

    // Use -nostdin to prevent FFmpeg from waiting for input (KEY FIX)
    const cmd = `${ffmpegCmd} -nostdin -y -i "${ffInput}" -vf "subtitles=${ffASS}" -c:a copy "${ffOutput}"`;
    console.log(`🚀 Command:\n${cmd}`);
    console.log(`📁 Before: ${fs.readdirSync(tempDir).filter(f => f.includes(`${timestamp}`)).join(', ')}`);

    let stdout = '';
    let stderr = '';
    try {
      const result = await execPromise(cmd, { maxBuffer: 50 * 1024 * 1024, timeout: 300000 });
      stdout = result.stdout || '';
      stderr = result.stderr || '';
      console.log(`✅ FFmpeg completed`);
    } catch (execError: any) {
      stdout = execError.stdout || '';
      stderr = execError.stderr || '';
      console.error(`❌ FFmpeg error (code ${execError.code})`);
    }

    console.log(`📝 Output: ${(stdout + stderr).substring(0, 1000)}`);
    console.log(`📁 After: ${fs.readdirSync(tempDir).filter(f => f.includes(`${timestamp}`)).join(', ')}`);

    if (!fs.existsSync(outputPath)) {
      throw new Error(`FFmpeg failed: ${(stdout + stderr).substring(0, 500) || 'No output'}`);
    }

    const outputSize = fs.statSync(outputPath).size;
    if (outputSize === 0) throw new Error('Output file is empty');
    console.log(`✅ Output created: ${outputSize} bytes`);

    const videoData = fs.readFileSync(outputPath);
    return new NextResponse(videoData, {
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Disposition': 'attachment; filename="captioned-video.mp4"',
      },
    });

  } catch (error) {
    console.error(`❌ Error:`, error);
    return NextResponse.json({ 
      error: 'Processing failed', 
      details: error instanceof Error ? error.message : 'Unknown error' 
    }, { status: 500 });
  } finally {
    [inputPath, outputPath, assPath].forEach(file => {
      try { if (fs.existsSync(file)) fs.unlinkSync(file); } catch {}
    });
  }
}
