import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/lib/constants";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if user is admin
    if (session.user.role !== Role.ADMIN) {
      return NextResponse.json(
        { error: "Only administrators can delete subscriptions" },
        { status: 403 }
      );
    }

    const { id } = await params;

    const subscription = await prisma.subscription.findUnique({
      where: { id: id },
    });

    if (!subscription) {
      return NextResponse.json({ error: "Subscription not found" }, { status: 404 });
    }

    await prisma.subscription.delete({
      where: { id: id },
    });

    return new NextResponse(null, { status: 204 }); // No content to return on successful deletion
  } catch (error) {
    console.error("[SUBSCRIPTION_DELETE]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();

    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    if (session.user.role !== Role.ADMIN) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const body = await req.json();
    const { id } = await params;

    // Validate required fields
    if (!body.planId || !body.status) {
      return new NextResponse("Missing required fields: planId and status", { status: 422 });
    }

    const subscription = await prisma.subscription.findUnique({
      where: { id: id },
    });

    if (!subscription) {
      return new NextResponse("Subscription not found", { status: 404 });
    }

    // Look up the plan to get the name and limits
    const plan = await prisma.subscriptionPlan.findUnique({
      where: { id: body.planId },
    });

    if (!plan) {
      return new NextResponse("Plan not found", { status: 404 });
    }

    const updatedSubscription = await prisma.subscription.update({
      where: { id: id },
      data: {
        planId: body.planId,
        plan: plan.name,
        status: body.status,
        minutesAllowed: body.minutesAllowed ?? plan.minutesAllowed,
        minutesUsed: body.minutesUsed ?? subscription.minutesUsed,
        creditsAllowed: plan.creditsAllowed,
      },
    });

    return NextResponse.json(updatedSubscription);
  } catch (error) {
    console.error("[SUBSCRIPTION_UPDATE]", error);
    return new NextResponse("Internal server error", { status: 500 });
  }
} 