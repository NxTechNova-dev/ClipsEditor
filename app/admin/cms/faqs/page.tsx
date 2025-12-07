"use client";

import HomeHeader from "@/components/HomeHeader";
import { FaqList } from "./components/FaqList";

export default function FaqsPage() {
    return (
        <div className="p-6">
            <HomeHeader pageName="FAQs Manager" />
            <div className="mt-6">
                <FaqList />
            </div>
        </div>
    );
}
