import React, { useState, useEffect } from 'react'
import { Card, CardContent } from '../ui/card'
import { Button } from '../ui/button'
import { Edit2, Check, RefreshCw, Sparkles, Loader2 } from 'lucide-react'
import { Input } from '../ui/input'
import { toast } from '@/hooks/use-toast'

interface Subtitle {
  startTime: number;
  endTime: number;
  text: string;
}

interface CaptionSectionProps {
  subtitles: Subtitle[];
  onSubtitleEdit?: (index: number, newText: string) => void;
  onReload?: () => void;
  isLoading?: boolean;
  error?: string | null;
  videoId?: string | null;
  clipId?: string | null;
  onTranscriptionComplete?: (wordTimestampUrl: string) => void;
}

const CaptionSection = ({ subtitles, onSubtitleEdit, onReload, isLoading = false, error = null, videoId, clipId, onTranscriptionComplete }: CaptionSectionProps) => {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingText, setEditingText] = useState<string>('');
  const [localSubtitles, setLocalSubtitles] = useState<Subtitle[]>([]);
  const [isReloading, setIsReloading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Update local subtitles when prop changes
  useEffect(() => {
    setLocalSubtitles(subtitles);
  }, [subtitles]);

  console.log("CaptionSection rendered with:", {
    subtitlesCount: subtitles.length,
    hasEditCallback: !!onSubtitleEdit
  });

  // Helper function to format time in MM:SS:MS format including milliseconds
  const formatTime = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    const milliseconds = Math.floor((seconds % 1) * 1000);
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}:${milliseconds.toString().padStart(3, '0')}`;
  };

  // Start editing a caption
  const handleEditStart = (index: number, text: string) => {
    setEditingIndex(index);
    setEditingText(text);
  };

  // Save edited caption
  const handleSave = (index: number) => {
    // Update both local and parent state
    if (onSubtitleEdit) {
      onSubtitleEdit(index, editingText);
    } else {
      console.log(`Edited caption ${index} to: ${editingText}`);
      console.warn("onSubtitleEdit function not provided");

      // Update local state so UI reflects changes even without parent callback
      const updatedSubtitles = [...localSubtitles];
      if (updatedSubtitles[index]) {
        updatedSubtitles[index] = {
          ...updatedSubtitles[index],
          text: editingText
        };
        setLocalSubtitles(updatedSubtitles);
      }
    }
    setEditingIndex(null);
  };

  const handleReload = async () => {
    if (onReload) {
      setIsReloading(true);
      await onReload();
      setTimeout(() => setIsReloading(false), 1000);
    }
  };

  // Generate captions using AI transcription
  const handleGenerateCaptions = async () => {
    if (!videoId && !clipId) {
      toast({
        title: 'Error',
        description: 'No video or clip ID available for transcription',
        variant: 'destructive'
      });
      return;
    }

    setIsGenerating(true);
    toast({
      title: 'Generating Captions',
      description: 'AI is transcribing your video. This may take a moment...'
    });

    try {
      const response = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoId, clipId })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Transcription failed');
      }

      toast({
        title: 'Captions Generated!',
        description: `Language detected: ${data.language || 'auto'}`
      });

      // Notify parent to reload captions
      if (onTranscriptionComplete && data.wordTimestampUrl) {
        onTranscriptionComplete(data.wordTimestampUrl);
      } else if (onReload) {
        await onReload();
      }

    } catch (error: any) {
      console.error('Transcription error:', error);
      toast({
        title: 'Transcription Failed',
        description: error.message || 'Failed to generate captions',
        variant: 'destructive'
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Captions</h2>

      <div className="space-y-4">
        {localSubtitles.length > 0 ? (
          localSubtitles.map((subtitle, index) => (
            <Card key={index} className="border border-white/10 bg-transparent rounded-md hover:bg-white/5 transition-colors">
              <CardContent className="p-4">
                <div className="flex justify-between items-center mb-2">
                  <p className="text-xs font-mono text-gray-400">
                    {formatTime(subtitle.startTime)} - {formatTime(subtitle.endTime)}
                  </p>
                  {editingIndex !== index && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleEditStart(index, subtitle.text)}
                      className="h-6 w-6 text-gray-400 hover:text-white hover:bg-white/10"
                    >
                      <Edit2 className="h-3 w-3" />
                    </Button>
                  )}
                </div>

                {editingIndex === index ? (
                  <div className="mt-2 space-y-2">
                    <Input
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="bg-black/20 border-white/20 text-white focus:border-purple-500"
                      autoFocus
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingIndex(null)}
                        className="text-gray-400 hover:text-white"
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleSave(index)}
                        className="bg-purple-600 hover:bg-purple-700 text-white"
                      >
                        <Check className="h-3 w-3 mr-1" /> Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm font-medium text-gray-200 leading-relaxed">{subtitle.text}</p>
                )}
              </CardContent>
            </Card>
          ))
        ) : (
          <div>
            <Card className="border border-white/10 bg-[#1f1035]/50 backdrop-blur-sm">
              <CardContent className="p-6 text-center">
                {error ? (
                  <>
                    <div className="text-red-400 mb-2 font-medium">Failed to load captions</div>
                    <p className="text-sm text-gray-500 mb-4">{error}</p>
                  </>
                ) : (
                  <p className="text-gray-300 mb-4">{isLoading ? "Loading captions..." : "No captions found"}</p>
                )}

                <div className="flex flex-col gap-2">
                  {/* Primary: Generate Captions */}
                  {(videoId || clipId) && (
                    <Button
                      onClick={handleGenerateCaptions}
                      disabled={isGenerating}
                      className="w-full bg-purple-600 hover:bg-purple-700 text-white"
                    >
                      {isGenerating ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Generating Captions...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4 mr-2" />
                          Generate Captions with AI
                        </>
                      )}
                    </Button>
                  )}

                  {/* Secondary: Reload if available */}
                  {onReload && (
                    <Button
                      onClick={handleReload}
                      disabled={isReloading}
                      variant="outline"
                      className="w-full border-white/10 text-gray-300 hover:text-white hover:bg-white/5"
                    >
                      {isReloading ? (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          Reloading...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Reload Captions
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}

export default CaptionSection