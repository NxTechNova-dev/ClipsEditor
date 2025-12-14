"use client";

import { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface WizardLayoutProps {
    title: string;
    description?: string;
    currentStep: number;
    totalSteps?: number;
    steps?: string[];
    children: ReactNode;
    backLink?: string;
    onNext?: () => void;
    onBack?: () => void;
    isNextDisabled?: boolean;
    isNextLoading?: boolean;
    nextLabel?: string;
}

export function WizardLayout({
    title,
    description,
    currentStep,
    totalSteps = 4,
    steps = ["Who / What", "Script", "Style", "Generate"],
    children,
    backLink = "/dashboard/generate",
    onNext,
    onBack,
    isNextDisabled = false,
    isNextLoading = false,
    nextLabel = "Next Step"
}: WizardLayoutProps) {
    return (
        <div className="min-h-screen bg-[#0a0118] text-white font-sans p-6 md:p-8 flex flex-col">
            <div className="max-w-4xl mx-auto w-full flex-1 flex flex-col space-y-8">
                {/* Header */}
                <div className="flex items-center gap-4">
                    <Link href={backLink}>
                        <Button variant="ghost" size="icon" className="hover:bg-white/10 text-gray-400 hover:text-white">
                            <ArrowLeft className="w-5 h-5" />
                        </Button>
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold">{title}</h1>
                        {description && <p className="text-sm text-gray-400">{description}</p>}
                    </div>
                </div>

                {/* Progress */}
                <div className="space-y-2">
                    <div className="flex justify-between text-xs uppercase tracking-wider text-gray-500 font-medium">
                        {steps.map((label, idx) => (
                            <span
                                key={idx}
                                className={cn(
                                    "hidden md:block transition-colors",
                                    currentStep > idx + 1 ? "text-purple-400" :
                                        currentStep === idx + 1 ? "text-white" : ""
                                )}
                            >
                                {idx + 1}. {label}
                            </span>
                        ))}
                    </div>
                    <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 transition-all duration-500 ease-in-out"
                            style={{ width: `${(currentStep / totalSteps) * 100}%` }}
                        />
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 bg-[#130720] border border-white/5 rounded-2xl p-6 md:p-8 shadow-2xl shadow-black/50">
                    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                        {children}
                    </div>
                </div>

                {/* Footer Navigation */}
                <div className="flex justify-between pt-4 pb-8">
                    <Button
                        variant="ghost"
                        onClick={onBack}
                        disabled={currentStep === 1 || isNextLoading}
                        className="hover:bg-white/10 text-gray-400 hover:text-white"
                    >
                        Back
                    </Button>

                    <Button
                        onClick={onNext}
                        disabled={isNextDisabled || isNextLoading}
                        className={cn(
                            "min-w-[140px] shadow-lg transition-all",
                            currentStep === totalSteps
                                ? "bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 shadow-purple-900/20"
                                : "bg-white text-black hover:bg-gray-200"
                        )}
                    >
                        {isNextLoading ? (
                            <span className="flex items-center gap-2">Generating...</span>
                        ) : (
                            <span className="flex items-center gap-2">
                                {nextLabel} {currentStep !== totalSteps && <ChevronRight className="w-4 h-4 ml-1 opacity-60" />}
                            </span>
                        )}
                    </Button>
                </div>
            </div>
        </div>
    );
}
