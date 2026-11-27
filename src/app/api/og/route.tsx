import { ImageResponse } from "next/og"
import type { NextRequest } from "next/server"

const FONT_REGULAR_URL =
    "https://raw.githubusercontent.com/notofonts/noto-fonts/main/hinted/ttf/NotoSans/NotoSans-Regular.ttf"
const FONT_SEMIBOLD_URL =
    "https://raw.githubusercontent.com/notofonts/noto-fonts/main/hinted/ttf/NotoSans/NotoSans-SemiBold.ttf"

async function loadOgFonts() {
    try {
        const [regularRes, semiboldRes] = await Promise.all([
            fetch(FONT_REGULAR_URL, { cache: "force-cache" }),
            fetch(FONT_SEMIBOLD_URL, { cache: "force-cache" }),
        ])
        if (!regularRes.ok || !semiboldRes.ok) return []

        const [regular, semibold] = await Promise.all([
            regularRes.arrayBuffer(),
            semiboldRes.arrayBuffer(),
        ])

        return [
            {
                name: "Noto Sans",
                data: regular,
                weight: 400 as const,
                style: "normal" as const,
            },
            {
                name: "Noto Sans",
                data: semibold,
                weight: 600 as const,
                style: "normal" as const,
            },
        ]
    } catch {
        return []
    }
}

function truncate(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text
    return `${text.slice(0, maxLength - 1).trimEnd()}…`
}

export async function GET(request: NextRequest) {
    const { searchParams } = request.nextUrl
    const title = truncate(
        searchParams.get("title")?.trim() || "Znajdź Adorację",
        85
    )
    const subtitle = truncate(
        searchParams.get("subtitle")?.trim() ||
            "Godziny adoracji Najświętszego Sakramentu",
        110
    )
    const badge = truncate(
        searchParams.get("badge")?.trim() || "Znajdź Adorację",
        40
    )

    const fonts = await loadOgFonts()
    const titleFontSize = title.length > 48 ? 48 : 58

    return new ImageResponse(
        (
            <div
                style={{
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    backgroundColor: "#0B0D11",
                    backgroundImage:
                        "radial-gradient(circle at 88% 12%, rgba(229, 184, 105, 0.14), transparent 45%)",
                    padding: "64px 72px",
                    color: "#F4F4F5",
                    fontFamily:
                        fonts.length > 0 ? "Noto Sans" : "sans-serif",
                }}
            >
                {/* Górna belka z logotypem */}
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "18px",
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "52px",
                            height: "52px",
                            borderRadius: "14px",
                            border: "1px solid rgba(229, 184, 105, 0.35)",
                            backgroundColor: "rgba(229, 184, 105, 0.12)",
                        }}
                    >
                        <svg
                            width="26"
                            height="26"
                            viewBox="0 0 24 24"
                            fill="none"
                        >
                            <path
                                d="M12 2C12 2 6 8.5 6 14C6 17.866 8.68629 21 12 21C15.3137 21 18 17.866 18 14C18 8.5 12 2 12 2Z"
                                stroke="#E5B869"
                                strokeWidth="2"
                                fill="rgba(229, 184, 105, 0.2)"
                            />
                        </svg>
                    </div>
                    <span
                        style={{
                            fontSize: "24px",
                            fontWeight: 600,
                            color: "#E5B869",
                            letterSpacing: "-0.01em",
                        }}
                    >
                        {badge}
                    </span>
                </div>

                {/* Główna treść */}
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "18px",
                    }}
                >
                    <div
                        style={{
                            fontSize: `${titleFontSize}px`,
                            fontWeight: 600,
                            lineHeight: 1.15,
                            letterSpacing: "-0.02em",
                            color: "#FAFAFA",
                        }}
                    >
                        {title}
                    </div>
                    <div
                        style={{
                            fontSize: "28px",
                            fontWeight: 400,
                            lineHeight: 1.35,
                            color: "#A1A1AA",
                        }}
                    >
                        {subtitle}
                    </div>
                </div>

                {/* Stopka */}
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                        paddingTop: "24px",
                        fontSize: "20px",
                        color: "#71717A",
                    }}
                >
                    <span>adoration-finder</span>
                    <span>PL / EN</span>
                </div>
            </div>
        ),
        {
            width: 1200,
            height: 630,
            ...(fonts.length > 0 ? { fonts } : {}),
        }
    )
}