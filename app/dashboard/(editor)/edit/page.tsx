"use client";
import AutoTranslateSection from "@/components/edit/AutoTranslateSection";
import CropSection from "@/components/edit/CropSection";
import CaptionSection from "@/components/edit/CaptionSection";
import EditSection, { CaptionPreset, PRESET_OPTIONS } from "@/components/edit/EditSection";
import Navbar from "@/components/edit/Navbar";
import Timeline from "@/components/edit/Timeline";
import VideoControls from "@/components/edit/VideoControls";
import VideoPreview from "@/components/edit/VideoPreview";
import RightPanel from "@/components/edit/RightPanel";
import { useSearchParams, useRouter } from "next/navigation";
import { useState, useEffect, useRef, RefObject, Suspense } from "react";
import AudioSection from "@/components/edit/AudioSection";
import TimelineSection from "@/components/edit/TimelineSection";
import LibrarySection from "@/components/edit/LibrarySection";
import PaddingSection from "@/components/edit/PaddingSection";
import { useToast } from "@/hooks/use-toast";
import { Film, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Subtitle {
  startTime: number;
  endTime: number;
  text: string;
}

interface Word {
  word: string;
  start: number;
  end: number;
}

interface Segment {
  id: number;
  start: number;
  end: number;
  text: string;
  words: Word[];
}

interface WordTimestamps {
  text: string;
  segments: Segment[];
}

// Create a client component that uses searchParams
function VideoEditorContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Support both old and new parameter names for compatibility
  const videoUrl = searchParams.get("videoUrl") || searchParams.get("clipUrl");
  const wordTimestampsUrl = searchParams.get("wordTimestampsUrl") || searchParams.get("captionsUrl");
  const videoName = searchParams.get("videoName");

  // Extract IDs for data fetching
  const videoId = searchParams.get("videoId");
  const clipId = searchParams.get("clipId"); // NEW: Clip ID for fetching caption data

  // DEBUG: Log all URL params at startup
  console.log("[Editor] URL params:", {
    videoUrl: videoUrl?.slice(0, 50),
    wordTimestampsUrl: wordTimestampsUrl?.slice(0, 50),
    videoId,
    clipId,
    clipStartTime: searchParams.get("clipStartTime"),
    clipEndTime: searchParams.get("clipEndTime")
  });

  // Clip timing for caption offset (if editing a clip vs full video)
  const [clipStartTime, setClipStartTime] = useState(parseFloat(searchParams.get("clipStartTime") || "0"));
  const [clipEndTime, setClipEndTime] = useState(parseFloat(searchParams.get("clipEndTime") || "0"));
  const isClip = clipStartTime > 0 || clipEndTime > 0;

  const [videoTitle, setVideoTitle] = useState(searchParams.get("videoName") || "Untitled Video");
  const [videoSrc, setVideoSrc] = useState<string>("");
  const [isYoutube, setIsYoutube] = useState(false);
  const [selectedTool, setSelectedTool] = useState("timeline"); // Default to timeline

  // Audio State
  const [videoVolume, setVideoVolume] = useState(1.0);
  const [musicVolume, setMusicVolume] = useState(0.5);
  const [musicTrack, setMusicTrack] = useState<{ url: string; title: string } | null>(null);
  const [musicTrim, setMusicTrim] = useState<[number, number]>([0, 100]); // Percentage
  const [musicOffset, setMusicOffset] = useState(0); // Seconds

  const [fetchedWordTimestampsUrl, setFetchedWordTimestampsUrl] = useState<string | null>(null);
  // Prioritize fetching from API (which supports romanization info) over URL param (which might be stale/native)
  const activeTimestampsUrl = fetchedWordTimestampsUrl || wordTimestampsUrl;

  const [subtitles, setSubtitles] = useState<Subtitle[]>([]);
  const [wordTimestampsData, setWordTimestampsData] = useState<any>(null);
  const [selectedPreset, setSelectedPreset] = useState<CaptionPreset | null>(
    PRESET_OPTIONS.find(p => p.id === 'minimal') || null
  );
  const videoRef = useRef<HTMLVideoElement>(null) as RefObject<HTMLVideoElement>;

  const [isLoading, setIsLoading] = useState(false);
  const [isCaptionsLoading, setIsCaptionsLoading] = useState(false);
  const [captionsError, setCaptionsError] = useState<string | null>(null);

  const [videoMetadata, setVideoMetadata] = useState<{
    title?: string;
    hook?: string;
    highlights?: string;
  }>({});

  // Padding configuration state
  const [paddingConfig, setPaddingConfig] = useState({
    topColor: "#000000",
    bottomColor: "#000000",
    topText: { content: "", fontFamily: "Inter, sans-serif", fontSize: 24, fontColor: "#ffffff", bold: false, italic: false },
    bottomText: { content: "", fontFamily: "Inter, sans-serif", fontSize: 24, fontColor: "#ffffff", bold: false, italic: false }
  });

  // Draggable text overlays
  interface TextOverlay {
    id: string;
    content: string;
    x: number; // percentage 0-100
    y: number; // percentage 0-100
    fontFamily: string;
    fontSize: number;
    fontColor: string;
    bold: boolean;
    italic: boolean;
  }
  const [textOverlays, setTextOverlays] = useState<TextOverlay[]>([]);

  useEffect(() => {
    const loadVideoByUrl = () => {
      if (videoUrl) {
        setVideoSrc(decodeURIComponent(videoUrl));
        setIsYoutube(videoUrl.includes("youtube.com") || videoUrl.includes("youtu.be"));
      }
    };

    const loadVideoById = async () => {
      if (!videoId || videoUrl) return;

      setIsLoading(true);
      try {
        const res = await fetch(`/api/videos/${videoId}`);
        if (res.ok) {
          const data = await res.json();
          console.log("[Editor] Loaded Video Data:", data);
          if (data.originalUrl) {
            setVideoSrc(data.originalUrl);
            setIsYoutube(data.originalUrl.includes("youtube.com") || data.originalUrl.includes("youtu.be"));
            if (data.title) setVideoTitle(data.title);

            // Set clip start time if available
            if (data.clipStartTime) {
              setClipStartTime(data.clipStartTime);
            }

            // Set metadata (hook, highlights)
            if (data.metadata) {
              setVideoMetadata(data.metadata);
            }

            // Set timestamp URL to trigger effect loading
            // Use romanizedText if user selected 'roman' scriptType, otherwise use original
            const scriptType = data.scriptType as string | undefined;
            const romanizedUrl = data.romanizedText as string | undefined;

            if (scriptType === 'roman' && romanizedUrl) {
              console.log("[Editor] Using romanized captions:", romanizedUrl);
              setFetchedWordTimestampsUrl(romanizedUrl);
            } else if (data.wordTimestampUrl) {
              console.log("Found timestamps in API data:", data.wordTimestampUrl);
              setFetchedWordTimestampsUrl(data.wordTimestampUrl);
            }
          }
        } else {
          console.error("Failed to fetch video by ID");
        }
      } catch (e) {
        console.error("Error fetching video details:", e);
      } finally {
        setIsLoading(false);
      }
    };

    // NEW: Load clip details by clipId to get caption URL
    const loadClipById = async () => {
      if (!clipId) return;

      console.log("[Editor] Loading clip by ID:", clipId);
      try {
        const res = await fetch(`/api/clips/${clipId}`);
        if (res.ok) {
          const data = await res.json();
          console.log("[Editor] Loaded Clip Data:", data);

          // Set caption URL from clip data
          // Check for romanized text preference from parent video
          const scriptType = data.scriptType as string | undefined;
          const romanizedUrl = data.romanizedText as string | undefined;

          if (scriptType === 'roman' && romanizedUrl) {
            console.log("[Editor] Using romanized captions for clip:", romanizedUrl);
            setFetchedWordTimestampsUrl(romanizedUrl);
          } else if (data.wordTimestampUrl) {
            console.log("[Editor] Found wordTimestampUrl in clip data:", data.wordTimestampUrl);
            setFetchedWordTimestampsUrl(data.wordTimestampUrl);
          } else if (data.subtitleUrl) {
            console.log("[Editor] Found subtitleUrl in clip data:", data.subtitleUrl);
            setFetchedWordTimestampsUrl(data.subtitleUrl);
          } else {
            console.warn("[Editor] Clip has no caption URL:", data);
          }

          // Set title if available
          if (data.title) {
            setVideoTitle(data.title);
          }

          // Set video metadata (title, hook, highlights) for padding text variables
          setVideoMetadata({
            title: data.title || '',
            hook: data.hook || '',
            highlights: data.highlights || ''
          });

          // Pre-fill padding config if clip has saved text/colors
          if (data.title || data.hook) {
            setPaddingConfig(prev => ({
              ...prev,
              topText: { ...prev.topText, content: data.title || prev.topText.content },
              bottomText: { ...prev.bottomText, content: data.hook || prev.bottomText.content }
            }));
          }

        } else {
          console.error("[Editor] Failed to fetch clip by ID:", res.status);
        }
      } catch (e) {
        console.error("[Editor] Error fetching clip details:", e);
      }
    };

    if (videoUrl) {
      loadVideoByUrl();
      // Also try to load clip data if we have clipId (for caption URL)
      if (clipId) {
        loadClipById();
      }
    } else if (videoId) {
      loadVideoById();
    }
  }, [videoUrl, videoId, clipId]);

  // Load Music from Params
  useEffect(() => {
    const mUrl = searchParams.get("musicUrl");
    const mTitle = searchParams.get("musicTitle");
    if (mUrl) {
      setMusicTrack({ url: mUrl, title: mTitle || "Added Music" });
      // Switch to audio tab to show it
      setSelectedTool("audio");
      toast({ title: "Music Added", description: `Added "${mTitle || 'track'}" to your video.` });
    }
  }, [searchParams]);

  console.log("active timestamps url:", activeTimestampsUrl);

  // Parse word timestamps JSON into the subtitle format needed by the UI
  const parseWordTimestamps = (data: any, preset?: CaptionPreset | null, customClipStart?: number): Subtitle[] => {
    try {
      if (!data.segments || !Array.isArray(data.segments)) {
        console.error("Invalid word timestamps format: missing segments array");
        return [];
      }

      const subtitles: Subtitle[] = [];
      const wordsPerLine = preset?.wordsPerLine || 4; // Use preset setting or default to 4

      // Determine effective clip timing
      const effectiveClipStart = customClipStart !== undefined ? customClipStart : clipStartTime;
      const effectiveClipEnd = clipEndTime;
      const effectiveIsClip = effectiveClipStart > 0 || effectiveClipEnd > 0;

      // Process each segment
      data.segments.forEach((segment: any) => {
        // Only process if the segment has words array
        if (segment.words && Array.isArray(segment.words)) {
          const words = segment.words;

          // Group words into chunks based on wordsPerLine setting
          for (let i = 0; i < words.length; i += wordsPerLine) {
            const wordChunk = words.slice(i, Math.min(i + wordsPerLine, words.length));
            if (wordChunk.length === 0) continue;

            // Get start time from first word and end time from last word
            let startTime = Number(wordChunk[0].start);
            let endTime = Number(wordChunk[wordChunk.length - 1].end);

            // Validate timestamps
            if (isNaN(startTime)) startTime = 0;
            if (isNaN(endTime)) endTime = startTime + 0.5;

            // If editing a clip, offset timestamps and filter
            if (effectiveIsClip) {
              // Skip captions outside the clip range
              if ((effectiveClipEnd > 0 && endTime < effectiveClipStart) || (effectiveClipEnd > 0 && startTime > effectiveClipEnd)) {
                continue;
              }
              // Offset timestamps so clip starts at 0
              startTime = Math.max(0, startTime - effectiveClipStart);
              endTime = endTime - effectiveClipStart;
            }

            // Create text by joining the words
            const text = wordChunk.map((w: any) => w.word).join(' ');

            // Add to subtitles array
            subtitles.push({
              startTime,
              endTime,
              text
            });
          }
        } else {
          // Fallback if words array is missing or invalid
          let start = Number(segment.start);
          let end = Number(segment.end);

          if (isNaN(start)) start = 0;
          if (isNaN(end)) end = start + 2.0;

          if (effectiveIsClip) {
            if ((effectiveClipEnd > 0 && end < effectiveClipStart) || (effectiveClipEnd > 0 && start > effectiveClipEnd)) return;
            start = Math.max(0, start - effectiveClipStart);
            end = end - effectiveClipStart;
          }

          subtitles.push({
            startTime: start,
            endTime: end,
            text: segment.text || ""
          });
        }
      });

      // Sort subtitles by start time
      subtitles.sort((a, b) => a.startTime - b.startTime);

      return subtitles;
    } catch (error) {
      console.error("Error parsing word timestamps:", error);
      return [];
    }
  };

  // Load and parse the word timestamps JSON file
  const loadWordTimestamps = async () => {
    setCaptionsError(null);

    console.log("[Captions Debug] loadWordTimestamps called");
    console.log("[Captions Debug] wordTimestampsUrl from URL param:", wordTimestampsUrl);
    console.log("[Captions Debug] fetchedWordTimestampsUrl from API:", fetchedWordTimestampsUrl);
    console.log("[Captions Debug] activeTimestampsUrl (combined):", activeTimestampsUrl);
    console.log("[Captions Debug] videoId:", videoId);
    console.log("[Captions Debug] isLoading:", isLoading);

    // If we have data but logic/preset changed, just re-parse
    if (wordTimestampsData && activeTimestampsUrl) {
      console.log("[Captions Debug] Re-parsing existing timestamp data with preset:", selectedPreset?.id);
      const parsedSubtitles = parseWordTimestamps(wordTimestampsData, selectedPreset);
      setSubtitles(parsedSubtitles);
      return;
    }

    if (!activeTimestampsUrl) {
      console.log("[Captions Debug] No activeTimestampsUrl available");
      // If we're on the edit page and expected captions but don't have URL, maybe it's still processing?
      if (!isLoading && videoId && !fetchedWordTimestampsUrl) {
        const errorMsg = "No captions URL found. The video may not have been transcribed yet.";
        console.error("[Captions Debug]", errorMsg);
        setCaptionsError(errorMsg);
        toast({
          variant: "destructive",
          title: "No Captions Available",
          description: "This clip doesn't have caption data. Try regenerating with auto-captions enabled."
        });
      } else if (!isLoading && !videoId && !wordTimestampsUrl) {
        console.log("[Captions Debug] No videoId and no wordTimestampsUrl in URL params - cannot load captions");
        setCaptionsError("No caption source available.");
      }
      return;
    }

    try {
      setIsCaptionsLoading(true);
      const decodedUrl = decodeURIComponent(activeTimestampsUrl);
      console.log("[Captions Debug] Fetching captions from:", decodedUrl);

      const response = await fetch(decodedUrl);
      console.log("[Captions Debug] Fetch response status:", response.status);

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error');
        console.error("[Captions Debug] Fetch failed:", response.status, errorText);
        throw new Error(`Failed to load captions: HTTP ${response.status}`);
      }

      const jsonData = await response.json();
      console.log("[Captions Debug] Received JSON data");
      console.log("[Captions Debug] Has segments:", !!jsonData.segments);
      console.log("[Captions Debug] Segment count:", jsonData.segments?.length || 0);

      if (!jsonData.segments || jsonData.segments.length === 0) {
        throw new Error("Caption file is empty or has no segments");
      }

      // Store the original word timestamps data
      setWordTimestampsData(jsonData);

      // Parse word timestamps to the subtitle format using the selected preset
      const parsedSubtitles = parseWordTimestamps(jsonData, selectedPreset);
      console.log("[Captions Debug] Parsed subtitles count:", parsedSubtitles.length);
      setSubtitles(parsedSubtitles);
      setIsCaptionsLoading(false);

      // Success toast
      toast({
        title: "Captions Loaded",
        description: `Loaded ${parsedSubtitles.length} caption segments.`
      });

    } catch (error: any) {
      console.error("[Captions Debug] Error loading word timestamps:", error);
      const errorMsg = error.message || "Failed to load captions";
      setCaptionsError(errorMsg);
      setIsCaptionsLoading(false);

      // Show error toast
      toast({
        variant: "destructive",
        title: "Caption Loading Failed",
        description: errorMsg
      });
    }
  };

  useEffect(() => {
    loadWordTimestamps();
  }, [activeTimestampsUrl, selectedPreset, clipStartTime]); // Added clipStartTime dependence

  // Also load captions when caption tab is selected (redundant but safe)
  useEffect(() => {
    if (selectedTool === 'caption' && subtitles.length === 0 && activeTimestampsUrl) {
      loadWordTimestamps();
    }
  }, [selectedTool, activeTimestampsUrl]);


  // Handle editing of subtitle text
  const handleSubtitleEdit = (index: number, newText: string) => {
    if (!wordTimestampsData || !subtitles[index]) return;

    console.log(`Editing subtitle ${index} from "${subtitles[index].text}" to "${newText}"`);

    // Create a deep copy of the data to avoid mutating state directly
    const updatedData = JSON.parse(JSON.stringify(wordTimestampsData));

    // Find the matching segment and words in the JSON structure
    const subtitle = subtitles[index];
    const startTime = subtitle.startTime;
    const endTime = subtitle.endTime;

    // Update the text in the wordTimestampsData
    for (const segment of updatedData.segments) {
      // Find words within this time range
      if (segment.words && Array.isArray(segment.words)) {
        const wordsInRange = segment.words.filter(
          (word: any) => word.start >= startTime && word.end <= endTime
        );

        if (wordsInRange.length > 0) {
          console.log(`Found ${wordsInRange.length} words to update in segment`);

          // If this segment contains words in our subtitle range
          const words = newText.split(' ');
          const wordCount = Math.min(wordsInRange.length, words.length);

          // Update words that match our range
          for (let i = 0; i < wordCount; i++) {
            console.log(`Updating word ${i} from "${wordsInRange[i].word}" to "${words[i]}"`);
            wordsInRange[i].word = words[i];
          }

          // If fewer new words than original words
          if (words.length < wordsInRange.length) {
            // Set remaining words to empty
            for (let i = words.length; i < wordsInRange.length; i++) {
              wordsInRange[i].word = '';
            }
          }
        }
      }
    }

    // Update the wordTimestampsData state
    console.log("Setting updated word timestamps data", updatedData);
    setWordTimestampsData(updatedData);

    // Also update the subtitles array to reflect changes immediately in the UI
    const updatedSubtitles = [...subtitles];
    updatedSubtitles[index] = {
      ...updatedSubtitles[index],
      text: newText
    };
    setSubtitles(updatedSubtitles);
  };

  // Handle preset selection from EditSection
  const handlePresetChange = (preset: CaptionPreset) => {
    console.log("Preset changed:", preset);
    setSelectedPreset(preset);

    // If we have word timestamps data, reparse it with the new preset
    if (wordTimestampsData) {
      // Reparse with the new preset's wordsPerLine setting
      const parsedSubtitles = parseWordTimestamps(wordTimestampsData, preset);
      setSubtitles(parsedSubtitles);
    }
  };

  const handleCutVideo = (start: number, end: number) => {
    // Handle video cutting logic here
    console.log(`Cut video from ${start} to ${end}`);
  };

  const handleAddMusic = () => {
    // Redirect to music page with current video context
    const currentParams = new URLSearchParams(searchParams.toString());
    router.push(`/dashboard/enhance/music?${currentParams.toString()}`);
  };

  // --- DRAG & DROP & UPLOAD LOGIC ---
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('video/')) {
      await handleFileUpload(file);
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!file) return;

    try {
      setIsUploading(true);
      toast({ title: "Uploading Video", description: "Please wait while we prepare your workspace..." });

      // 1. Get Metadata
      const video = document.createElement('video');
      video.preload = 'metadata';

      const metadata = await new Promise<{ duration: number, width: number, height: number }>((resolve, reject) => {
        video.onloadedmetadata = () => {
          window.URL.revokeObjectURL(video.src);
          resolve({ duration: video.duration, width: video.videoWidth, height: video.videoHeight });
        };
        video.onerror = () => reject("Failed to load video metadata");
        video.src = window.URL.createObjectURL(file);
      });

      // 2. Upload
      const { uploadVideoOnly } = await import("@/lib/api");

      const res = await uploadVideoOnly(file, (p) => { }, metadata);

      if (res.ok) {
        const data = await res.json();
        if (data.success && data.video?.id) {
          toast({ title: "Success", description: "Video uploaded! Loading editor..." });
          // Reload editor with new video ID
          router.push(`/dashboard/edit?videoId=${data.video.id}`);
          setVideoSrc(window.URL.createObjectURL(file)); // Optimistic load
        } else {
          throw new Error(data.error || "Upload failed");
        }
      } else {
        throw new Error("Upload failed");
      }

    } catch (error: any) {
      console.error(error);
      toast({ title: "Error", description: error.message || "Failed to upload video", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  // If no video is loaded, show the upload screen
  const showUploadScreen = !videoSrc && !isLoading;

  if (showUploadScreen) {
    return (
      <div
        className="bg-[#0a0118] h-screen flex flex-col items-center justify-center p-8 relative"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className={`
                    w-full max-w-2xl h-96 border-4 border-dashed rounded-3xl flex flex-col items-center justify-center gap-6 transition-all
                    ${isDragging ? 'border-purple-500 bg-purple-500/10 scale-105' : 'border-white/10 hover:border-white/20 hover:bg-white/5'}
                `}>
          {isUploading ? (
            <div className="flex flex-col items-center animate-in fade-in">
              <div className="w-16 h-16 rounded-full border-4 border-white/10 border-t-purple-500 animate-spin mb-4" />
              <h3 className="text-xl font-bold text-white">Uploading Video...</h3>
              <p className="text-gray-400">Preparing your editor workspace</p>
            </div>
          ) : (
            <>
              <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center">
                <Film className="w-10 h-10 text-gray-400" />
              </div>
              <div className="text-center space-y-2">
                <h2 className="text-2xl font-bold text-white">Upload a Video to Start Editing</h2>
                <p className="text-gray-400">Drag and drop your video file anywhere here</p>
              </div>
              <Button
                variant="secondary"
                size="lg"
                className="mt-4"
                onClick={() => document.getElementById('editor-upload-input')?.click()}
              >
                <UploadCloud className="w-5 h-5 mr-2" />
                Browse Files
              </Button>
              <input
                id="editor-upload-input"
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
              />
            </>
          )}
        </div>

        {/* Global Overlay when dragging file over window but not yet dropped */}
        {isDragging && !isUploading && (
          <div className="absolute inset-0 bg-black/80 z-50 flex items-center justify-center backdrop-blur-sm pointer-events-none">
            <div className="text-center animate-bounce">
              <UploadCloud className="w-24 h-24 text-purple-500 mx-auto mb-4" />
              <h2 className="text-3xl font-bold text-white">Drop Video Here</h2>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="bg-[#0a0118] h-screen flex flex-col overflow-hidden text-white relative"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag Overlay for Main Editor */}
      {isDragging && (
        <div className="absolute inset-0 bg-purple-600/20 z-[100] border-4 border-purple-500 border-dashed m-4 rounded-3xl flex items-center justify-center backdrop-blur-sm pointer-events-none">
          <div className="bg-black/80 p-8 rounded-2xl flex flex-col items-center">
            <UploadCloud className="w-16 h-16 text-purple-400 mb-4" />
            <h3 className="text-2xl font-bold">Drop needed to replace video</h3>
          </div>
        </div>
      )}

      {/* Uploading Overlay */}
      {isUploading && (
        <div className="absolute inset-0 bg-black/90 z-[100] flex items-center justify-center backdrop-blur-md">
          <div className="flex flex-col items-center">
            <div className="w-16 h-16 rounded-full border-4 border-white/10 border-t-purple-500 animate-spin mb-4" />
            <h3 className="text-xl font-bold text-white">Processing New Video...</h3>
          </div>
        </div>
      )}

      <Navbar
        selectedTool={selectedTool}
        setSelectedTool={setSelectedTool}
        videoTitle={videoTitle}
        videoSrc={videoSrc}
        wordTimestampsUrl={wordTimestampsUrl ? decodeURIComponent(wordTimestampsUrl) : undefined}
        selectedPreset={selectedPreset}
        wordTimestampsData={wordTimestampsData}
        clipStartTime={clipStartTime}
        videoVolume={videoVolume}
        musicTrack={musicTrack}
        musicVolume={musicVolume}
        musicTrim={musicTrim}
        musicOffset={musicOffset}
        paddingConfig={paddingConfig}
        textOverlays={textOverlays}
        videoMetadata={videoMetadata}
      />

      {/* Main Workspace (Middle Section) */}
      <div className="flex flex-1 overflow-hidden relative">

        {/* LEFT: Tool Content Panel */}
        <div className="w-80 bg-[#130720] border-r border-white/10 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto">
            {/* Conditional rendering based on selected top nav tool */}
            {selectedTool === "crop" && <CropSection />}
            {selectedTool === "library" && (
              <LibrarySection
                onSelectVideo={(url, id) => {
                  window.location.href = `/dashboard/edit?videoId=${id}`;
                }}
              />
            )}
            {selectedTool === "caption" && (
              <CaptionSection
                subtitles={subtitles}
                onSubtitleEdit={handleSubtitleEdit}
                onReload={loadWordTimestamps}
                isLoading={isCaptionsLoading}
                error={captionsError}
                videoId={videoId}
                clipId={clipId}
                onTranscriptionComplete={(url) => {
                  setFetchedWordTimestampsUrl(url);
                  loadWordTimestamps();
                }}
              />
            )}
            {selectedTool === "padding" && (
              <PaddingSection
                paddingConfig={paddingConfig}
                onConfigChange={setPaddingConfig}
              />
            )}
            {selectedTool === "translate" && <AutoTranslateSection />}
            {selectedTool === "timeline" && <TimelineSection />}
            {selectedTool === "audio" && (
              <AudioSection
                videoVolume={videoVolume}
                setVideoVolume={setVideoVolume}
                musicVolume={musicVolume}
                setMusicVolume={setMusicVolume}
                onAddMusic={handleAddMusic}
                musicTrack={musicTrack}
                onRemoveMusic={() => setMusicTrack(null)}
                musicTrim={musicTrim}
                setMusicTrim={setMusicTrim}
                musicOffset={musicOffset}
                setMusicOffset={setMusicOffset}
                videoDuration={60}
              />
            )}
          </div>
        </div>

        {/* CENTER: Preview Area */}
        <div className="flex-1 bg-black/50 flex items-center justify-center relative p-8">
          <VideoPreview
            videoUrl={videoSrc}
            selectedPreset={selectedPreset || PRESET_OPTIONS.find((p: CaptionPreset) => p.id === 'basic')!}
            wordTimestampsUrl={activeTimestampsUrl ? decodeURIComponent(activeTimestampsUrl) : undefined}
            videoRef={videoRef}
            wordTimestampsData={wordTimestampsData}
            timestampOffset={clipStartTime}
            // Music Props
            musicTrack={musicTrack}
            musicVolume={musicVolume}
            musicTrim={musicTrim}
            musicOffset={musicOffset}
            videoVolume={videoVolume}
            metadata={videoMetadata}
            paddingConfig={paddingConfig}
          />
        </div>

        {/* RIGHT: Dynamic Properties Panel */}
        <div className="w-0 md:w-[420px] bg-[#130720] border-l border-white/10 shadow-sm flex-shrink-0 z-20 hidden md:block">
          <RightPanel
            selectedType={selectedTool === 'caption' ? 'caption' : 'video'}
            onPresetChange={handlePresetChange}
            selectedPreset={selectedPreset}
          />
        </div>
      </div>

      {/* BOTTOM: Timeline */}
      <div className="h-72 bg-[#130720] border-t border-white/10 z-30 flex-shrink-0 flex flex-col">
        <div className="flex-none p-2 border-b border-white/5 bg-black/20">
          <VideoControls videoRef={videoRef} />
        </div>
        <div className="flex-1 overflow-hidden">
          <Timeline
            videoUrl={videoSrc}
            subtitles={subtitles}
            onCutVideo={handleCutVideo}
            videoRef={videoRef}
          />
        </div>
      </div>
    </div>
  );
}

// Wrap the component with Suspense in the default export
export default function VideoEditor() {
  return (
    <Suspense fallback={<div className="p-4">Loading editor...</div>}>
      <VideoEditorContent />
    </Suspense>
  );
}
