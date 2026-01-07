"use client";

import dynamic from "next/dynamic";

const InlineWidget = dynamic(
  () => import("react-calendly").then((mod) => mod.InlineWidget),
  { ssr: false }
);

type SizeOption = "small" | "medium" | "large";

type CalendlyWidgetProps = {
  name?: string | null;
  email?: string | null;
  size?: SizeOption | null;
  onEventScheduled?: () => void;
};

const calendlyLinks: Record<SizeOption, string> = {
  large: "https://calendly.com/lidia-ipsum/sesion-completa-lidia-ipsum",
  medium: "https://calendly.com/lidia-ipsum/media-sesion-lidia-ipsum",
  small: "https://calendly.com/lidia-ipsum/tatuaje-chico-lidia-ipsum",
};

const getFirstName = (name?: string | null) => {
  if (!name) {
    return undefined;
  }
  const trimmed = name.trim();
  if (!trimmed) {
    return undefined;
  }
  return trimmed.split(" ")[0];
};

export default function CalendlyWidget({
  name,
  email,
  size,
  onEventScheduled,
}: CalendlyWidgetProps) {
  const normalizedSize: SizeOption =
    size === "large" || size === "medium" || size === "small" ? size : "small";
  const baseUrl = calendlyLinks[normalizedSize];
  const embedDomain =
    typeof window !== "undefined" ? window.location.host : "www.lidiaipsum.com";
  const url = new URL(baseUrl);
  url.searchParams.set("embed_domain", embedDomain);
  url.searchParams.set("embed_type", "Inline");
  url.searchParams.set("hide_gdpr_banner", "1");
  const firstName = getFirstName(name);

  if (!baseUrl) {
    return null;
  }

  return (
    <InlineWidget
      url={url.toString()}
      styles={{ height: "650px", minHeight: "650px", width: "100%" }}
      prefill={{
        email: email ?? undefined,
        firstName,
      }}
      pageSettings={{
        backgroundColor: "07060a",
        textColor: "ffffff",
      }}
      onEventScheduled={onEventScheduled}
    />
  );
}
