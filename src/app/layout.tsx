import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const serif = localFont({
  src: "../../public/fonts/Amoria.otf",
  variable: "--font-serif",
  display: "swap",
});

const sans = localFont({
  src: "../../public/fonts/Avenir.otf",
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.lidiaipsum.com"),
  title: "Lidia Ipsum | Tatuajes Mágicos Botánicos en Mexicali",
  description:
    "Tatuajes mágicos botánicos en Mexicali con diseño personalizado y delicado.",
  openGraph: {
    title: "Lidia Ipsum | Tatuajes Mágicos Botánicos en Mexicali",
    description:
      "Tatuajes mágicos botánicos en Mexicali con diseño personalizado y delicado.",
    url: "https://www.lidiaipsum.com",
    siteName: "Lidia Ipsum",
    locale: "es_MX",
    type: "website",
    images: [
      {
        url: "/logos-07.svg",
        alt: "Lidia Ipsum",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Lidia Ipsum | Tatuajes Mágicos Botánicos en Mexicali",
    description:
      "Tatuajes mágicos botánicos en Mexicali con diseño personalizado y delicado.",
    images: ["/logos-07.svg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body
        className={`${serif.variable} ${sans.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
