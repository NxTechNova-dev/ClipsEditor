import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { MediaLibrary } from "@/components/media/MediaLibrary";

// Force cache revalidation
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function MediaPage() {
    const session = await auth();

    if (!session?.user) {
        redirect("/login");
    }

    return (
        <div className="h-full p-4 md:p-8 space-y-6">
            <div className="flex flex-col gap-2">
                <h1 className="text-3xl font-bold tracking-tight">Media Library</h1>
                <p className="text-muted-foreground">
                    Manage your uploads and generated clips.
                </p>
            </div>
            <MediaLibrary />
        </div>
    );
}
