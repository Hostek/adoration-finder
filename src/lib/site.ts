export function getSiteUrl(): string {
    const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim()
    if (explicit) return explicit.replace(/\/+$/, "")

    const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
    if (vercelProd) return `https://${vercelProd}`

    const vercelPreview = process.env.VERCEL_URL?.trim()
    if (vercelPreview) return `https://${vercelPreview}`

    return "http://localhost:3000"
}
