"use client";

import { useState, useEffect } from "react";
import { MessageSquare, Plus, Trash2, Edit2, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { getSpeechPersonas, createSpeechPersona, deleteSpeechPersona } from "@/app/actions/ai-training";
import { useToast } from "@/hooks/use-toast";

export function SpeechPersonaList() {
    const [personas, setPersonas] = useState<any[]>([]);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const { toast } = useToast();

    // Form State
    const [name, setName] = useState("");
    const [style, setStyle] = useState("");
    const [prompt, setPrompt] = useState("");

    const refreshPersonas = async () => {
        try {
            const data = await getSpeechPersonas();
            setPersonas(data);
        } catch (error) {
            console.error(error);
        }
    }

    useEffect(() => {
        refreshPersonas();
    }, []);

    const handleSave = async () => {
        if (!name || !prompt) return;

        try {
            await createSpeechPersona(name, prompt, style || "Custom Style");
            toast({ title: "Success", description: "Persona created successfully." });
            setIsDialogOpen(false);
            setName("");
            setStyle("");
            setPrompt("");
            refreshPersonas();
        } catch (error: any) {
            toast({ title: "Error", description: error.message, variant: "destructive" });
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Delete this persona?")) return;
        try {
            await deleteSpeechPersona(id);
            setPersonas(prev => prev.filter(p => p.id !== id));
            toast({ title: "Deleted", description: "Persona deleted." });
        } catch (error: any) {
            toast({ title: "Error", description: error.message, variant: "destructive" });
        }
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-medium text-white">Speech Personas</h3>
                    <p className="text-sm text-gray-400">Train AI on <b>how</b> to speak (style, vocabulary, tone).</p>
                </div>

                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                    <DialogTrigger asChild>
                        <Button className="bg-purple-600 hover:bg-purple-700 text-white shadow-lg shadow-purple-900/20">
                            <Plus className="w-4 h-4 mr-2" /> New Persona
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="bg-[#1f1035] border-white/10 text-white sm:max-w-lg">
                        <DialogHeader>
                            <DialogTitle>Create Speech Persona</DialogTitle>
                            <DialogDescription className="text-gray-400">
                                Define the personality, vocabulary, and speaking style of your AI.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-4 py-4">
                            <div className="space-y-2">
                                <Label>Persona Name</Label>
                                <Input
                                    placeholder="e.g. Sales Expert"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="bg-black/20 border-white/10 text-white"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label>Speaking Style (Keywords)</Label>
                                <Input
                                    placeholder="e.g. Professional, Persuasive, Direct"
                                    value={style}
                                    onChange={(e) => setStyle(e.target.value)}
                                    className="bg-black/20 border-white/10 text-white"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label>System Instruction / Prompt</Label>
                                <Textarea
                                    placeholder="Describe how this persona should talk. E.g. 'Always use simple language, start with a hook, and end with a strong CTA.'"
                                    value={prompt}
                                    onChange={(e) => setPrompt(e.target.value)}
                                    className="bg-black/20 border-white/10 text-white h-32 resize-none"
                                />
                            </div>
                        </div>

                        <Button onClick={handleSave} className="w-full bg-purple-600 hover:bg-purple-700" disabled={!name || !prompt}>
                            Save Persona
                        </Button>
                    </DialogContent>
                </Dialog>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {personas.map((p) => (
                    <Card key={p.id} className="bg-[#130720] border-white/5 hover:border-purple-500/30 transition-all">
                        <CardContent className="p-5 space-y-4">
                            <div className="flex items-start justify-between">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <MessageSquare className="w-4 h-4 text-purple-400" />
                                        <h4 className="font-medium text-white">{p.name}</h4>
                                    </div>
                                    <p className="text-xs text-gray-400">{p.style}</p>
                                </div>
                                <div className="flex items-center gap-1">
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        className="h-8 w-8 text-gray-500 hover:text-red-400"
                                        onClick={() => handleDelete(p.id)}
                                    >
                                        <Trash2 className="w-3 h-3" />
                                    </Button>
                                </div>
                            </div>

                            <div className="bg-white/5 rounded-lg p-3 text-xs text-gray-300 line-clamp-3 italic border border-white/5">
                                "{p.prompt}"
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}
