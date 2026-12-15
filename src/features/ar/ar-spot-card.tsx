import { useEffect, useRef, useState } from 'react'
import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { Pressable, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { getPrimarySmoother } from '@/features/ar/marker/marker-session'
import type { MarkerQuat, MarkerVec3 } from '@/features/ar/marker/marker-pose'
import type { DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { addItem, claimGeodrop, useDiscoverableItems } from '@/features/discovery/data/discoverable-store'
import { useTokenIntel } from '@/features/discovery/data/use-token-intel'

/**
 * Compact floating AR card for the nearest spend-spot / GeoDrop to the map
 * centre (the camera has no GPS fix in the dummy setup, so "nearby" is by
 * seed offset). Spend spots show venue + ★ rating + audit and a Pay Now
 * trigger; GeoDrops show amount/USD and a Pick Up Drop claim trigger
 * (GPS drops claim immediately; QR drops claim on marker lock). A
 * "Drop Token Here" pill places a new GeoDrop at the current spot.
 */
function ArSpotCardInner({
  item,
  onPayNowVenue,
}: {
  item: DiscoverableItem
  onPayNowVenue?: (input: {
    mintAddress?: string | null
    recipientWallet: string
    tokenTicker: string
    venueTitle?: string
  }) => void
}) {
  const intel = useTokenIntel(item)
  const isSpend = item.category === 'spend-spot'
  const isQrDrop = item.category === 'geodrop' && item.metadata.kind === 'qr-marker'

  return (
    <View
      pointerEvents="auto"
      style={{
        backgroundColor: 'rgba(10,12,14,0.88)',
        borderColor: 'rgba(255,255,255,0.16)',
        borderRadius: 16,
        borderWidth: 1,
        gap: 4,
        padding: 12,
      }}
    >
      <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }} numberOfLines={1}>
        {isSpend ? (intel?.buildingName ?? item.title) : item.title}
      </Text>
      <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }} numberOfLines={1}>
        {isSpend ? item.subtitle : `${item.amountText} · ${item.valueText}`}
      </Text>
      {intel ? (
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
          {intel.starRating !== undefined ? (
            <Text style={{ color: '#FBBF24', fontSize: 12, fontWeight: '700' }}>
              {`★ ${intel.starRating.toFixed(1)}`}
            </Text>
          ) : null}
          {intel.auditScore !== undefined ? (
            <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '600' }}>
              {`Audit: ${intel.auditScore}/100`}
            </Text>
          ) : null}
          <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 11 }}>{intel.ticker}</Text>
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={
          isSpend
            ? () =>
                onPayNowVenue?.({
                  mintAddress: intel?.mintAddress ?? null,
                  recipientWallet: item.creatorWallet,
                  tokenTicker: intel?.ticker ?? 'SOL',
                  venueTitle: intel?.buildingName ?? item.title,
                })
            : isQrDrop
              ? undefined
              : () => claimGeodrop(item.id)
        }
        style={{
          alignItems: 'center',
          backgroundColor: isSpend ? '#F59E0B' : '#14F195',
          borderRadius: 999,
          marginTop: 6,
          paddingVertical: 8,
        }}
      >
        <Text style={{ color: '#000000', fontSize: 13, fontWeight: '800' }}>
          {isSpend ? 'Pay Now' : isQrDrop ? 'Point to Claim' : 'Pick Up Drop'}
        </Text>
      </Pressable>
    </View>
  )
}

/** Nearest spend-spot/GeoDrop to the map centre (dummy "nearby" until GPS lands in the AR view). */
export function findNearestSpot(items: DiscoverableItem[]): DiscoverableItem | undefined {
  return items
    .filter((item) => item.category === 'spend-spot' || item.category === 'geodrop')
    .sort((a, b) => a.latOffset ** 2 + a.lngOffset ** 2 - (b.latOffset ** 2 + b.lngOffset ** 2))[0]
}

