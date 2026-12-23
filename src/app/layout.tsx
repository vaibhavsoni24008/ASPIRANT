import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Aspirant — Distraction-Free Study Room",
  description:
    "A calm, distraction-free study web app for JEE, NEET, and GATE students. Chosen channels only, structured notes, and quizzes that jump right back to the exact lecture timestamp.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
