"use client";

import HomeHeader from "@/components/HomeHeader";
import { DiscountList } from "./components/DiscountList";

export default function DiscountsPage() {
    return (
        <div className="p-6">
            <HomeHeader pageName="Discount Manager" />
            <div className="mt-6">
                <DiscountList />
            </div>
        </div>
    );
}
