import { Metadata } from 'next';

export const metadata: Metadata = {
    title: 'Lifetime Deal - Editur AI',
    description: 'Get lifetime access to Editur AI. One-time payment for unlimited AI video editing, clips, and more.',
};

export default function LifetimeLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return <>{children}</>;
}
