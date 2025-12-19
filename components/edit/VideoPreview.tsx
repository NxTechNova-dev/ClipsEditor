'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Eye, ZoomIn, Scissors, Sliders, Shuffle } from 'lucide-react';
import CaptionRenderer from './CaptionRenderer';
import { CaptionPreset } from './EditSection';

// Define interfaces for word timestamps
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

interface VideoPreviewProps {
  videoUrl: string;
  wordTimestampsUrl?: string;
  wordTimestampsData?: any;
  selectedPreset: CaptionPreset;
  // For backward compatibility
  videoSrc?: string;
  isYoutube?: boolean;
  videoRef?: React.RefObject<HTMLVideoElement>;
  // Music logic
  musicTrack?: { url: string; title: string } | null;
  musicVolume?: number;
  musicTrim?: [number, number];
  musicOffset?: number;
  videoVolume?: number;
}

const VideoPreview: React.FC<VideoPreviewProps> = ({
  videoUrl,
  wordTimestampsUrl,
  wordTimestampsData,
  selectedPreset,
  videoSrc,
  isYoutube,
  videoRef: externalVideoRef,
  ...props // Capture rest of props
}) => {
  const internalVideoRef = useRef<HTMLVideoElement>(null);
  const prevProps = useRef(props);
  // Use external ref if provided, otherwise use internal ref
  const actualVideoRef = externalVideoRef || internalVideoRef;

  const [wordTimestamps, setWordTimestamps] = useState<WordTimestamps | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Use wordTimestampsData if provided, otherwise fetch from URL
  useEffect(() => {
    if (wordTimestampsData) {
      console.log("VideoPreview: Updating wordTimestamps from prop data");
      setWordTimestamps(wordTimestampsData);
      setIsLoading(false);
      return;
    }

    const fetchWordTimestamps = async () => {
      if (!wordTimestampsUrl) {
        setWordTimestamps(null);
        return;
      }

      try {
        setIsLoading(true);
        const response = await fetch(wordTimestampsUrl);
        if (!response.ok) {
          throw new Error(`Failed to fetch word timestamps: ${response.status}`);
        }

        const data = await response.json();
        setWordTimestamps(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load captions');
        console.error('Error loading word timestamps:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchWordTimestamps();
  }, [wordTimestampsUrl, wordTimestampsData]);

  // --- Music Playback Logic ---
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    // Sync audio volume
    if (audioRef.current && prevProps.current) {
      audioRef.current.volume = props.musicVolume || 0;
    }
  }, [props.musicVolume]);

  return (
    <div className="video-preview w-full h-full relative">
      {isLoading && <div className="flex justify-center items-center h-full">Loading video...</div>}
      {error && <div className="text-red-500 p-4">{error}</div>}

      {/* Hidden Audio Element for Background Music */}
      {props.musicTrack && (
        <audio
          ref={audioRef}
          src={props.musicTrack.url}
          preload="auto"
        />
      )}

      <div className="relative w-full h-full flex justify-center items-center py-6">
        <div className="relative w-auto h-auto" style={{ maxWidth: '100%' }}>
          <video
            ref={actualVideoRef}
            src={videoUrl || videoSrc}
            className="w-full h-auto rounded-lg shadow-2xl ring-1 ring-white/10"
            style={{ height: '55vh' }}
            preload="auto"
            onPlay={() => {
              if (audioRef.current && props.musicTrack) {
                // Calculate start time based on offset and trim
                const videoTime = actualVideoRef.current?.currentTime || 0;

                // Logic:
                // Music Starts at `musicOffset` seconds into the video.
                // If videoTime < musicOffset, audio should wait.
                // If videoTime >= musicOffset, audio should play from (videoTime - musicOffset) + (trimStartTime)

                // Convert trim percentage to seconds if needed, but assuming full track for now or simple trimming.
                // Simplified: Play if within range

                if (videoTime >= (props.musicOffset || 0)) {
                  // Calculate where in the audio file we should be
                  // AudioTime = (VideoTime - Offset) + TrimStart
                  // TrimStart is harder without duration, assuming start at 0 for now or proportional.
                  // Let's rely on simple syncing for MVP:
                  const offset = props.musicOffset || 0;
                  audioRef.current.currentTime = Math.max(0, videoTime - offset);
                  audioRef.current.play().catch(e => console.error("Audio play failed", e));
                }
              }
            }}
            onPause={() => {
              if (audioRef.current) audioRef.current.pause();
            }}
            onSeeked={() => {
              if (audioRef.current && props.musicTrack) {
                const videoTime = actualVideoRef.current?.currentTime || 0;
                const offset = props.musicOffset || 0;
                if (videoTime >= offset) {
                  audioRef.current.currentTime = Math.max(0, videoTime - offset);
                } else {
                  audioRef.current.currentTime = 0;
                  audioRef.current.pause(); // Should stop if we seek before start
                }
              }
            }}
            onTimeUpdate={() => {
              // Enhanced Sync: Check every update if we should start/stop music
              if (audioRef.current && props.musicTrack) {
                const videoTime = actualVideoRef.current?.currentTime || 0;
                const offset = props.musicOffset || 0;

                // Check Start
                if (videoTime < offset && !audioRef.current.paused) {
                  audioRef.current.pause();
                  audioRef.current.currentTime = 0;
                } else if (videoTime >= offset && audioRef.current.paused && !actualVideoRef.current?.paused) {
                  audioRef.current.currentTime = videoTime - offset;
                  audioRef.current.play().catch(() => { });
                }

                // Check End (Trim End)
                // If musicTrim[1] < 100, we might need unwanted logic. 
                // For now, let's just let it play or loop if needed.
              }
            }}
            onVolumeChange={() => {
              // Sync Video Volume if needed, but video volume is usually handled by `videoElement.volume`
              // Props.videoVolume is passed to manipulate the element directly usually via effect above
              if (actualVideoRef.current) {
                actualVideoRef.current.volume = props.videoVolume !== undefined ? props.videoVolume : 1;
              }
            }}
          />

          {/* Caption renderer overlay */}
          {wordTimestamps && selectedPreset && (
            <CaptionRenderer
              key={JSON.stringify(wordTimestamps) + selectedPreset.id}
              videoRef={actualVideoRef as React.RefObject<HTMLVideoElement>}
              wordTimestamps={wordTimestamps}
              preset={selectedPreset}
              wordsPerLine={selectedPreset.wordsPerLine || 4}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default VideoPreview;
