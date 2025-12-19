
'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { toast } from '@/components/ui/use-toast';
import { FaYoutube, FaFacebook, FaTiktok, FaInstagram } from 'react-icons/fa';
import { Save, AlertCircle, Copy, CheckCircle2 } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export default function SocialSettingsPage() {
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [callbackUrl, setCallbackUrl] = useState('');
    const [config, setConfig] = useState({
        youtubeClientId: '',
        youtubeClientSecret: '',
        facebookClientId: '',
        facebookClientSecret: '',
        tiktokClientId: '',
        tiktokClientSecret: '',
        instagramClientId: '',
        instagramClientSecret: ''
    });

    useEffect(() => {
        // Set callback base URL
        if (typeof window !== 'undefined') {
            setCallbackUrl(`${window.location.origin}/api/auth/callback`);
        }

        // Fetch existing settings
        const fetchSettings = async () => {
            setLoading(true);
            try {
                const res = await fetch('/api/admin/social-credentials');
                if (res.ok) {
                    const data = await res.json();
                    setConfig({
                        youtubeClientId: data.youtubeClientId || '',
                        youtubeClientSecret: data.youtubeClientSecret || '',
                        facebookClientId: data.facebookClientId || '',
                        facebookClientSecret: data.facebookClientSecret || '',
                        tiktokClientId: data.tiktokClientId || '',
                        tiktokClientSecret: data.tiktokClientSecret || '',
                        instagramClientId: data.instagramClientId || '',
                        instagramClientSecret: data.instagramClientSecret || ''
                    });
                }
            } catch (error) {
                console.error(error);
            } finally {
                setLoading(false);
            }
        };
        fetchSettings();
    }, []);

    const handleSave = async () => {
        setSaving(true);
        try {
            const res = await fetch('/api/admin/social-credentials', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(config)
            });

            if (res.ok) {
                toast({ title: "Settings Saved", description: "Social API credentials updated successfully." });
            } else {
                throw new Error("Failed to save");
            }
        } catch (error) {
            toast({ title: "Error", description: "Could not save settings", variant: "destructive" });
        } finally {
            setSaving(false);
        }
    };

    const CopyInput = ({ value, label }: { value: string, label: string }) => (
        <div className="space-y-2">
            <Label className="text-xs text-gray-400">{label}</Label>
            <div className="flex gap-2">
                <Input value={value} readOnly className="bg-black/20 border-white/10 font-mono text-sm text-gray-300" />
                <Button variant="outline" size="icon" onClick={() => {
                    navigator.clipboard.writeText(value);
                    toast({ title: "Copied", description: "URL copied to clipboard" });
                }} className="border-white/10 hover:bg-white/5">
                    <Copy className="w-4 h-4" />
                </Button>
            </div>
        </div>
    );

    return (
        <div className="p-8 space-y-6 max-w-5xl mx-auto">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold text-white">Social Configuration</h1>
                    <p className="text-gray-400 mt-2">Manage API keys and secrets for social platforms.</p>
                </div>
                <Button onClick={handleSave} disabled={saving || loading} className="bg-purple-600 hover:bg-purple-700 min-w-[120px]">
                    {saving ? <Loader2 className="animate-spin w-4 h-4 mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                    {saving ? 'Saving...' : 'Save Changes'}
                </Button>
            </div>

            <Tabs defaultValue="youtube" className="w-full">
                <TabsList className="grid w-full grid-cols-3 bg-black/20 p-1 border border-white/10 mb-6">
                    <TabsTrigger value="youtube" className="data-[state=active]:bg-purple-600">YouTube</TabsTrigger>
                    <TabsTrigger value="meta" className="data-[state=active]:bg-blue-600">Facebook & Instagram</TabsTrigger>
                    <TabsTrigger value="tiktok" className="data-[state=active]:bg-black">TikTok</TabsTrigger>
                </TabsList>

                {/* --- YOUTUBE --- */}
                <TabsContent value="youtube" className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Card className="bg-white/5 border-white/10">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2"><FaYoutube className="text-red-500" /> API Credentials</CardTitle>
                                <CardDescription>Enter your Google Cloud Console credentials.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-2">
                                    <Label>Client ID</Label>
                                    <Input
                                        value={config.youtubeClientId}
                                        onChange={(e) => setConfig({ ...config, youtubeClientId: e.target.value })}
                                        placeholder="xxx.apps.googleusercontent.com"
                                        className="bg-black/20 border-white/10"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Client Secret</Label>
                                    <Input
                                        type="password"
                                        value={config.youtubeClientSecret}
                                        onChange={(e) => setConfig({ ...config, youtubeClientSecret: e.target.value })}
                                        placeholder="GOCSPX-..."
                                        className="bg-black/20 border-white/10"
                                    />
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="bg-white/5 border-white/10">
                            <CardHeader>
                                <CardTitle>Setup Instructions</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4 text-sm text-gray-300">
                                <ol className="list-decimal pl-4 space-y-2">
                                    <li>Go to <a href="https://console.cloud.google.com/apis/credentials" target="_blank" className="text-purple-400 hover:underline">Google Cloud Console</a>.</li>
                                    <li>Create a new Project or select existing one.</li>
                                    <li>Go to <strong>APIs & Services {'>'} Credentials</strong>.</li>
                                    <li>Click <strong>Create Credentials {'>'} OAuth Client ID</strong>.</li>
                                    <li>Select <strong>Web Application</strong>.</li>
                                    <li>Add the following <strong>Authorized Redirect URI</strong>:</li>
                                </ol>
                                <CopyInput label="Redirect URI" value={`${callbackUrl}/youtube`} />
                                <Alert className="bg-blue-500/10 border-blue-500/50 text-blue-200 mt-4">
                                    <AlertCircle className="h-4 w-4" />
                                    <AlertTitle>Required Scopes</AlertTitle>
                                    <AlertDescription className="text-xs mt-1">
                                        Ensure you enable the <strong>YouTube Data API v3</strong> library and add scopes: `.../auth/youtube` and `.../auth/youtube.upload`.
                                    </AlertDescription>
                                </Alert>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {/* --- META --- */}
                <TabsContent value="meta" className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Card className="bg-white/5 border-white/10">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2"><FaFacebook className="text-blue-500" /> App Credentials</CardTitle>
                                <CardDescription>Use the same App ID for Facebook & Instagram.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-2">
                                    <Label>App ID</Label>
                                    <Input
                                        value={config.facebookClientId}
                                        onChange={(e) => setConfig({ ...config, facebookClientId: e.target.value, instagramClientId: e.target.value })}
                                        placeholder="1234567890"
                                        className="bg-black/20 border-white/10"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>App Secret</Label>
                                    <Input
                                        type="password"
                                        value={config.facebookClientSecret}
                                        onChange={(e) => setConfig({ ...config, facebookClientSecret: e.target.value, instagramClientSecret: e.target.value })}
                                        placeholder="e.g. 8a7..."
                                        className="bg-black/20 border-white/10"
                                    />
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="bg-white/5 border-white/10">
                            <CardHeader>
                                <CardTitle>Setup Instructions</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4 text-sm text-gray-300">
                                <ol className="list-decimal pl-4 space-y-2">
                                    <li>Go to <a href="https://developers.facebook.com/apps/" target="_blank" className="text-purple-400 hover:underline">Meta for Developers</a>.</li>
                                    <li>Create an App (Type: <strong>Business</strong>).</li>
                                    <li>Add <strong>Facebook Login for Business</strong> product.</li>
                                    <li>In Settings, add these Redirect URIs:</li>
                                </ol>
                                <CopyInput label="Facebook Redirect URI" value={`${callbackUrl}/facebook`} />
                                <CopyInput label="Instagram Redirect URI" value={`${callbackUrl}/instagram`} />
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {/* --- TIKTOK --- */}
                <TabsContent value="tiktok" className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Card className="bg-white/5 border-white/10">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2"><FaTiktok className="text-white" /> App Credentials</CardTitle>
                                <CardDescription>Enter TikTok for Developers keys.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-2">
                                    <Label>Client Key</Label>
                                    <Input
                                        value={config.tiktokClientId}
                                        onChange={(e) => setConfig({ ...config, tiktokClientId: e.target.value })}
                                        placeholder="awk..."
                                        className="bg-black/20 border-white/10"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Client Secret</Label>
                                    <Input
                                        type="password"
                                        value={config.tiktokClientSecret}
                                        onChange={(e) => setConfig({ ...config, tiktokClientSecret: e.target.value })}
                                        placeholder="..."
                                        className="bg-black/20 border-white/10"
                                    />
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="bg-white/5 border-white/10">
                            <CardHeader>
                                <CardTitle>Setup Instructions</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4 text-sm text-gray-300">
                                <ol className="list-decimal pl-4 space-y-2">
                                    <li>Go to <a href="https://developers.tiktok.com/" target="_blank" className="text-purple-400 hover:underline">TikTok for Developers</a>.</li>
                                    <li>Create a new App.</li>
                                    <li>Under <strong>Management {'>'} Callback URL</strong>, add:</li>
                                </ol>
                                <CopyInput label="Redirect URI" value={`${callbackUrl}/tiktok`} />
                                <Alert className="bg-pink-500/10 border-pink-500/50 text-pink-200 mt-4">
                                    <AlertCircle className="h-4 w-4" />
                                    <AlertTitle>Permissions</AlertTitle>
                                    <AlertDescription className="text-xs mt-1">
                                        Request: `user.info.basic`, `video.publish`, `video.upload`.
                                    </AlertDescription>
                                </Alert>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

            </Tabs>
        </div>
    );
}

function Loader2({ className }: { className?: string }) {
    return <svg className={className} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-6.219-8.56" /></svg>;
}
