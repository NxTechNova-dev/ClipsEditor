import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/lib/constants";

// PUT - Update feature pricing
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const data = await request.json();

    const pricing = await prisma.featurePricing.update({
      where: { id },
      data: {
        featureKey: data.featureKey,
        name: data.name,
        description: data.description,
        price: parseFloat(data.price),
        unit: data.unit,
        isActive: data.isActive
      }
    });

    return NextResponse.json({ pricing });
  } catch (error: unknown) {
    console.error("Error updating feature pricing:", error);
    return NextResponse.json({ error: "Failed to update feature pricing" }, { status: 500 });
  }
}

// DELETE - Delete feature pricing
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    await prisma.featurePricing.delete({
      where: { id }
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("Error deleting feature pricing:", error);
    return NextResponse.json({ error: "Failed to delete feature pricing" }, { status: 500 });
  }
}
