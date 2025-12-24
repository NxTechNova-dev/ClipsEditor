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
  timestampOffset?: number;
  metadata?: {
    title?: string;
    hook?: string;
    highlights?: string;
  };
  // Padding configuration
  paddingConfig?: {
    topColor: string;
    bottomColor: string;
    topText: { content: string; fontFamily: string; fontSize: number; fontColor: string; bold: boolean; italic: boolean };
    bottomText: { content: string; fontFamily: string; fontSize: number; fontColor: string; bold: boolean; italic: boolean };
  };
}

const VideoPreview: React.FC<VideoPreviewProps> = ({
  videoUrl,
  wordTimestampsUrl,
  wordTimestampsData,
  selectedPreset,
  videoSrc,
  isYoutube,
  videoRef: externalVideoRef,
  metadata,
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
        <div className="relative flex flex-col" style={{ maxWidth: '100%' }}>
          {/* Top Padding Area */}
          {props.paddingConfig && (
            <div
              className="w-full flex items-center justify-center py-3"
              style={{ backgroundColor: props.paddingConfig.topColor }}
            >
              {props.paddingConfig.topText.content && (
                <span
                  style={{
                    fontFamily: props.paddingConfig.topText.fontFamily,
                    fontSize: `${props.paddingConfig.topText.fontSize}px`,
                    color: props.paddingConfig.topText.fontColor,
                    fontWeight: props.paddingConfig.topText.bold ? 'bold' : 'normal',
                    fontStyle: props.paddingConfig.topText.italic ? 'italic' : 'normal',
                  }}
                >
                  {props.paddingConfig.topText.content
                    .replace(/\{\{title\}\}/g, metadata?.title || '')
                    .replace(/\{\{hook\}\}/g, metadata?.hook || '')
                    .replace(/\{\{highlights\}\}/g, metadata?.highlights || '')}
                </span>
              )}
            </div>
          )}

          <video
            ref={actualVideoRef}
            src={videoUrl || videoSrc}
            className="w-full h-auto shadow-2xl ring-1 ring-white/10"
            style={{ height: props.paddingConfig ? '45vh' : '55vh', display: 'block' }}
            preload="auto"
            onPlay={() => {
              if (audioRef.current && props.musicTrack) {
                const videoTime = actualVideoRef.current?.currentTime || 0;
                if (videoTime >= (props.musicOffset || 0)) {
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
                  audioRef.current.pause();
                }
              }
            }}
            onTimeUpdate={() => {
              if (audioRef.current && props.musicTrack) {
                const videoTime = actualVideoRef.current?.currentTime || 0;
                const offset = props.musicOffset || 0;
                if (videoTime < offset && !audioRef.current.paused) {
                  audioRef.current.pause();
                  audioRef.current.currentTime = 0;
                } else if (videoTime >= offset && audioRef.current.paused && !actualVideoRef.current?.paused) {
                  audioRef.current.currentTime = videoTime - offset;
                  audioRef.current.play().catch(() => { });
                }
              }
            }}
            onVolumeChange={() => {
              if (actualVideoRef.current) {
                actualVideoRef.current.volume = props.videoVolume !== undefined ? props.videoVolume : 1;
              }
            }}
          />

          {/* Bottom Padding Area */}
          {props.paddingConfig && (
            <div
              className="w-full flex items-center justify-center py-3"
              style={{ backgroundColor: props.paddingConfig.bottomColor }}
            >
              {props.paddingConfig.bottomText.content && (
                <span
                  style={{
                    fontFamily: props.paddingConfig.bottomText.fontFamily,
                    fontSize: `${props.paddingConfig.bottomText.fontSize}px`,
                    color: props.paddingConfig.bottomText.fontColor,
                    fontWeight: props.paddingConfig.bottomText.bold ? 'bold' : 'normal',
                    fontStyle: props.paddingConfig.bottomText.italic ? 'italic' : 'normal',
                  }}
                >
                  {props.paddingConfig.bottomText.content
                    .replace(/\{\{title\}\}/g, metadata?.title || '')
                    .replace(/\{\{hook\}\}/g, metadata?.hook || '')
                    .replace(/\{\{highlights\}\}/g, metadata?.highlights || '')}
                </span>
              )}
            </div>
          )}

          {/* Caption renderer overlay - positioned over the video */}
          {wordTimestamps && selectedPreset && (
            <CaptionRenderer
              key={JSON.stringify(wordTimestamps) + selectedPreset.id}
              videoRef={actualVideoRef as React.RefObject<HTMLVideoElement>}
              wordTimestamps={wordTimestamps}
              preset={selectedPreset}
              wordsPerLine={selectedPreset.wordsPerLine || 4}
              timestampOffset={props.timestampOffset}
              metadata={metadata}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default VideoPreview;
