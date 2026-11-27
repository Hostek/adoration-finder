"use client"

import { useSyncExternalStore } from "react"

function subscribe(onStoreChange: () => void): () => void {
    const interval = setInterval(onStoreChange, 30_000)
    return () => clearInterval(interval)
}

function getMinuteTimestampSnapshot(): number {
    return Math.floor(Date.now() / 60_000) * 60_000
}

function getServerSnapshot(): number | null {
    return null
}

export function useNowMinute(): Date | null {
    const timestamp = useSyncExternalStore(
        subscribe,
        getMinuteTimestampSnapshot,
        getServerSnapshot,
    )
    return timestamp !== null ? new Date(timestamp) : null
}
