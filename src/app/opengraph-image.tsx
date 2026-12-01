import { ImageResponse } from "next/og";

export const alt = "PocketMart — Scan. Select. Collect.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "76px",
          color: "#F7F5EE",
          backgroundColor: "#173B2F",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "62px",
              height: "62px",
              borderRadius: "18px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#173B2F",
              backgroundColor: "#D3BD81",
              fontSize: "34px",
              fontWeight: 700,
            }}
          >
            P
          </div>
          <span style={{ fontSize: "34px", fontWeight: 700 }}>PocketMart</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <span style={{ color: "#D3BD81", fontSize: "22px", letterSpacing: "5px" }}>
            SCAN. SELECT. COLLECT.
          </span>
          <span style={{ maxWidth: "900px", fontSize: "66px", fontWeight: 700, lineHeight: 1.08 }}>
            A simpler way to shop in-store.
          </span>
          <span style={{ color: "#D9E1D8", fontSize: "25px" }}>
            Choose what you need. Collect it when it is ready.
          </span>
        </div>
        <div
          style={{
            position: "absolute",
            right: "-90px",
            top: "130px",
            width: "340px",
            height: "340px",
            border: "1px solid rgba(247,245,238,.18)",
            borderRadius: "50%",
          }}
        />
      </div>
    ),
    size,
  );
}
