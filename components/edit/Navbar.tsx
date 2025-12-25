import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Avatar } from "@/components/ui/avatar";
import { Crop, Edit, Grid, Languages, Save, User, ChevronLeft, Sparkles, Edit2, Edit3Icon, Captions, Edit3, Download, CheckCircle2, Share, Volume2, Film, RectangleVertical } from "lucide-react";
import Link from "next/link";
import { useState, useEffect } from "react";
import { CaptionPreset } from "./EditSection";

import { toast } from "@/hooks/use-toast";
import { saveEditedVideoToDatabase } from "@/lib/api";
import { useRouter } from "next/navigation";

// Define export stages for tracking progress
type ExportStage =
  | "preparing"
  | "fetchingCaptions"
  | "generatingSubtitles"
  | "processingVideo"
  | "finalizing"
  | "completed";

interface NavbarProps {
  selectedTool: string;
  setSelectedTool: (value: string) => void;
  videoTitle?: string;
  videoSrc?: string;
  wordTimestampsUrl?: string;
  wordTimestampsData?: any;
  selectedPreset?: CaptionPreset | null;
  clipStartTime?: number;
  // Audio settings for export
  videoVolume?: number;
  musicTrack?: { url: string; title: string } | null;
  musicVolume?: number;
  musicTrim?: [number, number];
  musicOffset?: number;
  // Padding and text overlays for export
  paddingConfig?: {
    topColor: string;
    bottomColor: string;
    topText: { content: string; fontFamily: string; fontSize: number; fontColor: string; bold: boolean; italic: boolean };
    bottomText: { content: string; fontFamily: string; fontSize: number; fontColor: string; bold: boolean; italic: boolean };
  };
  textOverlays?: Array<{ id: string; content: string; x: number; y: number; fontFamily: string; fontSize: number; fontColor: string; bold: boolean; italic: boolean }>;
  videoMetadata?: { title?: string; hook?: string; highlights?: string };
}

