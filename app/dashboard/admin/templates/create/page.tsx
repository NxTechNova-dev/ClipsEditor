
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Card } from '@/components/ui/card';
import { toast } from '@/components/ui/use-toast';
import { ArrowLeft, Save, Type, Palette, Image as ImageIcon } from 'lucide-react';
import Link from 'next/link';

const GOOGLE_FONTS = [
    "Inter", "Roboto", "Poppins", "Montserrat", "Open Sans",
    "Lato", "Oswald", "Raleway", "Nunito", "Bebas Neue", "Anton"
];

const PRESETS = [
    { name: "Hormozi", font: "Montserrat", color: "#FACC15", bg: "transparent" },
    { name: "Minimal", font: "Inter", color: "#FFFFFF", bg: "transparent" },
    { name: "Karaoke", font: "Poppins", color: "#A855F7", bg: "transparent" },
];

export default function CreateTemplatePage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        font: 'Montserrat',
        textColor: '#FFFFFF',
        backgroundColor: 'transparent',
        category: 'General',
        isPublic: true,
        thumbnailUrl: '',
        styleConfig: {
            fontSize: 24,
            outlineColor: '#000000',
            outlineWidth: 2,
            shadowColor: 'rgba(0,0,0,0.5)',
            shadowBlur: 4
        }
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const res = await fetch('/api/templates', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });

            if (!res.ok) throw new Error('Failed to create template');

            toast({ title: 'Success', description: 'Template created successfully' });
            router.push('/dashboard/admin/templates');
            router.refresh();
        } catch (error) {
            toast({ title: 'Error', description: 'Something went wrong', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="p-8 max-w-5xl mx-auto space-y-6">
            <Link href="/dashboard/admin/templates" className="text-gray-400 hover:text-white flex items-center gap-2 mb-4">
                <ArrowLeft className="w-4 h-4" /> Back to Templates
            </Link>

            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-bold text-white">Create New Template</h1>
                <Button onClick={handleSubmit} disabled={loading} className="bg-purple-600 hover:bg-purple-700">
                    {loading ? 'Saving...' : <><Save className="w-4 h-4 mr-2" /> Save Template</>}
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* Left Column: Form */}
                <Card className="md:col-span-2 bg-white/5 border-white/10 p-6 space-y-6">
                    <div className="space-y-2">
                        <Label>Template Name</Label>
                        <Input
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="e.g. Hormozi Style"
                            className="bg-black/20 border-white/10"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Category</Label>
                            <Select onValueChange={(val) => setFormData({ ...formData, category: val })} value={formData.category}>
                                <SelectTrigger className="bg-black/20 border-white/10"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="General">General</SelectItem>
                                    <SelectItem value="Viral">Viral</SelectItem>
                                    <SelectItem value="Professional">Professional</SelectItem>
                                    <SelectItem value="Fun">Fun</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label>Font Family</Label>
                            <Select onValueChange={(val) => setFormData({ ...formData, font: val })} value={formData.font}>
                                <SelectTrigger className="bg-black/20 border-white/10"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {GOOGLE_FONTS.map(f => (
                                        <SelectItem key={f} value={f} style={{ fontFamily: f }}>{f}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Text Color</Label>
                            <div className="flex gap-2">
                                <Input
                                    type="color"
                                    value={formData.textColor}
                                    onChange={(e) => setFormData({ ...formData, textColor: e.target.value })}
                                    className="w-12 h-10 p-1 bg-transparent border-white/10"
                                />
                                <Input
                                    value={formData.textColor}
                                    onChange={(e) => setFormData({ ...formData, textColor: e.target.value })}
                                    className="bg-black/20 border-white/10 flex-1"
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label>Background Color</Label>
                            <div className="flex gap-2">
                                <Input
                                    type="color"
                                    value={formData.backgroundColor === 'transparent' ? '#000000' : formData.backgroundColor}
                                    onChange={(e) => setFormData({ ...formData, backgroundColor: e.target.value })}
                                    className="w-12 h-10 p-1 bg-transparent border-white/10"
                                    disabled={formData.backgroundColor === 'transparent'}
                                />
                                <div className="flex items-center gap-2">
                                    <Switch
                                        checked={formData.backgroundColor === 'transparent'}
                                        onCheckedChange={(c) => setFormData({ ...formData, backgroundColor: c ? 'transparent' : '#000000' })}
                                    />
                                    <span className="text-xs text-gray-400">Transparent</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>Global Template (Admin Only)</Label>
                        <div className="flex items-center gap-2 p-3 bg-black/20 rounded border border-white/5">
                            <Switch
                                checked={formData.isPublic}
                                onCheckedChange={(c) => setFormData({ ...formData, isPublic: c })}
                            />
                            <span className="text-sm text-gray-300">Visible to all users</span>
                        </div>
                    </div>
                </Card>

                {/* Right Column: Preview */}
                <div className="space-y-6">
                    <Card className="bg-white/5 border-white/10 p-6">
                        <Label className="mb-4 block text-lg font-semibold flex items-center gap-2">
                            <Type className="w-4 h-4 text-purple-400" /> Live Preview
                        </Label>

                        <div className="aspect-video bg-gray-900 rounded-lg overflow-hidden relative flex items-center justify-center border border-white/10">
                            <img
                                src="https://images.unsplash.com/photo-1611162617474-5b21e879e113?q=80&w=1000&auto=format&fit=crop"
                                alt="Preview Bg"
                                className="absolute inset-0 w-full h-full object-cover opacity-50"
                            />

                            <div className="relative z-10 text-center p-4">
                                <p style={{
                                    fontFamily: formData.font,
                                    color: formData.textColor,
                                    backgroundColor: formData.backgroundColor === 'transparent' ? undefined : formData.backgroundColor,
                                    fontSize: '2rem',
                                    fontWeight: 'bold',
                                    textShadow: `2px 2px 0px ${formData.styleConfig.outlineColor}`,
                                    // Simple outline simulation for preview
                                    WebkitTextStroke: `${formData.styleConfig.outlineWidth}px ${formData.styleConfig.outlineColor}`
                                }}>
                                    This is how your <br /> captions will look!
                                </p>
                            </div>
                        </div>

                        <p className="text-xs text-gray-500 mt-4 text-center">
                            Preview uses random background. Actual result uses video content.
                        </p>
                    </Card>
                </div>
            </div>
        </div>
    );
}
