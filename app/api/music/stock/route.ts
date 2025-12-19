
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";

export const dynamic = 'force-dynamic';

async function getSpotifyToken(clientId: string, clientSecret: string) {
    const params = new URLSearchParams();
    params.append("grant_type", "client_credentials");

    const res = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
            "Authorization": "Basic " + Buffer.from(clientId + ":" + clientSecret).toString("base64"),
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body: params
    });

    if (!res.ok) {
        console.error("Spotify Token Error", await res.text());
        return null;
    }

    const data = await res.json();
    return data.access_token;
}

export async function GET(req: NextRequest) {
    const session = await auth();
    if (!session?.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const query = searchParams.get("query");

    if (!query) {
        return NextResponse.json({ error: "Query required" }, { status: 400 });
    }

    // 1. Get Provider
    const provider = await prisma.musicProvider.findUnique({
        where: { slug: "spotify" }
    });

    if (!provider || !provider.clientId || !provider.clientSecret) {
        return NextResponse.json({ error: "Spotify not configured" }, { status: 500 });
    }

    // 2. Get Token (Basic Implementation - no caching for brevity, ideally cache in DB)
    // Optimization: Check if 'config' has valid token?
    // For now, fetch fresh token (Spotify allows this, though rate limits exist)
    const token = await getSpotifyToken(provider.clientId, provider.clientSecret);

    if (!token) {
        return NextResponse.json({ error: "Failed to authenticate with Spotify" }, { status: 502 });
    }

    // 3. Search
    try {
        const searchRes = await fetch(`https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=10`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        if (!searchRes.ok) {
            return NextResponse.json({ error: "Spotify Search Failed" }, { status: 502 });
        }

        const data = await searchRes.json();
        const tracks = data.tracks.items.map((item: any) => ({
            id: item.id,
            title: item.name + " - " + item.artists.map((a: any) => a.name).join(", "),
            duration: `${Math.floor(item.duration_ms / 60000)}:${Math.floor((item.duration_ms % 60000) / 1000).toString().padStart(2, '0')}`,
            genre: "Spotify", // Spotify doesn't return genre for tracks easily
            url: item.preview_url // Might be null
        })).filter((t: any) => t.url); // Only return tracks with preview

        return NextResponse.json({
            tracks
        });

    } catch (e) {
        console.error(e);
        return NextResponse.json({ error: "Internal Error" }, { status: 500 });
    }
}
