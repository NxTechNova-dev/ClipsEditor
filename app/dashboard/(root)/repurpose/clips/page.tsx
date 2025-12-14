import { auth } from "@/auth";
import { redirect } from "next/navigation";
import HomeHeader from "@/components/HomeHeader";
import ClipsGenerator from "@/components/repurpose/ClipsGenerator";
import { ClipsList } from "@/components/repurpose/ClipsList";

export const dynamic = 'force-dynamic';

export default async function ClipsPage() {
    const session = await auth();

    if (!session?.user) {
        redirect("/login");
    }

    return (
        <div className="min-h-screen bg-[#0a0118] pb-10">
            <HomeHeader pageName="AI Clips" />

            <div className="max-w-7xl mx-auto px-6 md:px-8 space-y-10">
                {/* Header Section */}
                <div className="text-center space-y-4 pt-8">
                    <h1 className="text-4xl md:text-5xl font-bold text-white tracking-tight">
                        Long to Short
                    </h1>
                    <p className="text-gray-400 text-lg max-w-2xl mx-auto">
                        Turn your long-form videos into viral short clips automatically using AI.
                    </p>
                </div>

                {/* Generator Section */}
                <ClipsGenerator />

                {/* Divider */}
                <div className="border-t border-white/5" />

                {/* List Section */}
                <ClipsList />
            </div>
        </div>
    );
}
