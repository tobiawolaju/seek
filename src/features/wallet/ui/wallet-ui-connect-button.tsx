import { useToast } from 'heroui-native/toast'
import type { PropsWithChildren } from 'react'
import { Text } from 'react-native'

import { m3Shape } from '@/features/shell/data-access/material3'
import { PressableScale } from '@/features/shell/ui/pressable-scale'
import { formatError } from '@/features/wallet/util/format-error'

const WALLET_CONNECT_TOAST_ID = 'wallet-connect-error'

function getErrorCode(error: unknown) {
  if (error !== null && typeof error === 'object' && 'code' in error) {
    return String(error.code)
  }

  return ''
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message
  }

  if (error !== null && typeof error === 'object' && 'message' in error) {
    return String(error.message)
  }

  return typeof error === 'string' ? error : ''
}

function isWalletConnectionCanceled(error: unknown) {
  const code = getErrorCode(error)
  const message = getErrorMessage(error)

  return (
    code === 'ERROR_ASSOCIATION_CANCELLED' ||
    code === 'Session not established: Local association cancelled by user' ||
    message.includes('CancellationException') ||
    message.includes('Local association cancelled by user')
  )
}

export function WalletUiConnectButton({
  backgroundColor = '#FFFFFF',
  children = 'Connect Wallet',
  connect,
  size = 'md',
  textColor = '#000000',
}: PropsWithChildren<{
  backgroundColor?: string
  connect: () => Promise<unknown>
  size?: 'sm' | 'md' | 'lg'
  textColor?: string
}>) {
  const { toast } = useToast()
  const isLarge = size === 'lg'

  async function handleConnect() {
    try {
      toast.hide(WALLET_CONNECT_TOAST_ID)
      await connect()
    } catch (error) {
      const isCanceled = isWalletConnectionCanceled(error)

      toast.show({
        actionLabel: 'Try again',
        description: isCanceled
          ? 'The wallet connection request was dismissed before authorization completed.'
          : formatError(error),
        duration: 'persistent',
        id: WALLET_CONNECT_TOAST_ID,
        label: isCanceled ? 'Wallet connection canceled' : 'Could not connect wallet',
        onActionPress: ({ hide }) => {
          hide(WALLET_CONNECT_TOAST_ID)
          void handleConnect()
        },
        placement: 'bottom',
        variant: isCanceled ? 'warning' : 'danger',
      })
    }
  }

  return (
    <PressableScale
      onPress={() => void handleConnect()}
      style={{
        alignItems: 'center',
        backgroundColor,
        borderRadius: isLarge ? m3Shape.cornerExtraLarge : m3Shape.cornerMedium,
        justifyContent: 'center',
        minHeight: isLarge ? 58 : 48,
        paddingHorizontal: 20,
        paddingVertical: isLarge ? 18 : 14,
        width: '100%',
      }}
    >
      <Text style={{ color: textColor, fontSize: 16, fontWeight: '600' }}>{children}</Text>
    </PressableScale>
  )
}
