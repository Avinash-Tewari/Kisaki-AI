import type { Metadata } from "next";
import {
  JetBrains_Mono,
  Pixelify_Sans,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";

const pixelifySans = Pixelify_Sans({
  variable: "--font-pixel",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "AetherInterview — Point-Bust WebGL AI Voice Interviewer",
  description:
    "High-level, resume-grounded 10-question adaptive AI voice interview platform featuring a sculpted WebGL Point-Bust scene and speech delivery evaluation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${pixelifySans.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#060709] text-slate-100 font-sans selection:bg-[#c8ff3d]/30 selection:text-[#c8ff3d]">
        {children}
      </body>
    </html>
  );
}
