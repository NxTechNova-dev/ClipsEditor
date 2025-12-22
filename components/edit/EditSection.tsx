'use client';

import React, { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Check, Save } from 'lucide-react';
import { Switch } from "@/components/ui/switch";
import { ColorPicker } from "../ui/color-picker";
import { useToast } from "@/hooks/use-toast";
// import { generateASS } from '@/utils/subtitleUtils'; (Unused)

import {
  Select as UiSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Font options
const FONT_FAMILIES = [
  'Inter, sans-serif',
  'Poppins, sans-serif',
  'Roboto, sans-serif',
  'Montserrat, sans-serif',
  'Ubuntu, sans-serif',
  'Pacifico, cursive',
  'Permanent Marker, cursive',
  'Cinzel, serif',
  'Nerko One, cursive',
  'New Amsterdam, cursive',
  'Sniglet, cursive',
  'Jersey10, cursive'
];

// Font weight options
const FONT_WEIGHTS = [
  'normal',
  'bold'
];

// Position options (Unused for now)
// const POSITION_OPTIONS = [
//   { id: 'center', label: 'Center' }
// ];

// Animation options
const ANIMATION_OPTIONS = [
  { id: 'none', label: 'None' },
  { id: 'highlight', label: 'Highlight' },
  { id: 'fade', label: 'Fade' },
  { id: 'slide', label: 'Slide' },
  { id: 'pop', label: 'Pop' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'karaoke', label: 'Karaoke' }
];

// Define the CaptionPreset interface
export interface CaptionPreset {
  id: string;
  name: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  color: string;
  bgColor: string;
  bgOpacity: number;
  textShadow: boolean;
  animation: string;
  position: 'center';
  marginY: number;
  // Additional properties for CaptionRenderer
  alignment?: 'left' | 'center' | 'right';
  shadowColor?: string;
  shadowBlur?: number;
  lineHeight?: number;
  padding?: number;
  backgroundColor?: string;
  highlightColor?: string;
  highlightBgColor?: string;  // Background color for highlighted words
  highlightBgOpacity?: number; // Background opacity for highlighted words
  textColor?: string;
  animationType?: string;
  textOutline?: boolean;
  outlineColor?: string;
  outlineWidth?: number;
  wordsPerLine?: number;
  scale?: number; // Global scale factor for captions
  highlightScale?: number; // Scale factor specifically for highlighted words
  letterSpacing?: number; // Space between characters in pixels
  wordSpacing?: number; // Extra space between words in pixels
  highlightRadius?: number; // Corner radius for highlight background
  renderQuality?: 'STANDARD' | 'HIGH';

  // Padding & Text Overlay
  topPaddingColor?: string;
  topPaddingText?: string;
  bottomPaddingColor?: string;
  bottomPaddingText?: string;
  overlayTextColor?: string;
}

// Predefined caption presets
export const PRESET_OPTIONS: CaptionPreset[] = [
  {
    id: 'basic',
    name: 'Basic',
    fontFamily: 'Poppins, sans-serif',
    fontSize: 42,
    fontWeight: 'normal',
    color: '#FFFFFF',
    bgColor: 'transparent',
    bgOpacity: 0,
    textShadow: false,
    animation: 'highlight',
    position: 'center',
    marginY: 0,
    wordsPerLine: 4,
    highlightColor: '#FFFFFF'
  },
  {
    id: 'basic-yellow',
    name: 'Basic Yellow',
    fontFamily: 'Poppins, sans-serif',
    fontSize: 42,
    fontWeight: 'normal',
    color: '#FFFF00',
    bgColor: 'transparent',
    bgOpacity: 0,
    textShadow: false,
    animation: 'highlight',
    position: 'center',
    marginY: 0,
    wordsPerLine: 4,
    highlightColor: '#FFFF00'
  },
  // {
  //   id: 'word-highlight',
  //   name: 'Word Highlight',
  //   fontFamily: 'Poppins, sans-serif',
  //   fontSize: 42,
  //   fontWeight: 'normal',
  //   color: '#FFFFFF',
  //   bgColor: 'transparent',
  //   bgOpacity: 0,
  //   textShadow: false,
  //   animation: 'highlight',
  //   position: 'center',
  //   marginY: 0,
  //   wordsPerLine: 4,
  //   highlightColor: '#FFFFFF',
  //   highlightBgColor: '#FF00FF',  // Magenta background for highlighted words
  //   highlightBgOpacity: 1,        // Fully opaque
  //   textOutline: false
  // },
  {
    id: 'yallow',
    name: 'Yallow Highlight',
    fontFamily: 'Poppins, sans-serif',
    fontSize: 42,
    fontWeight: 'bold',
    color: '#FFFFFF',
    bgColor: 'transparent',
    bgOpacity: 0,
    textShadow: false,
    animation: 'highlight',
    position: 'center',
    marginY: 0,
    wordsPerLine: 4,
    highlightColor: '#FFFF00',
    textOutline: false
  },
  // {
  //   id: 'highlight-box',
  //   name: 'Highlight Box',
  //   fontFamily: 'Roboto, sans-serif',
  //   fontSize: 42,
  //   fontWeight: 'normal',
  //   color: '#ffffff',
  //   bgColor: 'transparent',
  //   bgOpacity: 0,
  //   textShadow: false,
  //   animation: 'highlight',
  //   position: 'center',
  //   marginY: 0,
  //   wordsPerLine: 4,
  //   highlightColor: '#000000',
  //   highlightBgColor: '#FFFF00',  // Yellow highlight background
  //   highlightBgOpacity: 1,        // Fully opaque
  //   textOutline: false
  // },
  // {
  //   id: 'subtle-highlight',
  //   name: 'Subtle Highlight',
  //   fontFamily: 'Montserrat, sans-serif',
  //   fontSize: 42,
  //   fontWeight: 'normal',
  //   color: '#FFFFFF',
  //   bgColor: '#000000',
  //   bgOpacity: 0.5,
  //   textShadow: false,
  //   animation: 'highlight',
  //   position: 'center',
  //   marginY: 0,
  //   wordsPerLine: 4,
  //   highlightColor: '#FFFFFF',
  //   highlightBgColor: '#FFFFFF',  // White highlight background
  //   highlightBgOpacity: 0.3,      // Very transparent
  //   textOutline: false
  // },
  {
    id: 'one-word',
    name: 'One Word Color',
    fontFamily: 'Poppins, sans-serif',
    fontSize: 42,
    fontWeight: 'bold',
    color: '#FFFFFF',
    bgColor: 'transparent',
    bgOpacity: 0,
    textShadow: false,
    animation: 'highlight',
    position: 'center',
    marginY: 0,
    wordsPerLine: 4,
    highlightColor: '#FF0000'
  },
  {
    id: 'iman-v1',
    name: 'Iman V1',
    fontFamily: 'Poppins, sans-serif',
    fontSize: 42,
    fontWeight: 'normal',
    color: '#FFFFFF',
    bgColor: 'transparent',
    bgOpacity: 0,
    textShadow: true,
    animation: 'highlight',
    position: 'center',
    marginY: 0,
    wordsPerLine: 4,
    highlightColor: '#FFFF00'
  },
  {
    id: 'mirage',
    name: 'Mirage',
    fontFamily: 'Poppins, sans-serif',
    fontSize: 42,
    fontWeight: 'bold',
    color: '#FFFFFF',
    bgColor: 'transparent',
    bgOpacity: 0,
    textShadow: true,
    animation: 'highlight',
    position: 'center',
    marginY: 0,
    wordsPerLine: 4,
    highlightColor: '#02FFFF'
  },
  {
    id: 'iman',
    name: 'Iman',
    fontFamily: 'Poppins, sans-serif',
    fontSize: 42,
    fontWeight: 'bold',
    color: '#FFFFFF',
    bgColor: 'transparent',
    bgOpacity: 0,
    textShadow: true,
    animation: 'highlight',
    position: 'center',
    marginY: 0,
    wordsPerLine: 4,
    highlightColor: '#FFFFFF'
  },
  {
    id: "Highlight-Box",
    name: "Highlight Box",
    fontFamily: "Nerko One, cursive",
    fontSize: 42,
    fontWeight: "normal",
    color: "#FFFFFF",
    bgColor: "transparent",
    bgOpacity: 0,
    textShadow: true,
    animation: "highlight",
    position: "center",
    marginY: 0,
    wordsPerLine: 4,
    highlightColor: "#FFFF00"
  },
  {
    id: "new-amsterdam",
    name: "New Amsterdam",
    animation: "highlight",
    bgColor: "transparent",
    bgOpacity: 0,
    color: "#FFFFFF",
    fontFamily: "New Amsterdam, cursive",
    fontSize: 42,
    fontWeight: "bold",
    highlightColor: "#FF0000",
    marginY: 0,
    position: "center",
    textShadow: false,
    wordsPerLine: 3,
    scale: 1.0, // Default scale
    highlightScale: 1.3 // Scale up highlighted words by 30%
  },
  {
    id: "hormozi",
    name: "Hormozi",
    fontFamily: "Montserrat, sans-serif",
    fontSize: 42,
    fontWeight: "bold",
    color: "#FFFFFF",
    bgColor: "transparent",
    bgOpacity: 0,
    textShadow: false,
    animation: "highlight",
    position: "center",
    marginY: 0,
    wordsPerLine: 3,
    highlightColor: "#FFFFFF",
    highlightBgColor: "#8B5CF6",
    highlightBgOpacity: 1,
    textOutline: false
  }
];

interface EditSectionProps {
  onPresetChange: (preset: CaptionPreset) => void;
  initialPreset?: CaptionPreset;
  videoUrl?: string; // URL to the video for preview
  wordTimestampsUrl?: string; // URL to the word timestamps for captions
}

export default function EditSection({ onPresetChange, initialPreset }: EditSectionProps) {
  const { toast } = useToast();

  // Initialize with a default preset or provided initial preset
  const [selectedPreset, setSelectedPreset] = useState<CaptionPreset>(() => {
    // If initialPreset is provided, use it
    if (initialPreset) return initialPreset;

    // Otherwise look for basic preset
    const defaultPreset = PRESET_OPTIONS.find(p => p.id === 'basic');

    // If basic preset is not found, use the first available preset
    return defaultPreset || PRESET_OPTIONS[0];
  });

  // For custom preset editing
  const [customPreset, setCustomPreset] = useState<CaptionPreset>({
    ...selectedPreset,
    id: 'custom',
    name: 'Custom',
    letterSpacing: selectedPreset.letterSpacing || 0,
    wordSpacing: selectedPreset.wordSpacing || 0,
    textOutline: selectedPreset.textOutline || false,
    outlineColor: selectedPreset.outlineColor || '#000000',
    outlineWidth: selectedPreset.outlineWidth || 1
  });

  // State for DB templates
  const [dbTemplates, setDbTemplates] = useState<CaptionPreset[]>([]);
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  // Prevent hydration mismatch
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Fetch templates from API
  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        const res = await fetch('/api/templates');
        if (res.ok) {
          const data = await res.json();
          // Map DB templates to CaptionPreset format
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const mapped = data.map((t: any) => ({
            id: t.id,
            name: t.name,
            fontFamily: t.font,
            color: t.textColor,
            bgColor: t.backgroundColor || 'transparent',
            // Default values for missing fields or map from styleConfig
            fontSize: t.styleConfig?.fontSize || 42,
            fontWeight: t.styleConfig?.fontWeight || 'normal',
            bgOpacity: t.styleConfig?.bgOpacity || 0,
            textShadow: t.styleConfig?.textShadow || false,
            animation: t.styleConfig?.animation || 'highlight',
            position: 'center',
            marginY: 0,
            wordsPerLine: t.styleConfig?.wordsPerLine || 4,
            highlightColor: t.styleConfig?.highlightColor || '#FFFF00',
            textOutline: t.styleConfig?.textOutline || false,
            outlineColor: t.styleConfig?.outlineColor || '#000000',
            outlineWidth: t.styleConfig?.outlineWidth || 1,
            isPublic: t.isPublic, // Keep track if it's global
            userId: t.userId
          }));
          setDbTemplates(mapped);
        }
      } catch (error) {
        console.error('Error fetching templates:', error);
      }
    };

    if (isMounted) {
      fetchTemplates();
    }
  }, [isMounted]);

  // Save current custom preset to DB
  const saveTemplateToDb = async () => {
    setIsSavingTemplate(true);
    try {
      const payload = {
        name: customPreset.name,
        font: customPreset.fontFamily,
        textColor: customPreset.color,
        backgroundColor: customPreset.bgColor,
        category: 'Custom',
        isPublic: false,
        styleConfig: {
          fontSize: customPreset.fontSize,
          fontWeight: customPreset.fontWeight,
          bgOpacity: customPreset.bgOpacity,
          textShadow: customPreset.textShadow,
          animation: customPreset.animation,
          wordsPerLine: customPreset.wordsPerLine,
          highlightColor: customPreset.highlightColor,
          textOutline: customPreset.textOutline,
          outlineColor: customPreset.outlineColor,
          outlineWidth: customPreset.outlineWidth
        }
      };

      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const newT = await res.json();
        // Add to local state immediately
        const mappedNew = {
          ...customPreset,
          id: newT.id,
          name: newT.name,
          userId: newT.userId,
          isPublic: false
        };
        setDbTemplates([mappedNew, ...dbTemplates]);
        toast({
          title: "Template Saved",
          description: "Your caption style has been saved successfully!"
        });
      }
    } catch (e) {
      console.error("Error saving template", e);
      toast({
        title: "Save Failed",
        description: "Could not save template. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsSavingTemplate(false);
    }
  };


  // Handle preset selection
  const handlePresetSelect = (presetId: string) => {
    // Check Predefined
    let preset = PRESET_OPTIONS.find(p => p.id === presetId);

    // Check DB Templates
    if (!preset) {
      preset = dbTemplates.find(p => p.id === presetId);
    }

    // Check Local Storage Custom
    if (!preset) {
      preset = customPresets.find(p => p.id === presetId);
    }

    if (preset) {
      setSelectedPreset(preset);
      setCustomPreset({ ...preset, id: 'custom', name: 'Custom' });
      setEditMode(false);
      onPresetChange(preset);
    }
  };

  // ... (Keep handleCustomPresetChange)
  const [editMode, setEditMode] = useState(true); // Start with edit mode enabled
  const [customPresets, setCustomPresets] = useState<CaptionPreset[]>([]);

  // Load custom presets from local storage on mount
  useEffect(() => {
    const saved = localStorage.getItem('custom_caption_presets');
    if (saved) {
      try {
        setCustomPresets(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse custom presets", e);
      }
    }
  }, []);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleCustomPresetChange = (key: keyof CaptionPreset, value: any) => {
    setCustomPreset((prev) => {
      const updated = { ...prev, [key]: value };
      // Auto-apply changes instantly to preview
      onPresetChange(updated);
      return updated;
    });
    setEditMode(true);
  };

  const applyCustomPreset = () => {
    onPresetChange(customPreset);
    setEditMode(false);
  };


  return (
    <div className="px-4 py-3 rounded-lg border border-white/10 w-full">
      <h3 className="text-xl font-bold mb-4">Caption Styles</h3>

      <Tabs defaultValue="presets">
        <TabsList className="w-full grid grid-cols-3 mb-4 bg-white/5">
          <TabsTrigger value="presets">Presets</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="custom">Customize</TabsTrigger>
        </TabsList>

        {/* Preset Selection Section */}
        <TabsContent value="presets" className="space-y-4">
          <RadioGroup
            value={selectedPreset?.id || ""}
            onValueChange={handlePresetSelect}
            className="grid grid-cols-2 gap-2"
          >
            {PRESET_OPTIONS.map((preset) => (
              <div
                key={preset.id}
                className={`border rounded-lg p-2 relative cursor-pointer hover:bg-white/5 transition-colors ${selectedPreset?.id === preset.id ? 'border-purple-500 bg-purple-500/20' : 'border-white/10'
                  }`}
                onClick={() => handlePresetSelect(preset.id)}
              >
                {/* ... (Existing Preset Render) ... */}
                <div className="flex flex-col h-full">
                  <Label
                    htmlFor={preset.id}
                    className="font-medium cursor-pointer"
                  >
                    {preset.name}
                  </Label>

                  {/* Preset Preview */}
                  <div
                    className="h-16 mt-2 rounded flex items-center justify-center text-center p-2"
                    style={{
                      backgroundColor: '#49556c',
                      color: preset.color,
                      fontFamily: preset.fontFamily,
                      fontSize: `16px`,
                      fontWeight: preset.fontWeight,
                      textShadow: preset.textShadow ? '1px 1px 2px rgba(0,0,0,0.8)' : 'none',
                      position: 'relative',
                      overflow: 'hidden'
                    }}
                  >
                    <span style={{
                      textTransform: preset.id.includes('word') || preset.id === 'mirage' || preset.id === 'iman' ? 'uppercase' : 'none',
                      fontWeight: preset.fontWeight
                    }}>
                      This is <span style={{
                        color: preset.highlightColor,
                        padding: preset.id === 'Highlight-Box' ? '0 4px' : 0,
                        textShadow: preset.id === 'mirage' ? '0 0 8px #ffffff, 0 0 12px rgba(255,255,255,0.8)' :
                          preset.id === 'iman' ? '0 0 10px rgba(255,255,255,0.9)' : 'inherit',
                        transform: preset.id === 'new-amsterdam' && preset.highlightScale ?
                          `scale(${preset.highlightScale})` : 'none',
                        display: 'inline-block',
                        transformOrigin: 'center',
                        WebkitTextStroke: preset.textOutline ?
                          `${preset.outlineWidth || 1}px ${preset.outlineColor || '#000000'}` : 'inherit'
                      }}>how</span> look
                    </span>
                  </div>
                </div>
                {selectedPreset?.id === preset.id && (
                  <div className="absolute top-2 right-2 text-purple-600">
                    <Check size={16} />
                  </div>
                )}
              </div>
            ))}
          </RadioGroup>
        </TabsContent>

        {/* Templates Tab (DB Templates) */}
        <TabsContent value="templates" className="space-y-4">
          <RadioGroup
            value={selectedPreset?.id || ""}
            onValueChange={handlePresetSelect}
            className="grid grid-cols-2 gap-2"
          >
            {/* Global and User Templates from DB */}
            {dbTemplates.map((preset) => (
              <div
                key={preset.id}
                className={`border rounded-lg p-2 relative cursor-pointer hover:bg-white/5 transition-colors ${selectedPreset?.id === preset.id ? 'border-purple-500 bg-purple-500/20' : 'border-white/10'
                  }`}
                onClick={() => handlePresetSelect(preset.id)}
              >
                <div className="flex flex-col h-full">
                  <div className="flex justify-between items-center">
                    <Label className="font-medium cursor-pointer truncate">{preset.name}</Label>
                    {/* Badge for Type */}
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {(preset as any).isPublic ?
                      <span className='text-[10px] bg-blue-500/20 text-blue-300 px-1 rounded'>Global</span> :
                      <span className='text-[10px] bg-green-500/20 text-green-300 px-1 rounded'>My</span>
                    }
                  </div>

                  <div
                    className="h-16 mt-2 rounded flex items-center justify-center text-center p-2"
                    style={{
                      backgroundColor: '#49556c',
                      color: preset.color,
                      fontFamily: preset.fontFamily,
                      fontWeight: preset.fontWeight,
                      textShadow: preset.textShadow ? '1px 1px 2px rgba(0,0,0,0.8)' : 'none',
                      fontSize: '16px',
                      overflow: 'hidden'
                    }}
                  >
                    <span style={{ fontWeight: preset.fontWeight }}>
                      Preview <span style={{ color: preset.highlightColor }}>Text</span>
                    </span>
                  </div>
                </div>
                {selectedPreset?.id === preset.id && (
                  <div className="absolute top-2 right-2 text-purple-600">
                    <Check size={16} />
                  </div>
                )}
              </div>
            ))}

            {dbTemplates.length === 0 && (
              <div className="col-span-2 text-center py-8 text-gray-500 border border-dashed border-white/10 rounded-lg">
                No templates found. Save your styles to see them here!
              </div>
            )}
          </RadioGroup>
        </TabsContent>


        {/* Custom Section */}
        <TabsContent value="custom" className="space-y-4">
          <div className="flex justify-between items-center mb-4">
            {/* ... */}
            <div className="flex gap-2">
              <Input
                className="h-8 w-32 bg-black/20 border-white/10"
                placeholder="Template Name"
                value={customPreset.name}
                onChange={(e) => setCustomPreset({ ...customPreset, name: e.target.value })}
              />
              <Button
                variant="default"
                size="sm"
                onClick={saveTemplateToDb}
                disabled={isSavingTemplate}
                className="gap-1 bg-green-600 hover:bg-green-700"
              >
                <Save size={16} />
                {isSavingTemplate ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </div>
          {/* ... (Rest of Custom Form) ... */}


          {/* Preview of custom style - Sticky Header */}
          <div className="sticky top-0 z-50 bg-[#130720] pb-4 pt-2 border-b border-white/5 mb-4 shadow-xl">
            <Label className="text-gray-400 text-xs mb-2 block">Live Preview</Label>
            <div
              className="h-24 rounded-lg flex items-center justify-center text-center p-4 transition-all duration-300"
              style={{
                backgroundColor: '#49556c',
                backgroundImage: 'linear-gradient(45deg, #374151 25%, transparent 25%), linear-gradient(-45deg, #374151 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #374151 75%), linear-gradient(-45deg, transparent 75%, #374151 75%)',
                backgroundSize: '20px 20px',
                backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                color: customPreset.color,
                fontFamily: customPreset.fontFamily,
                fontSize: `${(customPreset.fontSize / 2) * (customPreset.scale || 1.0)}px`,
                fontWeight: customPreset.fontWeight,
                textShadow: customPreset.textShadow ? '1px 1px 2px rgba(0,0,0,0.8)' : 'none',
                position: 'relative',
                overflow: 'hidden',
                WebkitTextStroke: customPreset.textOutline ?
                  `${customPreset.outlineWidth || 1}px ${customPreset.outlineColor || '#000000'}` : 'inherit',
                boxShadow: 'inset 0 0 20px rgba(0,0,0,0.5)'
              }}
            >
              <span style={{
                textTransform: customPreset.id.includes('word') || customPreset.id === 'mirage' || customPreset.id === 'iman' ? 'uppercase' : 'none',
                fontWeight: customPreset.fontWeight
              }}>
                This is <span style={{
                  color: customPreset.highlightColor,
                  backgroundColor: customPreset.highlightBgColor,
                  borderRadius: `${customPreset.highlightRadius !== undefined ? customPreset.highlightRadius : 4}px`,
                  padding: customPreset.id === 'Highlight-Box' ? '0 4px' : '0 4px', // Force padding if background exists
                  textShadow: customPreset.id === 'mirage' ? '0 0 8px #ffffff, 0 0 12px rgba(255,255,255,0.8)' :
                    customPreset.id === 'iman' ? '0 0 10px rgba(255,255,255,0.9)' : 'inherit',
                  // Apply special scaling for New Amsterdam preset
                  transform: customPreset.id === 'new-amsterdam' && customPreset.highlightScale ?
                    `scale(${customPreset.highlightScale})` : 'none',
                  display: 'inline-block', // Required for transform to work properly
                  transformOrigin: 'center', // Scale from center
                  WebkitTextStroke: customPreset.textOutline ?
                    `${customPreset.outlineWidth || 1}px ${customPreset.outlineColor || '#000000'}` : 'inherit'
                }}>how</span> the subtitles look
              </span>
            </div>
          </div>

          {/* Customization Controls */}
          <div className="space-y-6">

            {/* --- 1. Typography (Font & Text) --- */}
            <div className="space-y-4 pt-2">
              <h4 className="text-sm font-bold text-white/50 border-b border-white/10 pb-1">Typography</h4>

              {/* Font Family */}
              <div className="space-y-2">
                <Label className="text-gray-200">Font Family</Label>
                <UiSelect
                  value={customPreset.fontFamily.split(',')[0]} // Handle potential suffix
                  onValueChange={(val) => {
                    // Find full font string
                    const fullFont = FONT_FAMILIES.find(f => f.startsWith(val)) || val;
                    handleCustomPresetChange('fontFamily', fullFont);
                  }}
                >
                  <SelectTrigger className="w-full bg-[#1f1035] border-white/20 text-white h-10">
                    <SelectValue placeholder="Select Font" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1f1035] border-white/20 text-white max-h-60">
                    {FONT_FAMILIES.map((font) => {
                      const familyName = font.split(',')[0];
                      return (
                        <SelectItem key={font} value={familyName} style={{ fontFamily: font, fontSize: '16px' }}>
                          {familyName}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </UiSelect>
              </div>

              {/* Font Weight */}
              <div className="space-y-2">
                <Label className="text-gray-300">Font Weight</Label>
                <RadioGroup
                  value={customPreset.fontWeight}
                  onValueChange={(value) => handleCustomPresetChange('fontWeight', value)}
                  className="flex gap-4"
                >
                  {FONT_WEIGHTS.map((weight) => (
                    <div key={weight} className="flex items-center space-x-2">
                      <RadioGroupItem value={weight} id={`weight-${weight}`} />
                      <Label htmlFor={`weight-${weight}`} style={{ fontWeight: weight }}>
                        {weight.charAt(0).toUpperCase() + weight.slice(1)}
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              </div>

              {/* Font Size */}
              <div>
                <Label className="text-gray-300">Font Size</Label>
                <Slider
                  defaultValue={[customPreset.fontSize]}
                  min={12}
                  max={96}
                  step={1}
                  onValueChange={(value) => handleCustomPresetChange('fontSize', value[0])}
                  className="py-4"
                />
                <div className="flex justify-between text-xs text-gray-500">
                  <span>12px</span>
                  <span>{customPreset.fontSize}px</span>
                  <span>96px</span>
                </div>
              </div>

              {/* Text Color */}
              <div className="space-y-2">
                <Label className="text-gray-300">Text Color</Label>
                <ColorPicker
                  value={customPreset.color}
                  onChange={(value) => handleCustomPresetChange('color', value)}
                />
              </div>

            </div>

            {/* --- 2. Highlight & Decoration --- */}
            <div className="space-y-4 pt-2">
              <h4 className="text-sm font-bold text-white/50 border-b border-white/10 pb-1">Highlighted Word</h4>

              {/* Highlight Color */}
              <div className="space-y-2">
                <Label className="text-gray-300">Text Color (Active)</Label>
                <ColorPicker
                  value={customPreset.highlightColor || '#FFFF00'}
                  onChange={(value) => handleCustomPresetChange('highlightColor', value)}
                />
              </div>

              {/* Highlight Background Color */}
              <div className="space-y-2">
                <Label className="text-gray-300">Background Color (Active)</Label>
                <ColorPicker
                  value={customPreset.highlightBgColor || 'transparent'}
                  onChange={(value) => handleCustomPresetChange('highlightBgColor', value)}
                />
                <p className="text-xs text-gray-500">Set color to enable background box</p>
              </div>

              {/* Show options only if background color is set */}
              {customPreset.highlightBgColor && customPreset.highlightBgColor !== 'transparent' && (
                <div className="pl-3 border-l-2 border-white/10 space-y-4 ml-1">

                  {/* Corner Rounding Toggle */}
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Label className="text-white">Rounded Corners</Label>
                        <span className="text-[10px] bg-purple-500/20 text-purple-300 px-1.5 py-0.5 rounded border border-purple-500/30">2x Credits</span>
                      </div>
                      <p className="text-xs text-gray-400">High quality vector rendering</p>
                    </div>
                    <Switch
                      checked={customPreset.highlightRadius ? customPreset.highlightRadius > 0 : false}
                      onCheckedChange={(checked) => {
                        handleCustomPresetChange('highlightRadius', checked ? 12 : 0);
                        handleCustomPresetChange('renderQuality', checked ? 'HIGH' : 'STANDARD');
                      }}
                    />
                  </div>

                  {/* Radius Slider (Only if toggle is ON) */}
                  {(customPreset.highlightRadius !== undefined && customPreset.highlightRadius > 0) && (
                    <div className="animate-in fade-in slide-in-from-top-2">
                      <div className="flex justify-between">
                        <Label className="text-gray-300 text-sm">Radius Amount</Label>
                        <span className="text-xs text-gray-400">{customPreset.highlightRadius}px</span>
                      </div>
                      <Slider
                        value={[customPreset.highlightRadius || 0]}
                        min={1}
                        max={40}
                        step={1}
                        onValueChange={(value) => {
                          handleCustomPresetChange('highlightRadius', value[0]);
                          handleCustomPresetChange('renderQuality', 'HIGH');
                        }}
                        className="py-4"
                      />
                    </div>
                  )}

                  {/* Background Opacity */}
                  <div>
                    <Label className="text-gray-300 text-sm">Opacity</Label>
                    <Slider
                      defaultValue={[customPreset.highlightBgOpacity !== undefined ? customPreset.highlightBgOpacity * 100 : 100]}
                      min={0}
                      max={100}
                      step={1}
                      onValueChange={(value) => handleCustomPresetChange('highlightBgOpacity', value[0] / 100)}
                      className="py-4"
                    />
                  </div>
                </div>
              )}

              {/* Animation */}
              <div className="space-y-2 pt-2">
                <Label className="text-gray-200">Animation Style</Label>
                <RadioGroup
                  value={customPreset.animation}
                  onValueChange={(value) => handleCustomPresetChange('animation', value)}
                  className="grid grid-cols-2 gap-2"
                >
                  {ANIMATION_OPTIONS.map((animation) => (
                    <div key={animation.id} className="flex items-center space-x-2 relative cursor-pointer z-10">
                      <RadioGroupItem value={animation.id} id={`animation-${animation.id}`} />
                      <Label htmlFor={`animation-${animation.id}`} className="text-gray-200 cursor-pointer w-full py-1 text-sm">
                        {animation.label}
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              </div>

              {/* Highlight Scale (Scale active word) */}
              <div>
                <Label className="text-gray-200">Scale Active Word</Label>
                <Slider
                  defaultValue={[customPreset.highlightScale || 1.0]}
                  min={1.0}
                  max={1.5}
                  step={0.05}
                  onValueChange={(value) => handleCustomPresetChange('highlightScale', value[0])}
                  className="py-4"
                />
              </div>

            </div>

            {/* --- 3. Layout & Spacing --- */}
            <div className="space-y-4 pt-2">
              <h4 className="text-sm font-bold text-white/50 border-b border-white/10 pb-1">Layout & Spacing</h4>

              {/* Vertical Position */}
              <div className="space-y-2">
                <div className="flex justify-between">
                  <Label className="text-gray-200">Vertical Position</Label>
                  <span className="text-sm text-gray-500">
                    {customPreset.marginY > 0 ? `Bottom +${customPreset.marginY}` :
                      customPreset.marginY < 0 ? `Top ${customPreset.marginY}` : 'Center'}
                  </span>
                </div>
                <Slider
                  min={-300}
                  max={300}
                  step={10}
                  value={[customPreset.marginY]}
                  onValueChange={(value) => handleCustomPresetChange('marginY', value[0])}
                  className="py-4"
                />
              </div>

              {/* Text Shadow */}
              <div className="flex items-center justify-between">
                <Label htmlFor="text-shadow" className="text-gray-200">Text Shadow</Label>
                <Switch
                  id="text-shadow"
                  checked={customPreset.textShadow}
                  onCheckedChange={(value) => handleCustomPresetChange('textShadow', value)}
                />
              </div>

              {/* Letter Spacing */}
              <div>
                <Label className="text-gray-200">Letter Spacing</Label>
                <Slider
                  defaultValue={[customPreset.letterSpacing || 0]}
                  min={-2}
                  max={10}
                  step={0.5}
                  onValueChange={(value) => handleCustomPresetChange('letterSpacing', value[0])}

                />
                <div className="flex justify-between text-xs">
                  <span>Tight</span>
                  <span>{(customPreset.letterSpacing || 0).toFixed(1)}px</span>
                  <span>Wide</span>
                </div>
              </div>

              {/* Word Spacing */}
              <div>
                <Label className="text-gray-200">Word Spacing</Label>
                <Slider
                  defaultValue={[customPreset.wordSpacing || 0]}
                  min={0}
                  max={20}
                  step={1}
                  onValueChange={(value) => handleCustomPresetChange('wordSpacing', value[0])}

                />
                <div className="flex justify-between text-xs">
                  <span>Normal</span>
                  <span>{customPreset.wordSpacing || 0}px</span>
                  <span>Wide</span>
                </div>
              </div>

              {/* Words Per Line */}
              <div>
                <Label className="text-gray-200">Words Per Line</Label>
                <Slider
                  defaultValue={[customPreset.wordsPerLine || 4]}
                  min={2}
                  max={8}
                  step={1}
                  onValueChange={(value) => handleCustomPresetChange('wordsPerLine', value[0])}

                />
                <div className="flex justify-between text-xs">
                  <span>2</span>
                  <span>{customPreset.wordsPerLine || 4}</span>
                  <span>8</span>
                </div>
              </div>

              {/* Apply Button */}
              {!editMode && (
                <Button
                  variant="default"
                  className="w-full mt-4"
                  onClick={applyCustomPreset}
                >
                  Apply Custom Style
                </Button>
              )}


              {/* Letter Spacing */}
              <div>
                <Label className="text-gray-200">Letter Spacing</Label>
                <Slider
                  defaultValue={[customPreset.letterSpacing || 0]}
                  min={-2}
                  max={10}
                  step={0.5}
                  onValueChange={(value) => handleCustomPresetChange('letterSpacing', value[0])}

                />
                <div className="flex justify-between text-xs">
                  <span>Tight</span>
                  <span>{(customPreset.letterSpacing || 0).toFixed(1)}px</span>
                  <span>Wide</span>
                </div>
              </div>

              {/* Word Spacing */}
              <div>
                <Label className="text-gray-200">Word Spacing</Label>
                <Slider
                  defaultValue={[customPreset.wordSpacing || 0]}
                  min={0}
                  max={20}
                  step={1}
                  onValueChange={(value) => handleCustomPresetChange('wordSpacing', value[0])}

                />
                <div className="flex justify-between text-xs">
                  <span>Normal</span>
                  <span>{customPreset.wordSpacing || 0}px</span>
                  <span>Wide</span>
                </div>
              </div>

              {/* Words Per Line */}
              <div>
                <Label className="text-gray-200">Words Per Line</Label>
                <Slider
                  defaultValue={[customPreset.wordsPerLine || 4]}
                  min={2}
                  max={8}
                  step={1}
                  onValueChange={(value) => handleCustomPresetChange('wordsPerLine', value[0])}

                />
                <div className="flex justify-between text-xs">
                  <span>2</span>
                  <span>{customPreset.wordsPerLine || 4} words</span>
                  <span>8</span>
                </div>
              </div>

            </div> {/* End Layout Section */}

          </div> {/* End Control Container */}

          <div className="pt-4 border-t border-white/10 mt-6">
            {editMode && (
              <Button
                variant="secondary"
                className="w-full mt-4"
                onClick={applyCustomPreset}
              >
                Apply Custom Style
              </Button>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div >
  );
}