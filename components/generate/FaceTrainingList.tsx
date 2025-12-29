"use client";

import { useState, useEffect } from "react";
import { User, Plus, UploadCloud, Trash2, Camera, Check, Sparkles, Loader2, X, AlertCircle, Crop as CropIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { ImageCropper } from "@/components/ui/image-cropper";
import heic2any from "heic2any";

import { getTrainingLimits, type TrainingLimits } from "@/app/actions/features";
import { getFaceIds, createFaceId, deleteFaceId } from "@/app/actions/ai-training";
import { uploadFile } from "@/app/actions/upload";
import { enhanceFaceWithAI } from "@/app/actions/generate/enhance-face";
import { useRouter } from "next/navigation";

export function FaceTrainingList() {
    const [faces, setFaces] = useState<any[]>([]);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [step, setStep] = useState(1);
    const { toast } = useToast();
    const router = useRouter();

    // Limits State
    const [limits, setLimits] = useState<TrainingLimits | null>(null);

    // Cropper State
    const [cropIdx, setCropIdx] = useState<number | null>(null);

    // Initial Fetch
    const refreshFaces = async () => {
        try {
            const data = await getFaceIds();
            setFaces(data);
        } catch (error) {
            console.error("Failed to fetch faces", error);
        }
    };

    useEffect(() => {
        getTrainingLimits().then(setLimits);
        refreshFaces();
    }, []);

    // Form State
    const [name, setName] = useState("");
    const [files, setFiles] = useState<File[]>([]);
    const [previewUrls, setPreviewUrls] = useState<string[]>([]);
    const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
    const [isProcessing, setIsProcessing] = useState(false);
    const [enhancedCandidates, setEnhancedCandidates] = useState<string[]>([]);
    const [selectedMain, setSelectedMain] = useState<number | null>(null);
    const [selectedBackups, setSelectedBackups] = useState<number[]>([]);

    useEffect(() => {
        // Create URLs for all files
        const urls = files.map(file => URL.createObjectURL(file));
        setPreviewUrls(urls);

        // Cleanup function
        return () => {
            urls.forEach(url => URL.revokeObjectURL(url));
        };
    }, [files]);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!limits) return;

        if (e.target.files) {
            const rawFiles = Array.from(e.target.files);
            const processedFiles: File[] = [];

            setIsProcessing(true); // Show loading state during conversion
            toast({
                title: "Processing Photos",
                description: "Preparing your images...",
            });

            try {
                for (const file of rawFiles) {
                    const lowerName = file.name.toLowerCase();
                    if (lowerName.endsWith('.heic') || lowerName.endsWith('.heif') || file.type === 'image/heic' || file.type === 'image/heif') {
                        try {
                            console.log(`Converting HEIC: ${file.name}`);
                            const convertedBlob = await heic2any({
                                blob: file,
                                toType: "image/jpeg",
                                quality: 0.9
                            });

                            // heic2any can return Blob or Blob[], handle both
                            const blob = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;

                            const newName = file.name.replace(/\.(heic|heif)$/i, ".jpg");
                            const newFile = new File([blob], newName, { type: "image/jpeg" });
                            processedFiles.push(newFile);
                        } catch (err) {
                            console.error("HEIC Conversion failed", err);
                            toast({
                                title: "Conversion Failed",
                                description: `Could not convert ${file.name}. Try a JPEG/PNG.`,
                                variant: "destructive"
                            });
                        }
                    } else {
                        processedFiles.push(file);
                    }
                }

                const total = files.length + processedFiles.length;
                if (total > limits.maxSeedImages) {
                    toast({
                        title: "Limit Exceeded",
                        description: `Your plan allows maximum ${limits.maxSeedImages} training photos. Upgrade for better accuracy!`,
                        variant: "destructive",
                    });
                    return;
                }
                setFiles([...files, ...processedFiles]);

            } catch (error) {
                console.error("File processing error", error);
            } finally {
                setIsProcessing(false);
            }
        }
    };


    const removeFile = (index: number) => {
        setFiles(files.filter((_, i) => i !== index));
    };

    const handleCropComplete = (croppedBlob: Blob) => {
        if (cropIdx === null) return;

        // Replace the file at cropIdx with the new cropped file
        const originalFile = files[cropIdx];
        const newFile = new File([croppedBlob], originalFile.name, { type: originalFile.type });

        const newFiles = [...files];
        newFiles[cropIdx] = newFile;
        setFiles(newFiles);

        setCropIdx(null);
        toast({
            title: "Image Cropped",
            description: "Updated image successfully.",
        });
    };

    const [progress, setProgress] = useState(0);
    const [loadingText, setLoadingText] = useState("Initializing...");

    const handleStartEnhancement = async () => {
        if (files.length < 1) {
            toast({
                title: "Error",
                description: "Please upload at least 1 photo.",
                variant: "destructive",
            });
            return;
        }

        if (!name) {
            toast({
                title: "Error",
                description: "Please enter a name for your Face ID.",
                variant: "destructive",
            });
            return;
        }

        setIsProcessing(true);
        setStep(2);

        // Step 1: Converting (Simulated 10%)
        setProgress(0);
        setLoadingText("Converting image to acceptable format...");

        // Use a ref to track if we should keep updating (in case of error/completion)
        let isActive = true;
        const timers: NodeJS.Timeout[] = [];

        try {
            // Simulated delay for "Conversion"
            await new Promise(r => setTimeout(r, 1000));
            if (!isActive) return;
            setProgress(10);

            // Step 2: Uploading (10% -> 40%)
            setLoadingText("Uploading image...");

            // 1. Upload all files to Storage
            const uploadPromises = files.map(async (file, idx) => {
                const formData = new FormData();
                formData.append("file", file);
                const res = await uploadFile(formData);
                if (!res.success || !res.url) throw new Error(res.error || "Upload failed");
                return res.url;
            });

            // Monitor upload progress
            const totalFiles = files.length;
            let uploadedCount = 0;

            const wrappedPromises = uploadPromises.map(p => p.then(res => {
                uploadedCount++;
                const currentBase = 10;
                const uploadRange = 30; // 10 to 40
                const percent = currentBase + ((uploadedCount / totalFiles) * uploadRange);
                if (isActive) setProgress(percent);
                return res;
            }));

            const urls = await Promise.all(wrappedPromises);
            setUploadedUrls(urls);

            if (!isActive) return;
            setProgress(40);

            // Step 3: AI Enhancement Steps (40% -> 100%)
            // We launch the API call, and run a timed sequence of messages/progress in parallel.

            const runProgressSequence = async () => {
                // Stage 3: Cleaning (40 -> 60)
                if (!isActive) return;
                setLoadingText("Our AI is cleaning and normalizing your photos...");
                // Animate 40->60 over 3s
                for (let i = 40; i <= 60; i += 2) {
                    if (!isActive) return;
                    setProgress(i);
                    await new Promise(r => setTimeout(r, 200)); // 2s total
                }

                // Stage 4: Finalizing Detection (60 -> 75)
                if (!isActive) return;
                setLoadingText("Finalizing detection...");
                for (let i = 60; i <= 75; i += 1) {
                    if (!isActive) return;
                    setProgress(i);
                    await new Promise(r => setTimeout(r, 200)); // 3s total
                }

                // Stage 5: Creating Stills (75 -> 90)
                if (!isActive) return;
                setLoadingText("Ai is creating stills");
                for (let i = 75; i <= 95; i += 0.5) {
                    if (!isActive) return;
                    setProgress(i);
                    await new Promise(r => setTimeout(r, 300)); // Slow tail
                }
            };

            const sequencePromise = runProgressSequence();

            // CALL SERVER ACTION
            // We race the server action with the progress sequence (but we let sequence continue up to 90 until server returns)
            const result = await enhanceFaceWithAI(urls);

            // Operation Complete
            isActive = false;
            // Wait for sequence? No, jump to 100.

            if (!result.success || !result.candidates || result.candidates.length === 0) {
                throw new Error(result.error || "Failed to generate variations");
            }

            setProgress(100);
            setLoadingText("Done!");
            setEnhancedCandidates(result.candidates);

            // Small delay to show 100%
            await new Promise(r => setTimeout(r, 500));
            setStep(3);

        } catch (error: any) {
            isActive = false;
            toast({
                title: "Processing Failed",
                description: error.message || "Something went wrong.",
                variant: "destructive",
            });
            setStep(1); // Go back
        } finally {
            setIsProcessing(false);
            isActive = false;
        }
    };

    const toggleBackupSelection = (index: number) => {
        if (selectedMain === index) return;
        if (selectedBackups.includes(index)) {
            setSelectedBackups(selectedBackups.filter(i => i !== index));
        } else {
            if (selectedBackups.length >= 3) {
                toast({
                    title: "Error",
                    description: "Max 3 backup images.",
                    variant: "destructive",
                });
                return;
            }
            setSelectedBackups([...selectedBackups, index]);
        }
    };

    const handleSaveFaceId = async () => {
        if (!name || selectedMain === null) return;

        setIsProcessing(true);
        try {
            const mainImage = enhancedCandidates[selectedMain];
            const backupImages = selectedBackups.map(i => enhancedCandidates[i]);

            await createFaceId(name, mainImage, backupImages);

            toast({
                title: "Success",
                description: "Face ID Trained Successfully!",
            });
            refreshFaces();
            resetForm();
        } catch (error: any) {
            toast({
                title: "Error Creating Face ID",
                description: error.message,
                variant: "destructive",
            });
        } finally {
            setIsProcessing(false);
        }
    };

    const resetForm = () => {
        setIsDialogOpen(false);
        setStep(1);
        setName("");
        setFiles([]);
        setUploadedUrls([]);
        setEnhancedCandidates([]);
        setSelectedMain(null);
        setSelectedBackups([]);
    };

    const handleDelete = async (id: string) => {
        try {
            await deleteFaceId(id);
            setFaces(faces.filter(f => f.id !== id));
            toast({
                title: "Success",
                description: "Face ID deleted.",
            });
        } catch (error: any) {
            toast({
                title: "Deletion Failed",
                description: error.message,
                variant: "destructive",
            });
        }
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-medium text-white">Your Face IDs</h3>
                    <p className="text-sm text-gray-400">Manage your digital face clones.</p>
                </div>

                <Dialog open={isDialogOpen} onOpenChange={(open) => {
                    if (!open) resetForm(); // Reset on close
                    else setIsDialogOpen(true);
                }}>
                    {limits ? (
                        <DialogTrigger asChild>
                            <Button className="bg-purple-600 hover:bg-purple-700 text-white shadow-lg shadow-purple-900/20">
                                <Plus className="w-4 h-4 mr-2" /> New Face ID
                            </Button>
                        </DialogTrigger>
                    ) : (
                        <Button disabled className="bg-purple-600/50 text-white/50"><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Loading...</Button>
                    )}

                    {/* WIZARD CONTENT */}
                    <DialogContent className="bg-[#0a0118]/95 backdrop-blur-2xl border-white/10 text-white sm:max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">

                        {/* VISUAL STEPPER */}
                        <div className="flex items-center justify-between mb-2 px-1">
                            {/* Step 1 */}
                            <div className={cn("flex flex-col items-center gap-2", step >= 1 ? "text-purple-400" : "text-gray-600")}>
                                <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border transition-all",
                                    step >= 1 ? "bg-purple-500/20 border-purple-500 text-purple-300 shadow-[0_0_10px_rgba(168,85,247,0.3)]" : "bg-white/5 border-white/10 text-gray-500")}>
                                    1
                                </div>
                                <span className="text-[10px] font-medium tracking-wide uppercase">Upload</span>
                            </div>
                            <div className={cn("flex-1 h-px mx-4 transition-colors", step >= 2 ? "bg-purple-500/50" : "bg-white/10")} />

                            {/* Step 2 */}
                            <div className={cn("flex flex-col items-center gap-2", step >= 2 ? "text-purple-400" : "text-gray-600")}>
                                <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border transition-all",
                                    step >= 2 ? "bg-purple-500/20 border-purple-500 text-purple-300 shadow-[0_0_10px_rgba(168,85,247,0.3)]" : "bg-white/5 border-white/10 text-gray-500")}>
                                    2
                                </div>
                                <span className="text-[10px] font-medium tracking-wide uppercase">Enhance</span>
                            </div>
                            <div className={cn("flex-1 h-px mx-4 transition-colors", step >= 3 ? "bg-purple-500/50" : "bg-white/10")} />

                            {/* Step 3 */}
                            <div className={cn("flex flex-col items-center gap-2", step >= 3 ? "text-purple-400" : "text-gray-600")}>
                                <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border transition-all",
                                    step >= 3 ? "bg-purple-500/20 border-purple-500 text-purple-300 shadow-[0_0_10px_rgba(168,85,247,0.3)]" : "bg-white/5 border-white/10 text-gray-500")}>
                                    3
                                </div>
                                <span className="text-[10px] font-medium tracking-wide uppercase">Select</span>
                            </div>
                        </div>

                        <DialogHeader>
                            <DialogTitle className="text-xl font-semibold tracking-tight">
                                {step === 1 && "Upload Photos"}
                                {step === 2 && "AI Enhancement"}
                                {step === 3 && "Select Best Candidates"}
                            </DialogTitle>
                            <DialogDescription className="text-gray-400">
                                {step === 1 && "Upload 1-5 selfies for best results. Varied angles and lighting help."}
                                {step === 2 && "Our AI is analyzing and enhancing your photos..."}
                                {step === 3 && "Pick the 'Main' look and a few variations/backups."}
                            </DialogDescription>
                        </DialogHeader>

                        {/* STEP 1: UPLOAD */}
                        {step === 1 && (
                            <div className="space-y-6 py-4">
                                <Alert className="bg-purple-500/10 border-purple-500/20 text-purple-100 flex flex-col gap-2">
                                    <div className="flex items-center gap-3">
                                        <Sparkles className="h-4 w-4 text-purple-400 shrink-0" />
                                        <AlertTitle className="text-purple-100 font-semibold tracking-wide mb-0">Tips for best results</AlertTitle>
                                    </div>
                                    <AlertDescription className="text-purple-200/80 ml-7">
                                        <ul className="list-disc text-xs space-y-1.5 opacity-90">
                                            <li>No glasses or hats (unless consistent)</li>
                                            <li>Good lighting, no heavy shadows</li>
                                            <li>Look directly at camera for at least 5 photos</li>
                                            <li>Include some side profiles</li>
                                        </ul>
                                    </AlertDescription>
                                </Alert>

                                <div className="space-y-4">
                                    <div className="space-y-2">
                                        <Label className="text-gray-300 font-medium ml-1">Face ID Name</Label>
                                        <Input
                                            placeholder="e.g. Me (Professional)"
                                            value={name}
                                            onChange={(e) => setName(e.target.value)}
                                            className="bg-white/10 border-white/20 text-white placeholder:text-gray-400 focus:border-purple-400 focus:ring-purple-400/20 py-6 text-base shadow-inner rounded-xl backdrop-blur-md"
                                        />
                                    </div>

                                    {/* Upload Area */}
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between px-1">
                                            <Label className="text-gray-300 font-medium">Upload Photos</Label>
                                            <span className="text-xs font-mono text-purple-300 bg-purple-500/10 px-2 py-1 rounded-full border border-purple-500/20">
                                                {files.length} / {limits?.maxSeedImages}
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
                                            {previewUrls.map((url, idx) => (
                                                <div key={url} className="relative aspect-square rounded-xl overflow-hidden group border border-white/10 bg-black/40 shadow-sm">
                                                    <img src={url} className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity" alt="upload" />

                                                    {/* Actions Overlay */}
                                                    <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-all">
                                                        <button
                                                            onClick={(e) => {
                                                                e.preventDefault();
                                                                setCropIdx(idx);
                                                            }}
                                                            className="bg-black/60 hover:bg-purple-600 text-white p-1.5 rounded-full backdrop-blur-sm"
                                                            title="Crop Image"
                                                            type="button"
                                                        >
                                                            <CropIcon className="w-3 h-3" />
                                                        </button>
                                                        <button
                                                            onClick={() => removeFile(idx)}
                                                            className="bg-black/60 hover:bg-red-500 text-white p-1.5 rounded-full backdrop-blur-sm"
                                                            title="Remove"
                                                            type="button"
                                                        >
                                                            <X className="w-3 h-3" />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                            {files.length < (limits?.maxSeedImages || 15) && (
                                                <label className="border-2 border-dashed border-white/20 bg-white/5 hover:bg-purple-500/10 hover:border-purple-400/50 rounded-xl flex flex-col items-center justify-center cursor-pointer transition-all aspect-square group shadow-sm hover:shadow-purple-500/10">
                                                    <div className="p-2.5 rounded-full bg-white/5 group-hover:bg-purple-500/20 group-hover:scale-110 transition-all mb-1.5">
                                                        <Plus className="w-5 h-5 text-purple-300 group-hover:text-purple-200" />
                                                    </div>
                                                    <span className="text-[10px] text-gray-400 group-hover:text-purple-200 font-medium tracking-wide">ADD NEW</span>
                                                    <input type="file" className="hidden" accept="image/*, .heic, .heif" multiple onChange={handleFileChange} />
                                                </label>
                                            )}
                                        </div>
                                        <Progress value={(files.length / (limits?.maxSeedImages || 15)) * 100} className="h-1.5 bg-white/10 mt-3" indicatorClassName="bg-gradient-to-r from-purple-500 via-fuchsia-500 to-indigo-500" />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* STEP 2: PROCESSING */}
                        {step === 2 && (
                            <div className="py-20 flex flex-col items-center justify-center text-center space-y-8">
                                <div className="relative">
                                    <div className="absolute inset-0 bg-purple-500/30 blur-2xl rounded-full animate-pulse-slow"></div>
                                    <div className="relative z-10 bg-black/40 p-4 rounded-full border border-white/10 backdrop-blur-xl">
                                        <Loader2 className="w-12 h-12 text-purple-300 animate-spin" />
                                    </div>
                                </div>
                                <div className="space-y-4 w-full max-w-xs mx-auto">
                                    <h4 className="text-sm font-medium text-purple-200 tracking-wide">{loadingText}</h4>

                                    <Progress value={progress} className="h-2 bg-white/10" indicatorClassName="bg-gradient-to-r from-purple-500 via-fuchsia-500 to-indigo-500 transition-all duration-300 ease-out" />

                                    <p className="text-xs text-purple-200/50">
                                        {Math.round(progress)}% Complete
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* STEP 3: SELECTION */}
                        {step === 3 && (
                            <div className="space-y-6 py-4">
                                <Alert className="bg-purple-500/10 border-purple-500/20 text-purple-100 flex flex-col gap-2">
                                    <div className="flex items-center gap-3">
                                        <Check className="h-4 w-4 text-green-400 shrink-0" />
                                        <AlertTitle className="text-purple-100 font-semibold tracking-wide mb-0">Select your best looks</AlertTitle>
                                    </div>
                                    <AlertDescription className="text-purple-200/80 ml-7 text-xs">
                                        Choose 1 Main (Green) for identity and up to 3 Backups (Blue) for angles.
                                    </AlertDescription>
                                </Alert>

                                <div className="grid grid-cols-3 md:grid-cols-4 gap-4">
                                    {enhancedCandidates.map((src, idx) => {
                                        const isMain = selectedMain === idx;
                                        const isBackup = selectedBackups.includes(idx);
                                        return (
                                            <div
                                                key={idx}
                                                className={cn(
                                                    "relative aspect-square rounded-xl overflow-hidden cursor-pointer border-2 transition-all shadow-lg group",
                                                    isMain ? "border-green-500 ring-2 ring-green-500/20 scale-[1.02]" :
                                                        isBackup ? "border-blue-500 ring-2 ring-blue-500/20 scale-[1.02]" :
                                                            "border-transparent hover:border-white/20 hover:bg-white/5"
                                                )}
                                                onClick={() => {
                                                    if (selectedMain === null) setSelectedMain(idx);
                                                    else if (selectedMain === idx) setSelectedMain(null);
                                                    else toggleBackupSelection(idx);
                                                }}
                                            >
                                                <img src={src} className="w-full h-full object-cover transition-transform group-hover:scale-110 duration-500" alt="candidate" />

                                                <div className={cn(
                                                    "absolute inset-0 transition-colors duration-300",
                                                    isMain ? "bg-green-500/10" : isBackup ? "bg-blue-500/10" : "bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100"
                                                )} />

                                                {isMain && (
                                                    <div className="absolute top-2 left-2 bg-green-500 text-white text-[10px] px-2 py-0.5 rounded-full font-bold shadow-lg flex items-center gap-1 border border-green-400/50">
                                                        <Check className="w-3 h-3" /> MAIN
                                                    </div>
                                                )}
                                                {isBackup && (
                                                    <div className="absolute top-2 left-2 bg-blue-500 text-white text-[10px] px-2 py-0.5 rounded-full font-bold shadow-lg border border-blue-400/50">
                                                        BACKUP
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>

                                <div className="flex gap-4 text-xs justify-center pt-2">
                                    <div className="flex items-center gap-2 text-gray-300 bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
                                        <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]"></div> Main ID
                                    </div>
                                    <div className="flex items-center gap-2 text-gray-300 bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
                                        <div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]"></div> Backup
                                    </div>
                                </div>
                            </div>
                        )}

                        <DialogFooter className="mt-8">
                            {step === 1 && (
                                <Button
                                    onClick={handleStartEnhancement}
                                    disabled={!name || files.length === 0}
                                    className={cn(
                                        "w-full py-6 text-base font-bold tracking-wide shadow-xl transition-all duration-300",
                                        !name || files.length === 0
                                            ? "bg-gray-800 text-gray-500 cursor-not-allowed border border-white/5"
                                            : "bg-[#7c3aed] hover:bg-[#6d28d9] text-white shadow-purple-500/20 hover:shadow-purple-500/40 hover:-translate-y-0.5 border border-purple-500/20"
                                    )}
                                >
                                    Start Enhancement <Sparkles className="w-4 h-4 ml-2 animate-pulse" />
                                </Button>
                            )}
                            {step === 3 && (
                                <Button
                                    onClick={handleSaveFaceId}
                                    disabled={selectedMain === null}
                                    className={cn(
                                        "w-full py-6 text-base font-bold tracking-wide shadow-xl transition-all duration-300",
                                        selectedMain === null
                                            ? "bg-gray-800 text-gray-500 cursor-not-allowed border border-white/5"
                                            : "bg-green-600 hover:bg-green-700 text-white shadow-green-500/20 hover:shadow-green-500/40 hover:-translate-y-0.5 border border-green-500/20"
                                    )}
                                >
                                    Finalize Face ID <Check className="w-4 h-4 ml-2" />
                                </Button>
                            )}
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            {/* LIST FACES */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {faces.map((face) => (
                    <div key={face.id} className="group relative aspect-square rounded-xl border border-white/10 bg-[#130720] overflow-hidden hover:border-purple-500/50 transition-all">
                        {/* Image Placeholder */}
                        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-900 to-black">
                            {face.mainImage ? (
                                <img src={face.mainImage} alt={face.name} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                            ) : (
                                <User className="w-12 h-12 text-white/20" />
                            )}
                        </div>

                        {/* Usage Badge */}
                        {face.usageCount > 0 && (
                            <div className="absolute top-2 left-2 bg-purple-500/80 backdrop-blur-sm text-white text-[10px] px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
                                <Sparkles className="w-3 h-3" />
                                {face.usageCount} video{face.usageCount !== 1 ? 's' : ''}
                            </div>
                        )}

                        {/* Overlay */}
                        <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/90 via-black/50 to-transparent pt-10">
                            <div className="font-medium text-white text-sm truncate">{face.name}</div>
                            <div className={cn(
                                "text-[10px] uppercase font-bold mt-1 inline-block px-1.5 py-0.5 rounded",
                                face.status === 'ready' ? "bg-green-500/20 text-green-400" : "bg-yellow-500/20 text-yellow-500"
                            )}>
                                {face.status}
                            </div>
                        </div>

                        <Button
                            size="icon"
                            variant="destructive"
                            className="absolute top-2 right-2 h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(face.id);
                            }}
                        >
                            <Trash2 className="w-4 h-4" />
                        </Button>
                    </div>
                ))}
            </div>


            {/* Image Cropper Modal */}
            {cropIdx !== null && (
                <ImageCropper
                    isOpen={cropIdx !== null}
                    onClose={() => setCropIdx(null)}
                    imageSrc={previewUrls[cropIdx]}
                    onCropComplete={handleCropComplete}
                    aspect={1} // Face ID usually needs square
                />
            )}
        </div>
    );
}
