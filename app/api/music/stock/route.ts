import { NextResponse } from "next/server";
import axios from "axios";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const query = searchParams.get("query") || "cinematic";

        // Check for Spotify Config
        const clientId = process.env.SPOTIFY_CLIENT_ID;
        const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

        if (!clientId || !clientSecret) {
            // Fallback to internal list if no Spotify keys (Safe Fail)
            // Or return error if strict. User said they have keys.
            // But for safety against crash, we do a check.
            console.warn("Spotify credentials missing, using fallback.");
            return NextResponse.json({
                tracks: [
                    { id: '1', title: 'Upbeat Corporate', duration: '2:15', genre: 'Business', url: '#' },
                    { id: '2', title: 'Cinematic Epic', duration: '3:45', genre: 'Cinematic', url: '#' },
                    { id: '3', title: 'Lo-Fi Chill', duration: '2:30', genre: 'Lo-Fi', url: '#' }
                ],
                source: "internal"
            });
        }

        // 1. Get Access Token
        const tokenResponse = await axios.post(
            "https://accounts.spotify.com/api/token",
            new URLSearchParams({ grant_type: "client_credentials" }),
            {
                headers: {
                    Authorization: "Basic " + Buffer.from(clientId + ":" + clientSecret).toString("base64"),
                    "Content-Type": "application/x-www-form-urlencoded",
                },
            }
        );

        const accessToken = tokenResponse.data.access_token;

        // 2. Search Tracks
        const searchResponse = await axios.get(`https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=10`, {
            headers: { Authorization: `Bearer ${accessToken}` }
        });

        const tracks = searchResponse.data.tracks.items.map((t: any) => ({
            id: t.id,
            title: t.name,
            duration: `${Math.floor(t.duration_ms / 60000)}:${Math.floor((t.duration_ms % 60000) / 1000).toString().padStart(2, '0')}`,
            genre: "Pop", // Spotify genre is on Artist usually, simplified
            url: t.preview_url || t.external_urls.spotify, // Use preview if available
            isSpotify: true
        }));

        return NextResponse.json({ tracks, source: "spotify" });

    } catch (error: any) {
        console.error("Music Search Error:", error.response?.data || error.message);
        // Fallback on error
        return NextResponse.json({
            tracks: [],
            error: "Failed to fetch music"
        }, { status: 500 });
    }
}
