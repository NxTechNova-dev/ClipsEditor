"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, FileVideo, Upload, AlertCircle, Check, Settings, Video, HelpCircle, Lock, Coins, Sparkles, Globe } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { MediaPicker } from "@/components/media/MediaPicker";
import VideoStatusCard from "./VideoStatusCard";
import { TemplatesList } from "./TemplatesList";
import { FeatureGate, FeatureTooltip } from "@/components/feature-gate";
import { CounterInput } from "@/components/ui/counter-input";

interface MediaItem {
  id: string;
  title: string;
  duration: number;
  width?: number;
  height?: number;
}

export default function ClipsGenerator() {
  const searchParams = useSearchParams();
  const [file, setFile] = useState<File | null>(null);
  const [numClips, setNumClips] = useState("3");
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [noiseReduction, setNoiseReduction] = useState(false);
  const [nrMethod, setNrMethod] = useState("afftdn");
  const [qualityPreset, setQualityPreset] = useState("quality");
  const [targetFps, setTargetFps] = useState("original");
  const [targetRes, setTargetRes] = useState("original");
  const [autoCaption, setAutoCaption] = useState(true); // Always true

  const [templateId, setTemplateId] = useState("hormozi");
  const [renderQuality, setRenderQuality] = useState("STANDARD"); // STANDARD | HIGH

  // State for Advanced Options
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [videoMetadata, setVideoMetadata] = useState<{ width: number, height: number, duration: number } | null>(null);

  // Clip Duration Settings
  const [minClipDuration, setMinClipDuration] = useState("15");
  const [maxClipDuration, setMaxClipDuration] = useState("60");

  // Cropping Settings
  const [cropMode, setCropMode] = useState<'static' | 'dynamic'>('dynamic');
  const [cropAlignment, setCropAlignment] = useState<'left' | 'center' | 'right'>('center');
  const [frameInterval, setFrameInterval] = useState("4"); // seconds between YOLO analyses

  // Framing Settings (Advanced)
  const [framingMode, setFramingMode] = useState<'AUTO_CROP' | 'PRESERVE_FRAME' | 'SMART_FRAMING'>('AUTO_CROP');
  const [smartFps, setSmartFps] = useState("1.0"); // Analysis FPS for Smart mode
  const [framingBgColor, setFramingBgColor] = useState("#000000"); // Top Padding Color
  const [bottomPaddingColor, setBottomPaddingColor] = useState("#000000"); // Bottom Padding Color
  const [topPaddingText, setTopPaddingText] = useState(""); // Top Padding Text Overlay
  const [bottomPaddingText, setBottomPaddingText] = useState(""); // Bottom Padding Text Overlay

  // Language Settings (Advanced - Collapsed by Default)
  const [showLanguageSettings, setShowLanguageSettings] = useState(false);
  const [language, setLanguage] = useState("auto"); // 'auto', 'en', 'ar', 'ur', 'hi', etc.
  const [scriptType, setScriptType] = useState("native"); // 'native', 'roman', 'both'
  const [textDirection, setTextDirection] = useState("auto"); // 'auto', 'ltr', 'rtl'

  // State for upload
  const [isFileUploading, setIsFileUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);       // For file upload (0-100)
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [progressStatus, setProgressStatus] = useState("Waiting...");

  // Queue State
  const [activeJobs, setActiveJobs] = useState<{ id: string, title: string }[]>([]);

  // New State for Media Library Selection
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setSelectedMedia(null); // Clear library selection
      setError(null);
      setSuccess(null);

      // Reset options
      setTargetRes('original');
      setTargetFps('original');

      // Metadata Detection
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        window.URL.revokeObjectURL(video.src);
        setVideoMetadata({
          width: video.videoWidth,
          height: video.videoHeight,
          duration: video.duration
        });
        console.log("Video Metadata:", video.videoWidth, video.videoHeight);
      };
      video.src = URL.createObjectURL(selectedFile);
    }
  };

  const handleMediaSelect = (video: MediaItem) => {
    setSelectedMedia(video);
    setFile(null); // Clear file selection
    setError(null);
    setSuccess(null);

    // Attempt to set metadata if available in video object
    if (video.width && video.height) {
      setVideoMetadata({
        width: video.width,
        height: video.height,
        duration: video.duration
      });
    } else {
      setVideoMetadata(null);
    }
  };

  useEffect(() => {
    const videoId = searchParams.get("videoId");
    if (videoId) {
      // Simulate quick fetch or use existing API
      fetch(`/api/videos/${videoId}`)
        .then(res => res.json())
        .then(data => {
          if (data && (data.video || data.id)) {
            const v = data.video || data;
            handleMediaSelect({
              id: v.id,
              title: v.title,
              duration: v.duration,
              width: v.width || (v.resolution?.split('x')[0] ? parseInt(v.resolution.split('x')[0]) : undefined),
              height: v.height || (v.resolution?.split('x')[1] ? parseInt(v.resolution.split('x')[1]) : undefined)
            });
          }
        })
        .catch(err => console.error("Failed to auto-select video", err));
    }
  }, [searchParams]);

  // Fetch processing videos on mount to restore active queue
  useEffect(() => {
    const fetchProcessingJobs = async () => {
      try {
        const res = await fetch('/api/videos?status=PROCESSING');
        if (res.ok) {
          const data = await res.json();
          if (data.videos && data.videos.length > 0) {
            const jobs = data.videos.map((v: any) => ({
              id: v.id,
              title: v.title || 'Processing Video'
            }));
            setActiveJobs(jobs);
            console.log('[ClipsGenerator] Restored active jobs:', jobs.length);
          }
        }
      } catch (err) {
        console.error('Failed to fetch processing jobs:', err);
      }
    };

    fetchProcessingJobs();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file && !selectedMedia) {
      setError("Please select a video file or choose from library");
      return;
    }

    // Initialize Upload State
    if (file) {
      setIsFileUploading(true);
      setProgressStatus("Uploading Video...");
    } else {
      // Library select - almost instant but we set a momentary loading state
      setIsFileUploading(true);
      setProgressStatus("Queueing job...");
    }

    setError(null);
    setSuccess(null);
    setUploadProgress(0);

    const formData = new FormData();
    if (file) {
      formData.append("file", file);
    } else if (selectedMedia) {
      formData.append("source_video_id", selectedMedia.id);
      formData.append("duration", selectedMedia.duration.toString());
    }

    formData.append("num_clips", numClips);
    formData.append("aspect_ratio", aspectRatio);
    formData.append("quality_preset", qualityPreset);
    formData.append("target_fps", targetFps);
    formData.append("target_res", targetRes);
    formData.append("render_quality", renderQuality);

    formData.append("auto_caption", autoCaption.toString());
    formData.append("template_id", templateId);

    if (noiseReduction) {
      formData.append("noise_reduction", "true");
      formData.append("nr_method", nrMethod);
    }

    // Clip duration preferences
    formData.append("min_clip_duration", minClipDuration);
    formData.append("max_clip_duration", maxClipDuration);

    // Cropping options
    formData.append("crop_mode", cropMode);
    if (cropMode === 'static') {
      formData.append("crop_alignment", cropAlignment);
    } else {
      formData.append("frame_analysis_interval", frameInterval);
    }

    // Framing options (Advanced)
    formData.append("framing_mode", framingMode);
    formData.append("smart_fps", smartFps);
    if (framingMode === 'PRESERVE_FRAME') {
      // Build complete framing config with top/bottom colors and text overlays
      const overlays: any[] = [];
      if (topPaddingText.trim()) {
        overlays.push({ text: topPaddingText.trim(), position: 'top' });
      }
      if (bottomPaddingText.trim()) {
        overlays.push({ text: bottomPaddingText.trim(), position: 'bottom' });
      }

      formData.append("framing_config", JSON.stringify({
        background: { type: 'color', value: framingBgColor },
        topColor: framingBgColor,
        bottomColor: bottomPaddingColor,
        overlays: overlays
      }));
    }

    // Language Settings (only send if not auto to minimize payload)
    if (language !== 'auto') {
      formData.append("language", language);
    }
    if (scriptType !== 'native') {
      formData.append("script_type", scriptType);
    }
    if (textDirection !== 'auto') {
      formData.append("text_direction", textDirection);
    }

    const xhr = new XMLHttpRequest();

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && file) {
        const percentComplete = (event.loaded / event.total) * 100;
        setUploadProgress(Math.round(percentComplete)); // 0-100 pure upload
        setProgressStatus(`Uploading Video...`);
      }
    };

    xhr.onload = async () => {
      setIsFileUploading(false);

      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText);
          const jobId = data.data?.processingId;

          if (jobId) {
            const jobTitle = file ? file.name : selectedMedia?.title || "Video Job";

            // Add to Active Queue
            setActiveJobs(prev => [{ id: jobId, title: jobTitle }, ...prev]);

            // Success Feedback - auto-dismiss after 5 seconds
            setSuccess("Video queued successfully! Track progress below.");
            setTimeout(() => setSuccess(null), 5000);

            // Reset Form for next input
            setFile(null);
            setSelectedMedia(null);
            // Keep options preserved for convenience

          } else {
            setError("Failed to start processing: No Job ID returned.");
          }
        } catch (jsonErr) {
          setError("Invalid response from server");
        }
      } else {
        try {
          const errorData = JSON.parse(xhr.responseText);
          if (errorData.error && (errorData.error.includes("User not found") || errorData.error.includes("re-authenticate"))) {
            setError("Your session has expired. Please login again.");
          } else {
            setError(errorData.error || "Upload failed");
          }
        } catch (e) {
          setError(`Upload failed with status: ${xhr.status}`);
        }
      }
    };

    xhr.onerror = () => {
      setError("Network error occurred during upload.");
      setIsFileUploading(false);
    };

    xhr.open("POST", "/api/v1/videos/process");
    xhr.send(formData);
  };

  const calculateEstimatedCredits = () => {
    // 1. Estimate Duration
    let duration = 60; // Default 1 min if unknown
    if (videoMetadata?.duration) {
      duration = videoMetadata.duration;
    } else if (selectedMedia?.duration) {
      duration = selectedMedia.duration;
    } else if (file) {
      // Estimate based on size if duration unknown: ~10MB/min seems safe as a fallback
      // Backend uses: Math.max(60, fileSize / (1024 * 1024)) - we should match that roughly
      // But file.size is in bytes. 1 min ~ 10-20MB.
      // Let's use a safe fallback of 60s
      duration = 60;
    }

    const minutes = Math.ceil(duration / 60);

    // 2. Base Credits Calculation (Matches Backend Logic)
    // VIDEO_UPLOAD_PER_MINUTE = 10
    // CLIP_GENERATION_PER_MINUTE = 3
    const clipsCount = parseInt(numClips) || 3;
    const uploadCredits = minutes * 10;
    const clipsCredits = clipsCount * minutes * 3;
    let total = uploadCredits + clipsCredits;

    // 3. Multipliers
    let multiplier = 1.0;

    if (framingMode === 'SMART_FRAMING') {
      const fps = parseFloat(smartFps);
      if (fps <= 0.2) multiplier = 1.5;
      else if (fps <= 1.0) multiplier = 2.0;
      else multiplier = 3.0;
    } else if (framingMode === 'AUTO_CROP') {
      if (cropMode === 'dynamic') {
        const interval = parseFloat(frameInterval);
        multiplier = interval > 0 ? 1.5 : 2.0;
      }
    }

    if (renderQuality === 'HIGH') {
      multiplier *= 2.0; // Estimate for high quality
    }

    return Math.ceil(total * multiplier);
  };

  return (
    <div className="space-y-8">
      <Card className="w-full bg-[#130720] border-white/10 text-white">
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* File Upload Area */}
            <div className="space-y-4">
              <Label className="text-gray-200">Video Source</Label>

              {selectedMedia ? (
                <div className="relative w-full h-32 bg-[#1f1035] border border-purple-500/50 rounded-lg flex items-center p-4 gap-4 animate-in fade-in">
                  <div className="bg-black/40 p-3 rounded-full">
                    <FileVideo className="w-8 h-8 text-purple-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-medium truncate">{selectedMedia.title}</p>
                    <p className="text-xs text-gray-400">Selected from Library • {selectedMedia.duration}s</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedMedia(null)}
                    className="text-gray-400 hover:text-white"
                  >
                    Change
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-center w-full">
                    <label
                      htmlFor="video-upload"
                      className={`flex flex-col items-center justify-center w-full h-48 border-2 border-dashed rounded-lg cursor-pointer bg-[#130720]/50 hover:bg-[#130720] transition-colors ${file ? "border-purple-500" : "border-white/20 hover:border-white/40"
                        }`}
                    >
                      <div className="flex flex-col items-center justify-center pt-5 pb-6">
                        {file ? (
                          <>
                            <FileVideo className="w-12 h-12 mb-4 text-purple-500" />
                            <p className="mb-2 text-sm text-gray-200 font-medium">{file.name}</p>
                            <p className="text-xs text-gray-400">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                          </>
                        ) : (
                          <>
                            <Upload className="w-12 h-12 mb-4 text-gray-400" />
                            <p className="mb-2 text-sm text-gray-300">
                              <span className="font-semibold text-white">Click to upload</span> or drag and drop
                            </p>
                            <p className="text-xs text-gray-500">MP4, MOV up to 100MB</p>
                          </>
                        )}
                      </div>
                      <Input
                        id="video-upload"
                        type="file"
                        accept="video/*"
                        className="hidden"
                        onChange={handleFileChange}
                        disabled={isFileUploading}
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-center">
                    <span className="text-xs text-gray-500 uppercase px-2">OR</span>
                  </div>

                  <MediaPicker
                    onSelect={handleMediaSelect}
                    trigger={
                      <Button type="button" variant="outline" className="w-full border-white/20 bg-transparent hover:bg-white/10 text-gray-200">
                        <Video className="w-4 h-4 mr-2" />
                        Select from Media Library
                      </Button>
                    }
                  />
                </>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Number of Clips */}
              <div className="space-y-2">
                <Label htmlFor="num-clips" className="text-gray-200">Number of Clips</Label>
                <div className="pt-1">
                  <CounterInput
                    value={parseInt(numClips)}
                    onChange={(val) => setNumClips(val.toString())}
                    min={1}
                    max={10}
                    disabled={isFileUploading}
                    suffix="Clips"
                  />
                  <p className="text-xs text-gray-500 mt-2">Recommended: 3-5 clips</p>
                </div>
              </div>

              {/* Aspect Ratio */}
              <div className="space-y-2">
                <Label htmlFor="aspect-ratio" className="text-gray-200">Aspect Ratio</Label>
                <Select value={aspectRatio} onValueChange={setAspectRatio} disabled={isFileUploading}>
                  <SelectTrigger id="aspect-ratio" className="bg-[#130720] border-white/20 text-white hover:border-white/40">
                    <SelectValue placeholder="Select ratio" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1f1035] border-white/20 text-white">
                    <SelectItem value="9:16">9:16 (TikTok/Reels/Shorts)</SelectItem>
                    <SelectItem value="1:1">1:1 (Square)</SelectItem>
                    <SelectItem value="16:9">16:9 (Landscape)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Language Settings (Collapsed by Default) */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowLanguageSettings(!showLanguageSettings)}
                className="text-sm text-gray-400 hover:text-gray-300 flex items-center gap-2 transition-colors"
              >
                <Globe className="w-4 h-4" />
                {showLanguageSettings ? "Hide Language Settings" : "Language Settings"}
                <span className="text-xs text-gray-500">(Auto-Detect)</span>
              </button>
            </div>

            {showLanguageSettings && (
              <div className="space-y-4 p-4 bg-[#0a0412] border border-white/10 rounded-lg animate-in fade-in">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Language */}
                  <div className="space-y-2">
                    <Label className="text-xs text-gray-400">Language</Label>
                    <Select value={language} onValueChange={(val) => {
                      setLanguage(val);
                      // Auto-select Romanized for specific languages
                      if (['ur', 'hi', 'ar', 'fa'].includes(val)) {
                        setScriptType('roman');
                      } else {
                        setScriptType('native');
                      }
                    }} disabled={isFileUploading}>
                      <SelectTrigger className="bg-[#130720] border-white/20 text-white h-9 hover:border-white/40">
                        <SelectValue placeholder="Auto-Detect" />
                      </SelectTrigger>
                      <SelectContent className="bg-[#1f1035] border-white/20 text-white">
                        <SelectItem value="auto">🌐 Auto-Detect (Recommended)</SelectItem>
                        <SelectItem value="en">🇬🇧 English</SelectItem>
                        <SelectItem value="ar">🇸🇦 Arabic (العربية)</SelectItem>
                        <SelectItem value="ur">🇵🇰 Urdu (اردو)</SelectItem>
                        <SelectItem value="hi">🇮🇳 Hindi (हिंदी)</SelectItem>
                        <SelectItem value="es">🇪🇸 Spanish</SelectItem>
                        <SelectItem value="fr">🇫🇷 French</SelectItem>
                        <SelectItem value="de">🇩🇪 German</SelectItem>
                        <SelectItem value="zh">🇨🇳 Chinese</SelectItem>
                        <SelectItem value="ja">🇯🇵 Japanese</SelectItem>
                        <SelectItem value="ko">🇰🇷 Korean</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Script Type - Only show for non-Latin languages */}
                  {['ar', 'ur', 'hi', 'zh', 'ja', 'ko'].includes(language) && (
                    <div className="space-y-2">
                      <Label className="text-xs text-gray-400">Caption Script</Label>
                      <Select value={scriptType} onValueChange={setScriptType} disabled={isFileUploading}>
                        <SelectTrigger className="bg-[#130720] border-white/20 text-white h-9 hover:border-white/40">
                          <SelectValue placeholder="Native" />
                        </SelectTrigger>
                        <SelectContent className="bg-[#1f1035] border-white/20 text-white">
                          <SelectItem value="native">Native Script</SelectItem>
                          <SelectItem value="roman">Romanized (Latin)</SelectItem>
                          <SelectItem value="both">Both</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-gray-500">
                        {scriptType === 'roman' ? 'Captions in Roman letters' :
                          scriptType === 'both' ? 'Shows both scripts' : 'Native script only'}
                      </p>
                    </div>
                  )}

                  {/* Text Direction - Only show for RTL languages */}
                  {['ar', 'ur', 'he', 'fa'].includes(language) && (
                    <div className="space-y-2">
                      <Label className="text-xs text-gray-400">Text Direction</Label>
                      <Select value={textDirection} onValueChange={setTextDirection} disabled={isFileUploading}>
                        <SelectTrigger className="bg-[#130720] border-white/20 text-white h-9 hover:border-white/40">
                          <SelectValue placeholder="Auto" />
                        </SelectTrigger>
                        <SelectContent className="bg-[#1f1035] border-white/20 text-white">
                          <SelectItem value="auto">Auto</SelectItem>
                          <SelectItem value="rtl">Right-to-Left</SelectItem>
                          <SelectItem value="ltr">Left-to-Right</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>

                <p className="text-xs text-gray-500">
                  Whisper auto-detects language. Override only if needed.
                </p>
              </div>
            )}

            {/* Auto Captioning (Always Enable) 
            <div className="space-y-4 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="auto-caption" className="text-base text-gray-200">Auto Captions</Label>
                  <div className="text-sm text-gray-400">Automatically generate subtitles with style</div>
                </div>
                <Switch
                  id="auto-caption"
                  checked={autoCaption}
                  onCheckedChange={setAutoCaption}
                  disabled={isFileUploading}
                />
              </div>
              {autoCaption && (
                <div className="animate-in fade-in pt-2">
                  <TemplatesList
                    selectedId={templateId}
                    onSelect={setTemplateId}
                  />
                </div>
              )}
            </div>
            */}
            {/* Caption Style (Hidden - default selected in background)
            <div className="space-y-4 pt-4 border-t border-white/10">
              <div className="space-y-0.5 mb-3">
                <Label className="text-base text-gray-200">Caption Style</Label>
                <div className="text-sm text-gray-400">Select a template for your captions</div>
              </div>
              <TemplatesList
                selectedId={templateId}
                onSelect={setTemplateId}
              />
            </div>
            */}

            {/* Advanced Options Toggle */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="text-sm text-purple-400 hover:text-purple-300 flex items-center gap-2 transition-colors"
              >
                <Settings className="w-4 h-4" />
                {showAdvanced ? "Hide Advanced Options" : "See Advanced Options"}
              </button>
            </div>

            {/* Advanced Section */}
            {showAdvanced && (
              <div className="space-y-6 pt-4 border-t border-white/10 animate-in fade-in slide-in-from-top-2">

                {/* Quality Settings */}
                <div className="space-y-4">
                  <Label className="text-base text-gray-200">Video Quality Controls</Label>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Quality Priority */}
                    <div className="space-y-2">
                      <Label htmlFor="quality-preset" className="text-xs text-gray-400">Quality Priority</Label>
                      <Select value={qualityPreset} onValueChange={setQualityPreset} disabled={isFileUploading || !file}>
                        <SelectTrigger id="quality-preset" className="bg-[#130720] border-white/20 text-white h-9 hover:border-white/40">
                          <SelectValue placeholder="Priority" />
                        </SelectTrigger>
                        <SelectContent className="bg-[#1f1035] border-white/20 text-white">
                          <SelectItem value="quality">High Quality (Slower)</SelectItem>
                          <SelectItem value="balanced">Balanced</SelectItem>
                          <SelectItem value="fast">Fast (Lower Size)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Target FPS */}
                    <div className="space-y-2">
                      <Label htmlFor="target-fps" className="text-xs text-gray-400">Target FPS</Label>
                      <Select value={targetFps} onValueChange={setTargetFps} disabled={isFileUploading || !file}>
                        <SelectTrigger id="target-fps" className="bg-[#130720] border-white/20 text-white h-9 hover:border-white/40">
                          <SelectValue placeholder="FPS" />
                        </SelectTrigger>
                        <SelectContent className="bg-[#1f1035] border-white/20 text-white">
                          <SelectItem value="original">Original</SelectItem>
                          <SelectItem value="30">30 FPS</SelectItem>
                          <SelectItem value="60">60 FPS</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Target Resolution */}
                    <div className="space-y-2">
                      <Label htmlFor="target-res" className="text-xs text-gray-400">Target Resolution</Label>
                      <Select value={targetRes} onValueChange={setTargetRes} disabled={isFileUploading || !file}>
                        <SelectTrigger id="target-res" className="bg-[#130720] border-white/20 text-white h-9 hover:border-white/40">
                          <SelectValue placeholder="Resolution" />
                        </SelectTrigger>
                        <SelectContent className="bg-[#1f1035] border-white/20 text-white">
                          <SelectItem value="original">Original</SelectItem>
                          {videoMetadata && videoMetadata.height >= 1080 && (
                            <SelectItem value="1080">1080p (Height)</SelectItem>
                          )}
                          {videoMetadata && videoMetadata.height >= 720 && (
                            <SelectItem value="720">720p (Height)</SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Caption Render Quality */}
                    <div className="space-y-2">
                      <Label htmlFor="render-quality" className="text-xs text-gray-400">Caption Render Quality</Label>
                      <Select value={renderQuality} onValueChange={setRenderQuality} disabled={isFileUploading}>
                        <SelectTrigger id="render-quality" className="bg-[#130720] border-white/20 text-white h-9 hover:border-white/40">
                          <SelectValue placeholder="Quality" />
                        </SelectTrigger>
                        <SelectContent className="bg-[#1f1035] border-white/20 text-white">
                          <SelectItem value="STANDARD">Standard (Fast)</SelectItem>
                          <SelectItem value="HIGH">
                            <div className="flex items-center gap-2">
                              High Quality <span className="text-[10px] px-1 bg-amber-500/20 text-amber-400 rounded">2x</span>
                            </div>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Clip Duration Settings */}
                <div className="space-y-4 pt-4 border-t border-white/10">
                  <div className="space-y-0.5">
                    <Label className="text-base text-gray-200">Clip Duration (seconds)</Label>
                    <div className="text-sm text-gray-400">Set ideal duration range for generated clips</div>
                  </div>
                  <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label className="text-xs text-gray-400">Minimum Duration</Label>
                      <CounterInput
                        value={parseInt(minClipDuration)}
                        onChange={(val) => {
                          setMinClipDuration(val.toString());
                          // Auto-adjust max if needed to maintain +15s gap
                          const currentMax = parseInt(maxClipDuration);
                          if (val + 15 > currentMax) {
                            setMaxClipDuration((val + 15).toString());
                          }
                        }}
                        min={15}
                        max={120}
                        step={5}
                        disabled={isFileUploading}
                        suffix="s"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs text-gray-400">Maximum Duration</Label>
                      <CounterInput
                        value={parseInt(maxClipDuration)}
                        onChange={(val) => {
                          const currentMin = parseInt(minClipDuration);
                          // Enforce +15s gap
                          if (val >= currentMin + 15) {
                            setMaxClipDuration(val.toString());
                          }
                        }}
                        min={30}
                        max={300}
                        step={5}
                        disabled={isFileUploading}
                        suffix="s"
                      />
                    </div>
                  </div>
                </div>

                {/* Framing Mode (New) */}
                <div className="space-y-4 pt-4 border-t border-white/10">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Label className="text-base text-gray-200">Framing Mode</Label>
                      <FeatureTooltip text="Choose how your video is framed for vertical output. Auto crops to speaker, Preserve keeps full frame, Smart auto-detects." />
                    </div>
                    <div className="text-sm text-gray-400">Control how landscape videos are converted to vertical</div>
                  </div>

                  {/* Mode Selector */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    {/* Auto (Speaker Focus) */}
                    <button
                      type="button"
                      onClick={() => setFramingMode('AUTO_CROP')}
                      className={`p-3 rounded-lg border text-sm text-left ${framingMode === 'AUTO_CROP'
                        ? 'border-purple-500 bg-purple-500/20 text-white'
                        : 'border-white/10 bg-[#130720] text-gray-400 hover:border-white/30'
                        }`}
                      disabled={isFileUploading}
                    >
                      <div className="font-medium flex items-center gap-2">
                        Auto (Speaker Focus)
                        <FeatureTooltip
                          text="Crops to keep speaker centered"
                          imageUrl="/images/illustrations/auto_crop.png"
                        />
                      </div>
                      <div className="text-xs mt-1 opacity-70">Crops to keep speaker centered. Best for talking head videos.</div>
                    </button>

                    {/* Preserve Frame */}
                    <FeatureGate
                      featureKey="framing_preserve_frame"
                      tooltip="Keeps your entire screen visible without cropping"
                      fallback={
                        <button
                          type="button"
                          className="p-3 rounded-lg border text-sm text-left border-white/10 bg-[#130720] text-gray-500 relative"
                          disabled
                        >
                          <Lock className="absolute top-2 right-2 h-3 w-3" />
                          <div className="font-medium">Preserve Frame</div>
                          <div className="text-xs mt-1 opacity-70">Upgrade to Pro to unlock</div>
                        </button>
                      }
                    >
                      <button
                        type="button"
                        onClick={() => setFramingMode('PRESERVE_FRAME')}
                        className={`p-3 rounded-lg border text-sm text-left ${framingMode === 'PRESERVE_FRAME'
                          ? 'border-purple-500 bg-purple-500/20 text-white'
                          : 'border-white/10 bg-[#130720] text-gray-400 hover:border-white/30'
                          }`}
                        disabled={isFileUploading}
                      >
                        <div className="font-medium flex items-center gap-2">
                          Preserve Frame
                          <FeatureTooltip
                            text="Keeps full frame with padding"
                            imageUrl="/images/illustrations/preserve_frame.png"
                          />
                        </div>
                        <div className="text-xs mt-1 opacity-70">No crop. Perfect for screen recordings & tutorials.</div>
                      </button>
                    </FeatureGate>

                    {/* Smart (Auto Detect) */}
                    <FeatureGate
                      featureKey="framing_smart"
                      tooltip="AI analyzes each clip to decide between cropping or preserving"
                      fallback={
                        <button
                          type="button"
                          className="p-3 rounded-lg border text-sm text-left border-white/10 bg-[#130720] text-gray-500 relative"
                          disabled
                        >
                          <Lock className="absolute top-2 right-2 h-3 w-3" />
                          <div className="font-medium">Smart (Auto Detect)</div>
                          <div className="text-xs mt-1 opacity-70">Upgrade to Agency to unlock</div>
                        </button>
                      }
                    >
                      <button
                        type="button"
                        onClick={() => setFramingMode('SMART_FRAMING')}
                        className={`p-3 rounded-lg border text-sm text-left ${framingMode === 'SMART_FRAMING'
                          ? 'border-purple-500 bg-purple-500/20 text-white'
                          : 'border-white/10 bg-[#130720] text-gray-400 hover:border-white/30'
                          }`}
                        disabled={isFileUploading}
                      >
                        <div className="flex items-center gap-1">
                          <div className="font-medium">Smart (Auto Detect)</div>
                          <FeatureTooltip
                            text="AI detected framing"
                            imageUrl="/images/illustrations/smart_framing.png"
                          />
                          <span className="text-[10px] px-1.5 py-0.5 bg-amber-500/20 text-amber-400 rounded">2x credits</span>
                        </div>
                        <div className="text-xs mt-1 opacity-70">AI decides per clip: crop faces, preserve screens.</div>
                      </button>
                    </FeatureGate>
                  </div>

                  {/* Preserve Frame: Enhanced Padding Configuration */}
                  {framingMode === 'PRESERVE_FRAME' && (
                    <div className="space-y-4 animate-in fade-in border border-white/10 rounded-lg p-4 bg-[#0a0412]">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm font-medium text-gray-200">Padding Configuration</Label>
                        <span className="text-xs text-gray-500">Customize top and bottom areas</span>
                      </div>

                      {/* Top Padding Area */}
                      <div className="space-y-3 p-3 rounded-lg bg-[#130720] border border-white/5">
                        <Label className="text-xs font-medium text-gray-300 flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                          Top Padding Area
                        </Label>

                        {/* Top Background Color */}
                        <div className="space-y-1.5">
                          <Label className="text-xs text-gray-400">Background Color</Label>
                          <div className="flex items-center gap-3">
                            <input
                              type="color"
                              value={framingBgColor}
                              onChange={(e) => setFramingBgColor(e.target.value)}
                              className="h-9 w-12 rounded border border-white/20 bg-[#130720] cursor-pointer"
                              disabled={isFileUploading}
                            />
                            <span className="text-sm text-gray-400">{framingBgColor}</span>
                          </div>
                        </div>

                        {/* Top Image/Logo Upload */}
                        <div className="space-y-1.5">
                          <Label className="text-xs text-gray-400">Background Image (Optional)</Label>
                          <div className="flex gap-2">
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              id="top-bg-image"
                              disabled={isFileUploading}
                            />
                            <label
                              htmlFor="top-bg-image"
                              className="flex-1 px-3 py-2 text-xs rounded border border-white/20 bg-[#0a0412] text-gray-400 hover:bg-white/5 cursor-pointer transition-colors text-center"
                            >
                              Choose Image/Logo
                            </label>
                          </div>
                          <p className="text-xs text-gray-500">Add logo, brand image, or pattern</p>
                        </div>

                        {/* Top Text Overlay */}
                        <div className="space-y-1.5">
                          <Label className="text-xs text-gray-400">Text Overlay (Optional)</Label>
                          <input
                            type="text"
                            placeholder="e.g., {{title}} or custom text"
                            className="w-full px-3 py-2 text-xs rounded border border-white/20 bg-[#0a0412] text-white placeholder:text-gray-600"
                            disabled={isFileUploading}
                            value={topPaddingText}
                            onChange={(e) => setTopPaddingText(e.target.value)}
                          />
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            <span className="text-[10px] text-gray-500">Insert:</span>
                            <button
                              type="button"
                              onClick={() => setTopPaddingText((prev) => prev + '{{title}}')}
                              className="px-2 py-0.5 text-[10px] rounded bg-purple-600/20 text-purple-300 hover:bg-purple-600/40 transition-colors"
                              disabled={isFileUploading}
                            >
                              Title
                            </button>
                            <button
                              type="button"
                              onClick={() => setTopPaddingText((prev) => prev + '{{hook}}')}
                              className="px-2 py-0.5 text-[10px] rounded bg-blue-600/20 text-blue-300 hover:bg-blue-600/40 transition-colors"
                              disabled={isFileUploading}
                            >
                              Hook
                            </button>
                            <button
                              type="button"
                              onClick={() => setTopPaddingText((prev) => prev + '{{highlights}}')}
                              className="px-2 py-0.5 text-[10px] rounded bg-green-600/20 text-green-300 hover:bg-green-600/40 transition-colors"
                              disabled={isFileUploading}
                            >
                              Highlights
                            </button>
                          </div>
                          <p className="text-xs text-gray-500">Use dynamic values that auto-fill from AI analysis</p>
                        </div>
                      </div>

                      {/* Bottom Padding Area */}
                      <div className="space-y-3 p-3 rounded-lg bg-[#130720] border border-white/5">
                        <Label className="text-xs font-medium text-gray-300 flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                          Bottom Padding Area
                        </Label>

                        {/* Bottom Background Color */}
                        <div className="space-y-1.5">
                          <Label className="text-xs text-gray-400">Background Color</Label>
                          <div className="flex items-center gap-3">
                            <input
                              type="color"
                              value={bottomPaddingColor}
                              onChange={(e) => setBottomPaddingColor(e.target.value)}
                              className="h-9 w-12 rounded border border-white/20 bg-[#130720] cursor-pointer"
                              disabled={isFileUploading}
                            />
                            <span className="text-sm text-gray-400">{bottomPaddingColor}</span>
                          </div>
                        </div>

                        {/* Bottom Image/Logo Upload */}
                        <div className="space-y-1.5">
                          <Label className="text-xs text-gray-400">Background Image (Optional)</Label>
                          <div className="flex gap-2">
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              id="bottom-bg-image"
                              disabled={isFileUploading}
                            />
                            <label
                              htmlFor="bottom-bg-image"
                              className="flex-1 px-3 py-2 text-xs rounded border border-white/20 bg-[#0a0412] text-gray-400 hover:bg-white/5 cursor-pointer transition-colors text-center"
                            >
                              Choose Image/Logo
                            </label>
                          </div>
                          <p className="text-xs text-gray-500">Add logo, brand image, or pattern</p>
                        </div>

                        {/* Bottom Text Overlay */}
                        <div className="space-y-1.5">
                          <Label className="text-xs text-gray-400">Text Overlay (Optional)</Label>
                          <input
                            type="text"
                            placeholder="e.g., {{hook}} or custom text"
                            className="w-full px-3 py-2 text-xs rounded border border-white/20 bg-[#0a0412] text-white placeholder:text-gray-600"
                            disabled={isFileUploading}
                            value={bottomPaddingText}
                            onChange={(e) => setBottomPaddingText(e.target.value)}
                          />
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            <span className="text-[10px] text-gray-500">Insert:</span>
                            <button
                              type="button"
                              onClick={() => setBottomPaddingText((prev) => prev + '{{title}}')}
                              className="px-2 py-0.5 text-[10px] rounded bg-purple-600/20 text-purple-300 hover:bg-purple-600/40 transition-colors"
                              disabled={isFileUploading}
                            >
                              Title
                            </button>
                            <button
                              type="button"
                              onClick={() => setBottomPaddingText((prev) => prev + '{{hook}}')}
                              className="px-2 py-0.5 text-[10px] rounded bg-blue-600/20 text-blue-300 hover:bg-blue-600/40 transition-colors"
                              disabled={isFileUploading}
                            >
                              Hook
                            </button>
                            <button
                              type="button"
                              onClick={() => setBottomPaddingText((prev) => prev + '{{highlights}}')}
                              className="px-2 py-0.5 text-[10px] rounded bg-green-600/20 text-green-300 hover:bg-green-600/40 transition-colors"
                              disabled={isFileUploading}
                            >
                              Highlights
                            </button>
                          </div>
                          <p className="text-xs text-gray-500">Use dynamic values that auto-fill from AI analysis</p>
                        </div>
                      </div>

                      <p className="text-xs text-gray-500 italic">
                        💡 Tip: Use different colors for top/bottom to create visual separation, or add logos for branding
                      </p>
                    </div>
                  )}

                  {/* Smart Mode: Analysis Frequency */}
                  {framingMode === 'SMART_FRAMING' && (
                    <div className="space-y-2 animate-in fade-in">
                      <div className="flex items-center gap-2">
                        <Label className="text-xs text-gray-400">Analysis Frequency</Label>
                        <FeatureTooltip text="How often to analyze frames. Lower = faster & cheaper. Higher = more accurate." />
                      </div>
                      <Select value={smartFps} onValueChange={setSmartFps} disabled={isFileUploading}>
                        <SelectTrigger className="bg-[#130720] border-white/20 text-white h-9">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-[#1f1035] border-white/20 text-white">
                          <SelectItem value="0.2">Every 5 seconds (fastest, 1.5x credits)</SelectItem>
                          <SelectItem value="0.5">Every 2 seconds (2x credits)</SelectItem>
                          <SelectItem value="1.0">Every 1 second (default, 2x credits)</SelectItem>
                          <SelectItem value="2.0">Every 0.5 seconds (most accurate, 3x credits)</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-gray-500">More frequent analysis = better detection but higher cost</p>
                    </div>
                  )}
                </div>

                {/* Smart Cropping (only shown when framingMode is AUTO_CROP) */}
                {framingMode === 'AUTO_CROP' && (
                  <div className="space-y-4 pt-4 border-t border-white/10">
                    <div className="space-y-0.5">
                      <Label className="text-base text-gray-200">Cropping Style</Label>
                      <div className="text-sm text-gray-400">How to crop the video within Auto mode</div>
                    </div>

                    {/* Mode Selector */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setCropMode('static')}
                        className={`p-3 rounded-lg border text-sm ${cropMode === 'static'
                          ? 'border-purple-500 bg-purple-500/20 text-white'
                          : 'border-white/10 bg-[#130720] text-gray-400 hover:border-white/30'
                          }`}
                        disabled={isFileUploading}
                      >
                        <div className="font-medium">Static Crop</div>
                        <div className="text-xs mt-0.5 opacity-70">Fixed position (free)</div>
                      </button>
                      <FeatureGate
                        featureKey="smart_cropping"
                        tooltip="AI-powered face tracking to keep subjects centered"
                        fallback={
                          <button
                            type="button"
                            className="p-3 rounded-lg border text-sm border-white/10 bg-[#130720] text-gray-500 relative"
                            disabled
                          >
                            <Lock className="absolute top-2 right-2 h-3 w-3" />
                            <div className="font-medium">Dynamic Crop</div>
                            <div className="text-xs mt-0.5 opacity-70">Upgrade to unlock</div>
                          </button>
                        }
                      >
                        <button
                          type="button"
                          onClick={() => setCropMode('dynamic')}
                          className={`p-3 rounded-lg border text-sm ${cropMode === 'dynamic'
                            ? 'border-purple-500 bg-purple-500/20 text-white'
                            : 'border-white/10 bg-[#130720] text-gray-400 hover:border-white/30'
                            }`}
                          disabled={isFileUploading}
                        >
                          <div className="font-medium">Dynamic Crop</div>
                          <div className="text-xs mt-0.5 opacity-70">AI face tracking (10 credits)</div>
                        </button>
                      </FeatureGate>
                    </div>

                    {/* Static Mode: Alignment */}
                    {cropMode === 'static' && (
                      <div className="space-y-2 animate-in fade-in">
                        <Label className="text-xs text-gray-400">Alignment</Label>
                        <div className="grid grid-cols-3 gap-2">
                          {(['left', 'center', 'right'] as const).map(align => (
                            <button
                              key={align}
                              type="button"
                              onClick={() => setCropAlignment(align)}
                              className={`p-2 rounded-lg border text-xs capitalize ${cropAlignment === align
                                ? 'border-purple-500 bg-purple-500/20 text-white'
                                : 'border-white/10 bg-[#130720] text-gray-400'
                                }`}
                              disabled={isFileUploading}
                            >
                              {align === 'left' && '◀ '}
                              {align}
                              {align === 'right' && ' ▶'}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Dynamic Mode: Frame Interval */}
                    {cropMode === 'dynamic' && (
                      <div className="space-y-2 animate-in fade-in">
                        <Label className="text-xs text-gray-400">Re-analyze interval</Label>
                        <Select value={frameInterval} onValueChange={setFrameInterval} disabled={isFileUploading}>
                          <SelectTrigger className="bg-[#130720] border-white/20 text-white h-9">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-[#1f1035] border-white/20 text-white">
                            <SelectItem value="0">Every keyframe (smoothest)</SelectItem>
                            <SelectItem value="2">Every 2 seconds</SelectItem>
                            <SelectItem value="4">Every 4 seconds (recommended)</SelectItem>
                            <SelectItem value="10">Every 10 seconds (faster)</SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-gray-500">Lower intervals = smoother but uses more credits</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Noise Reduction */}
                <div className="space-y-4 pt-4 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="noise-reduction" className="text-base text-gray-200">Noise Reduction</Label>
                      <div className="text-sm text-gray-400">Reduce background noise from audio</div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Switch
                        id="noise-reduction"
                        checked={noiseReduction}
                        onCheckedChange={setNoiseReduction}
                        disabled={isFileUploading}
                      />
                    </div>
                  </div>

                  {noiseReduction && (
                    <div className="pt-2 animate-in fade-in slide-in-from-top-2 duration-200 space-y-2">
                      <Label htmlFor="nr-method" className="text-sm text-gray-300">Method</Label>
                      <Select value={nrMethod} onValueChange={setNrMethod} disabled={isFileUploading}>
                        <SelectTrigger id="nr-method" className="bg-[#130720] border-white/20 text-white h-9 hover:border-white/40">
                          <SelectValue placeholder="Select method" />
                        </SelectTrigger>
                        <SelectContent className="bg-[#1f1035] border-white/20 text-white">
                          <SelectItem value="afftdn">Standard (Fast)</SelectItem>
                          <SelectItem value="arnndn">High Quality (RNNoise) - Slower</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              </div>
            )}




            {/* Messages - Compact single line */}
            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-900/20 border border-red-900/50 rounded-lg text-red-300 text-sm">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                <span className="truncate">{error}</span>
              </div>
            )}

            {success && (
              <div className="flex items-center gap-2 p-3 bg-green-900/20 border border-green-900/50 rounded-lg text-green-300 text-sm">
                <Check className="h-4 w-4 flex-shrink-0" />
                <span>{success}</span>
              </div>
            )}

            {/* Upload Progress Bar (Only for File Upload) */}
            {isFileUploading && (
              <div className="space-y-2 animate-in fade-in">
                <div className="flex justify-between text-sm text-gray-400">
                  <span>{progressStatus}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <Progress value={uploadProgress} className="h-2 bg-gray-800" indicatorClassName="bg-blue-500" />
              </div>
            )}

            <Button
              type="submit"
              className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white h-14 text-lg font-medium shadow-lg shadow-purple-900/20 relative overflow-hidden group transition-all duration-300 transform hover:scale-[1.01]"
              disabled={isFileUploading || (!file && !selectedMedia)}
            >
              {isFileUploading ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Uploading...
                </>
              ) : (
                <div className="flex items-center justify-center gap-4 py-1">
                  <div className="flex items-center gap-2 text-lg">
                    <Sparkles className="w-5 h-5 text-yellow-300" />
                    <span>Generate {numClips} Clips</span>
                  </div>
                  <div className="flex items-center gap-1.5 bg-black/30 px-3 py-1 rounded-full border border-white/10">
                    <Coins className="w-4 h-4 text-amber-400" />
                    <span className="text-sm font-semibold text-amber-100 tracking-wide">
                      {calculateEstimatedCredits()} Credits
                    </span>
                  </div>
                </div>
              )}
            </Button>

          </form>
        </CardContent>
      </Card>

      {/* ACTIVE JOBS QUEUE */}
      {activeJobs.length > 0 && (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-5">
          <h3 className="text-lg font-semibold text-white ml-1">Active Queue</h3>
          {activeJobs.map((job) => (
            <VideoStatusCard key={job.id} jobId={job.id} title={job.title} />
          ))}
        </div>
      )}
    </div>
  );
}
