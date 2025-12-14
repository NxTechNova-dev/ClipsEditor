"use client";

import { useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2, Save, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { createAiProvider, updateAiProvider } from "@/app/actions/admin/ai-providers";
import { AiProviderFormSchema, AiCategoryEnum, AiCategory } from "@/lib/admin/ai-providers-schemas";
import { AiProvider } from "@prisma/client";

interface AiProviderFormProps {
    initialData?: AiProvider;
}

export function AiProviderForm({ initialData }: AiProviderFormProps) {
    const router = useRouter();
    const [isSubmitting, setIsSubmitting] = useState(false);

    const form = useForm<z.infer<typeof AiProviderFormSchema>>({
        resolver: zodResolver(AiProviderFormSchema) as any,
        defaultValues: initialData ? {
            name: initialData.name,
            slug: initialData.slug,
            apiKey: initialData.apiKey,
            baseUrl: initialData.baseUrl || "",
            description: initialData.description || "",
            isActive: initialData.isActive,
            models: ((initialData.models as unknown as any[]) || []).map((m: any) => ({
                id: m.id || "",
                name: m.name || "",
                costMultipler: m.costMultipler || 1,
                category: (m.category as AiCategory) || "TEXT",
                isActive: m.isActive ?? true,
                contextWindow: m.contextWindow,
            })),
        } : {
            name: "",
            slug: "",
            apiKey: "",
            baseUrl: "",
            description: "",
            isActive: true,
            models: [],
        },
    });

    const { fields, append, remove } = useFieldArray({
        control: form.control as any,
        name: "models",
    });

    const onSubmit = async (data: z.infer<typeof AiProviderFormSchema>) => {
        setIsSubmitting(true);
        let result;

        if (initialData) {
            result = await updateAiProvider(initialData.id, data);
        } else {
            result = await createAiProvider(data);
        }

        setIsSubmitting(false);

        if (result.success) {
            toast({ title: `Provider ${initialData ? 'updated' : 'created'} successfully` });
            router.push("/admin/ai-providers");
            router.refresh();
        } else {
            toast({ title: "Error", description: result.error, variant: "destructive" });
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => router.back()}>
                    <ArrowLeft className="w-5 h-5" />
                </Button>
                <h1 className="text-2xl font-bold tracking-tight">
                    {initialData ? "Edit Provider" : "New AI Provider"}
                </h1>
            </div>

            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        {/* Left Column: Main Info */}
                        <div className="lg:col-span-2 space-y-6">
                            <Card>
                                <CardHeader>
                                    <CardTitle>Provider Details</CardTitle>
                                    <CardDescription>Configure the connection details.</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <FormField
                                            control={form.control as any}
                                            name="name"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Provider Name</FormLabel>
                                                    <FormControl>
                                                        <Input placeholder="e.g. OpenAI" {...field} />
                                                    </FormControl>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                        <FormField
                                            control={form.control as any}
                                            name="slug"
                                            render={({ field }) => (
                                                <FormItem>
                                                    <FormLabel>Slug</FormLabel>
                                                    <FormControl>
                                                        <Input placeholder="openai" {...field} onChange={e => field.onChange(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} />
                                                    </FormControl>
                                                    <FormDescription>Unique identifier (lowercase).</FormDescription>
                                                    <FormMessage />
                                                </FormItem>
                                            )}
                                        />
                                    </div>

                                    <FormField
                                        control={form.control as any}
                                        name="apiKey"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>API Key</FormLabel>
                                                <FormControl>
                                                    <Input type="password" placeholder="sk-..." {...field} />
                                                </FormControl>
                                                {initialData?.apiKey && field.value === initialData.apiKey && (
                                                    <p className="text-[10px] text-muted-foreground font-mono mt-1">
                                                        Active: {initialData.apiKey.length > 8
                                                            ? `${initialData.apiKey.slice(0, 4)}...${initialData.apiKey.slice(-4)}`
                                                            : "********"}
                                                    </p>
                                                )}
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control as any}
                                        name="baseUrl"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Base URL (Optional)</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="https://api.openai.com/v1" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control as any}
                                        name="description"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Description</FormLabel>
                                                <FormControl>
                                                    <Textarea placeholder="Internal notes..." {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />

                                    <FormField
                                        control={form.control as any}
                                        name="isActive"
                                        render={({ field }) => (
                                            <FormItem className="flex items-center justify-between rounded-lg border p-4">
                                                <div className="space-y-0.5">
                                                    <FormLabel className="text-base">Active Status</FormLabel>
                                                    <FormDescription>Enable or disable this provider globally.</FormDescription>
                                                </div>
                                                <FormControl>
                                                    <Switch
                                                        checked={field.value}
                                                        onCheckedChange={field.onChange}
                                                    />
                                                </FormControl>
                                            </FormItem>
                                        )}
                                    />
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between">
                                    <div>
                                        <CardTitle>Models</CardTitle>
                                        <CardDescription>Define available models for this provider.</CardDescription>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => append({ id: "", name: "", costMultipler: 1, category: "TEXT", isActive: true })}
                                    >
                                        <Plus className="w-4 h-4 mr-2" /> Add Model
                                    </Button>
                                </CardHeader>
                                <CardContent>
                                    {fields.length === 0 ? (
                                        <div className="text-center py-6 text-gray-500">
                                            No models defined. Add one to enable usage.
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            {fields.map((field, index) => (
                                                <div key={field.id} className="flex gap-4 items-start p-4 border rounded-lg bg-gray-50/50">
                                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 flex-1">
                                                        <FormField
                                                            control={form.control as any}
                                                            name={`models.${index}.id`}
                                                            render={({ field }) => (
                                                                <FormItem>
                                                                    <FormLabel className="text-xs">Model ID</FormLabel>
                                                                    <FormControl>
                                                                        <Input placeholder="gpt-4" {...field} />
                                                                    </FormControl>
                                                                    <FormMessage />
                                                                </FormItem>
                                                            )}
                                                        />
                                                        <FormField
                                                            control={form.control as any}
                                                            name={`models.${index}.name`}
                                                            render={({ field }) => (
                                                                <FormItem>
                                                                    <FormLabel className="text-xs">Display Name</FormLabel>
                                                                    <FormControl>
                                                                        <Input placeholder="GPT-4 Turbo" {...field} />
                                                                    </FormControl>
                                                                    <FormMessage />
                                                                </FormItem>
                                                            )}
                                                        />
                                                        <FormField
                                                            control={form.control as any}
                                                            name={`models.${index}.costMultipler`}
                                                            render={({ field }) => (
                                                                <FormItem>
                                                                    <FormLabel className="text-xs">Cost Multiplier</FormLabel>
                                                                    <FormControl>
                                                                        <Input
                                                                            type="number"
                                                                            min="0.1"
                                                                            step="0.1"
                                                                            {...field}
                                                                            onChange={e => field.onChange(parseFloat(e.target.value))}
                                                                        />
                                                                    </FormControl>
                                                                    <FormMessage />
                                                                </FormItem>
                                                            )}
                                                        />
                                                        <FormField
                                                            control={form.control as any}
                                                            name={`models.${index}.category`}
                                                            render={({ field }) => (
                                                                <FormItem>
                                                                    <FormLabel className="text-xs">Category</FormLabel>
                                                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                                                        <FormControl>
                                                                            <SelectTrigger>
                                                                                <SelectValue placeholder="Select" />
                                                                            </SelectTrigger>
                                                                        </FormControl>
                                                                        <SelectContent>
                                                                            {AiCategoryEnum.options.map((opt) => (
                                                                                <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                                                                            ))}
                                                                        </SelectContent>
                                                                    </Select>
                                                                    <FormMessage />
                                                                </FormItem>
                                                            )}
                                                        />

                                                        <FormField
                                                            control={form.control as any}
                                                            name={`models.${index}.isActive`}
                                                            render={({ field }) => (
                                                                <FormItem className="flex items-center gap-2 pt-6">
                                                                    <FormControl>
                                                                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                                                                    </FormControl>
                                                                    <FormLabel className="text-xs font-normal">Active</FormLabel>
                                                                </FormItem>
                                                            )}
                                                        />
                                                    </div>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        className="text-red-500 hover:text-red-600 mt-6"
                                                        onClick={() => remove(index)}
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </Button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>

                        {/* Right Column: Actions */}
                        <div className="space-y-6">
                            <Card>
                                <CardHeader>
                                    <CardTitle>Publish</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <Button type="submit" className="w-full bg-purple-600 hover:bg-purple-700" disabled={isSubmitting}>
                                        {isSubmitting ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...
                                            </>
                                        ) : (
                                            <>
                                                <Save className="mr-2 h-4 w-4" /> Save Provider
                                            </>
                                        )}
                                    </Button>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </form>
            </Form>
        </div>
    );
}
