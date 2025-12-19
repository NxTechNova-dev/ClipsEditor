import Link from 'next/link';
import { prisma, isPrismaAvailable } from '@/lib/prisma';
import { Button } from '@/components/ui/button';
import { Card, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, Edit } from 'lucide-react';

// Force dynamic rendering - this page requires database access
export const dynamic = 'force-dynamic';

export default async function TemplatesPage() {
    // Return empty state if Prisma is not available
    if (!isPrismaAvailable()) {
        return (
            <div className="p-8 space-y-6">
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-pink-600">
                            Templates
                        </h1>
                        <p className="text-gray-400 mt-2">Database connection unavailable.</p>
                    </div>
                </div>
            </div>
        );
    }

    const templates = await prisma.template.findMany({
        orderBy: { createdAt: 'desc' },
    });

    return (
        <div className="p-8 space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-400 to-pink-600">
                        Templates
                    </h1>
                    <p className="text-gray-400 mt-2">Manage global video styles and templates.</p>
                </div>
                <Link href="/dashboard/admin/templates/create">
                    <Button className="bg-purple-600 hover:bg-purple-700 text-white gap-2">
                        <Plus className="w-4 h-4" /> Create Template
                    </Button>
                </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {templates.map((template) => (
                    <Card key={template.id} className="bg-white/5 border-white/10 hover:border-purple-500/50 transition-colors">
                        <div className="aspect-video relative w-full bg-black/50 rounded-t-lg overflow-hidden flex items-center justify-center">
                            {template.thumbnailUrl ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img src={template.thumbnailUrl} alt={template.name} className="w-full h-full object-cover" />
                            ) : (
                                <div
                                    className="flex flex-col items-center justify-center p-4 text-center w-full h-full"
                                    style={{
                                        backgroundColor: template.backgroundColor || 'black',
                                        color: template.textColor,
                                        fontFamily: template.font
                                    }}
                                >
                                    <span className="text-xl font-bold">{template.name}</span>
                                    <span className="text-sm opacity-75 mt-2">Sample Text</span>
                                </div>
                            )}
                            {template.isPublic && (
                                <div className="absolute top-2 right-2 bg-purple-600 text-white text-xs px-2 py-1 rounded-full shadow-lg">
                                    Global
                                </div>
                            )}
                        </div>

                        <CardHeader className="pb-2">
                            <CardTitle className="text-lg text-white flex justify-between items-center">
                                {template.name}
                            </CardTitle>
                            <div className="flex gap-2 text-xs text-gray-400">
                                <span className="bg-white/10 px-2 py-0.5 rounded">{template.font}</span>
                                <span className="bg-white/10 px-2 py-0.5 rounded">{template.category || "General"}</span>
                            </div>
                        </CardHeader>
                        <CardFooter className="flex justify-between border-t border-white/10 pt-4">
                            <Button variant="ghost" size="sm" className="text-gray-400 hover:text-white">
                                <Edit className="w-4 h-4 mr-2" /> Edit
                            </Button>
                            <div className="text-xs text-gray-500">
                                {template.userId ? "User Created" : "System"}
                            </div>
                        </CardFooter>
                    </Card>
                ))}

                {templates.length === 0 && (
                    <div className="col-span-full text-center py-20 text-gray-500 bg-white/5 rounded-xl border border-dashed border-white/10">
                        <p>No templates found. Create one to get started.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
