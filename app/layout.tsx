import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SessionProvider } from "next-auth/react";
import { Toaster } from "@/components/ui/toaster";
import { LogoProvider } from "@/context/LogoContext";
import { useLogoContext } from "@/context/LogoContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Editur",
  description: "Video editing web application",
};

// Default branding settings to use during build or when API call fails
const defaultBrandingSettings = {
  siteName: 'Editur',
  faviconUrl: '/icon1.png',
  logoUrl: '/editur.png',
  primaryColor: '#8B5CF6',
  accentColor: '#F59E0B',
  defaultFont: 'Poppins'
};

import { prisma } from "@/lib/prisma";

// Add a function to fetch branding settings
async function getBrandingSettings() {
  try {
    // Attempt to fetch from database directly (server-side)
    // This works during build because we now have a Safe/Mock Prisma client
    const settings = await prisma.brandingSettings.findFirst();

    if (settings) {
      return settings;
    }

    return defaultBrandingSettings;
  } catch (error) {
    console.warn("Retrying branding fetch failed, using defaults:", error);
    // Ensure we ALWAYS return defaults on error, never throw
    return defaultBrandingSettings;
  }
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Fetch branding settings
  const brandingSettings = await getBrandingSettings();
  const siteName = brandingSettings?.siteName || defaultBrandingSettings.siteName;
  const faviconUrl = brandingSettings?.faviconUrl || defaultBrandingSettings.faviconUrl;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" href={faviconUrl} />
        <title>{siteName}</title>
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        suppressHydrationWarning
      >
        <SessionProvider>
          <LogoProvider>
            {children}
            <Toaster />
          </LogoProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
