import * as Clipboard from 'expo-clipboard'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'

import type { SolanaClient } from '@/features/cluster/data-access/create-solana-client'
import { PressableScale } from '@/features/shell/ui/pressable-scale'
import { useWalletHoldings } from '@/features/wallet/data-access/use-wallet-holdings'
import { executeWalletTransfer, isSolanaAddress } from '@/features/wallet/util/execute-wallet-transfer'
import {
  isNfcEnabled,
  isNfcSupported,
  openNfcSettings,
  readNfcTagText,
  writeNfcTagText,
} from '@/features/wallet/util/nfc-reader'
import { formatError } from '@/features/wallet/util/format-error'
import type { Account } from '@wallet-ui/react-native-kit'
import type { Address, TransactionSendingSigner } from '@solana/kit'

type TokenOption = {
  cgId?: string
  decimals: number
  demoPriceUsd: number
  mint?: string | null
  symbol: string
}

type SendToken = TokenOption

const TOKEN_OPTIONS: TokenOption[] = [
  { cgId: 'solana', decimals: 9, demoPriceUsd: 152.4, symbol: 'SOL' },
  {
    cgId: 'usd-coin',
    decimals: 6,
    demoPriceUsd: 1,
    mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    symbol: 'USDC',
  },
  {
    cgId: 'bonk',
    decimals: 5,
    demoPriceUsd: 0.0000231,
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    symbol: 'BONK',
  },
  {
    cgId: 'paypal-usd',
    decimals: 6,
    demoPriceUsd: 1,
    mint: '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
    symbol: 'PYUSD',
  },
  {
    cgId: 'jupiter-exchange-solana',
    decimals: 6,
    demoPriceUsd: 0.78,
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    symbol: 'JUP',
  },
]

const BASE58_RE = /[1-9A-HJ-NP-Za-km-z]{32,44}/g

/** Live USD price via the CoinGecko proxy (demo seed price until configured). */
function useLivePrice(token: { cgId?: string; demoPriceUsd: number }): number {
  const [livePrice, setLivePrice] = useState<{ cgId: string; price: number } | null>(null)
  const cgId = token.cgId
  useEffect(() => {
    if (!cgId) return
    const proxyUrl = process.env.EXPO_PUBLIC_API_PROXY_URL?.replace(/\/$/, '')
    if (!proxyUrl) return
    let active = true
    fetch(`${proxyUrl}/api/v3/coins/markets?vs_currency=usd&ids=${cgId}&sparkline=false`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((rows: { current_price?: number }[]) => {
        if (active && rows[0]?.current_price) setLivePrice({ cgId, price: rows[0].current_price })
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [cgId])
  return livePrice && cgId && livePrice.cgId === cgId ? livePrice.price : token.demoPriceUsd
}

function SheetShell({
  children,
  onClose,
  title,
  visible,
}: {
  children: React.ReactNode
  onClose: () => void
  title: string
  visible: boolean
}) {
  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible={visible}>
      <Pressable
        accessibilityLabel="Close"
        onPress={onClose}
        style={{ backgroundColor: 'rgba(0,0,0,0.6)', bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 }}
      />
      <View
        style={{
          backgroundColor: '#14171C',
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          bottom: 0,
          left: 0,
          maxHeight: '92%',
          paddingBottom: 28,
          paddingHorizontal: 20,
          paddingTop: 12,
          position: 'absolute',
          right: 0,
        }}
      >
        <View style={{ alignItems: 'center', paddingBottom: 10 }}>
          <View style={{ backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 999, height: 4, width: 36 }} />
        </View>
        <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '700' }}>{title}</Text>
          <Pressable accessibilityLabel="Close" hitSlop={8} onPress={onClose}>
            <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 16, fontWeight: '700' }}>✕</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ gap: 14, paddingTop: 14 }} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </View>
    </Modal>
  )
}

const inputStyle = {
  backgroundColor: 'rgba(255,255,255,0.08)',
  borderRadius: 14,
  color: '#FFFFFF',
  fontSize: 15,
  paddingHorizontal: 14,
  paddingVertical: 12,
} as const

