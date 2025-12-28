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
import { Film, UploadCloud, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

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
  const [videoDuration, setVideoDuration] = useState(0); // Video Duration in seconds

  // Editor State
  const [activeTimestampsUrl, setActiveTimestampsUrl] = useState<string | null>(null);
  const [loadedTimestampsUrl, setLoadedTimestampsUrl] = useState<string | null>(null); // Track which URL is currently loaded
  const [wordTimestampsData, setWordTimestampsData] = useState<any>(null);

  // Script Type Strategy: 'auto' means use whatever is default/best. 'native' or 'roman' forces choice.
  // We initialize to 'roman' if available, otherwise 'native'.
  const [activeScriptType, setActiveScriptType] = useState<'native' | 'roman'>('roman');
  const [availableScripts, setAvailableScripts] = useState<{ native: boolean; roman: boolean }>({ native: true, roman: false });

  const [subtitles, setSubtitles] = useState<Subtitle[]>([]);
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

        // Load metadata for duration if possible
        const vid = document.createElement('video');
        vid.preload = 'metadata';
        vid.onloadedmetadata = () => setVideoDuration(vid.duration);
        vid.src = decodeURIComponent(videoUrl);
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
            if (data.duration) setVideoDuration(data.duration); // Set duration from DB if available
            if (data.title) setVideoTitle(data.title);

            // Set clip start time if available
            if (data.clipStartTime) {
              setClipStartTime(data.clipStartTime);
            }

            // Set metadata (hook, highlights)
            if (data.metadata) {
              setVideoMetadata(data.metadata);
            }

            // Determine script availability and selected URL
            let timestampsUrl = null;
            const nativeUrl = data.wordTimestampUrl || data.subtitleUrl;
            const romanUrl = data.romanizedText;

            setAvailableScripts({
              native: !!nativeUrl,
              roman: !!romanUrl
            });

            // Smart Selection Logic
            if (activeScriptType === 'roman' && romanUrl) {
              timestampsUrl = romanUrl;
            } else {
              // Fallback to native if roman requested but missing, or if native requested
              timestampsUrl = nativeUrl;
              if (activeScriptType === 'roman' && !romanUrl) {
                console.log("Roman script requested but not available, falling back to Native");
                setActiveScriptType('native');
              }
            }

            console.log(`[Editor] final timestampsUrl: ${timestampsUrl} (Type: ${activeScriptType})`);

            if (timestampsUrl) {
              setActiveTimestampsUrl(timestampsUrl);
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
          const clipData = await res.json();
          console.log("[Editor] Loaded Clip Data:", clipData);

          // Fetch parent video data to get romanized text if clip doesn't have it directly
          let videoData = null;
          if (clipData.videoId) {
            const videoRes = await fetch(`/api/videos/${clipData.videoId}`);
            if (videoRes.ok) {
              videoData = await videoRes.json();
            }
          }

          // Determine script availability and selected URL
          let timestampsUrl = null;
          let romanUrl = null;
          let nativeUrl = null;

          if (clipData) {
            nativeUrl = clipData.wordTimestampUrl || clipData.subtitleUrl;
            // Clips might inherit romanized text from video or have their own (if we implemented per-clip romanization, which orchestrator does copy)
            romanUrl = clipData.romanizedText || (videoData as any)?.romanizedText;
          } else if (videoData) {
            nativeUrl = videoData.wordTimestampUrl || videoData.subtitleUrl;
            romanUrl = (videoData as any)?.romanizedText;
          }

          setAvailableScripts({
            native: !!nativeUrl,
            roman: !!romanUrl
          });

          // Smart Selection Logic
          if (activeScriptType === 'roman' && romanUrl) {
            timestampsUrl = romanUrl;
          } else {
            // Fallback to native if roman requested but missing, or if native requested
            timestampsUrl = nativeUrl;
            if (activeScriptType === 'roman' && !romanUrl) {
              console.log("Roman script requested but not available, falling back to Native");
              setActiveScriptType('native');
            }
          }

          console.log(`[Editor] final timestampsUrl: ${timestampsUrl} (Type: ${activeScriptType})`);

          if (timestampsUrl) {
            setActiveTimestampsUrl(timestampsUrl);
          }

          // Set title if available
          if (clipData.title) {
            setVideoTitle(clipData.title);
          }

          // Set video metadata (title, hook, highlights) for padding text variables
          setVideoMetadata({
            title: clipData.title || '',
            hook: clipData.hook || '',
            highlights: clipData.highlights || ''
          });

          // Pre-fill padding config if clip has saved text/colors
          if (clipData.title || clipData.hook) {
            setPaddingConfig(prev => ({
              ...prev,
              topText: { ...prev.topText, content: clipData.title || prev.topText.content },
              bottomText: { ...prev.bottomText, content: clipData.hook || prev.bottomText.content }
            }));
          }

          // *** CRITICAL: Set clip start/end times for CaptionRenderer offset ***
          if (clipData.startTime !== undefined) {
            console.log("[Editor] Setting clipStartTime from clip data:", clipData.startTime);
            setClipStartTime(clipData.startTime);
          }
          if (clipData.endTime !== undefined) {
            console.log("[Editor] Setting clipEndTime from clip data:", clipData.endTime);
            setClipEndTime(clipData.endTime);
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
  }, [videoUrl, videoId, clipId, activeScriptType]); // Added activeScriptType so checking available scripts re-runs if type changes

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

      console.log("[Parse Debug] Clip filtering values:", {
        effectiveClipStart,
        effectiveClipEnd,
        effectiveIsClip,
        clipStartTimeState: clipStartTime,
        clipEndTimeState: clipEndTime
      });

      // Process each segment
      data.segments.forEach((segment: any, segmentIndex: number) => {
        // Early segment-level filtering: skip entire segments outside clip range
        if (effectiveIsClip) {
          const segEnd = Number(segment.end);
          const segStart = Number(segment.start);

          // Skip segment if it ends before clip starts
          if (!isNaN(segEnd) && segEnd < effectiveClipStart) {
            return; // Skip this entire segment
          }
          // Skip segment if it starts after clip ends
          if (!isNaN(segStart) && effectiveClipEnd > 0 && segStart > effectiveClipEnd) {
            return; // Skip this entire segment
          }
        }

        // Only process if the segment has words array
        if (segment.words && Array.isArray(segment.words)) {
          const words = segment.words;

          // Group words into chunks based on wordsPerLine setting
          for (let i = 0; i < words.length; i += wordsPerLine) {
            const wordChunk = words.slice(i, Math.min(i + wordsPerLine, words.length));
            if (wordChunk.length === 0) continue;

            // Get start time from first word and end time from last word
            const first = wordChunk[0];
            const last = wordChunk[wordChunk.length - 1];

            // Robust parsing
            let startTime = Number(first.start !== undefined ? first.start : first.start_time);
            let endTime = Number(last.end !== undefined ? last.end : last.end_time);

            // Debug first chunk of first segment
            if (subtitles.length === 0 && startTime === 0 && isNaN(Number(first.start))) {
              console.log("[Parse Debug] Failed to parse start time:", first);
            }

            // Validate timestamps
            if (isNaN(startTime)) startTime = 0;
            if (isNaN(endTime)) endTime = startTime + 0.5;

            // If editing a clip, offset timestamps and filter
            if (effectiveIsClip) {
              // Skip captions that end before clip starts
              if (endTime < effectiveClipStart) {
                continue;
              }
              // Skip captions that start after clip ends (only if we have an end time)
              if (effectiveClipEnd > 0 && startTime > effectiveClipEnd) {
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
            // Skip captions that end before clip starts
            if (end < effectiveClipStart) return;
            // Skip captions that start after clip ends (only if we have an end time)
            if (effectiveClipEnd > 0 && start > effectiveClipEnd) return;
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
    console.log("[Captions Debug] activeTimestampsUrl:", activeTimestampsUrl);

    // If we have data but logic/preset changed, just re-parse
    // Fix: Ensure we re-fetch if the URL has changed (e.g. upgraded from Native to Roman)
    if (wordTimestampsData && activeTimestampsUrl && activeTimestampsUrl === loadedTimestampsUrl) {
      console.log("[Captions Debug] Re-parsing existing timestamp data with preset:", selectedPreset?.id);
      const parsedSubtitles = parseWordTimestamps(wordTimestampsData, selectedPreset);
      setSubtitles(parsedSubtitles);
      return;
    }

    if (!activeTimestampsUrl) {
      // Only show error if we expected to load but couldn't
      if ((videoId || clipId) && !isLoading) {
        console.warn("[Captions Debug] No activeTimestampsUrl available despite video/clip ID present");
      }
      return;
    }

    try {
      setIsCaptionsLoading(true);
      const decodedUrl = decodeURIComponent(activeTimestampsUrl);
      console.log("[Captions Debug] Fetching captions from:", decodedUrl);

      const response = await fetch(decodedUrl);
      if (!response.ok) {
        throw new Error(`Failed to load captions: HTTP ${response.status}`);
      }

      const jsonData = await response.json();

      if (!jsonData.segments || jsonData.segments.length === 0) {
        throw new Error("Caption file is empty or has no segments");
      }

      // Store the original word timestamps data
      console.log("[Captions Debug] Raw JSON received:", JSON.stringify(jsonData.segments?.[0], null, 2));
      setWordTimestampsData(jsonData);
      setLoadedTimestampsUrl(activeTimestampsUrl); // Mark this URL as loaded

      // Parse word timestamps to the subtitle format using the selected preset
      const parsedSubtitles = parseWordTimestamps(jsonData, selectedPreset);
      console.log("[Captions Debug] First parsed subtitle:", parsedSubtitles[0]);
      setSubtitles(parsedSubtitles);
      setIsCaptionsLoading(false);

      // Success toast
      toast({
        title: "Captions Loaded",
        description: `Loaded ${parsedSubtitles.length} caption segments.`
      });

    } catch (error: any) {
      console.error("[Captions Debug] Error loading word timestamps:", error);
      setCaptionsError(error.message || "Failed to load captions");
      setIsCaptionsLoading(false);

      toast({
        variant: "destructive",
        title: "Caption Loading Failed",
        description: error.message || "Failed to load captions"
      });
    }
  };

  useEffect(() => {
    loadWordTimestamps();
  }, [activeTimestampsUrl, selectedPreset, clipStartTime, activeScriptType]); // Added activeScriptType dependence to reload on toggle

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
          // If this segment contains words in our subtitle range
          const words = newText.split(' ');
          const wordCount = Math.min(wordsInRange.length, words.length);

          // Update words that match our range
          for (let i = 0; i < wordCount; i++) {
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
    console.log("Setting updated word timestamps data");
    setWordTimestampsData(updatedData);

    // Also update the subtitles array to reflect changes immediately in the UI
    const updatedSubtitles = [...subtitles];
    updatedSubtitles[index] = {
      ...updatedSubtitles[index],
      text: newText
    };
    setSubtitles(updatedSubtitles);

    // SAVE TO BACKEND (New Logic)
    saveCaptionsToBackend(updatedData.segments);
  };

  const saveCaptionsToBackend = async (segments: any[]) => {
    try {
      const res = await fetch('/api/captions/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoId: videoId,
          clipId: clipId,
          segments: segments,
          urlType: activeScriptType
        })
      });

      if (!res.ok) {
        const err = await res.json();
        toast({ title: 'Error saving captions', description: err.error, variant: 'destructive' });
      } else {
        console.log("Captions saved to disk successfully");
      }
    } catch (e) {
      console.error("Failed to save captions", e);
      toast({ title: 'Save Error', description: 'Could not persist caption changes.', variant: 'destructive' });
    }
  }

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
          setVideoDuration(video.duration); // Update state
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
          toast({ title: "Error", description: data.error || "Upload failed", variant: "destructive" });
        }
      } else {
        toast({ title: "Error", description: "Upload failed", variant: "destructive" });
      }

    } catch (e: any) {
      console.error(e);
      toast({ title: "Error", description: e.message || "Upload failed", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div
      className="flex h-screen bg-[#0a0118] text-white overflow-hidden relative"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag Overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-50 bg-purple-600/20 backdrop-blur-sm border-2 border-dashed border-purple-500 flex items-center justify-center">
          <div className="text-center p-8 bg-[#130720] rounded-xl border border-purple-500/50 shadow-2xl">
            <UploadCloud className="w-16 h-16 text-purple-400 mx-auto mb-4 animate-bounce" />
            <h3 className="text-2xl font-bold text-white mb-2">Drop Video to Upload</h3>
            <p className="text-gray-400">Release to start editing immediately</p>
          </div>
        </div>
      )}

      {/* LEFT PANEL - Navigation */}
      <div className="w-16 flex-shrink-0 border-r border-white/10 bg-[#0a0118] flex flex-col z-20">
        <Navbar
          selectedTool={selectedTool}
          setSelectedTool={setSelectedTool}
          videoTitle={videoTitle}
          videoSrc={videoSrc}
          wordTimestampsUrl={activeTimestampsUrl || undefined}
          wordTimestampsData={wordTimestampsData}
          selectedPreset={selectedPreset}
          clipStartTime={clipStartTime}
          videoVolume={videoVolume}
          musicTrack={musicTrack}
          musicVolume={musicVolume}
          musicTrim={musicTrim}
          musicOffset={musicOffset}
          paddingConfig={paddingConfig}
          textOverlays={textOverlays}
          videoMetadata={{ title: videoTitle || "Untitled" }}
          variant="sidebar"
          // Script Prop Passing
          activeScriptType={activeScriptType}
          setActiveScriptType={setActiveScriptType}
          availableScripts={availableScripts}
        />
      </div>

      {/* MIDDLE PANEL - Canvas / Preview */}
      <div className="flex-1 flex flex-col min-w-0 z-10 relative">
        {/* Top Header */}
        <header className="h-14 border-b border-white/10 flex items-center justify-between px-4 bg-[#0a0118]">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" className="text-gray-400 hover:text-white" onClick={() => router.back()}>
              &larr; Leave
            </Button>
            <div className="h-4 w-[1px] bg-white/10"></div>
            <h1 className="text-sm font-medium text-white truncate max-w-[200px]">{videoTitle}</h1>
          </div>

          <div className="flex items-center gap-2">
            {/* Script Toggle */}
            {availableScripts.native && availableScripts.roman && (
              <div className="flex items-center gap-2 mr-4 bg-white/5 px-2 py-1 rounded-full border border-white/10">
                <span className={`text-xs ${activeScriptType === 'native' ? 'text-white font-medium' : 'text-gray-500'}`}>Native</span>
                <Switch
                  checked={activeScriptType === 'roman'}
                  onCheckedChange={(c) => setActiveScriptType(c ? 'roman' : 'native')}
                  className="data-[state=checked]:bg-purple-600"
                />
                <span className={`text-xs ${activeScriptType === 'roman' ? 'text-white font-medium' : 'text-gray-500'}`}>Latin</span>
              </div>
            )}
            <Button variant="ghost" size="sm" className="text-gray-400">
              Tall Portrait (9:16)
            </Button>
            <Button
              size="sm"
              className="bg-purple-600 hover:bg-purple-700 text-white"
              onClick={() => {
                // Trigger the Navbar's export functionality
                const navbarExportBtn = document.querySelector('[title="Export"]') as HTMLButtonElement;
                if (navbarExportBtn) navbarExportBtn.click();
              }}
            >
              Export <Save className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </header>

        {/* Main Canvas Area */}
        <div className="flex-1 relative bg-[#05010d] flex items-center justify-center p-4 overflow-hidden">
          {videoSrc ? (
            <VideoPreview
              videoRef={videoRef}
              videoUrl={videoSrc}
              videoSrc={videoSrc}
              wordTimestampsUrl={activeTimestampsUrl || undefined}
              wordTimestampsData={wordTimestampsData}
              timestampOffset={clipStartTime}
              selectedPreset={selectedPreset || PRESET_OPTIONS[0]}
              paddingConfig={paddingConfig}
              textOverlays={textOverlays}
              isYoutube={isYoutube}
              metadata={{ title: videoTitle }}
              musicTrack={musicTrack}
              musicVolume={musicVolume}
              musicOffset={musicOffset}
              videoVolume={videoVolume}
              onOverlayMove={(id, x, y) => {
                setTextOverlays(prev => prev.map(o => o.id === id ? { ...o, x, y } : o));
              }}
            />
          ) : (
            <div className="text-center text-gray-500">
              <Film className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No video selected</p>
            </div>
          )}
        </div>

        {/* Playback Controls */}
        <VideoControls videoRef={videoRef} />

        {/* Bottom Timeline */}
        <div className="h-64 border-t border-white/10 bg-[#0a0118]">
          <Timeline
            videoUrl={videoSrc}
            subtitles={subtitles}
            onCutVideo={handleCutVideo}
            videoRef={videoRef}
          />
        </div>
      </div>

      {/* RIGHT PANEL - Tools */}
      <div className="w-80 flex-shrink-0 border-l border-white/10 bg-[#0a0118] overflow-y-auto z-20">
        <div className="p-4">
          {selectedTool === 'timeline' && (
            <TimelineSection />
          )}

          {selectedTool === 'crop' && (
            <CropSection />
          )}

          {selectedTool === 'caption' && (
            <div className="flex flex-col h-full">
              {/* Styles at Top */}
              <div className="flex-shrink-0 border-b border-white/10 pb-4 mb-4">
                <EditSection
                  initialPreset={selectedPreset || undefined}
                  onPresetChange={handlePresetChange}
                />
              </div>
              {/* Scrollable Caption List */}
              <div className="flex-1 overflow-y-auto min-h-0">
                <CaptionSection
                  subtitles={subtitles}
                  onSubtitleEdit={handleSubtitleEdit}
                  onReload={loadWordTimestamps}
                  isLoading={isCaptionsLoading}
                  error={captionsError}
                  videoId={videoId}
                  clipId={clipId}
                  onTranscriptionComplete={(url) => {
                    setActiveTimestampsUrl(url);
                    loadWordTimestamps();
                  }}
                />
              </div>
            </div>
          )}

          {selectedTool === 'padding' && (
            <PaddingSection
              paddingConfig={paddingConfig}
              onConfigChange={setPaddingConfig}
            />
          )}

          {selectedTool === 'settings' && (
            <AutoTranslateSection />
          )}

          {selectedTool === 'audio' && (
            <AudioSection
              videoVolume={videoVolume}
              setVideoVolume={setVideoVolume}
              musicVolume={musicVolume}
              setMusicVolume={setMusicVolume}
              musicTrack={musicTrack}
              onAddMusic={handleAddMusic}
              onRemoveMusic={() => setMusicTrack(null)}
              musicTrim={musicTrim}
              setMusicTrim={setMusicTrim}
              musicOffset={musicOffset}
              setMusicOffset={setMusicOffset}
              videoDuration={videoDuration}
            />
          )}

          {selectedTool === 'library' && (
            <LibrarySection onSelectVideo={(url, id) => {
              setVideoSrc(url);
            }} />
          )}


        </div>
      </div>
    </div>
  );
}

// Wrap in Suspense boundary
export default function EditorPage() {
  return (
    <Suspense fallback={
      <div className="flex h-screen items-center justify-center bg-[#0a0118] text-white">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500"></div>
      </div>
    }>
      <VideoEditorContent />
    </Suspense>
  );
}
