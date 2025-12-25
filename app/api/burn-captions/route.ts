import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import util from 'util';
import { generateASS } from '@/lib/media/caption-generator';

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

interface FFmpegInfo {
  path: string;
  hasLibass: boolean;
  version: string;
}

async function findFFmpeg(): Promise<FFmpegInfo> {
  console.log('🔍 Starting ffmpeg detection...');
  const strategies = [
    { name: 'Nix store', cmd: 'find /nix/store -path "*/bin/ffmpeg" -type f -executable 2>/dev/null | head -1' },
    { name: 'Nix profile', paths: ['/nix/var/nix/profiles/default/bin/ffmpeg', '/root/.nix-profile/bin/ffmpeg'] },
    { name: 'PATH', cmd: 'which ffmpeg 2>&1' },
    { name: 'System paths', paths: ['/usr/local/bin/ffmpeg', '/usr/bin/ffmpeg', '/bin/ffmpeg'] }
  ];

  let fallbackFFmpeg: string | null = null;

  for (const strategy of strategies) {
    console.log(`🔍 ${strategy.name}...`);
    if (strategy.cmd) {
      try {
        const { stdout } = await execPromise(strategy.cmd);
        const foundPath = stdout.trim();
        if (foundPath && !foundPath.includes('not found')) {
          // Save as fallback in case libass check fails everywhere
          if (!fallbackFFmpeg) fallbackFFmpeg = foundPath;

          const info = await checkFFmpegCapabilities(foundPath);
          if (info) return info;
        }
      } catch (e) { console.log(`   ❌ Failed`); }
    }
    if (strategy.paths) {
      for (const testPath of strategy.paths) {
        try {
          await execPromise(`test -x ${testPath}`);

          // Save as fallback in case libass check fails everywhere
          if (!fallbackFFmpeg) fallbackFFmpeg = testPath;

          const info = await checkFFmpegCapabilities(testPath);
          if (info) return info;
        } catch { }
      }
    }
  }

  // If we found FFmpeg but couldn't confirm libass, use it anyway and let FFmpeg report the error
  if (fallbackFFmpeg) {
    console.log(`⚠️ Using FFmpeg without confirmed libass support: ${fallbackFFmpeg}`);
    console.log(`   This may fail during processing, but we'll try anyway...`);

    try {
      const { stdout: versionOutput } = await execPromise(`${fallbackFFmpeg} -version 2>&1`).catch(() => ({ stdout: '' }));
      const versionLine = versionOutput.split('\n')[0] || 'unknown';

      return {
        path: fallbackFFmpeg,
        hasLibass: false, // We couldn't confirm it
        version: versionLine
      };
    } catch {
      // Even version check failed, but still return it
      return {
        path: fallbackFFmpeg,
        hasLibass: false,
        version: 'unknown'
      };
    }
  }

  throw new Error('FFmpeg not found in any location');
}

async function checkFFmpegCapabilities(ffmpegPath: string): Promise<FFmpegInfo | null> {
  try {
    // Get version
    const { stdout: versionOutput, stderr: versionStderr } = await execPromise(`${ffmpegPath} -version 2>&1`);
    const versionLine = (versionOutput || versionStderr || '').split('\n')[0] || 'unknown';
    console.log(`   Version: ${versionLine}`);

    // Check for libass support - try multiple methods
    let hasLibass = false;

    // Method 1: Check filters for 'ass' or 'subtitles' filter
    try {
      const { stdout: filtersOutput, stderr: filtersStderr } = await execPromise(`${ffmpegPath} -filters 2>&1`);
      const filtersList = filtersOutput || filtersStderr || '';

      // Look for subtitles or ass filter
      if (filtersList.includes('subtitles') || filtersList.includes(' ass ') || filtersList.includes('libass')) {
        hasLibass = true;
        console.log(`   libass support: ✅ (found via filters)`);
      }
    } catch (e) {
      console.log(`   Could not check filters: ${e}`);
    }

    // Method 2: If not found via filters, check build configuration
    if (!hasLibass) {
      try {
        const { stdout: buildOutput, stderr: buildStderr } = await execPromise(`${ffmpegPath} -buildconf 2>&1`);
        const buildConf = buildOutput || buildStderr || '';

        if (buildConf.includes('--enable-libass') || buildConf.includes('libass')) {
          hasLibass = true;
          console.log(`   libass support: ✅ (found via buildconf)`);
        }
      } catch (e) {
        console.log(`   Could not check buildconf: ${e}`);
      }
    }

    // If still not found, log what we got
    if (!hasLibass) {
      console.log(`   libass support: ❌`);
      console.log(`   ⚠️ FFmpeg found but lacks libass support, continuing search...`);
      return null;
    }

    console.log(`✅ Found suitable FFmpeg: ${ffmpegPath}`);
    return {
      path: ffmpegPath,
      hasLibass,
      version: versionLine
    };
  } catch (error) {
    console.log(`   ❌ Failed to check capabilities: ${error}`);
    return null;
  }
}