function TokenSelector({ onChange, value }: { onChange: (token: TokenOption) => void; value: TokenOption }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {TOKEN_OPTIONS.map((token) => {
        const selected = token.symbol === value.symbol
        return (
          <Pressable
            key={token.symbol}
            onPress={() => onChange(token)}
            style={{
              backgroundColor: selected ? '#9945FF' : 'rgba(255,255,255,0.08)',
              borderRadius: 999,
              paddingHorizontal: 14,
              paddingVertical: 8,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>{token.symbol}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function WalletSendSheet({
  account,
  client,
  getTransactionSigner,
  onClose,
  onRecipientChange,
  onScanQr,
  onTransferComplete,
  prefillTokenTicker,
  recipient,
  venueTitle,
  visible,
}: {
  account: Account
  client: SolanaClient
  getTransactionSigner: (address: Address, minContextSlot: bigint) => TransactionSendingSigner
  onClose: () => void
  onRecipientChange: (value: string) => void
  onScanQr: () => void
  /** Fires after a successful transfer so the caller can clear any venue prefill. */
  onTransferComplete?: () => void
  /** Venue token ticker from a SpendSpot "Pay Now" handoff. */
  prefillTokenTicker?: string | null
  recipient: string
  /** Venue name for the "Paying <Venue>" banner (SpendSpot handoff). */
  venueTitle?: string | null
  visible: boolean
}) {
  const holdingsQuery = useWalletHoldings(account.address)
  const holdings = holdingsQuery.data ?? []
  const [token, setToken] = useState<SendToken>(TOKEN_OPTIONS[0])
  const [prevPrefillTicker, setPrevPrefillTicker] = useState<string | null>(null)
  if (prefillTokenTicker && prefillTokenTicker !== prevPrefillTicker) {
    setPrevPrefillTicker(prefillTokenTicker)
    const found =
      holdings.find((holding) => holding.symbol === prefillTokenTicker) ??
      TOKEN_OPTIONS.find((option) => option.symbol === prefillTokenTicker)
    if (found) setToken(found)
  }
  const [amount, setAmount] = useState('')
  const [nfcSupported, setNfcSupported] = useState<boolean | null>(null)
  const [nfcAvailable, setNfcAvailable] = useState(false)
  useEffect(() => {
    let active = true
    void (async () => {
      const supported = await isNfcSupported()
      if (!active) return
      setNfcSupported(supported)
      if (supported) setNfcAvailable(await isNfcEnabled())
    })()
    return () => {
      active = false
    }
  }, [])
  const [nfcStatus, setNfcStatus] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [signature, setSignature] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const price = useLivePrice(token)

  const amountNumber = Number.parseFloat(amount)
  const usdValue = Number.isFinite(amountNumber) ? amountNumber * price : 0

  async function handleNfcRead() {
    setNfcStatus('Hold the back of your phone against the merchant NFC tag…')
    try {
      const supported = await isNfcSupported()
      if (!supported) {
        setNfcStatus(
          'NFC is not available/enabled on this device. Ask the merchant for their wallet QR code or type the address instead.',
        )
        return
      }
      const text = (await readNfcTagText()) ?? ''
      const match = text.match(BASE58_RE)?.find((candidate) => candidate.length >= 32 && candidate.length <= 44)
      if (match) {
        onRecipientChange(match)
        setNfcStatus('Recipient read from NFC tag.')
      } else {
        setNfcStatus('No Solana address found on that tag. Type the address or scan their QR instead.')
      }
    } catch (readError) {
      setNfcStatus(
        `NFC read failed: ${formatError(readError)}. Fallback: scan the QR code or paste the wallet address.`,
      )
    } finally {
      // No persistent NFC session to release in the fallback reader.
    }
  }

  async function handleSend() {
    setError(null)
    setSignature(null)
    if (!isSolanaAddress(recipient)) {
      setError('Enter a valid Solana recipient address (or scan/tap to fill it).')
      return
    }
    setSubmitting(true)
    try {
      const sig = await executeWalletTransfer({
        account,
        amountUi: amount,
        client,
        decimals: token.decimals,
        getTransactionSigner,
        mint: token.mint ?? null,
        recipient,
      })
      setSignature(sig)
      onTransferComplete?.()
    } catch (sendError) {
      setError(formatError(sendError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <SheetShell onClose={onClose} title="Send" visible={visible}>
      {venueTitle ? (
        <View
          style={{
            alignItems: 'center',
            backgroundColor: 'rgba(245,158,11,0.18)',
            borderRadius: 12,
            paddingVertical: 10,
          }}
        >
          <Text style={{ color: '#F59E0B', fontSize: 14, fontWeight: '700' }}>{`Paying ${venueTitle}`}</Text>
        </View>
      ) : null}
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={onRecipientChange}
        placeholder="Recipient wallet address"
        placeholderTextColor="rgba(255,255,255,0.4)"
        style={inputStyle}
        value={recipient}
      />
      <Pressable
        onPress={onScanQr}
        style={{
          alignItems: 'center',
          backgroundColor: '#FFFFFF',
          borderRadius: 14,
          paddingVertical: 12,
        }}
      >
        <Text style={{ color: '#000000', fontSize: 14, fontWeight: '700' }}>Scan QR</Text>
      </Pressable>

      <View style={{ backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 14, gap: 8, padding: 14 }}>
        <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>NFC Tap-to-Pay</Text>
        {nfcSupported === false ? (
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, lineHeight: 18 }}>
            This device doesn&apos;t have NFC, so NFC tap-to-pay can&apos;t be used on this phone. Scan the
            merchant&apos;s QR code or paste their wallet address instead.
          </Text>
        ) : nfcSupported && !nfcAvailable ? (
          <>
            <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, lineHeight: 18 }}>
              NFC is supported but turned off. Turn it on, then tap the merchant&apos;s NFC tag to fill their wallet
              address automatically.
            </Text>
            <Pressable
              onPress={() => void openNfcSettings()}
              style={{ alignItems: 'center', backgroundColor: '#9945FF', borderRadius: 999, paddingVertical: 10 }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>Turn on NFC</Text>
            </Pressable>
          </>
        ) : nfcSupported && nfcAvailable ? (
          <>
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, lineHeight: 18 }}>
              Hold the back of your Seeker/Android phone against the merchant&apos;s NFC payment tag to read their
              wallet address — or just hit Send below and tap when prompted.
            </Text>
            <Pressable
              onPress={() => void handleNfcRead()}
              style={{ alignItems: 'center', backgroundColor: '#9945FF', borderRadius: 999, paddingVertical: 10 }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>Read NFC Tag</Text>
            </Pressable>
          </>
        ) : (
          <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13 }}>Checking NFC…</Text>
        )}
        {nfcStatus ? <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }}>{nfcStatus}</Text> : null}
      </View>

      <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '600' }}>Token (from your wallet)</Text>
      {holdingsQuery.isPending ? (
        <ActivityIndicator color="#8E2DE5" size="large" />
      ) : holdings.length > 0 ? (
        <View style={{ gap: 8 }}>
          {holdings.map((holding) => {
            const selected = token.symbol === holding.symbol && (token.mint ?? null) === (holding.mint ?? null)
            return (
              <Pressable
                key={holding.mint ?? 'SOL'}
                onPress={() => setToken(holding)}
                style={{
                  alignItems: 'center',
                  backgroundColor: selected ? 'rgba(153,69,255,0.22)' : 'rgba(255,255,255,0.06)',
                  borderColor: selected ? '#9945FF' : 'rgba(255,255,255,0.1)',
                  borderRadius: 14,
                  borderWidth: 1,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>{holding.symbol}</Text>
                <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 13 }}>
                  {`${holding.balanceUi.toLocaleString(undefined, { maximumFractionDigits: 6 })}`}
                  {holding.demoPriceUsd > 0
                    ? ` · ≈ $${(holding.balanceUi * holding.demoPriceUsd).toLocaleString(undefined, { maximumFractionDigits: 2 })}`
                    : ''}
                </Text>
              </Pressable>
            )
          })}
        </View>
      ) : (
        <TokenSelector onChange={setToken} value={token} />
      )}
      <TextInput
        keyboardType="decimal-pad"
        onChangeText={setAmount}
        placeholder={`Amount (${token.symbol})`}
        placeholderTextColor="rgba(255,255,255,0.4)"
        style={inputStyle}
        value={amount}
      />
      <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 12 }}>
        {`1 ${token.symbol} ≈ $${price.toLocaleString(undefined, { maximumFractionDigits: price < 1 ? 6 : 2 })}`}
        {usdValue > 0 ? ` · ≈ $${usdValue.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : ''}
      </Text>

      {error ? <Text style={{ color: '#F87171', fontSize: 13 }}>{error}</Text> : null}
      {signature ? <Text style={{ color: '#14F195', fontSize: 13 }}>{`Sent ✓ Signature: ${signature}`}</Text> : null}

      <PressableScale
        onPress={() => {
          // NFC-first: with no recipient yet, Send starts the NFC tag read;
          // once an address is filled (tag/QR/paste) it signs + sends.
          if (!recipient && nfcSupported && nfcAvailable) {
            void handleNfcRead()
          } else {
            void handleSend()
          }
        }}
      >
        <View
          style={{
            alignItems: 'center',
            backgroundColor: submitting ? 'rgba(255,255,255,0.5)' : '#FFFFFF',
            borderRadius: 999,
            paddingVertical: 14,
          }}
        >
          <Text style={{ color: '#000000', fontSize: 15, fontWeight: '700' }}>
            {submitting
              ? 'Confirm in wallet…'
              : !recipient && nfcSupported && nfcAvailable
                ? 'Tap merchant NFC tag'
                : 'Sign & Send via Wallet'}
          </Text>
        </View>
      </PressableScale>
    </SheetShell>
  )
}

export function WalletReceiveSheet({
  onClose,
  visible,
  walletAddress,
}: {
  onClose: () => void
  visible: boolean
  walletAddress: string
}) {
  const [token, setToken] = useState<TokenOption>(TOKEN_OPTIONS[0])
  const [amount, setAmount] = useState('')
  const [copied, setCopied] = useState(false)
  const [nfcSupported, setNfcSupported] = useState<boolean | null>(null)
  const [nfcAvailable, setNfcAvailable] = useState(false)
  const [writeStatus, setWriteStatus] = useState<string | null>(null)
  const price = useLivePrice(token)

  useEffect(() => {
    let active = true
    void (async () => {
      const supported = await isNfcSupported()
      if (!active) return
      setNfcSupported(supported)
      if (supported) setNfcAvailable(await isNfcEnabled())
    })()
    return () => {
      active = false
    }
  }, [])

  const amountNumber = Number.parseFloat(amount)
  const usdValue = Number.isFinite(amountNumber) ? amountNumber * price : 0
  const paymentUri =
    Number.isFinite(amountNumber) && amountNumber > 0
      ? `solana:${walletAddress}?amount=${amount}${token.mint ? `&spl-token=${token.mint}` : ''}`
      : `solana:${walletAddress}`

  async function handleCopy() {
    await Clipboard.setStringAsync(paymentUri)
    setCopied(true)
  }

  async function handleWriteTag() {
    setWriteStatus('Hold a blank NFC tag against the back of your phone…')
    try {
      const supported = await isNfcSupported()
      if (!supported) {
        setWriteStatus(
          'This device has no NFC, so tags cannot be written here. Share the QR code or copy the URI instead.',
        )
        return
      }
      if (!(await isNfcEnabled())) {
        setWriteStatus('NFC is turned off — turn it on, then try again.')
        return
      }
      await writeNfcTagText(paymentUri)
      setWriteStatus('Payment URI written to the tag ✓ — the payer can tap it to send immediately.')
    } catch (writeError) {
      setWriteStatus(`NFC write failed: ${formatError(writeError)}`)
    }
  }

  return (
    <SheetShell onClose={onClose} title="Receive" visible={visible}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14 }}>
          <QRCode backgroundColor="#FFFFFF" color="#000000" size={200} value={paymentUri} />
        </View>
        <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12 }}>{walletAddress}</Text>
        <Pressable
          onPress={() => void handleCopy()}
          style={{
            alignItems: 'center',
            backgroundColor: '#9945FF',
            borderRadius: 999,
            paddingHorizontal: 20,
            paddingVertical: 10,
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>
            {copied ? 'Copied ✓' : 'Copy Address'}
          </Text>
        </Pressable>
      </View>

      <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '600' }}>Optional requested amount</Text>
      <TokenSelector onChange={setToken} value={token} />
      <TextInput
        keyboardType="decimal-pad"
        onChangeText={setAmount}
        placeholder={`Amount (${token.symbol})`}
        placeholderTextColor="rgba(255,255,255,0.4)"
        style={inputStyle}
        value={amount}
      />
      <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 12 }}>
        {usdValue > 0
          ? `≈ $${usdValue.toLocaleString(undefined, { maximumFractionDigits: 2 })} — the QR encodes this request (solana: URI).`
          : 'Leave empty to encode just your wallet address.'}
      </Text>

      <View style={{ backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 14, gap: 8, padding: 14 }}>
        <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>NFC Tap-to-Receive</Text>
        {nfcSupported === false ? (
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, lineHeight: 18 }}>
            This device doesn&apos;t have NFC, so payment tags can&apos;t be written here. Share the QR code above
            instead — the payer scans it and sends immediately.
          </Text>
        ) : nfcSupported && !nfcAvailable ? (
          <>
            <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, lineHeight: 18 }}>
              NFC is supported but turned off. Turn it on to write your payment URI to a tag.
            </Text>
            <Pressable
              onPress={() => void openNfcSettings()}
              style={{ alignItems: 'center', backgroundColor: '#9945FF', borderRadius: 999, paddingVertical: 10 }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>Turn on NFC</Text>
            </Pressable>
          </>
        ) : nfcSupported && nfcAvailable ? (
          <>
            <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, lineHeight: 18 }}>
              Write your payment URI to a blank NFC tag — the payer taps it with their phone and their wallet opens with
              your address (and requested amount) pre-filled to send immediately.
            </Text>
            <Pressable
              onPress={() => void handleWriteTag()}
              style={{ alignItems: 'center', backgroundColor: '#9945FF', borderRadius: 999, paddingVertical: 10 }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>Write Payment URI to NFC Tag</Text>
            </Pressable>
          </>
        ) : (
          <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13 }}>Checking NFC…</Text>
        )}
        {writeStatus ? <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }}>{writeStatus}</Text> : null}
        <Pressable
          onPress={() => void handleCopy()}
          style={{
            alignItems: 'center',
            backgroundColor: 'rgba(255,255,255,0.12)',
            borderRadius: 999,
            paddingVertical: 10,
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>Copy Payment URI</Text>
        </Pressable>
      </View>
    </SheetShell>
  )
}
