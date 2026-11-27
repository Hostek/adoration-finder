import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { notFound } from "next/navigation"
import { hasLocale, NextIntlClientProvider } from "next-intl"
import { getMessages, getTranslations } from "next-intl/server"
import { routing } from "@/i18n/routing"
import { Header } from "@/components/layout/Header"
import { Footer } from "@/components/layout/Footer"
import "../globals.css"
import { getSiteUrl } from "@/lib/site"

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin", "latin-ext"],
})

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin", "latin-ext"],
})

export function generateStaticParams() {
    return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ locale: string }>
}): Promise<Metadata> {
    const { locale } = await params
    if (!hasLocale(routing.locales, locale)) {
        return {}
    }

    const t = await getTranslations({ locale, namespace: "home" })
    const common = await getTranslations({ locale, namespace: "common" })

    const ogImage = `/api/og?${new URLSearchParams({
        title: t("heroTitle"),
        subtitle: t("heroSubtitle"),
        badge: common("appName"),
    }).toString()}`

    return {
        metadataBase: new URL(getSiteUrl()),
        title: t("metaTitle"),
        description: t("metaDescription"),
        alternates: {
            canonical: `/${locale}`,
            languages: {
                pl: "/pl",
                en: "/en",
            },
        },
        openGraph: {
            type: "website",
            siteName: common("appName"),
            locale: locale === "pl" ? "pl_PL" : "en_US",
            title: t("metaTitle"),
            description: t("metaDescription"),
            images: [{ url: ogImage, width: 1200, height: 630 }],
        },
        twitter: {
            card: "summary_large_image",
            title: t("metaTitle"),
            description: t("metaDescription"),
            images: [ogImage],
        },
    }
}

export default async function LocaleLayout({
    children,
    params,
}: {
    children: React.ReactNode
    params: Promise<{ locale: string }>
}) {
    const { locale } = await params

    if (!hasLocale(routing.locales, locale)) {
        notFound()
    }

    const messages = await getMessages()

    return (
        <html
            lang={locale}
            className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
        >
            <body className="flex min-h-full flex-col bg-[#0b0d11] text-zinc-100 selection:bg-amber-400/20 selection:text-amber-200">
                <NextIntlClientProvider locale={locale} messages={messages}>
                    <Header />
                    <div className="flex-1">{children}</div>
                    <Footer />
                </NextIntlClientProvider>
            </body>
        </html>
    )
}
