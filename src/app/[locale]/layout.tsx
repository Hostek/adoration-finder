import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { notFound } from "next/navigation"
import { hasLocale, NextIntlClientProvider } from "next-intl"
import { getMessages, getTranslations } from "next-intl/server"
import { routing } from "@/i18n/routing"
import { Header } from "@/components/layout/Header"
import { Footer } from "@/components/layout/Footer"
import "../globals.css"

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
    return {
        title: t("metaTitle"),
        description: t("metaDescription"),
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
