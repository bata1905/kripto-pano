import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/site-brand";

export const alt = `${SITE_NAME} — mumlar, göstergeler, geri test`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "center",
          background:
            "linear-gradient(145deg, #09090b 0%, #18181b 42%, #155e75 100%)",
          padding: 72,
        }}
      >
        <div
          style={{
            fontSize: 68,
            fontWeight: 700,
            color: "#fafafa",
            letterSpacing: -3,
            lineHeight: 1.05,
          }}
        >
          {SITE_NAME}
        </div>
        <div
          style={{
            marginTop: 20,
            fontSize: 30,
            color: "#a1a1aa",
            maxWidth: 920,
            lineHeight: 1.45,
          }}
        >
          CoinGecko mumları, göstergeler, 200 coin geri testi, haberler. Arkadaşlarınla
          paylaş — yatırım tavsiyesi değildir.
        </div>
        <div
          style={{
            marginTop: 36,
            fontSize: 22,
            color: "#22d3ee",
            fontWeight: 600,
          }}
        >
          Ücretsiz tarayıcı uygulaması
        </div>
      </div>
    ),
    { ...size }
  );
}
