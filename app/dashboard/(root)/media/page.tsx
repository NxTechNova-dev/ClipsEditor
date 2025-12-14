import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { MediaLibrary } from "@/components/media/MediaLibrary";

// Force cache revalidation
export const dynamic = 'force-dynamic';
export const revalidate = 0;

import HomeHeader from "@/components/HomeHeader";

export default async function MediaPage() {
    const session = await auth();

    if (!session?.user) {
        redirect("/login");
    }

    return (
        <div className="h-full min-h-screen bg-[#0a0118]">
            <HomeHeader pageName="Media Library" />
            <div className="p-4 md:p-8 space-y-6">
                <div className="flex flex-col gap-2">
                    <h1 className="text-3xl font-bold tracking-tight text-white">Media Library</h1>
                    <p className="text-gray-400">
                        Manage your uploads and generated clips.
                    </p>
                </div>
                <MediaLibrary />
            </div>
        </div>
    );
}
