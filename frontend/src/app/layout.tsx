import type { Metadata, Viewport } from "next";
import { Open_Sans, Roboto_Condensed } from "next/font/google";
import "./globals.css";
import { GenesisUIProvider } from "@/state/useGenesisUI";
import { AuthProvider } from "@/state/useAuth";
import { AppChrome } from "@/components/layout/AppChrome";

const openSans = Open_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-sans" });
const robotoCondensed = Roboto_Condensed({ subsets: ["latin"], weight: ["300", "400", "700"], variable: "--font-condensed" });
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f172a",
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
    <html lang="pt-BR" className="bg-slate-950">
      <head>
        <meta name="application-name" content="Coach AI" />
      </head>
      <body
        className={`${openSans.variable} ${robotoCondensed.variable} antialiased text-[#dfdecf]`}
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
