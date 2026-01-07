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
  title: "Lidia Ipsum | Tatuajes botanicos y personalizados en Mexicali",
  description:
    "Estudio de tatuajes en Mexicali con enfoque botanico, lineas delicadas y diseno a medida. Agenda tu consulta con Lidia Ipsum.",
  openGraph: {
    title: "Lidia Ipsum | Tatuajes botanicos y personalizados en Mexicali",
    description:
      "Estudio de tatuajes en Mexicali con enfoque botanico, lineas delicadas y diseno a medida. Agenda tu consulta con Lidia Ipsum.",
    url: "https://www.lidiaipsum.com",
    siteName: "Lidia Ipsum",
    locale: "es_MX",
    type: "website",
    images: [
      {
        url: "/opengraph-image.png",
        alt: "Lidia Ipsum - Estudio de tatuajes en Mexicali",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Lidia Ipsum | Tatuajes botanicos y personalizados en Mexicali",
    description:
      "Estudio de tatuajes en Mexicali con enfoque botanico, lineas delicadas y diseno a medida. Agenda tu consulta con Lidia Ipsum.",
    images: ["/opengraph-image.png"],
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
