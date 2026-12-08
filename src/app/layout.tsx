import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Crystal People (Lite) — Monthly Performance Check-Ins",
  description:
    "Internal monthly performance check-in tool for Crystal Group's 20-person team, powered by Next.js, Supabase, and Google Gemini.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#f6f6f3] font-sans text-stone-900">
        {children}
      </body>
    </html>
  );
}
