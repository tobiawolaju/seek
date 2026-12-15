import type { ComponentProps } from 'react'
import MaterialIcons from '@expo/vector-icons/MaterialIcons'

import {
  DISCOVERY_CATEGORIES,
  type DiscoverableCategory,
  type DiscoverableItem,
} from '@/features/discovery/data/discoverable-items'
import { DiscoveryPopup } from '@/features/discovery/ui/popups/discovery-popup'
import { GeodropPopup } from '@/features/discovery/ui/popups/geodrop-popup'
import { NotePopup } from '@/features/discovery/ui/popups/note-popup'
import { OpportunityPopup } from '@/features/discovery/ui/popups/opportunity-popup'
import { SeekPointsPopup } from '@/features/discovery/ui/popups/seek-points-popup'
import { SpendSpotPopup } from '@/features/discovery/ui/popups/spend-spot-popup'
import { SponsoredPopup } from '@/features/discovery/ui/popups/sponsored-popup'

/** Category → MaterialIcons glyph, derived from the central category config. */
export const DISCOVERY_CATEGORY_ICONS = Object.fromEntries(
  Object.entries(DISCOVERY_CATEGORIES).map(([category, meta]) => [category, meta.icon]),
) as unknown as Record<DiscoverableCategory, ComponentProps<typeof MaterialIcons>['name']>

/**
 * Detail controller: selects the category-specific popup for the selected
 * item. All popup content is rendered from the item's JSON (base fields +
 * category metadata) — no per-screen hardcoded copy.
 */
export function DiscoverableItemDetail({
  item,
  onClaimSeekPoint,
  onPayNowVenue,
  onRequestExpand,
  onScanGeodrop,
}: {
  item: DiscoverableItem
  /** Seek Points claim hands off to the Scanner (camera) tab. */
  onClaimSeekPoint?: () => void
  onPayNowVenue?: (input: {
    mintAddress?: string | null
    recipientWallet: string
    tokenTicker: string
    venueTitle?: string
  }) => void
  onRequestExpand?: () => void
  onScanGeodrop?: (id: string) => void
}) {
  switch (item.category) {
    case 'spend-spot':
      return <SpendSpotPopup item={item} onPayNow={onPayNowVenue} />
    case 'geodrop':
      return <GeodropPopup item={item} onScanGeodrop={onScanGeodrop} />
    case 'seek-points':
      return <SeekPointsPopup item={item} onClaim={onClaimSeekPoint} />
    case 'note':
      return <NotePopup item={item} onRequestExpand={onRequestExpand} />
    case 'sponsored':
      return <SponsoredPopup item={item} />
    case 'discovery':
      return <DiscoveryPopup item={item} />
    case 'opportunity':
      return <OpportunityPopup item={item} />
  }
}
