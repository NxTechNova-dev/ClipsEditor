"use client";

import { useState, useEffect } from "react";
import { User, Plus, Search, UploadCloud, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { getFaceIds } from "@/app/actions/ai-training";

interface Character {
    id: string;
    name: string;
    image?: string;
    type: 'user' | 'stock';
    tags?: string[];
}

interface CharacterPickerProps {
    selectedId?: string;
    onSelect: (char: Character) => void;
}

// Stock characters (AI Avatars)
const STOCK_CHARACTERS: Character[] = [
    { id: 'stock_1', name: 'Sarah (News)', type: 'stock', image: '/assets/avatars/sarah.png', tags: ['Professional', 'News'] },
    { id: 'stock_2', name: 'Mike (Tech)', type: 'stock', image: '/assets/avatars/mike.png', tags: ['Tech', 'Energetic'] },
    { id: 'stock_3', name: 'Emma (Lifestyle)', type: 'stock', image: '/assets/avatars/emma.png', tags: ['Casual', 'Soft'] },
];

export function CharacterPicker({ selectedId, onSelect }: CharacterPickerProps) {
    const router = useRouter();
    const [search, setSearch] = useState("");
    const [activeTab, setActiveTab] = useState("all");
    const [userFaces, setUserFaces] = useState<Character[]>([]);
    const [loading, setLoading] = useState(true);

    // Fetch user's trained faces
    useEffect(() => {
        const loadFaces = async () => {
            try {
                const faces = await getFaceIds();
                const mapped: Character[] = faces.map((f: any) => ({
                    id: f.id,
                    name: f.name,
                    image: f.mainImage || undefined,
                    type: 'user' as const,
                    tags: ['My Face']
                }));
                setUserFaces(mapped);
            } catch (e) {
                console.error("Failed to load faces:", e);
            } finally {
                setLoading(false);
            }
        };
        loadFaces();
    }, []);

    // Combine user faces + stock characters
    const allCharacters = [...userFaces, ...STOCK_CHARACTERS];

    // Filtering Logic
    const filteredChars = allCharacters.filter(c => {
        const matchesSearch = c.name.toLowerCase().includes(search.toLowerCase());
        const matchesTab =
            activeTab === 'all' ? true :
                activeTab === 'my_faces' ? c.type === 'user' :
                    activeTab === 'stock' ? c.type === 'stock' : true;

        return matchesSearch && matchesTab;
    });

    const handleNewCharacter = () => {
        // Navigate to AI Training to create new Face ID
        router.push("/dashboard/generate/training");
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-white">Choose a Character</h3>
                <Button
                    variant="outline"
                    size="sm"
                    className="bg-transparent border-purple-500/30 text-purple-300 hover:bg-purple-500/10 hover:text-white"
                    onClick={handleNewCharacter}
                >
                    <Plus className="w-4 h-4 mr-2" /> New Character
                </Button>
            </div>

            <Tabs defaultValue="all" className="w-full" onValueChange={setActiveTab}>
                <div className="flex flex-col md:flex-row items-center gap-4 mb-6">
                    <TabsList className="bg-white/5 border border-white/5">
                        <TabsTrigger value="all">All</TabsTrigger>
                        <TabsTrigger value="my_faces">My Faces</TabsTrigger>
                        <TabsTrigger value="stock">AI Avatars</TabsTrigger>
                    </TabsList>
                    <div className="relative flex-1 w-full md:w-auto">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                        <Input
                            placeholder="Search characters..."
                            className="bg-white/5 border-white/5 pl-9 h-9 text-sm focus:bg-white/10 transition-all text-white placeholder:text-gray-500"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                </div>

                {loading ? (
                    <div className="flex items-center justify-center py-12">
                        <Loader2 className="w-8 h-8 text-purple-500 animate-spin" />
                    </div>
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                        {/* Add New Card */}
                        <button
                            onClick={handleNewCharacter}
                            className="group relative aspect-square rounded-xl border-2 border-dashed border-white/10 hover:border-purple-500/50 hover:bg-white/5 transition-all flex flex-col items-center justify-center gap-3 p-4"
                        >
                            <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-purple-500 text-gray-400 group-hover:text-white transition-colors">
                                <UploadCloud className="w-6 h-6" />
                            </div>
                            <div className="text-center">
                                <span className="text-sm font-medium text-gray-300 group-hover:text-white block">Upload Face</span>
                                <span className="text-[10px] text-gray-500 mt-1 block group-hover:text-gray-400">1 Main + 3 Angles</span>
                            </div>
                        </button>

                        {/* Characters */}
                        {filteredChars.map((char) => (
                            <div
                                key={char.id}
                                onClick={() => onSelect(char)}
                                className={cn(
                                    "group relative aspect-square rounded-xl border cursor-pointer overflow-hidden transition-all bg-[#1a0b2e]",
                                    selectedId === char.id
                                        ? "border-purple-500 ring-2 ring-purple-500/30 ring-offset-2 ring-offset-[#130720]"
                                        : "border-white/5 hover:border-white/20"
                                )}
                            >
                                {/* Image / Avatar */}
                                <div className="absolute inset-0 group-hover:scale-105 transition-transform duration-500">
                                    {char.image ? (
                                        <img src={char.image} alt={char.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-900/40 to-purple-900/40">
                                            <User className="w-12 h-12 text-white/50" />
                                        </div>
                                    )}
                                </div>

                                {/* User Face Badge */}
                                {char.type === 'user' && (
                                    <div className="absolute top-2 left-2 px-2 py-0.5 bg-purple-600 text-white text-[10px] font-bold rounded-full">
                                        MY FACE
                                    </div>
                                )}

                                {/* Overlay Info */}
                                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/90 via-black/50 to-transparent pt-8">
                                    <div className="font-medium text-white text-sm truncate">{char.name}</div>
                                    <div className="text-[10px] text-gray-300 flex gap-2 mt-0.5">
                                        {char.tags?.slice(0, 1).map(tag => (
                                            <span key={tag} className="px-1.5 py-0.5 bg-white/10 rounded-full backdrop-blur-sm">{tag}</span>
                                        ))}
                                    </div>
                                </div>

                                {/* Selection Check */}
                                {selectedId === char.id && (
                                    <div className="absolute top-2 right-2 w-5 h-5 bg-purple-500 rounded-full flex items-center justify-center shadow-lg border border-white/20">
                                        <div className="w-2 h-2 bg-white rounded-full animate-bounce" />
                                    </div>
                                )}
                            </div>
                        ))}

                        {/* Empty State */}
                        {filteredChars.length === 0 && activeTab === 'my_faces' && (
                            <div className="col-span-full text-center py-8">
                                <User className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                                <p className="text-gray-400 text-sm">No faces trained yet</p>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="mt-4 border-purple-500/30 text-purple-300"
                                    onClick={handleNewCharacter}
                                >
                                    <Plus className="w-4 h-4 mr-2" /> Train Your First Face
                                </Button>
                            </div>
                        )}
                    </div>
                )}
            </Tabs>
        </div>
    );
}
