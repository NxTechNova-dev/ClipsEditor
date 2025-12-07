import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/lib/constants";

// POST: Trigger automation run (Simulate Cron Job)
export async function POST() {
    const session = await auth();
    if (session?.user?.role !== Role.ADMIN) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const rules = await prisma.automationRule.findMany({ where: { isActive: true } });
        let processed = 0;
        let emailsSent = 0;

        for (const rule of rules) {
            if (rule.triggerType === "ABANDON_CART" && rule.actionType === "SEND_EMAIL") {
                // Find users who abandoned cart
                const delayMinutes = (rule.config as any)?.delayMinutes || 60;
                const threshold = new Date(Date.now() - delayMinutes * 60 * 1000);

                const abandonedUsers = await prisma.user.findMany({
                    where: {
                        cartAbandonedAt: {
                            lte: threshold // Abandoned BEFORE the delay threshold
                        },
                        // Ensure they don't have an active subscription (optional, depending on logic)
                        subscription: { is: null }
                    }
                });

                for (const user of abandonedUsers) {
                    // Check if we already sent a recovery email AFTER the abandonment
                    const existingEvent = await prisma.userEvent.findFirst({
                        where: {
                            userId: user.id,
                            eventType: "ABANDON_RECOVERY_SENT",
                            createdAt: {
                                gte: user.cartAbandonedAt as Date
                            }
                        }
                    });

                    if (!existingEvent) {
                        // MOCK SEND EMAIL
                        console.log(`[AUTOMATION] Sending Recovery Email to ${user.email} (Rule: ${rule.name})`);

                        // Log Event
                        await prisma.userEvent.create({
                            data: {
                                userId: user.id,
                                eventType: "ABANDON_RECOVERY_SENT",
                                metadata: { ruleId: rule.id }
                            }
                        });

                        emailsSent++;
                    }
                    processed++;
                }
            }
        }

        return NextResponse.json({ success: true, processed, emailsSent });
    } catch (error) {
        console.error("[AUTOMATIONS_RUN]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
