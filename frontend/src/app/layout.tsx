import type { Metadata, Viewport } from "next";
import { DM_Sans, Outfit } from "next/font/google";
import "./globals.css";
import { GenesisUIProvider } from "@/state/useGenesisUI";
import { AuthProvider } from "@/state/useAuth";
import { AppChrome } from "@/components/layout/AppChrome";

const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans" });
const outfit = Outfit({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--font-heading" });
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0A0A0A",
};

export const metadata: Metadata = {
  title: "Coach AI - Saúde & Bem-estar",
  description: "Seu assistente completo de saúde, nutrição e bem-estar",
  applicationName: "Coach AI",
  authors: [{ name: "Ronnald Hawk", url: "https://www.rhawk.pro/" }],
  creator: "Ronnald Hawk",
  publisher: "Ronnald Hawk",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Coach AI",
  },
  icons: {
    apple: "/hawk_azul192.png",
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Coach AI - Saúde & Bem-estar",
    description: "Seu assistente completo de saúde, nutrição e bem-estar",
    url: siteUrl,
    siteName: "Coach AI",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className="bg-[#0A0A0A]">
      <head>
        <meta name="application-name" content="Coach AI" />
      </head>
      <body
        className={`${dmSans.variable} ${outfit.variable} antialiased text-[#B0B0B0]`}
        suppressHydrationWarning
      >
        <AuthProvider>
          <GenesisUIProvider>
            <AppChrome>{children}</AppChrome>
          </GenesisUIProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
