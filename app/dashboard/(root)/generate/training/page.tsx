"use client";

import { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowLeft, User, Mic, Sparkles, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";

// Dynamic imports to prevent "window is not defined" during build (SSG)
const FaceTrainingList = dynamic(
    () => import("@/components/generate/FaceTrainingList").then((mod) => mod.FaceTrainingList),
    { ssr: false, loading: () => <div className="flex justify-center p-8"><Loader2 className="animate-spin text-purple-500" /></div> }
);

const VoiceCloneList = dynamic(
    () => import("@/components/generate/VoiceCloneList").then((mod) => mod.VoiceCloneList),
    { ssr: false, loading: () => <div className="flex justify-center p-8"><Loader2 className="animate-spin text-purple-500" /></div> }
);

const SpeechPersonaList = dynamic(
    () => import("@/components/generate/SpeechPersonaList").then((mod) => mod.SpeechPersonaList),
    { ssr: false, loading: () => <div className="flex justify-center p-8"><Loader2 className="animate-spin text-purple-500" /></div> }
);

export default function AiTrainingStudio() {
    return (
        <div className="min-h-screen bg-[#0a0118] text-white font-sans p-6 md:p-8">
            <div className="max-w-6xl mx-auto space-y-8">
                {/* Header */}
                <div className="flex items-center gap-4">
                    <Link href="/dashboard/generate">
                        <Button variant="ghost" size="icon" className="hover:bg-white/10">
                            <ArrowLeft className="w-5 h-5" />
                        </Button>
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold flex items-center gap-2">
                            <Sparkles className="w-6 h-6 text-purple-500" />
                            AI Training Studio
                        </h1>
                        <p className="text-gray-400">Train your digital twin: Face ID, Voice ID, and Speech Persona.</p>
                    </div>
                </div>

                {/* Tabs */}
                <Tabs defaultValue="face" className="space-y-8">
                    <TabsList className="bg-[#1f1035] border border-white/10 p-1 h-auto rounded-xl inline-flex flex-wrap gap-1">
                        <TabsTrigger
                            value="face"
                            className="px-6 py-3 rounded-lg data-[state=active]:bg-purple-600 data-[state=active]:text-white text-gray-400 hover:text-white transition-all flex items-center gap-2"
                        >
                            <User className="w-4 h-4" /> Face ID
                        </TabsTrigger>
                        <TabsTrigger
                            value="voice"
                            className="px-6 py-3 rounded-lg data-[state=active]:bg-purple-600 data-[state=active]:text-white text-gray-400 hover:text-white transition-all flex items-center gap-2"
                        >
                            <Mic className="w-4 h-4" /> Voice ID
                        </TabsTrigger>
                        <TabsTrigger
                            value="style"
                            className="px-6 py-3 rounded-lg data-[state=active]:bg-purple-600 data-[state=active]:text-white text-gray-400 hover:text-white transition-all flex items-center gap-2"
                        >
                            <MessageSquare className="w-4 h-4" /> Speech Persona
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="face" className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="bg-[#1f1035]/50 border border-white/10 rounded-xl p-6 md:p-8">
                            <FaceTrainingList />
                        </div>
                    </TabsContent>

                    <TabsContent value="voice" className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="bg-[#1f1035]/50 border border-white/10 rounded-xl p-6 md:p-8">
                            <VoiceCloneList />
                        </div>
                    </TabsContent>

                    <TabsContent value="style" className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="bg-[#1f1035]/50 border border-white/10 rounded-xl p-6 md:p-8">
                            <SpeechPersonaList />
                        </div>
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    );
}
