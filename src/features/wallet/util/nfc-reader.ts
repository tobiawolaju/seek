import { Linking } from 'react-native'
import NfcManager, { Ndef, NfcTech } from 'react-native-nfc-manager'

/**
 * NFC tag read/write for tap-to-pay (Send reads the merchant's wallet
 * address from their tag; Receive writes the solana: payment URI to a tag).
 * Every function degrades cleanly on devices without NFC so the UI can
 * explain the limitation and fall back to QR/paste.
 */

let started = false

async function ensureStarted() {
  if (!started) {
    await NfcManager.start()
    started = true
  }
}

/** True when the device hardware supports NFC (regardless of the toggle). */
export async function isNfcSupported(): Promise<boolean> {
  try {
    await ensureStarted()
    return await NfcManager.isSupported()
  } catch {
    return false
  }
}

/** Best-effort jump to the OS NFC settings page (falls back to app settings). */
export async function openNfcSettings(): Promise<void> {
  try {
    await Linking.openURL('App-Prefs:root=WIFI')
  } catch {
    await Linking.openSettings().catch(() => undefined)
  }
}

/** True when NFC is supported AND currently turned on. */
export async function isNfcEnabled(): Promise<boolean> {
  try {
    await ensureStarted()
    return await NfcManager.isEnabled()
  } catch {
    return false
  }
}

function decodePayload(payload: unknown): string {
  if (typeof payload === 'string') return payload
  if (Array.isArray(payload)) return String.fromCharCode(...payload)
  return ''
}

/** Read the text/URI payload of the tapped NDEF tag, or null when empty. */
export async function readNfcTagText(): Promise<string | null> {
  await ensureStarted()
  await NfcManager.requestTechnology(NfcTech.Ndef)
  try {
    const tag = await NfcManager.getTag()
    if (!tag?.ndefMessage?.length) return null
    const text = tag.ndefMessage.map((record) => decodePayload(record.payload)).join(' ')
    return text.trim() ? text : null
  } finally {
    await NfcManager.cancelTechnologyRequest().catch(() => undefined)
  }
}

/** Write a URI record (e.g. a solana: payment URI) to the tapped NFC tag. */
export async function writeNfcTagText(text: string): Promise<void> {
  await ensureStarted()
  await NfcManager.requestTechnology(NfcTech.Ndef)
  try {
    const bytes = Ndef.encodeMessage([Ndef.uriRecord(text)])
    await NfcManager.writeNdefMessage(bytes)
  } finally {
    await NfcManager.cancelTechnologyRequest().catch(() => undefined)
  }
}
