"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function AuthErrorContent() {
    const searchParams = useSearchParams();
    const error = searchParams.get("error");

    let errorMessage = "An authentication error occurred.";
    let errorDetails = "Please try logging in again.";

    // Map NextAuth error codes to user-friendly messages
    switch (error) {
        case "Configuration":
            errorMessage = "Server Configuration Error";
            errorDetails = "The authentication service is not properly configured. Please contact support.";
            break;
        case "AccessDenied":
            errorMessage = "Access Denied";
            errorDetails = "You do not have permission to sign in. Please contact support if you believe this is an error.";
            break;
        case "Verification":
            errorMessage = "Verification Failed";
            errorDetails = "The verification link is invalid or has expired. Please try signing in again.";
            break;
        case "OAuthSignin":
        case "OAuthCallback":
        case "OAuthCreateAccount":
        case "EmailCreateAccount":
        case "Callback":
            errorMessage = "Sign In Failed";
            errorDetails = "There was a problem signing in with your account. Please try again or use a different sign-in method.";
            break;
        case "OAuthAccountNotLinked":
            errorMessage = "Account Already Exists";
            errorDetails = "An account with this email already exists. Please sign in using your original sign-in method.";
            break;
        case "EmailSignin":
            errorMessage = "Email Sign In Failed";
            errorDetails = "Could not send sign in email. Please try again.";
            break;
        case "CredentialsSignin":
            errorMessage = "Invalid Credentials";
            errorDetails = "The email or password you entered is incorrect. Please try again.";
            break;
        case "SessionRequired":
            errorMessage = "Session Required";
            errorDetails = "You must be signed in to access this page.";
            break;
        default:
            if (error) {
                errorMessage = "Authentication Error";
                errorDetails = `Error: ${error}. Please try again.`;
            }
    }

    return (
        <div className="flex justify-center items-center min-h-screen bg-white p-4">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="max-w-md w-full p-8 rounded-xl shadow-2xl border border-gray-300/50 text-center"
            >
                <div className="flex justify-center mb-6">
                    <AlertTriangle className="h-16 w-16 text-amber-500" />
                </div>

                <h1 className="text-2xl font-bold text-gray-900 mb-2">{errorMessage}</h1>

                <p className="text-gray-600 mb-6">
                    {errorDetails}
                </p>

                <div className="flex flex-col gap-3">
                    <Link
                        href="/login"
                        className="inline-block bg-purple-200 text-black font-medium py-3 px-6 rounded-lg hover:bg-purple-300 transition-colors"
                    >
                        Try Again
                    </Link>

                    <Link
                        href="/"
                        className="inline-block text-gray-600 hover:text-gray-900 transition-colors"
                    >
                        Go to Home
                    </Link>
                </div>

                <p className="mt-6 text-gray-500 text-sm">
                    If you continue to experience issues, please contact support at{" "}
                    <a href="mailto:support@editur.ai" className="underline">support@editur.ai</a>
                </p>
            </motion.div>
        </div>
    );
}

export default function AuthErrorPage() {
    return (
        <Suspense fallback={
            <div className="flex justify-center items-center min-h-screen">
                <p>Loading...</p>
            </div>
        }>
            <AuthErrorContent />
        </Suspense>
    );
}
