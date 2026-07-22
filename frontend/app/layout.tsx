import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chat With Your Docs",
  description: "Ask questions about your uploaded documents, grounded in retrieval.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="h-screen text-slate-900 antialiased">{children}</body>
    </html>
  );
}
