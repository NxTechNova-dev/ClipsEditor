"use client";

import HomeHeader from "@/components/HomeHeader";
import { AutomationRuleList } from "./components/AutomationRuleList";

export default function AutomationsPage() {
    return (
        <div className="p-6">
            <HomeHeader pageName="Automations" />
            <div className="mt-6">
                <AutomationRuleList />
            </div>
        </div>
    );
}
