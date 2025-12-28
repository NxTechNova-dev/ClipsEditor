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
  activeScriptType?: 'native' | 'roman';
  setActiveScriptType?: (type: 'native' | 'roman') => void;
  availableScripts?: { native: boolean; roman: boolean };
  variant?: 'topbar' | 'sidebar';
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
  videoMetadata,
  activeScriptType,
  setActiveScriptType,
  availableScripts,
  variant = 'topbar' // Default to topbar
}: NavbarProps) {
  const router = useRouter();
  const [isExporting, setIsExporting] = useState(false);
  const [editableTitle, setEditableTitle] = useState(videoTitle);
  const [showExportOptions, setShowExportOptions] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStage, setExportStage] = useState<ExportStage>("preparing");
  const [saveMode, setSaveMode] = useState<"new" | "replace">("new");
  const [newFileName, setNewFileName] = useState("");
  const [selectedResolution, setSelectedResolution] = useState("original");
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [savedVideoUrl, setSavedVideoUrl] = useState<string | null>(null);

  useEffect(() => {
    setEditableTitle(videoTitle);
  }, [videoTitle]);

  const getStageInfo = (stage: ExportStage) => {
    switch (stage) {
      case "preparing": return { title: "Preparing", description: "Initializing export..." };
      case "fetchingCaptions": return { title: "Fetching Captions", description: "Getting caption data..." };
      case "generatingSubtitles": return { title: "Generating Subtitles", description: "Creating subtitle track..." };
      case "processingVideo": return { title: "Processing Video", description: "Burning in captions..." };
      case "finalizing": return { title: "Finalizing", description: "Saving video..." };
      case "completed": return { title: "Completed", description: "Export finished!" };
      default: return { title: "Processing", description: "Please wait..." };
    }
  };

  const isStepCompleted = (stage: ExportStage) => {
    const stages: ExportStage[] = ["preparing", "fetchingCaptions", "generatingSubtitles", "processingVideo", "finalizing", "completed"];
    return stages.indexOf(stage) < stages.indexOf(exportStage);
  };

  // Handle start export - calls burn-captions API and auto-downloads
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
          // Padding config for text overlays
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

      setIsExporting(false);

    } catch (error: any) {
      console.error("Export failed:", error);
      setIsExporting(false);
      toast({ title: "Export Failed", description: error.message || "An error occurred while exporting.", variant: "destructive" });
    }
  };

  const handleDownload = () => {
    if (videoSrc) {
      const a = document.createElement('a');
      a.href = videoSrc;
      a.download = `${newFileName || editableTitle || "video"}.mp4`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const handlePublish = () => {
    toast({ title: "Publishing", description: "Publication feature coming soon." });
  };

  // Render Sidebar Mode
  if (variant === 'sidebar') {
    return (
      <div className="flex flex-col items-center h-full w-full py-4 bg-[#0a0118] border-r border-white/10 gap-4">
        {/* Logo / Home */}
        <Link href="/dashboard/home" className="p-2 text-purple-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors mb-2">
          <ChevronLeft size={24} />
        </Link>

        {/* Vertical Toolbar */}
        <ToggleGroup type="single" value={selectedTool} onValueChange={(val) => val && setSelectedTool(val)} className="flex flex-col gap-2 w-full px-2">
          <ToggleGroupItem value="crop" className="w-full aspect-square p-0 data-[state=on]:bg-purple-600 data-[state=on]:text-white text-gray-400 hover:text-white hover:bg-white/5 rounded-lg flex items-center justify-center" title="Crop">
            <Crop size={20} />
          </ToggleGroupItem>
          <ToggleGroupItem value="caption" className="w-full aspect-square p-0 data-[state=on]:bg-purple-600 data-[state=on]:text-white text-gray-400 hover:text-white hover:bg-white/5 rounded-lg flex items-center justify-center" title="Captions">
            <Captions size={20} />
          </ToggleGroupItem>
          <ToggleGroupItem value="padding" className="w-full aspect-square p-0 data-[state=on]:bg-purple-600 data-[state=on]:text-white text-gray-400 hover:text-white hover:bg-white/5 rounded-lg flex items-center justify-center" title="Padding">
            <RectangleVertical size={20} />
          </ToggleGroupItem>
          <ToggleGroupItem value="translate" className="w-full aspect-square p-0 data-[state=on]:bg-purple-600 data-[state=on]:text-white text-gray-400 hover:text-white hover:bg-white/5 rounded-lg flex items-center justify-center" title="Translate">
            <Languages size={20} />
          </ToggleGroupItem>
          <ToggleGroupItem value="timeline" className="w-full aspect-square p-0 data-[state=on]:bg-purple-600 data-[state=on]:text-white text-gray-400 hover:text-white hover:bg-white/5 rounded-lg flex items-center justify-center" title="Timeline">
            <Grid size={20} />
          </ToggleGroupItem>
          <ToggleGroupItem value="audio" className="w-full aspect-square p-0 data-[state=on]:bg-purple-600 data-[state=on]:text-white text-gray-400 hover:text-white hover:bg-white/5 rounded-lg flex items-center justify-center" title="Audio">
            <Volume2 size={20} />
          </ToggleGroupItem>
          <ToggleGroupItem value="library" className="w-full aspect-square p-0 data-[state=on]:bg-purple-600 data-[state=on]:text-white text-gray-400 hover:text-white hover:bg-white/5 rounded-lg flex items-center justify-center" title="Library">
            <Film size={20} />
          </ToggleGroupItem>
        </ToggleGroup>

        <div className="flex-1" />

        {/* Bottom Actions */}
        <Button
          variant="ghost"
          size="icon"
          className="text-gray-400 hover:text-white hover:bg-white/5"
          onClick={() => setShowExportOptions(true)}
          title="Export"
        >
          <Save size={20} />
        </Button>

        {/* Export Dialogs etc render here as portaled or absolute, reusing existing logic */}
        {showExportOptions && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
            { /* Copy-Paste of Export Dialog Content or ComponentRef useful, but for now inline reuse is minimal risk if we just render it outside the return or duplicate. 
                   Actually simpler: Just don't return early? No, layout is vastly different.
                   Let's keep the existing return for 'topbar' and just return this structure for 'sidebar'.
                   We need to duplicate the Modal logic or extract it. 
                   For speed, I will render the Modals at the bottom of sidebar return.
                */ }
            <div className="bg-[#1a1a1a] border border-white/10 p-6 rounded-lg shadow-xl w-96 text-white space-y-4">
              <h3 className="text-xl font-bold">Export Settings</h3>
              {/* ... Simplified Export Options for Sidebar context ... */}
              <div className="space-y-4">
                <Button onClick={startExport} className="w-full bg-purple-600 hover:bg-purple-700">Export Now</Button>
                <Button variant="ghost" onClick={() => setShowExportOptions(false)} className="w-full">Cancel</Button>
              </div>
            </div>
          </div>
        )}
        {/* Re-use existing Progress Overlay */}
        {isExporting && (
          <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
            <div className="bg-[#1a1a1a] p-8 rounded-lg text-white">
              <h3>Exporting... {exportProgress}%</h3>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Original Topbar Return
  return (
    <div className="flex flex-col w-full bg-[#0a0118]">
      <div className="flex flex-col md:flex-row items-center justify-between border-b border-white/10 p-3">
        {/* ... Existing Code ... */}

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
        {/* Script Toggle */}
        {availableScripts?.native && availableScripts?.roman && activeScriptType && setActiveScriptType && (
          <div className="flex items-center gap-2 mr-2 bg-white/5 px-2 py-1 rounded-full border border-white/10">
            <span className={`text-xs ${activeScriptType === 'native' ? 'text-white font-medium' : 'text-gray-500'}`}>Native</span>
            <div onClick={() => setActiveScriptType?.(activeScriptType === 'roman' ? 'native' : 'roman')} className="relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input bg-[#312F37]" style={{ backgroundColor: activeScriptType === 'roman' ? '#9333ea' : '#3f3f46' }}>
              <span className={`pointer-events-none block h-4 w-4 rounded-full bg-background shadow-lg ring-0 transition-transform ${activeScriptType === 'roman' ? 'translate-x-4 bg-white' : 'translate-x-0 bg-white'}`} />
            </div>
            <span className={`text-xs ${activeScriptType === 'roman' ? 'text-white font-medium' : 'text-gray-500'}`}>Latin</span>
          </div>
        )}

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
      {
        showExportOptions && (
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
        )
      }

      {/* Enhanced Export Progress Overlay */}
      {
        isExporting && (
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
        )
      }

      {/* Save Dialog */}
      {
        showSaveDialog && (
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
        )
      }
    </div >
  );
}
