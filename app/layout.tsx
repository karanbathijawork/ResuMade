/**
 * app/layout.tsx — Root HTML layout for the Next.js App Router.
 *
 * Sets global metadata (title, description, Open Graph) and loads the Inter font
 * via next/font/google. All pages share this shell. No client-side JS is included
 * here — it is a React Server Component.
 */
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "ResuMade — AI Resume Customizer",
  description:
    "Instantly tailor your resume to any job description using AI. Boost your ATS score, highlight the right keywords, and land more interviews.",
  metadataBase: new URL("https://resumade.vercel.app"),
  openGraph: {
    title: "ResuMade — AI Resume Customizer",
    description:
      "Instantly tailor your resume to any job description using AI. Boost your ATS score and land more interviews.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-[#F9FAFB] font-[family-name:var(--font-inter)]">
        {children}
      </body>
    </html>
  );
}
