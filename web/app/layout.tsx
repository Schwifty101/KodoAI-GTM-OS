import type { Metadata } from "next";
import { Atkinson_Hyperlegible } from "next/font/google";
import { AppNav } from "@/components/ui/AppNav";
import { INIT_SCRIPT } from "@/lib/display";
import "./globals.css";

export const metadata: Metadata = { title: "GTM OS", description: "KodoAI med spa outreach, local operator tool" };

// Atkinson Hyperlegible, made for low-vision and dyslexic readers. globals.css falls back to Verdana, Arial.
const atkinson = Atkinson_Hyperlegible({ weight: ["400", "700"], style: "normal", subsets: ["latin"], display: "swap", variable: "--font-atkinson" });

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The data-* defaults match lib/display.ts DEFAULTS. INIT_SCRIPT swaps in the saved choice before first paint, so React must not flag the difference.
    <html lang="en" className={atkinson.variable} data-size="16" data-spacing="normal" data-font="atkinson" data-theme="cream" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: INIT_SCRIPT }} />
      </head>
      <body>
        <a className="skip" href="#main">Skip to the page content</a>
        <div className="shell">
          <AppNav />
          <main id="main">{children}</main>
        </div>
      </body>
    </html>
  );
}