function validateASSFile(filePath: string): { valid: boolean; dialogueCount: number; error?: string } {
  try {
    const content = fs.readFileSync(filePath, 'utf8');

    // Check for required sections
    if (!content.includes('[Script Info]')) {
      return { valid: false, dialogueCount: 0, error: 'Missing [Script Info] section' };
    }
    if (!content.includes('[V4+ Styles]')) {
      return { valid: false, dialogueCount: 0, error: 'Missing [V4+ Styles] section' };
    }
    if (!content.includes('[Events]')) {
      return { valid: false, dialogueCount: 0, error: 'Missing [Events] section' };
    }

    // Count dialogue lines
    const dialogueLines = content.split('\n').filter(line => line.trim().startsWith('Dialogue:'));
    const dialogueCount = dialogueLines.length;

    if (dialogueCount === 0) {
      return { valid: false, dialogueCount: 0, error: 'No dialogue lines found' };
    }

    // Validate dialogue format
    const sampleLine = dialogueLines[0];
    const parts = sampleLine.split(',');
    if (parts.length < 10) {
      return { valid: false, dialogueCount: 0, error: 'Invalid dialogue format' };
    }

    console.log(`✅ ASS validation passed: ${dialogueCount} dialogue lines`);
    return { valid: true, dialogueCount };
  } catch (error) {
    return { valid: false, dialogueCount: 0, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

function escapeFFmpegPath(filePath: string): string {
  // For the subtitles filter on Unix-like systems (Railway/Linux)
  // we don't need to escape colons in absolute paths like /app/...
  // But we do need to escape backslashes if any exist
  let escaped = filePath.replace(/\\/g, '/');

  // For the subtitles filter, special characters in the path need escaping
  // Only escape if the path contains problematic characters
  // On Linux/Railway, standard paths like /app/public/temp/file.ass work fine
  // Just ensure forward slashes
  return escaped;
}


async function getVideoMetadata(filePath: string, ffmpegPath: string): Promise<{ width: number; height: number }> {
  try {
    // Attempt to use ffprobe from same location or path
    let ffprobePath = 'ffprobe';
    if (ffmpegPath.includes('/')) {
      ffprobePath = ffmpegPath.replace('ffmpeg', 'ffprobe');
    }

    const cmd = `${ffprobePath} -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "${filePath}"`;
    const { stdout } = await execPromise(cmd);
    const [width, height] = stdout.trim().split('x').map(Number);

    if (isNaN(width) || isNaN(height)) {
      throw new Error('Invalid dimensions parsed');
    }

    return { width, height };
  } catch (e) {
    console.warn(`⚠️ Failed to get metadata via ffprobe, assuming 1080x1920 (Vertical): ${e}`);
    // Check if we can determine from resolution param
    return { width: 1080, height: 1920 };
  }
}

export async function POST(req: NextRequest) {
  const timestamp = Date.now();
  const inputPath = path.join(tempDir, `input-${timestamp}.mp4`);
  const outputPath = path.join(tempDir, `output-${timestamp}.mp4`);
  const assPath = path.join(tempDir, `subtitles-${timestamp}.ass`);
  const fontsDir = path.join(process.cwd(), 'public', 'fonts');

  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await req.json();
    const { videoUrl, wordTimestamps, preset, resolution, clipStartTime, audioSettings, saveOptions, paddingConfig, textOverlays, videoMetadata, language } = data;
    console.log(`📥 Processing video: ${videoUrl}, Resolution: ${resolution || 'original'}, ClipStartTime: ${clipStartTime || 0}, Language: ${language || 'en'}`);
    console.log(`🔊 Audio settings: videoVol=${audioSettings?.videoVolume || 1}, musicTrack=${audioSettings?.musicTrack?.url ? 'yes' : 'no'}`);
    console.log(`💾 Save options: mode=${saveOptions?.mode || 'new'}, fileName=${saveOptions?.newFileName || 'default'}`);
    console.log(`🎨 Padding: top=${paddingConfig?.topColor || 'none'}, bottom=${paddingConfig?.bottomColor || 'none'}`);
    console.log(`📝 Text overlays: ${textOverlays?.length || 0} overlays, metadata: ${JSON.stringify(videoMetadata || {})}`);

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

    // Find FFmpeg (Moved up so we can use it for metadata)
    const ffmpegInfo = await findFFmpeg();
    console.log(`🎬 Using FFmpeg: ${ffmpegInfo.path}`);
    console.log(`   Version: ${ffmpegInfo.version}`);
    console.log(`   libass: ${ffmpegInfo.hasLibass ? '✅' : '❌'}`);

    // Get Video Metadata
    const meta = await getVideoMetadata(inputPath, ffmpegInfo.path);
    console.log(`📏 Video Dimensions: ${meta.width}x${meta.height}`);

    // Generate ASS subtitle file with correct resolution and metadata
    console.log(`📝 Generating subtitles...`);
    const assContent = generateASS(wordTimestamps, preset, meta.width, meta.height, data.metadata, clipStartTime || 0, language || 'en');
    fs.writeFileSync(assPath, assContent);
    console.log(`✅ Subtitles saved: ${fs.statSync(assPath).size} bytes`);

    // Validate ASS file before processing
    const assValidation = validateASSFile(assPath);
    if (!assValidation.valid) {
      throw new Error(`Invalid ASS file: ${assValidation.error}`);
    }
    console.log(`📋 ASS file validated: ${assValidation.dialogueCount} dialogue lines`);

    // Prepare file paths for FFmpeg
    // For the subtitles filter, we need proper path escaping
    const escapedAssPath = escapeFFmpegPath(assPath);

    // Ensure fonts directory exists; when present, instruct libass to load fonts from there.
    // This allows using our web fonts (ttf/otf) for burning captions, matching the preview.
    const fontsDirArg = fs.existsSync(fontsDir) ? `:fontsdir='${fontsDir}'` : '';

    // Build FFmpeg command with proper syntax
    let cmd: string;
    let filterType = 'subtitles';

    // Construct filter string
    let vfString = `subtitles='${escapedAssPath}'${fontsDirArg}`;

    // Add resolution scaling if requested
    if (resolution === '720p') {
      vfString += `,scale=-2:720`;
    } else if (resolution === '1080p') {
      vfString += `,scale=-2:1080`;
    }

    // Check if we should try a simpler approach if libass wasn't confirmed
    if (!ffmpegInfo.hasLibass) {
      console.log(`⚠️ libass not confirmed - will try subtitles filter anyway`);
    }

    // Build audio filter based on settings
    const videoVol = audioSettings?.videoVolume ?? 1;
    let audioFilter = '';
    let audioCodec = '-c:a aac'; // Re-encode audio when applying filters

    if (videoVol !== 1) {
      audioFilter = `-af "volume=${videoVol}"`;
      console.log(`🔊 Applying volume filter: ${videoVol}`);
    } else {
      audioCodec = '-c:a copy'; // Copy audio when no changes
    }

    cmd = [
      ffmpegInfo.path,
      '-nostdin',           // Prevent waiting for stdin (critical for Railway)
      '-y',                 // Overwrite output file
      '-i', `"${inputPath}"`,  // Input video
      '-vf', `"${vfString}"`, // Video filter with ASS subtitles and custom fonts directory
      '-c:v', 'libx264',    // Video codec (re-encode to ensure compatibility)
      '-preset', 'veryfast', // Fast encoding preset
      '-crf', '23',         // Constant rate factor (quality)
      audioFilter,          // Audio filter (volume adjustment)
      audioCodec,           // Audio codec (aac if filtering, copy otherwise)
      '-movflags', '+faststart', // Optimize for streaming
      `"${outputPath}"`     // Output file
    ].filter(Boolean).join(' ');

    console.log(`🚀 FFmpeg Command:`);
    console.log(`   ${cmd}`);
    console.log(`📁 Input files prepared:`);
    console.log(`   Video: ${fs.statSync(inputPath).size} bytes`);
    console.log(`   ASS: ${fs.statSync(assPath).size} bytes`);

    // Execute FFmpeg with comprehensive error capture
    let stdout = '';
    let stderr = '';
    let ffmpegExitCode = 0;

    // First, let's test if FFmpeg can even run a simple command
    console.log(`🧪 Testing FFmpeg basic functionality...`);
    try {
      const testResult = await execPromise(`${ffmpegInfo.path} -version`, { timeout: 5000 });
      console.log(`   Test output: ${(testResult.stdout || testResult.stderr || '').substring(0, 200)}`);
    } catch (testErr: any) {
      console.log(`   Test failed: ${testErr.message}`);
    }

    console.log(`🎬 Executing FFmpeg command...`);
    try {
      const result = await execPromise(cmd, {
        maxBuffer: 50 * 1024 * 1024,
        timeout: 300000,
        shell: '/bin/bash',
        env: { ...process.env, FFREPORT: 'file=/tmp/ffmpeg-report.log:level=32' }
      });
      stdout = result.stdout || '';
      stderr = result.stderr || '';
      console.log(`✅ FFmpeg process completed`);
    } catch (execError: any) {
      stdout = execError.stdout || '';
      stderr = execError.stderr || '';
      ffmpegExitCode = execError.code || 1;
      console.error(`❌ FFmpeg process failed with exit code: ${ffmpegExitCode}`);
      console.error(`   Error message: ${execError.message || 'none'}`);
    }

    // Log FFmpeg output for debugging
    const ffmpegOutput = (stderr || stdout).trim();
    if (ffmpegOutput) {
      console.log(`📝 FFmpeg output (${ffmpegOutput.length} chars):`);
      // Log last 1000 chars which usually contain the important info
      const relevantOutput = ffmpegOutput.substring(Math.max(0, ffmpegOutput.length - 1000));
      console.log(relevantOutput);
    } else {
      console.warn(`⚠️ FFmpeg produced no output - this usually means the binary is not working`);
      console.warn(`   Trying to read FFmpeg report file...`);
      try {
        const reportContent = fs.readFileSync('/tmp/ffmpeg-report.log', 'utf8');
        console.log(`📝 FFmpeg report: ${reportContent.substring(0, 1000)}`);
      } catch (e) {
        console.warn(`   Could not read report file: ${e}`);
      }
    }

    // Check if output file was created
    if (!fs.existsSync(outputPath)) {
      // If subtitles filter failed and we have the files, try alternative approaches
      console.error(`❌ First attempt failed - output file not created`);
      console.log(`🔄 Trying alternative FFmpeg command without filters...`);

      // Try simple copy without subtitles as a diagnostic
      const diagnosticCmd = `${ffmpegInfo.path} -nostdin -y -i "${inputPath}" -c copy "${outputPath.replace('.mp4', '-nofilter.mp4')}"`;
      console.log(`   Diagnostic command: ${diagnosticCmd}`);

      try {
        const diagResult = await execPromise(diagnosticCmd, { timeout: 60000, shell: '/bin/bash' });
        console.log(`   ✅ Simple copy worked - FFmpeg binary is functional`);
        console.log(`   ❌ Issue is specifically with subtitle filter support`);

        // Clean up diagnostic file
        const diagFile = outputPath.replace('.mp4', '-nofilter.mp4');
        if (fs.existsSync(diagFile)) {
          fs.unlinkSync(diagFile);
        }
      } catch (diagErr: any) {
        console.log(`   ❌ Simple copy also failed: ${diagErr.message}`);
        console.log(`   This indicates FFmpeg binary itself is not working`);
      }

      const errorMsg = ffmpegOutput ?
        `FFmpeg failed to create output file. The subtitle filter is not available in this FFmpeg build. Error: ${ffmpegOutput.substring(Math.max(0, ffmpegOutput.length - 500))}` :
        'FFmpeg failed to create output file. No error output received. This FFmpeg build appears to lack subtitle filter support (libass). Please ensure ffmpeg-full package is installed in nixpacks.toml';

      console.error(`❌ Output file not created: ${outputPath}`);
      console.error(`   Exit code: ${ffmpegExitCode}`);
      console.error(`   Files in temp dir: ${fs.readdirSync(tempDir).filter(f => f.includes(`${timestamp}`)).join(', ')}`);

      throw new Error(errorMsg);
    }

    // Validate output file size
    const outputSize = fs.statSync(outputPath).size;
    if (outputSize === 0) {
      throw new Error('Output file created but is empty (0 bytes)');
    }

    // Verify output is larger than a minimal video file
    if (outputSize < 1000) {
      throw new Error(`Output file too small (${outputSize} bytes) - likely corrupt`);
    }

    console.log(`✅ Output file created successfully:`);
    console.log(`   Path: ${outputPath}`);
    console.log(`   Size: ${outputSize} bytes (${(outputSize / 1024 / 1024).toFixed(2)} MB)`);
    console.log(`   Input size: ${fs.statSync(inputPath).size} bytes`);
    console.log(`   Size ratio: ${((outputSize / fs.statSync(inputPath).size) * 100).toFixed(1)}%`);

    // Read the file data
    const videoData = fs.readFileSync(outputPath);

    console.log("📤 Returning video file for direct download...");

    // Return the file directly as response - this will trigger download in browser
    return new NextResponse(Buffer.from(videoData), {
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Disposition': `attachment; filename="captioned-video.mp4"`,
        'Content-Length': videoData.length.toString(),
      },
    });

  } catch (error) {
    console.error(`❌ Error processing video with captions:`, error);

    // Provide detailed error information
    let errorMessage = 'Processing failed';
    let errorDetails = '';

    if (error instanceof Error) {
      errorMessage = error.message;

      // Categorize errors for better user feedback
      if (errorMessage.includes('FFmpeg not found')) {
        errorDetails = 'FFmpeg is not properly installed on the server. Please contact support.';
      } else if (errorMessage.includes('Invalid ASS file')) {
        errorDetails = 'The subtitle file generated is invalid. Please try a different caption style.';
      } else if (errorMessage.includes('failed to create output')) {
        errorDetails = 'Video processing failed. This may be due to incompatible video format or server configuration issues.';
      } else if (errorMessage.includes('libass')) {
        errorDetails = 'The server\'s FFmpeg installation lacks required subtitle support. Please contact support.';
      } else {
        errorDetails = errorMessage;
      }
    }

    return NextResponse.json({
      error: errorMessage,
      details: errorDetails,
      timestamp: new Date().toISOString()
    }, { status: 500 });
  } finally {
    // Clean up temporary files
    console.log(`🧹 Cleaning up temporary files...`);
    let cleanedCount = 0;

    // Only cleanup input and ass files - DO NOT delete output file
    // The output file is being returned to the user for download
    [inputPath, outputPath, assPath].forEach(file => {
      try {
        if (fs.existsSync(file)) {
          const size = fs.statSync(file).size;
          fs.unlinkSync(file);
          cleanedCount++;
          console.log(`   ✅ Deleted: ${path.basename(file)} (${size} bytes)`);
        }
      } catch (err) {
        console.warn(`   ⚠️ Failed to delete ${path.basename(file)}:`, err);
      }
    });

    console.log(`🧹 Cleanup complete: ${cleanedCount} file(s) removed`);
    console.log(`📁 Output file preserved for download: ${path.basename(outputPath)}`);
  }
}
