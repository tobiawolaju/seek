import { getTransferSolInstruction } from '@solana-program/system'
import {
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  getTransferCheckedInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token'
import { Account } from '@wallet-ui/react-native-kit'
import type { SolanaClient } from '@/features/cluster/data-access/create-solana-client'
import {
  address,
  appendTransactionMessageInstruction,
  assertIsTransactionMessageWithSingleSendingSigner,
  compileTransactionMessage,
  createTransactionMessage,
  getBase58Decoder,
  getBase64Decoder,
  getCompiledTransactionMessageEncoder,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signAndSendTransactionMessageWithSigners,
  type Address,
  type Instruction,
  type TransactionMessageBytesBase64,
  TransactionSendingSigner,
} from '@solana/kit'

import { assertCanPayTransactionFee } from './assert-can-pay-transaction-fee'

export type WalletTransferRequest = {
  /** UI amount as typed by the user, e.g. "0.25". */
  amountUi: string
  /** Token decimals (9 for SOL). */
  decimals: number
  /** SPL mint address; omit/null for native SOL. */
  mint?: string | null
  recipient: string
}

/** Parse a UI token amount into base units without floating-point error. */
export function parseUiAmountToBaseUnits(amountUi: string, decimals: number): bigint {
  const trimmed = amountUi.trim()
  if (!/^\d*(\.\d*)?$/.test(trimmed) || trimmed === '' || trimmed === '.') {
    throw new Error('Enter a valid amount')
  }
  const [whole = '0', fraction = ''] = trimmed.split('.')
  if (fraction.length > decimals) {
    throw new Error(`Too many decimal places (max ${decimals})`)
  }
  const baseUnits = BigInt(`${whole || '0'}${fraction.padEnd(decimals, '0')}`)
  if (baseUnits <= 0n) throw new Error('Enter an amount greater than zero')
  return baseUnits
}

const BASE58_ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/

export function isSolanaAddress(value: string): boolean {
  return BASE58_ADDRESS_RE.test(value.trim())
}

/**
 * Execute a SOL or SPL transfer through Mobile Wallet Adapter: builds the
 * transaction, verifies the fee balance, then `signAndSendTransactions`
 * via the wallet's TransactionSendingSigner (same pattern as the existing
 * memo sign-and-send util). Returns the base58 transaction signature.
 */
export async function executeWalletTransfer({
  account,
  amountUi,
  client,
  decimals,
  getTransactionSigner,
  mint,
  recipient,
}: {
  account: Account
  amountUi: string
  client: SolanaClient
  decimals: number
  getTransactionSigner: (address: Address, minContextSlot: bigint) => TransactionSendingSigner
  mint?: string | null
  recipient: string
}): Promise<string> {
  const recipientAddress = recipient.trim()
  if (!isSolanaAddress(recipientAddress)) {
    throw new Error('Recipient must be a valid Solana wallet address')
  }
  const amount = parseUiAmountToBaseUnits(amountUi, decimals)

  const {
    context: { slot: minContextSlot },
    value: latestBlockhash,
  } = await client.rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
  const transactionSigner = getTransactionSigner(account.address, minContextSlot)
  const destination = address(recipientAddress)

  const instructions: Instruction[] = []
  if (!mint) {
    instructions.push(getTransferSolInstruction({ amount, destination, source: transactionSigner }))
  } else {
    const mintAddress = address(mint)
    const [sourceAta] = await findAssociatedTokenPda({
      mint: mintAddress,
      owner: transactionSigner.address,
      tokenProgram: TOKEN_PROGRAM_ADDRESS,
    })
    const [destinationAta] = await findAssociatedTokenPda({
      mint: mintAddress,
      owner: destination,
      tokenProgram: TOKEN_PROGRAM_ADDRESS,
    })
    instructions.push(
      getCreateAssociatedTokenIdempotentInstruction({
        ata: destinationAta,
        mint: mintAddress,
        owner: destination,
        payer: transactionSigner,
      }),
      getTransferCheckedInstruction({
        amount,
        authority: transactionSigner,
        decimals,
        destination: destinationAta,
        mint: mintAddress,
        source: sourceAta,
      }),
    )
  }

  let message = pipe(
    createTransactionMessage({ version: 0 }),
    (transactionMessage) => setTransactionMessageFeePayerSigner(transactionSigner, transactionMessage),
    (transactionMessage) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, transactionMessage),
  )
  for (const instruction of instructions) {
    // append* returns a size-branded message type; cast back to the base
    // message type so multiple instructions can chain.
    message = appendTransactionMessageInstruction(instruction, message) as unknown as typeof message
  }

  assertIsTransactionMessageWithSingleSendingSigner(message)

  const encodedMessage = getCompiledTransactionMessageEncoder().encode(compileTransactionMessage(message))
  const [{ value: balance }, { value: fee }] = await Promise.all([
    client.rpc.getBalance(transactionSigner.address, { commitment: 'confirmed' }).send(),
    client.rpc
      .getFeeForMessage(getBase64Decoder().decode(encodedMessage) as TransactionMessageBytesBase64, {
        commitment: 'confirmed',
      })
      .send(),
  ])

  assertCanPayTransactionFee({ balance, fee })

  const signatureBytes = await signAndSendTransactionMessageWithSigners(message)
  const signature = getBase58Decoder().decode(signatureBytes)
  if (!signature) {
    throw new Error('Transaction submitted but no signature was returned by the wallet adapter.')
  }
  return signature
}
