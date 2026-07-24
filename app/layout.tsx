import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "YEP Report Generator",
  description: "Generate student assessment reports from school database records.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
