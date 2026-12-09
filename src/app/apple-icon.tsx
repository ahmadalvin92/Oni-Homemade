import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FAF8F5",
        }}
      >
        <div
          style={{
            width: "160px",
            height: "160px",
            borderRadius: "9999px",
            backgroundColor: "#FFFFFF",
            border: "7px solid #2F5229",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "Georgia, serif",
          }}
        >
          <span
            style={{
              fontSize: "54px",
              lineHeight: 0.9,
              color: "#1A1A1A",
              letterSpacing: "-1px",
            }}
          >
            ONI
          </span>
          <span
            style={{
              fontSize: "20px",
              marginTop: "6px",
              color: "#333333",
              letterSpacing: "1.5px",
            }}
          >
            Homemade
          </span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
