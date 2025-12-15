"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Database, ShieldAlert, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export default function SetupPage() {
    const [secretKey, setSecretKey] = useState("");
    const [loading, setLoading] = useState(false);
    const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
    const [logs, setLogs] = useState<string[]>([]);

    const runSeed = async (seedType: string) => {
        if (!secretKey) {
            toast({
                title: "Secret Key Required",
                description: "Please enter the setup secret key to proceed.",
                variant: "destructive",
            });
            return;
        }

        setLoading(true);
        setStatus("idle");
        setLogs([]);

        try {
            const response = await fetch("/api/setup/seed", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    key: secretKey,
                    type: seedType,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Failed to run seed script");
            }

            setLogs(data.logs || []);
            setStatus("success");
            toast({
                title: "Success",
                description: `Database ${seedType} completed successfully.`,
                variant: "default",
            });
        } catch (error) {
            console.error("Seed error:", error);
            setStatus("error");
            setLogs((prev) => [...prev, `Error: ${(error as Error).message}`]);
            toast({
                title: "Error",
                description: (error as Error).message,
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-black/95 flex items-center justify-center p-4">
            <Card className="w-full max-w-lg bg-zinc-900 border-zinc-800 text-white">
                <CardHeader>
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-3 rounded-full bg-purple-900/30 text-purple-400">
                            <Database size={24} />
                        </div>
                        <div>
                            <CardTitle className="text-xl">Database Setup Utility</CardTitle>
                            <CardDescription className="text-zinc-400">
                                Run seed scripts to initialize your production database.
                            </CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="space-y-2">
                        <Label htmlFor="secretKey" className="text-zinc-300">
                            Setup Secret Key
                        </Label>
                        <Input
                            id="secretKey"
                            type="password"
                            placeholder="Enter secret key..."
                            value={secretKey}
                            onChange={(e) => setSecretKey(e.target.value)}
                            className="bg-black/50 border-zinc-700 text-white placeholder:text-zinc-600 focus:border-purple-500"
                        />
                        <p className="text-xs text-zinc-500">
                            This key must match the SETUP_SECRET_KEY env variable (or default "editur-setup-2025")
                        </p>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                        <Button
                            onClick={() => runSeed("admin")}
                            disabled={loading}
                            className="bg-purple-600 hover:bg-purple-700 text-white h-12"
                        >
                            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldAlert className="mr-2 h-4 w-4" />}
                            Create Admin User & Plans
                        </Button>

                        <Button
                            onClick={() => runSeed("test_connection")}
                            disabled={loading}
                            variant="outline"
                            className="border-zinc-700 hover:bg-zinc-800 text-white"
                        >
                            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                            Test DB Connection
                        </Button>
                    </div>

                    {status !== "idle" && (
                        <div className={`mt-4 p-4 rounded-lg border ${status === "success" ? "bg-green-900/10 border-green-900/30" : "bg-red-900/10 border-red-900/30"}`}>
                            <div className="flex items-center gap-2 mb-2">
                                {status === "success" ? (
                                    <CheckCircle2 className="text-green-500 h-5 w-5" />
                                ) : (
                                    <XCircle className="text-red-500 h-5 w-5" />
                                )}
                                <span className={`font-medium ${status === "success" ? "text-green-500" : "text-red-500"}`}>
                                    {status === "success" ? "Execution Successful" : "Execution Failed"}
                                </span>
                            </div>
                            <div className="bg-black/50 p-3 rounded text-xs font-mono text-zinc-400 overflow-y-auto max-h-40 whitespace-pre-wrap">
                                {logs.join("\n")}
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
