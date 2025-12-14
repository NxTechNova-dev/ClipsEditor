"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AiProvider } from "@prisma/client";
import { Edit, Trash2, Plus, Bot, Power, PowerOff, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { deleteAiProvider, toggleAiProviderStatus } from "@/app/actions/admin/ai-providers";

interface AiProvidersTableProps {
    providers: AiProvider[];
}

export function AiProvidersTable({ providers }: AiProvidersTableProps) {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState<string | null>(null);

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this provider?")) return;

        setIsLoading(id);
        const res = await deleteAiProvider(id);
        setIsLoading(null);

        if (res.success) {
            toast({ title: "Provider deleted successfully" });
            router.refresh();
        } else {
            toast({ title: "Error deleting provider", description: res.error, variant: "destructive" });
        }
    };

    const handleToggleStatus = async (id: string, currentStatus: boolean) => {
        setIsLoading(id);
        const res = await toggleAiProviderStatus(id, currentStatus);
        setIsLoading(null);

        if (res.success) {
            toast({ title: `Provider ${currentStatus ? 'deactivated' : 'activated'}` });
            router.refresh();
        } else {
            toast({ title: "Error updating status", description: res.error, variant: "destructive" });
        }
    };

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle>AI Providers</CardTitle>
                    <CardDescription>Manage AI providers, API keys, and models.</CardDescription>
                </div>
                <Link href="/admin/ai-providers/new">
                    <Button>
                        <Plus className="w-4 h-4 mr-2" /> Add Provider
                    </Button>
                </Link>
            </CardHeader>
            <CardContent>
                {providers.length === 0 ? (
                    <div className="text-center py-10 text-gray-500">
                        No providers found. Add your first AI Provider.
                    </div>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Name</TableHead>
                                <TableHead>Slug</TableHead>
                                <TableHead>Models</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {providers.map((provider) => (
                                <TableRow key={provider.id}>
                                    <TableCell className="font-medium">
                                        <div className="flex items-center gap-2">
                                            <Bot className="w-4 h-4 text-purple-500" />
                                            {provider.name}
                                        </div>
                                    </TableCell>
                                    <TableCell className="font-mono text-xs">{provider.slug}</TableCell>
                                    <TableCell>
                                        <Badge variant="secondary">
                                            {(provider.models as any)?.length || 0} Models
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <Badge
                                            variant={provider.isActive ? "default" : "secondary"}
                                            className={provider.isActive ? "bg-green-500 hover:bg-green-600" : ""}
                                        >
                                            {provider.isActive ? "Active" : "Inactive"}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" className="h-8 w-8 p-0">
                                                    <span className="sr-only">Open menu</span>
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                <DropdownMenuItem onClick={() => router.push(`/admin/ai-providers/${provider.id}`)}>
                                                    <Edit className="mr-2 h-4 w-4" /> Edit
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => handleToggleStatus(provider.id, provider.isActive)}>
                                                    {provider.isActive ? (
                                                        <><PowerOff className="mr-2 h-4 w-4" /> Deactivate</>
                                                    ) : (
                                                        <><Power className="mr-2 h-4 w-4" /> Activate</>
                                                    )}
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                    className="text-red-600 focus:text-red-600"
                                                    onClick={() => handleDelete(provider.id)}
                                                >
                                                    <Trash2 className="mr-2 h-4 w-4" /> Delete
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
            </CardContent>
        </Card>
    );
}
