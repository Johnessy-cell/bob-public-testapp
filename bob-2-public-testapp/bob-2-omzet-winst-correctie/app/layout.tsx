import type { Metadata } from "next";
import "./styles/globals.css";

export const metadata: Metadata = {
  title: "Bob 2.0 - Testapp",
  description: "Openbare Bob testapp voor zzp'ers"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl">
      <body>{children}</body>
    </html>
  );
}
