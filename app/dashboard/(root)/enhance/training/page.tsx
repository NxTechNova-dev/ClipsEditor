'use client';

import { useState, useEffect } from 'react';
import HomeHeader from '@/components/HomeHeader';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { Loader2, Plus, Trash2, Camera, Mic, PenTool, Upload, RefreshCw } from 'lucide-react';
import Image from 'next/image';

interface AIPersona {
    id: string;
    name: string;
    type: 'FACE' | 'VOICE' | 'TEXT';
    status: 'READY' | 'TRAINING' | 'FAILED';
    data: any;
    createdAt: string;
}

export default function TrainingPage() {
    const [activeTab, setActiveTab] = useState('face');
    const [personas, setPersonas] = useState<AIPersona[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isUploading, setIsUploading] = useState(false);
    const { toast } = useToast();

    // Form States
    const [newName, setNewName] = useState('');
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [textData, setTextData] = useState('');
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    useEffect(() => {
        fetchPersonas();
    }, [activeTab]);

    const fetchPersonas = async () => {
        setIsLoading(true);
        try {
            const type = activeTab === 'persona' ? 'TEXT' : activeTab.toUpperCase();
            const res = await fetch(`/api/ai/training?type=${type}`);
            if (res.ok) {
                const data = await res.json();
                setPersonas(data.personas);
            }
        } catch (error) {
            console.error("Failed to fetch personas", error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setSelectedFile(e.target.files[0]);
        }
    };

    const handleSubmit = async () => {
        if (!newName) {
            toast({ title: "Name is required", variant: "destructive" });
            return;
        }

        const type = activeTab === 'persona' ? 'TEXT' : activeTab.toUpperCase();

        // Validation
        if ((type === 'FACE' || type === 'VOICE') && !selectedFile) {
            toast({ title: "File is required", variant: "destructive" });
            return;
        }
        if (type === 'TEXT' && !textData) {
            toast({ title: "Text content is required", variant: "destructive" });
            return;
        }

        try {
            setIsUploading(true);
            const formData = new FormData();
            formData.append('type', type);
            formData.append('name', newName);

            if (selectedFile) formData.append('file', selectedFile);
            if (textData) formData.append('textData', textData);

            const res = await fetch('/api/ai/training', {
                method: 'POST',
                body: formData,
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || 'Failed to save');
            }

            toast({ title: "Success", description: "Asset saved successfully" });
            setNewName('');
            setSelectedFile(null);
            setTextData('');
            setIsDialogOpen(false);
            fetchPersonas();

        } catch (error: any) {
            toast({ title: "Error", description: error.message, variant: "destructive" });
        } finally {
            setIsUploading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this asset?")) return;
        try {
            const res = await fetch(`/api/ai/training?id=${id}`, { method: 'DELETE' });
            if (res.ok) {
                toast({ title: "Deleted", description: "Asset removed successfully" });
                fetchPersonas();
            }
        } catch (error) {
            toast({ title: "Error", variant: "destructive" });
        }
    };

    const renderContent = () => {
        if (isLoading) {
            return (
                <div className="flex justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
                </div>
            );
        }

        if (personas.length === 0) {
            return (
                <div className="text-center py-12 bg-white/5 rounded-xl border border-white/10 border-dashed">
                    <p className="text-gray-400 mb-4">No content found. Start by adding a new {activeTab}.</p>
                </div>
            );
        }

        return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {personas.map((p) => (
                    <Card key={p.id} className="bg-[#1f1035] border-white/10 group hover:border-purple-500/50 transition-all">
                        <CardHeader className="pb-3">
                            <div className="flex justify-between items-start">
                                <CardTitle className="text-white truncate">{p.name}</CardTitle>
                                <Button variant="ghost" size="icon" className="h-6 w-6 text-gray-500 hover:text-red-500" onClick={() => handleDelete(p.id)}>
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                            </div>
                            <CardDescription className="text-xs">Created: {new Date(p.createdAt).toLocaleDateString()}</CardDescription>
                        </CardHeader>
                        <CardContent className="pb-4">
                            {p.type === 'FACE' && p.data?.url && (
                                <div className="relative aspect-square rounded-lg overflow-hidden bg-black/50">
                                    <Image src={p.data.url} alt={p.name} fill className="object-cover" />
                                </div>
                            )}
                            {p.type === 'VOICE' && (
                                <div className="bg-white/5 p-4 rounded-lg flex items-center justify-center h-24">
                                    <Mic className="w-8 h-8 text-purple-400" />
                                    {p.data?.url && <audio src={p.data.url} controls className="hidden" />}
                                    {/* Audio Preview could be added here if needed */}
                                </div>
                            )}
                            {p.type === 'TEXT' && (
                                <div className="bg-white/5 p-4 rounded-lg h-24 overflow-hidden">
                                    <p className="text-xs text-gray-300 line-clamp-4">{p.data?.sampleText}</p>
                                </div>
                            )}
                        </CardContent>
                        <CardFooter>
                            <div className="flex items-center gap-2 text-xs text-gray-400">
                                <div className={`w-2 h-2 rounded-full ${p.status === 'READY' ? 'bg-green-500' : 'bg-yellow-500'}`} />
                                {p.status}
                            </div>
                        </CardFooter>
                    </Card>
                ))}
            </div>
        );
    };

    return (
        <>
            <HomeHeader pageName="AI Training" />
            <div className="p-6 max-w-7xl mx-auto">
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-white mb-2">AI Training Center</h1>
                    <p className="text-gray-400">Manage your Face, Voice, and Persona models for AI generation.</p>
                </div>

                <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <TabsList className="bg-black/20 border border-white/10">
                            <TabsTrigger value="face" className="gap-2"><Camera className="w-4 h-4" /> Faces</TabsTrigger>
                            <TabsTrigger value="voice" className="gap-2"><Mic className="w-4 h-4" /> Voices</TabsTrigger>
                            <TabsTrigger value="persona" className="gap-2"><PenTool className="w-4 h-4" /> Personas</TabsTrigger>
                        </TabsList>

                        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                            <DialogTrigger asChild>
                                <Button className="bg-purple-600 hover:bg-purple-700 text-white">
                                    <Plus className="w-4 h-4 mr-2" />
                                    New {activeTab === 'persona' ? 'Persona' : activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="bg-[#1f1035] border-white/10 text-white sm:max-w-md">
                                <DialogHeader>
                                    <DialogTitle>Add New {activeTab === 'persona' ? 'Persona' : activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}</DialogTitle>
                                    <DialogDescription className="text-gray-400">
                                        Upload your reference data to train/configure this AI model.
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="space-y-4 py-4">
                                    <div className="space-y-2">
                                        <Label>Name</Label>
                                        <Input
                                            placeholder={`e.g. My ${activeTab} Model`}
                                            className="bg-white/5 border-white/10 text-white"
                                            value={newName}
                                            onChange={(e) => setNewName(e.target.value)}
                                        />
                                    </div>

                                    {activeTab !== 'persona' && (
                                        <div className="space-y-2">
                                            <Label>
                                                {activeTab === 'face' ? 'Reference Image (High Quality Selfie)' : 'Voice Sample (1-2 mins Clean Audio)'}
                                            </Label>
                                            <div className="flex items-center justify-center w-full">
                                                <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer hover:bg-white/5 border-white/20 transition-colors">
                                                    <div className="flex flex-col items-center justify-center pt-5 pb-6 text-gray-400">
                                                        <Upload className="w-8 h-8 mb-2" />
                                                        <p className="text-sm">{selectedFile ? selectedFile.name : 'Click to upload'}</p>
                                                    </div>
                                                    <input type="file" className="hidden" accept={activeTab === 'face' ? "image/*" : "audio/*"} onChange={handleFileChange} />
                                                </label>
                                            </div>
                                        </div>
                                    )}

                                    {activeTab === 'persona' && (
                                        <div className="space-y-2">
                                            <Label>Writing Samples / Style Guide</Label>
                                            <Textarea
                                                placeholder="Paste text samples that represent the writing style you want to clone..."
                                                className="bg-white/5 border-white/10 text-white min-h-[150px]"
                                                value={textData}
                                                onChange={(e) => setTextData(e.target.value)}
                                            />
                                        </div>
                                    )}
                                </div>

                                <DialogFooter>
                                    <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="text-gray-400 hover:text-white hover:bg-white/10">Cancel</Button>
                                    <Button onClick={handleSubmit} disabled={isUploading} className="bg-purple-600 hover:bg-purple-700">
                                        {isUploading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                                        {isUploading ? 'Uploading...' : 'Save & Train'}
                                    </Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </div>

                    <TabsContent value="face" className="mt-0">
                        {renderContent()}
                    </TabsContent>
                    <TabsContent value="voice" className="mt-0">
                        {renderContent()}
                    </TabsContent>
                    <TabsContent value="persona" className="mt-0">
                        {renderContent()}
                    </TabsContent>
                </Tabs>
            </div>
        </>
    );
}
