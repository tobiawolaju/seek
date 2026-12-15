import { TOKEN_PROGRAM_ADDRESS } from '@solana-program/token'
import type { Address } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'

export type WalletHolding = {
  balanceUi: number
  cgId?: string
  decimals: number
  demoPriceUsd: number
  mint: string | null
  symbol: string
}

const KNOWN_TOKENS_BY_MINT: Record<string, { cgId: string; demoPriceUsd: number; symbol: string }> = {
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { cgId: 'usd-coin', demoPriceUsd: 1, symbol: 'USDC' },
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: { cgId: 'bonk', demoPriceUsd: 0.00000176, symbol: 'BONK' },
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: { cgId: 'jupiter-exchange-solana', demoPriceUsd: 0.18, symbol: 'JUP' },
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo': { cgId: 'paypal-usd', demoPriceUsd: 1, symbol: 'PYUSD' },
}

type TokenAccountParsed = {
  account: {
    data: {
      parsed: {
        info: {
          mint: string
          tokenAmount: { amount: string; decimals: number; uiAmount: number | null }
        }
      }
    }
  }
}

/** Live wallet holdings (SOL + SPL token accounts with balance > 0) for the Send token picker. */
export function useWalletHoldings(address: Address) {
  const { client, cluster } = useAppCluster()

  return useQuery({
    queryFn: async (): Promise<WalletHolding[]> => {
      const [solResult, tokenAccounts] = await Promise.all([
        client.rpc.getBalance(address, { commitment: 'confirmed' }).send(),
        client.rpc
          .getTokenAccountsByOwner(address, { programId: TOKEN_PROGRAM_ADDRESS }, { encoding: 'jsonParsed' })
          .send()
          .catch(() => null),
      ])

      const holdings: WalletHolding[] = [
        {
          balanceUi: Number(solResult.value) / 1_000_000_000,
          cgId: 'solana',
          decimals: 9,
          demoPriceUsd: 152.4,
          mint: null,
          symbol: 'SOL',
        },
      ]

      const accounts = (tokenAccounts?.value ?? []) as unknown as TokenAccountParsed[]
      for (const account of accounts) {
        const info = account.account.data.parsed.info
        const uiAmount = info.tokenAmount.uiAmount ?? Number(info.tokenAmount.amount) / 10 ** info.tokenAmount.decimals
        if (!uiAmount || uiAmount <= 0) continue
        const known = KNOWN_TOKENS_BY_MINT[info.mint]
        holdings.push({
          balanceUi: uiAmount,
          cgId: known?.cgId,
          decimals: info.tokenAmount.decimals,
          demoPriceUsd: known?.demoPriceUsd ?? 0,
          mint: info.mint,
          symbol: known?.symbol ?? `${info.mint.slice(0, 4)}…${info.mint.slice(-4)}`,
        })
      }

      return holdings.filter((holding) => holding.balanceUi > 0)
    },
    queryKey: ['wallet-holdings', cluster.id, cluster.url, address],
  })
}
