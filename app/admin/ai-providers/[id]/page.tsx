import { AiProviderForm } from "@/components/admin/ai-provider-form";
import { getAiProviderById } from "@/app/actions/admin/ai-providers";
import { notFound } from "next/navigation";

interface EditAiProviderPageProps {
    params: Promise<{ id: string }>;
}

export default async function EditAiProviderPage({ params }: EditAiProviderPageProps) {
    const { id } = await params;
    const result = await getAiProviderById(id);

    if (!result.success || !result.data) {
        notFound();
    }

    return <AiProviderForm initialData={result.data} />;
}
