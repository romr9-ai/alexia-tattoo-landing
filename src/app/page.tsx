import ApplicationForm from "../components/ApplicationForm";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tatuajes botanicos personalizados en Mexicali | Lidia Ipsum",
  description:
    "Diseno botanico y lineas finas para tatuajes personalizados en Mexicali. Conoce el proceso y solicita tu cita con Lidia Ipsum.",
  openGraph: {
    title: "Tatuajes botanicos personalizados en Mexicali | Lidia Ipsum",
    description:
      "Diseno botanico y lineas finas para tatuajes personalizados en Mexicali. Conoce el proceso y solicita tu cita con Lidia Ipsum.",
    url: "https://www.lidiaipsum.com",
    images: [
      {
        url: "/opengraph-image.png",
        alt: "Lidia Ipsum - Tatuajes botanicos en Mexicali",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Tatuajes botanicos personalizados en Mexicali | Lidia Ipsum",
    description:
      "Diseno botanico y lineas finas para tatuajes personalizados en Mexicali. Conoce el proceso y solicita tu cita con Lidia Ipsum.",
    images: ["/opengraph-image.png"],
  },
};

export default function Home() {
  return (
    <main className="min-h-screen w-full bg-transparent font-serif text-white">
      <div className="flex min-h-screen w-full items-center justify-center px-4 md:px-6">
        <ApplicationForm />
      </div>
    </main>
  );
}
