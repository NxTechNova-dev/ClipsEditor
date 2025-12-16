import { NextResponse } from "next/server";
import axios from "axios";

export async function POST(req: Request) {
    try {
        const { prompt, duration } = await req.json();

        if (!process.env.REPLICATE_API_TOKEN) {
            return NextResponse.json(
                { error: "Configuration Error: REPLICATE_API_TOKEN is missing." },
                { status: 503 }
            );
        }

        // Call Replicate API for MusicGen (Meta's model)
        // Using model: meta/musicgen:7be0f12c... (example version) or latest
        const response = await axios.post(
            "https://api.replicate.com/v1/predictions",
            {
                version: "b05b1dff1d8c6dc63d14b0cdb42135378dcb87f6373b0d3d341ede46e59e2b38", // musicgen-large
                input: {
                    prompt: prompt,
                    duration: Math.min(duration || 8, 30) // Cap duration for demo/cost reasons
                },
            },
            {
                headers: {
                    Authorization: `Token ${process.env.REPLICATE_API_TOKEN}`,
                    "Content-Type": "application/json",
                },
            }
        );

        const prediction = response.data;

        // In a real production app, we should start a polling loop here or return the job ID
        // and let the client poll for the result.
        // For this implementation, we'll simple return the prediction object so the client can poll.

        return NextResponse.json(prediction);

    } catch (error: any) {
        console.error("Music Gen Error:", error.response?.data || error.message);
        return NextResponse.json(
            { error: "Failed to generate music.", details: error.response?.data || error.message },
            { status: 500 }
        );
    }
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");
        if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

        if (!process.env.REPLICATE_API_TOKEN) {
            return NextResponse.json({ error: "Replicate Token missing" }, { status: 503 });
        }

        const response = await axios.get(`https://api.replicate.com/v1/predictions/${id}`, {
            headers: {
                Authorization: `Token ${process.env.REPLICATE_API_TOKEN}`,
                "Content-Type": "application/json",
            },
        });

        return NextResponse.json(response.data);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