/** "Drop Token Here" pill: places a new GeoDrop at the current spot. */
export function ArDropPill() {
  const insets = useSafeAreaInsets()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => addItem('geodrop')}
      style={{
        alignItems: 'center',
        backgroundColor: 'rgba(10,12,14,0.95)',
        borderColor: 'rgba(255,255,255,0.14)',
        borderRadius: 999,
        borderWidth: 1,
        // Mirrors "Leave a message" in the map: 8px above the bottom slot
        // row (hint bar here at insets.bottom + 82, 58px tall).
        bottom: insets.bottom + 148,
        height: 58,
        justifyContent: 'center',
        position: 'absolute',
        right: 12,
        width: 58,
      }}
    >
      <MaterialIcons color="#FFFFFF" name="add" size={28} />
    </Pressable>
  )
}

function rotateVecByQuat(v: MarkerVec3, q: MarkerQuat): MarkerVec3 {
  const [x, y, z] = v
  const [qx, qy, qz, qw] = q
  const tx = 2 * (qy * z - qz * y)
  const ty = 2 * (qz * x - qx * z)
  const tz = 2 * (qx * y - qy * x)
  return [x + qw * tx + (qy * tz - qz * ty), y + qw * ty + (qz * tx - qx * tz), z + qw * tz + (qx * ty - qy * tx)]
}

/**
 * Native spot card: instead of a static top overlay, the card is anchored
 * to the tracked marker's 3D position (projected through the pose
 * intrinsics, above the cube) and only shows while the cube is visible —
 * the native counterpart of the web renderer's in-scene label sprite.
 */
export function ArSpotCard({
  onPayNowVenue,
}: {
  onPayNowVenue?: (input: {
    mintAddress?: string | null
    recipientWallet: string
    tokenTicker: string
    venueTitle?: string
  }) => void
}) {
  const { height: windowHeight, width: windowWidth } = useWindowDimensions()
  const items = useDiscoverableItems()
  const nearest = findNearestSpot(items)
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null)
  const lastAnchorRef = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    let frameId = 0
    let cancelled = false
    const tick = () => {
      if (cancelled) return
      frameId = requestAnimationFrame(tick)
      const smoother = getPrimarySmoother()
      const pose = smoother.getPose()
      const intrinsics = smoother.getActiveIntrinsics()
      if (!pose || !intrinsics || (pose.opacity !== undefined && pose.opacity < 0.05)) {
        if (lastAnchorRef.current !== null) {
          lastAnchorRef.current = null
          setAnchor(null)
        }
        return
      }
      // Local label point above the cube, rotated into camera space.
      const rotated = rotateVecByQuat([0, 0.85, 0], pose.quaternion)
      const camX = pose.position[0] + rotated[0]
      const camY = pose.position[1] + rotated[1]
      const camZ = pose.position[2] + rotated[2]
      const depth = -camZ
      if (!Number.isFinite(depth) || depth <= 0.01) return
      const x = intrinsics.fx * (camX / depth) + intrinsics.cx
      const y = intrinsics.cy - intrinsics.fy * (camY / depth)
      if (!Number.isFinite(x) || !Number.isFinite(y)) return
      const last = lastAnchorRef.current
      if (last && Math.abs(last.x - x) < 3 && Math.abs(last.y - y) < 3) return
      lastAnchorRef.current = { x, y }
      setAnchor({ x, y })
    }
    frameId = requestAnimationFrame(tick)
    return () => {
      cancelled = true
      cancelAnimationFrame(frameId)
    }
  }, [])

  const CARD_WIDTH = 280
  const clampedX = anchor ? Math.min(Math.max(anchor.x - CARD_WIDTH / 2, 8), windowWidth - CARD_WIDTH - 8) : 0
  const clampedY = anchor ? Math.min(Math.max(anchor.y - 150, 70), windowHeight - 260) : 0

  return (
    <>
      {nearest && anchor ? (
        <View
          pointerEvents="box-none"
          style={{
            left: clampedX,
            position: 'absolute',
            top: clampedY,
            width: CARD_WIDTH,
          }}
        >
          <ArSpotCardInner item={nearest} onPayNowVenue={onPayNowVenue} />
        </View>
      ) : null}

      <ArDropPill />
    </>
  )
}
