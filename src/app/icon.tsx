import { ImageResponse } from "next/og"

export const size = { width: 32, height: 32 }
export const contentType = "image/png"

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 22,
          fontWeight: 900,
          color: "#031",
          borderRadius: 7,
          background: "linear-gradient(135deg, #34d399, #14b8a6, #22d3ee)",
        }}
      >
        M
      </div>
    ),
    size
  )
}
