import { useSyncExternalStore } from 'react'

/**
 * Cross-tab Pay Now handoff: tapping "Pay Now" on a SpendSpot sheet (Map)
 * or AR card (Camera) stores a prefill here and the shell navigates to My
 * Wallet, where WalletFeatureEntry opens Send prefilled (recipient = the
 * venue's creatorWallet, venue token selected, "Paying <Venue>" banner).
 * Dismissing or completing the transfer clears the prefill.
 */

export type SendPrefillInput = {
  mintAddress?: string | null
  recipientWallet: string
  tokenTicker: string
  venueTitle?: string
}

export type SendPrefill = SendPrefillInput & {
  /** Incremented per open so re-tapping the same venue retriggers the sheet. */
  nonce: number
}

let snapshot: SendPrefill | null = null
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot() {
  return snapshot
}

export function openSendSheetWithPrefill(prefill: SendPrefillInput) {
  snapshot = { ...prefill, nonce: Date.now() }
  emit()
}

export function clearSendPrefill() {
  if (!snapshot) return
  snapshot = null
  emit()
}

export function useSendPrefill(): SendPrefill | null {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
