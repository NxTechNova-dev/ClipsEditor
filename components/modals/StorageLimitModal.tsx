"use client";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertCircle, HardDrive } from "lucide-react";
import { useRouter } from "next/navigation";

interface StorageLimitModalProps {
    isOpen: boolean;
    onClose: () => void;
    message: string;
    redirectTo?: string;
}

export function StorageLimitModal({
    isOpen,
    onClose,
    message,
    redirectTo = "/pricing",
}: StorageLimitModalProps) {
    const router = useRouter();

    const handleUpgrade = () => {
        onClose();
        if (redirectTo.startsWith('mailto:') || redirectTo.startsWith('http')) {
            window.location.href = redirectTo;
        } else {
            router.push(redirectTo);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <div className="mx-auto bg-red-100 p-3 rounded-full mb-4 w-fit">
                        <HardDrive className="h-6 w-6 text-red-600" />
                    </div>
                    <DialogTitle className="text-center text-xl">Storage Limit Reached</DialogTitle>
                    <DialogDescription className="text-center pt-2">
                        {message}
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter className="flex flex-col gap-2 sm:flex-col mt-4">
                    <Button
                        onClick={handleUpgrade}
                        className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-semibold py-2"
                    >
                        Upgrade Plan
                    </Button>
                    <Button variant="outline" onClick={onClose} className="w-full">
                        Cancel
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
