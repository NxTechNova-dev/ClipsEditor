import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
    const session = await auth();

    try {
        const { eventType, metadata } = await req.json();

        if (!eventType) {
            return new NextResponse("Event type required", { status: 400 });
        }

        if (!session?.user?.id) {
            // Can optionally track anonymous events if we use a session cookie/ID, but for now we focus on logged-in users to recover carts.
            // Return 200 to not break frontend.
            return NextResponse.json({ skipped: true });
        }

        // Record Event
        await prisma.userEvent.create({
            data: {
                userId: session.user.id,
                eventType,
                metadata: metadata || {}
            }
        });

        // Handle "START_CHECKOUT"
        if (eventType === "START_CHECKOUT") {
            await prisma.user.update({
                where: { id: session.user.id },
                data: { cartAbandonedAt: new Date() }
            });
        }

        // Handle "PURCHASE" (This should ideally be called by Stripe webhook, but frontend can call it too on success page)
        if (eventType === "PURCHASE") {
            await prisma.user.update({
                where: { id: session.user.id },
                data: { cartAbandonedAt: null }
            });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("[TRACKING_POST]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