export default function Navbar({
  selectedTool,
  setSelectedTool,
  videoTitle = "Untitled Video",
  videoSrc,
  wordTimestampsUrl,
  wordTimestampsData,
  selectedPreset,
  clipStartTime = 0,
  videoVolume = 1,
  musicTrack = null,
  musicVolume = 0.5,
  musicTrim = [0, 100],
  musicOffset = 0,
  paddingConfig,
  textOverlays = [],
  videoMetadata
}: NavbarProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [isDownloadingSubtitles, setIsDownloadingSubtitles] = useState(false);
  const [exportStage, setExportStage] = useState<ExportStage>("preparing");
  const [exportProgress, setExportProgress] = useState(0);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [savedVideoUrl, setSavedVideoUrl] = useState<string | null>(null);
  const [savedVideoId, setSavedVideoId] = useState<string | null>(null);

  const router = useRouter();

  // Export State
  const [showExportOptions, setShowExportOptions] = useState(false);
  const [selectedResolution, setSelectedResolution] = useState("original");
  const [saveMode, setSaveMode] = useState<"replace" | "new">("new");
  const [newFileName, setNewFileName] = useState("");

  // Add state for editable title
  const [editableTitle, setEditableTitle] = useState(videoTitle);

  // Update editableTitle when videoTitle prop changes
  useEffect(() => {
    setEditableTitle(videoTitle);
  }, [videoTitle]);

  // Progress animation for smooth progress bar
  useEffect(() => {
    if (!isExporting) return;

    let interval: NodeJS.Timeout;

    // For each stage, animate progress up to a certain point
    if (exportStage === "preparing") {
      interval = setInterval(() => {
        setExportProgress(prev => Math.min(prev + 1, 10));
      }, 50);
    } else if (exportStage === "fetchingCaptions") {
      interval = setInterval(() => {
        setExportProgress(prev => Math.min(prev + 1, 30));
      }, 50);
    } else if (exportStage === "generatingSubtitles") {
      interval = setInterval(() => {
        setExportProgress(prev => Math.min(prev + 1, 50));
      }, 50);
    } else if (exportStage === "processingVideo") {
      interval = setInterval(() => {
        setExportProgress(prev => Math.min(prev + 0.5, 90));
      }, 100);
    } else if (exportStage === "finalizing") {
      interval = setInterval(() => {
        setExportProgress(prev => Math.min(prev + 1, 98));
      }, 50);
    } else if (exportStage === "completed") {
      setExportProgress(100);
    }

    return () => clearInterval(interval);
  }, [isExporting, exportStage]);

  // Handle start export (originally handleSave)
  const startExport = async () => {
    setShowExportOptions(false);

    if (!videoSrc || (!wordTimestampsUrl && !wordTimestampsData) || !selectedPreset) {
      toast({
        title: "Missing Requirements",
        description: "Please ensure a video and captions are loaded",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsExporting(true);
      setExportStage("preparing");
      setExportProgress(0);
      await new Promise(resolve => setTimeout(resolve, 500)); // Small delay for UI

      // Get word timestamps data either from prop or by fetching
      setExportStage("fetchingCaptions");
      let captionsData;

      if (wordTimestampsData) {
        // Use already loaded data
        captionsData = wordTimestampsData;
      } else if (wordTimestampsUrl) {
        // Fetch from URL if data not provided
        console.log("Fetching word timestamps from:", wordTimestampsUrl);
        const response = await fetch(decodeURIComponent(wordTimestampsUrl));
        if (!response.ok) {
          throw new Error('Failed to fetch word timestamps');
        }
        captionsData = await response.json();
      } else {
        throw new Error('No captions data available');
      }

      await new Promise(resolve => setTimeout(resolve, 500)); // Small delay for UI

      // Generate subtitles (preparation)
      setExportStage("generatingSubtitles");
      await new Promise(resolve => setTimeout(resolve, 700)); // Small delay for UI

      // Call the API with current preset
      setExportStage("processingVideo");
      console.log("Sending data to burn-captions API");
      const apiResponse = await fetch('/api/burn-captions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          videoUrl: videoSrc,
          wordTimestamps: captionsData,
          preset: selectedPreset,
          resolution: selectedResolution,
          clipStartTime: clipStartTime || 0,
          // Audio settings
          audioSettings: {
            videoVolume: videoVolume,
            musicTrack: musicTrack,
            musicVolume: musicVolume,
            musicTrim: musicTrim,
            musicOffset: musicOffset
          },
          // Save options
          saveOptions: {
            mode: saveMode,
            newFileName: saveMode === "new" ? (newFileName || `${editableTitle}_edited`) : undefined
          },
          // Padding and text overlays
          paddingConfig: paddingConfig,
          textOverlays: textOverlays,
          videoMetadata: videoMetadata
        }),
      });

      if (!apiResponse.ok) {
        const errorData = await apiResponse.json();
        throw new Error(`Server error: ${errorData.details || 'Unknown error'}`);
      }

      // Get the video blob
      setExportStage("finalizing");
      const videoBlob = await apiResponse.blob();

      // Create a temporary URL for the video blob
      const blobUrl = URL.createObjectURL(videoBlob);

      // Mark as completed
      setExportStage("completed");
      await new Promise(resolve => setTimeout(resolve, 500)); // Show completed state briefly

      // AUTO-DOWNLOAD: Automatically download the video when processing is complete
      toast({
        title: "Download Started",
        description: "Your video is being downloaded automatically",
        variant: "default",
      });

      // Trigger automatic download IMMEDIATELY after processing
      console.log("Starting automatic download...");
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${editableTitle || 'video'}_with_captions.mp4`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      // Clean up the blob URL after a delay
      setTimeout(() => {
        URL.revokeObjectURL(blobUrl);
      }, 1000);

      /* COMMENTED OUT: Server save functionality - keeping for later use
      // Get the actual video duration
      const videoDuration = await getVideoDuration(blobUrl);
      console.log("Video duration:", videoDuration);
      
      // Extract source information from the video URL
      let sourceType = "video";
      let sourceId = "";
      
      // Try to extract video or clip ID from the source URL
      const videoUrlObj = new URL(videoSrc, window.location.origin);
      const videoIdParam = videoUrlObj.searchParams.get("videoId");
      const clipIdParam = videoUrlObj.searchParams.get("clipId");
      
      if (clipIdParam) {
        sourceType = "clip";
        sourceId = clipIdParam;
      } else if (videoIdParam) {
        sourceType = "video";
        sourceId = videoIdParam;
      } else {
        // Use the full URL as a fallback identifier
        sourceId = videoSrc;
      }
      
      // Save file to server
      console.log("Saving video file to server...");
      const formData = new FormData();
      formData.append("file", videoBlob, `${editableTitle || "video"}.mp4`);
      
      const saveFileResponse = await fetch('/api/videos/edited/save-file', {
        method: 'POST',
        body: formData
      });
      
      if (!saveFileResponse.ok) {
        const errorData = await saveFileResponse.json();
        throw new Error(`Failed to save file to server: ${errorData.details || 'Unknown error'}`);
      }
      
      const fileData = await saveFileResponse.json();
      const serverFilePath = fileData.filePath;
      console.log("File saved to server at:", serverFilePath);
      
      // Save the edited video to the database
      try {
        const saveResponse = await saveEditedVideoToDatabase("", {
          title: editableTitle || "Untitled Video",
          sourceType,
          sourceId,
          fileSize: videoBlob.size,
          duration: videoDuration,
          filePath: serverFilePath,
          captionStyle: selectedPreset
        });
        
        if (!saveResponse.ok) {
          console.error('Failed to save edited video to database');
          throw new Error('Failed to save video to database');
        }
        
        const saveData = await saveResponse.json();
        console.log('Saved edited video:', saveData);
        
        // Store the saved video information
        setSavedVideoUrl(serverFilePath);
        setSavedVideoId(saveData.editedVideo.id);
        
        // Show the save dialog
        setShowSaveDialog(true);
      } catch (saveError) {
        console.error('Error saving edited video:', saveError);
      }
      */

      console.log("Video processed successfully");
    } catch (error) {
      console.error('Error processing video:', error);
      toast({
        title: "Processing Failed",
        description: `Failed to process video: ${error instanceof Error ? error.message : 'Unknown error'}`,
        variant: "destructive",
      });
    } finally {
      // Small delay before closing to show completion
      setTimeout(() => {
        setIsExporting(false);
        setExportProgress(0);
      }, 1000);
    }
  };

  // Function to get video duration
  const getVideoDuration = (videoUrl: string): Promise<number> => {
    return new Promise((resolve) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        window.URL.revokeObjectURL(video.src);
        resolve(video.duration);
      };
      video.src = videoUrl;
    });
  };

  // Handle download button in the save dialog
  const handleDownload = () => {
    if (!savedVideoUrl) return;

    // Create a download link with the full URL
    const a = document.createElement('a');
    a.href = savedVideoUrl; // This is now a server path, e.g. /editedClips/uuid.mp4
    a.download = `${editableTitle || 'video'}_with_captions.mp4`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    toast({
      title: "Download Started",
      description: "Your video is being downloaded",
      variant: "default",
    });
  };

  // Handle publish button in the save dialog
  const handlePublish = () => {
    setShowSaveDialog(false);

    toast({
      title: "Video Published",
      description: "Your edited video is now on your home page",
      variant: "default",
    });

    // Navigate back to home page
    router.push('/dashboard/home');
  };

  // Helper function to get stage information
  const getStageInfo = (stage: ExportStage) => {
    switch (stage) {
      case "preparing":
        return { title: "Preparing Resources", description: "Setting up for export..." };
      case "fetchingCaptions":
        return { title: "Fetching Captions", description: "Loading caption data..." };
      case "generatingSubtitles":
        return { title: "Generating Subtitles", description: "Creating ASS subtitle file..." };
      case "processingVideo":
        return { title: "Processing Video", description: "Burning captions to video..." };
      case "finalizing":
        return { title: "Finalizing", description: "Preparing video..." };
      case "completed":
        return { title: "Completed", description: "Your video is ready!" };
    }
  };

  // Return the completed status of each step
  const isStepCompleted = (stage: ExportStage) => {
    const stageOrder = ["preparing", "fetchingCaptions", "generatingSubtitles", "processingVideo", "finalizing", "completed"];
    const currentIndex = stageOrder.indexOf(exportStage);
    const stageIndex = stageOrder.indexOf(stage);

    return stageIndex < currentIndex;
  };

  return (
    <div className="flex flex-col md:flex-row items-center justify-between bg-[#0a0118] border-b border-white/10 p-3">
      {/* Left Section - Mobile Header Row */}
      <div className="flex items-center justify-between w-full md:w-auto gap-4 mb-3 md:mb-0">
        <Link href="/dashboard/home" className="border border-white/10 hover:bg-white/5 text-white py-2 px-3 font-medium flex items-center justify-center gap-1 rounded-md transition-colors">
          <ChevronLeft size={20} /> <span className="hidden md:inline">Leave</span>
        </Link>

        {/* Title Input Field - Full width on mobile/desktop */}
        <div className="relative flex-1 md:w-60">
          <input
            type="text"
            value={editableTitle}
            onChange={(e) => setEditableTitle(e.target.value)}
            placeholder="Enter video title"
            className="w-full py-2 px-3 bg-[#130720] border border-white/10 text-white rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-transparent placeholder:text-gray-500 text-sm"
          />
        </div>

        {/* Mobile: Export Button shows here too for easy reach */}
        <div className="flex md:hidden items-center gap-2">
          <Button
            variant="default"
            size="sm"
            className="bg-[#312F37] text-white hover:bg-[#312F37]"
            onClick={() => setShowExportOptions(true)}
            disabled={isExporting || !videoSrc}
          >
            <Save size={18} />
          </Button>
        </div>
      </div>

      {/* Center Section - Scrollable Toolbar */}
      <div className="w-full md:w-auto overflow-x-auto pb-2 md:pb-0 scrollbar-hide">
        <ToggleGroup type="single" value={selectedTool} onValueChange={setSelectedTool} className="flex min-w-max md:min-w-0 rounded-xl overflow-hidden bg-[#130720] shadow-md border border-white/10">
          <ToggleGroupItem
            value="crop"
            className="rounded-none data-[state=on]:bg-purple-500/20 data-[state=on]:text-purple-300 text-gray-400 hover:text-white px-3 md:px-4 py-2"
          >
            <Crop size={20} /> <span className="hidden md:inline ml-2">Crop</span>
          </ToggleGroupItem>
          <ToggleGroupItem
            value="caption"
            className="rounded-none data-[state=on]:bg-purple-500/20 data-[state=on]:text-purple-300 text-gray-400 hover:text-white px-3 md:px-4 py-2"
          >
            <Captions size={20} /> <span className="hidden md:inline ml-2">Captions</span>
          </ToggleGroupItem>
          <ToggleGroupItem
            value="padding"
            className="rounded-none data-[state=on]:bg-purple-500/20 data-[state=on]:text-purple-300 text-gray-400 hover:text-white px-3 md:px-4 py-2"
          >
            <RectangleVertical size={20} /> <span className="hidden md:inline ml-2">Padding</span>
          </ToggleGroupItem>
          <ToggleGroupItem
            value="translate"
            className="rounded-none data-[state=on]:bg-purple-500/20 data-[state=on]:text-purple-300 text-gray-400 hover:text-white px-3 md:px-4 py-2"
          >
            <Languages size={20} /> <span className="hidden md:inline ml-2">Auto Translate</span>
          </ToggleGroupItem>
          <ToggleGroupItem
            value="timeline"
            className="rounded-none data-[state=on]:bg-purple-500/20 data-[state=on]:text-purple-300 text-gray-400 hover:text-white px-3 md:px-4 py-2"
          >
            <Grid size={20} /> <span className="hidden md:inline ml-2">Timeline</span>
          </ToggleGroupItem>
          <ToggleGroupItem
            value="audio"
            className="rounded-none data-[state=on]:bg-purple-500/20 data-[state=on]:text-purple-300 text-gray-400 hover:text-white px-3 md:px-4 py-2"
          >
            <Volume2 size={20} /> <span className="hidden md:inline ml-2">Audio</span>
          </ToggleGroupItem>
          <ToggleGroupItem
            value="library"
            className="rounded-none data-[state=on]:bg-purple-500/20 data-[state=on]:text-purple-300 text-gray-400 hover:text-white px-3 md:px-4 py-2"
          >
            <Film size={20} /> <span className="hidden md:inline ml-2">Library</span>
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {/* Right Section - Desktop Only actions */}
      <div className="hidden md:flex items-center gap-4">
        <Button variant="ghost" className="text-gray-400 hover:text-white hover:bg-white/5">Tall Portrait (9:16)</Button>
        <Button
          variant="default"
          className="bg-[#312F37] text-white hover:scale-105 transition-all duration-200 hover:bg-[#312F37]"
          onClick={() => setShowExportOptions(true)}
          disabled={isExporting || !videoSrc}
        >
          {isExporting ? 'Saving...' : 'Export'} <Save size={20} className="ml-2" />
        </Button>
        <Avatar>
          <User size={20} />
        </Avatar>
      </div>

      {/* Export Options Dialog */}
      {showExportOptions && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
          <div className="bg-[#1a1a1a] border border-white/10 p-6 rounded-lg shadow-xl w-96 text-white space-y-4">
            <h3 className="text-xl font-bold">Export Settings</h3>

            {/* Save Mode Selection */}
            <div className="space-y-2">
              <label className="text-sm text-gray-400">Save As</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setSaveMode("new")}
                  className={`p-3 rounded border text-sm flex flex-col items-center gap-1 ${saveMode === "new"
                    ? 'bg-purple-600 border-purple-500 text-white'
                    : 'bg-black/40 border-white/10 text-gray-400 hover:bg-white/5'
                    }`}
                >
                  <span className="text-lg">📄</span>
                  <span>New File</span>
                  <span className="text-[10px] opacity-70">Keep original</span>
                </button>
                <button
                  onClick={() => setSaveMode("replace")}
                  className={`p-3 rounded border text-sm flex flex-col items-center gap-1 ${saveMode === "replace"
                    ? 'bg-orange-600 border-orange-500 text-white'
                    : 'bg-black/40 border-white/10 text-gray-400 hover:bg-white/5'
                    }`}
                >
                  <span className="text-lg">🔄</span>
                  <span>Replace</span>
                  <span className="text-[10px] opacity-70">Overwrite original</span>
                </button>
              </div>
            </div>

            {/* New File Name (only when saveMode is "new") */}
            {saveMode === "new" && (
              <div className="space-y-2">
                <label className="text-sm text-gray-400">New File Name</label>
                <input
                  type="text"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  placeholder={`${editableTitle}_edited`}
                  className="w-full px-3 py-2 text-sm rounded border border-white/20 bg-black/40 text-white placeholder:text-gray-500"
                />
              </div>
            )}

            {/* Resolution */}
            <div className="space-y-2">
              <label className="text-sm text-gray-400">Resolution</label>
              <div className="grid grid-cols-3 gap-2">
                {['720p', '1080p', 'original'].map((res) => (
                  <button
                    key={res}
                    onClick={() => setSelectedResolution(res)}
                    className={`p-2 rounded border text-sm capitalize ${selectedResolution === res
                      ? 'bg-purple-600 border-purple-500 text-white'
                      : 'bg-black/40 border-white/10 text-gray-400 hover:bg-white/5'
                      }`}
                  >
                    {res}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-4 justify-end">
              <Button variant="ghost" onClick={() => setShowExportOptions(false)}>Cancel</Button>
              <Button onClick={startExport} className="bg-purple-600 hover:bg-purple-700">
                {saveMode === "new" ? "Export as New" : "Replace & Export"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Enhanced Export Progress Overlay */}
      {isExporting && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
          <div className="bg-[#1a1a1a] border border-white/10 p-8 rounded-lg shadow-lg w-96 max-w-[90vw]">
            <h3 className="text-xl font-medium mb-6 text-center text-white">
              {getStageInfo(exportStage).title}
            </h3>

            {/* Progress bar */}
            <div className="w-full h-2 bg-gray-700 rounded-full mb-6 overflow-hidden">
              <div
                className="h-full bg-purple-500 rounded-full transition-all duration-300"
                style={{ width: `${exportProgress}%` }}
              />
            </div>

            {/* Step indicators */}
            <div className="space-y-4 mb-6">
              {(["preparing", "fetchingCaptions", "generatingSubtitles", "processingVideo", "finalizing"] as ExportStage[]).map((stage) => (
                <div key={stage} className="flex items-center">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center mr-3 
                    ${stage === exportStage ? 'bg-purple-500 text-white' :
                      isStepCompleted(stage) ? 'bg-green-500 text-white' : 'bg-gray-700 text-gray-400'}`}>
                    {isStepCompleted(stage) ?
                      <CheckCircle2 size={16} /> :
                      <span className="text-xs">{["preparing", "fetchingCaptions", "generatingSubtitles", "processingVideo", "finalizing"].indexOf(stage) + 1}</span>}
                  </div>
                  <div className="flex-1">
                    <p className={`text-sm font-medium ${stage === exportStage ? 'text-purple-400' :
                      isStepCompleted(stage) ? 'text-green-400' : 'text-gray-500'}`}>
                      {getStageInfo(stage).title}
                    </p>
                    {stage === exportStage && (
                      <p className="text-xs text-gray-400 mt-1">{getStageInfo(stage).description}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <p className="text-sm text-gray-400 text-center mt-4">
              Please don't close this window while processing.
              {exportStage === "processingVideo" && <span className="block text-xs mt-1 text-yellow-500">This may take a few moments depending on video length.</span>}
            </p>
          </div>
        </div>
      )}

      {/* Save Dialog */}
      {showSaveDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
          <div className="bg-[#1a1a1a] border border-white/10 p-8 rounded-lg shadow-lg w-96 max-w-[90vw]">
            <h3 className="text-xl font-medium mb-4 text-center text-white">Video Saved</h3>

            <p className="text-gray-400 text-center mb-6">
              Your video has been saved successfully. What would you like to do next?
            </p>

            <div className="grid grid-cols-2 gap-4">
              <Button
                variant="outline"
                className="flex items-center justify-center gap-2 border-white/10 text-gray-300 hover:text-white hover:bg-white/5"
                onClick={handleDownload}
              >
                <Download size={18} />
                Download
              </Button>

              <Button
                variant="default"
                className="flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-700"
                onClick={handlePublish}
              >
                <Share size={18} />
                Publish
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
