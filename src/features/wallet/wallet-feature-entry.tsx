import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useToast } from 'heroui-native/toast'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { CoinGeckoAttribution } from '@/features/coingecko/ui/coingecko-attribution'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { ShellUiActionButton } from '@/features/shell/ui/shell-ui-action-button'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { clearSendPrefill, useSendPrefill } from '@/features/wallet/data-access/send-prefill-store'
import { WalletReceiveSheet, WalletSendSheet } from '@/features/wallet/ui/wallet-send-receive-sheets'
import { formatError } from '@/features/wallet/util/format-error'

const WALLET_DISCONNECT_TOAST_ID = 'wallet-disconnect-error'

export function WalletFeatureEntry({
  onScanAddressRequest,
  scannedAddress,
}: {
  onScanAddressRequest?: () => void
  scannedAddress?: string | null
}) {
  const insets = useSafeAreaInsets()
  const wallet = useMobileWallet()
  const { account, connect } = wallet
  const { client } = useAppCluster()
  const { toast } = useToast()
  const [isDisconnecting, setIsDisconnecting] = useState(false)
  const [sendOpen, setSendOpen] = useState(false)
  const [receiveOpen, setReceiveOpen] = useState(false)
  const [recipient, setRecipient] = useState('')

  // A completed Camera QR scan hands its address back here: prefill Send
  // and reopen the sheet so the user can confirm the amount. Synced during
  // render by identity (same pattern as the selected-item sheet) so a
  // fresh scan reopens the sheet exactly once.
  const [prevScannedAddress, setPrevScannedAddress] = useState<string | null>(null)
  if (scannedAddress && scannedAddress !== prevScannedAddress) {
    setPrevScannedAddress(scannedAddress)
    setRecipient(scannedAddress)
    setSendOpen(true)
  }

  // SpendSpot "Pay Now" handoff: open Send prefilled with the venue wallet.
  const prefill = useSendPrefill()
  const [prevPrefillNonce, setPrevPrefillNonce] = useState<number | null>(null)
  if (prefill && prefill.nonce !== prevPrefillNonce) {
    setPrevPrefillNonce(prefill.nonce)
    setRecipient(prefill.recipientWallet)
    setReceiveOpen(false)
    setSendOpen(true)
  }

  async function handleDisconnect() {
    if (isDisconnecting) {
      return
    }

    setIsDisconnecting(true)
    try {
      toast.hide(WALLET_DISCONNECT_TOAST_ID)
      await wallet.disconnect()
    } catch (error) {
      toast.show({
        description: formatError(error),
        id: WALLET_DISCONNECT_TOAST_ID,
        label: 'Could not disconnect wallet',
        placement: 'bottom',
        variant: 'danger',
      })
    } finally {
      setIsDisconnecting(false)
    }
  }

  // All buttons float in the same bottom slot as the Bookmarks/Map action
  // buttons: centered above the tab bar, locked in place, capped at the
  // same maximum width as the filter container (560). Send/Receive sit
  // directly ABOVE the Connect/Disconnect wallet button.
  const barStyle = {
    alignItems: 'center' as const,
    bottom: insets.bottom + 82,
    left: 0,
    paddingHorizontal: 12,
    position: 'absolute' as const,
    right: 0,
  }

  const sendReceiveRow = (
    <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
      <Pressable
        accessibilityLabel="Send"
        disabled={!account}
        onPress={() => setSendOpen(true)}
        style={{
          alignItems: 'center',
          backgroundColor: '#FFFFFF',
          borderRadius: 999,
          flex: 1,
          height: 58,
          justifyContent: 'center',
          opacity: account ? 1 : 0.45,
        }}
      >
        <Text style={{ color: '#000000', fontSize: 15, fontWeight: '700' }}>Send</Text>
      </Pressable>
      <Pressable
        accessibilityLabel="Receive"
        disabled={!account}
        onPress={() => setReceiveOpen(true)}
        style={{
          alignItems: 'center',
          backgroundColor: 'rgba(10,12,14,0.95)',
          borderColor: 'rgba(255,255,255,0.14)',
          borderRadius: 999,
          borderWidth: 1,
          flex: 1,
          height: 58,
          justifyContent: 'center',
          opacity: account ? 1 : 0.45,
        }}
      >
        <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '700' }}>Receive</Text>
      </Pressable>
    </View>
  )

  const sheets = account ? (
    <>
      <WalletSendSheet
        account={account}
        client={client}
        getTransactionSigner={wallet.getTransactionSigner}
        onClose={() => {
          setSendOpen(false)
          clearSendPrefill()
        }}
        onRecipientChange={setRecipient}
        onScanQr={() => {
          setSendOpen(false)
          onScanAddressRequest?.()
        }}
        onTransferComplete={clearSendPrefill}
        prefillTokenTicker={prefill?.tokenTicker ?? null}
        recipient={recipient}
        venueTitle={prefill?.venueTitle ?? null}
        visible={sendOpen}
      />
      <WalletReceiveSheet
        onClose={() => setReceiveOpen(false)}
        visible={receiveOpen}
        walletAddress={account.address.toString()}
      />
    </>
  ) : null

  if (!account) {
    return (
      <View className="flex-1">
        <ShellUiPage>{null}</ShellUiPage>
        <View pointerEvents="box-none" style={barStyle}>
          <View style={{ gap: 10, maxWidth: 560, width: '100%' }}>
            {sendReceiveRow}
            <WalletUiConnectButton connect={connect} size="lg">
              Connect Wallet
            </WalletUiConnectButton>
          </View>
        </View>
        {sheets}
      </View>
    )
  }

  return (
    <View className="flex-1">
      {/* USD balance + token prices here are CoinGecko-sourced (fixed top-left). */}
      <CoinGeckoAttribution placement="screen" size="sm" />
      <ShellUiPage contentContainerClassName="pb-40">
        <WalletFeatureConnected account={account} />
      </ShellUiPage>
      <View pointerEvents="box-none" style={barStyle}>
        <View style={{ gap: 10, maxWidth: 560, width: '100%' }}>
          {sendReceiveRow}
          <ShellUiActionButton
            backgroundColor="#4A1A1A"
            disabled={isDisconnecting}
            onPress={() => void handleDisconnect()}
            textColor="#FFFFFF"
          >
            Disconnect wallet
          </ShellUiActionButton>
        </View>
      </View>
      {sheets}
    </View>
  )
}
