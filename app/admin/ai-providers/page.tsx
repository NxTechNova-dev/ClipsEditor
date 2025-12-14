import { getAiProviders } from "@/app/actions/admin/ai-providers";
import { getAiSettings } from "@/app/actions/admin/ai-settings";
import { AiProvidersTable } from "@/components/admin/ai-providers-table";
import { DefaultAiModelSelector } from "@/components/admin/default-ai-model-selector";

export const dynamic = 'force-dynamic';

export default async function AiProvidersPage() {
    const [providersResult, settings] = await Promise.all([
        getAiProviders(),
        getAiSettings()
    ]);

    const providers = providersResult.success ? providersResult.data : [];

    return (
        <div className="space-y-8">
            <div className="flex items-center justify-between">
                <h1 className="text-3xl font-bold tracking-tight">AI Management</h1>
            </div>

            <DefaultAiModelSelector providers={providers || []} settings={settings} />

            <div className="space-y-4">
                <h2 className="text-xl font-semibold tracking-tight">All Providers</h2>
                <AiProvidersTable providers={providers || []} />
            </div>
        </div>
    );
}
