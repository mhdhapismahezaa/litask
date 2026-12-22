// app/layout.tsx

import type { Metadata } from "next";
import { Toaster } from "sonner";
import { AuthProvider } from "@/src/components/auth-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Litask — Personal YouTube Learning Library",
  description:
    "Learn what matters. Skip what doesn't. Organize YouTube videos, timestamps, schedules, and notes in one focused workspace.",
  openGraph: {
    title: "Litask — Personal YouTube Learning Library",
    description: "Learn what matters. Skip what doesn't.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Litask — Personal YouTube Learning Library",
    description: "Learn what matters. Skip what doesn't.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#0D1117] text-[#E6EDF3] antialiased selection:bg-[#36C98F]/25 selection:text-[#E6EDF3]"
      >
        <AuthProvider>
          {children}
          <Toaster
            theme="dark"
            position="bottom-right"
            toastOptions={{
              style: {
                background: "#1C2530",
                border: "1px solid #2A3441",
                color: "#E6EDF3",
              },
            }}
          />
        </AuthProvider>
      </body>
    </html>
  );
}
