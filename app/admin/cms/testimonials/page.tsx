"use client";

import HomeHeader from "@/components/HomeHeader";
import { TestimonialList } from "./components/TestimonialList";

export default function TestimonialsPage() {
    return (
        <div className="p-6">
            <HomeHeader pageName="Testimonials Manager" />
            <div className="mt-6">
                <TestimonialList />
            </div>
        </div>
    );
}
