"use client";

import HomeHeader from "@/components/HomeHeader";
import { UrgencyBannerList } from "./components/UrgencyBannerList";

export default function UrgencyBannersPage() {
    return (
        <div className="p-6">
            <HomeHeader pageName="Urgency Banners Manager" />
            <div className="mt-6">
                <UrgencyBannerList />
            </div>
        </div>
    );
}
