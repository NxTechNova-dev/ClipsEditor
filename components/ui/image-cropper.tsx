"use client";

import { useState, useCallback } from 'react';
import Cropper from 'react-easy-crop';
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import getCroppedImg from '@/lib/utils/cropImage'; // Helper function we will create
import { Loader2, Check, X } from "lucide-react";

interface ImageCropperProps {
    imageSrc: string | null;
    isOpen: boolean;
    onClose: () => void;
    onCropComplete: (croppedImage: Blob) => void;
    aspect?: number;
}

export function ImageCropper({ imageSrc, isOpen, onClose, onCropComplete, aspect = 1 }: ImageCropperProps) {
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);
    const [isCropping, setIsCropping] = useState(false);

    const onCropChange = (crop: { x: number; y: number }) => {
        setCrop(crop);
    };

    const onZoomChange = (zoom: number) => {
        setZoom(zoom);
    };

    const onCropCompleteCallback = useCallback((croppedArea: any, croppedAreaPixels: any) => {
        setCroppedAreaPixels(croppedAreaPixels);
    }, []);

    const handleSave = async () => {
        if (!imageSrc || !croppedAreaPixels) return;

        setIsCropping(true);
        try {
            const croppedImage = await getCroppedImg(imageSrc, croppedAreaPixels);
            if (croppedImage) {
                onCropComplete(croppedImage);
            }
            onClose();
        } catch (e) {
            console.error(e);
        } finally {
            setIsCropping(false);
        }
    };

    if (!imageSrc) return null;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-xl bg-[#0a0118] border-white/10 text-white p-0 overflow-hidden flex flex-col h-[80vh]">
                <DialogHeader className="p-4 border-b border-white/10 bg-black/40 z-10">
                    <DialogTitle>Crop Image</DialogTitle>
                </DialogHeader>

                <div className="relative flex-1 bg-black w-full min-h-[300px]">
                    <Cropper
                        image={imageSrc}
                        crop={crop}
                        zoom={zoom}
                        aspect={aspect}
                        onCropChange={onCropChange}
                        onCropComplete={onCropCompleteCallback}
                        onZoomChange={onZoomChange}
                        classes={{
                            containerClassName: "rounded-none"
                        }}
                    />
                </div>

                <div className="p-6 bg-black/40 border-t border-white/10 space-y-4 z-10">
                    <div className="flex items-center gap-4">
                        <span className="text-xs text-gray-400 font-medium uppercase tracking-wider">Zoom</span>
                        <Slider
                            value={[zoom]}
                            min={1}
                            max={3}
                            step={0.1}
                            onValueChange={(vals) => setZoom(vals[0])}
                            className="flex-1"
                        />
                    </div>

                    <DialogFooter className="flex gap-2 sm:gap-0">
                        <Button variant="outline" onClick={onClose} className="border-white/10 hover:bg-white/5 text-gray-300">
                            Cancel
                        </Button>
                        <Button onClick={handleSave} disabled={isCropping} className="bg-purple-600 hover:bg-purple-500 text-white">
                            {isCropping ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Check className="w-4 h-4 mr-2" />}
                            Apply Crop
                        </Button>
                    </DialogFooter>
                </div>
            </DialogContent>
        </Dialog>
    );
}
