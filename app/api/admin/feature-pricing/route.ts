import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@/lib/constants";

// GET - Fetch all feature pricing
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const pricings = await prisma.featurePricing.findMany({
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json({ pricings });
  } catch (error: unknown) {
    console.error("Error fetching feature pricing:", error);
    return NextResponse.json({ error: "Failed to fetch feature pricing" }, { status: 500 });
  }
}

// POST - Create new feature pricing
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== Role.ADMIN) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await request.json();

    const pricing = await prisma.featurePricing.create({
      data: {
        featureKey: data.featureKey,
        name: data.name,
        description: data.description,
        price: parseFloat(data.price),
        unit: data.unit,
        isActive: data.isActive ?? true
      }
    });

    return NextResponse.json({ pricing }, { status: 201 });
  } catch (error: unknown) {
    console.error("Error creating feature pricing:", error);
    return NextResponse.json({ error: "Failed to create feature pricing" }, { status: 500 });
  }
}
