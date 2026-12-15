/**
 * NFC tag reading for the Send flow.
 *
 * The native `react-native-nfc-manager` module was removed after it broke
 * the Expo 58 / RN 0.88 Gradle build, so this wrapper currently reports
 * NFC as unsupported and the Send sheet falls back to QR scan / paste —
 * the guided fallback instructions remain in the UI. Reintroducing a
 * compatible NFC module only needs implementing these two functions.
 */

export async function isNfcSupported(): Promise<boolean> {
  return false
}

/** Read the text payload of a tapped NDEF tag, or null when unavailable. */
export async function readNfcTagText(): Promise<string | null> {
  return null
}
