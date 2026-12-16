import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { ArFeatureCamera } from '@/features/ar/ar-feature-camera'
import { claimGeodrop } from '@/features/discovery/data/discoverable-store'
import { DropsFeatureCreate } from '@/features/drops/drops-feature-create'
import { HomePageWallet } from '@/features/home/pages/home-page-wallet'
import { HomeUiPager } from '@/features/home/ui/home-ui-pager'
import { HomeUiTabBar, type HomeTab } from '@/features/home/ui/home-ui-tab-bar'
import { useWelcomeNotification } from '@/features/notifications/data-access/use-welcome-notification'
import { SavedFeatureEntry } from '@/features/saved/saved-feature-entry'
import { openSendSheetWithPrefill, type SendPrefillInput } from '@/features/wallet/data-access/send-prefill-store'

// Navigation order: MapView → Bookmarks → Scanner → Wallet (indices 0–3).
const TABS: HomeTab[] = [
  { activeIcon: 'near-me', icon: 'near-me', key: 'create', label: 'Map' },
  { activeIcon: 'star-border', icon: 'star-border', key: 'saved', label: 'Bookmarks' },
  { activeIcon: 'view-in-ar', icon: 'view-in-ar', key: 'camera', label: 'Scanner' },
  { activeIcon: 'credit-card', icon: 'credit-card', key: 'wallet', label: 'Wallet' },
]

export function HomeFeatureShell() {
  const insets = useSafeAreaInsets()
  const [activeIndex, setActiveIndex] = useState(0)
  const [navIndex, setNavIndex] = useState(0)
  const [mapSheetOpen, setMapSheetOpen] = useState(false)
  const [cameraTracking, setCameraTracking] = useState(false)
  const [pendingGeodropId, setPendingGeodropId] = useState<string | null>(null)
  const [addressScanMode, setAddressScanMode] = useState(false)
  const [scannedAddress, setScannedAddress] = useState<string | null>(null)

  useWelcomeNotification()

  // SpendSpot "Pay Now" (Map sheet or AR card): store the venue prefill and
  // jump straight to My Wallet, which opens Send prefilled.
  const handlePayNowVenue = (input: SendPrefillInput) => {
    openSendSheetWithPrefill(input)
    setActiveIndex(3)
  }

  // Seek Points claim: jump straight to the Scanner (camera) tab.
  const handleClaimSeekPoint = () => {
    setActiveIndex(2)
  }

  useEffect(() => {
    const timeout = setTimeout(() => setNavIndex(activeIndex), 140)
    return () => clearTimeout(timeout)
  }, [activeIndex])

  const pages = [
    <DropsFeatureCreate
      key="create"
      onClaimSeekPoint={handleClaimSeekPoint}
      onPayNowVenue={handlePayNowVenue}
      onScanGeodrop={(id) => {
        setPendingGeodropId(id)
        setActiveIndex(2)
      }}
      onSheetOpenChange={setMapSheetOpen}
    />,
    <SavedFeatureEntry
      key="saved"
      onClaimSeekPoint={handleClaimSeekPoint}
      onPayNowVenue={handlePayNowVenue}
      onScanGeodrop={(id) => {
        setPendingGeodropId(id)
        setActiveIndex(2)
      }}
      onSheetOpenChange={setMapSheetOpen}
    />,
    <ArFeatureCamera
      key="camera"
      active={activeIndex === 2}
      addressScanMode={addressScanMode}
      onAddressScanned={(addressValue) => {
        setScannedAddress(addressValue)
        setAddressScanMode(false)
        setActiveIndex(3)
      }}
      onPayNowVenue={handlePayNowVenue}
      onSheetOpenChange={setMapSheetOpen}
      onTrackingChange={setCameraTracking}
      onScanComplete={(id) => {
        claimGeodrop(id)
        setPendingGeodropId(null)
      }}
      targetGeodropId={pendingGeodropId}
    />,
    <HomePageWallet
      key="wallet"
      onScanAddressRequest={() => {
        setAddressScanMode(true)
        setActiveIndex(2)
      }}
      scannedAddress={scannedAddress}
    />,
  ]

  return (
    <View className="flex-1 bg-black">
      {/* The Create tab hosts the interactive map — disable pager swiping there so map gestures win. */}
      <HomeUiPager
        index={activeIndex}
        onIndexChange={setActiveIndex}
        pages={pages}
        scrollEnabled={TABS[activeIndex]?.key !== 'create'}
      />
      <HomeUiTabBar
        activeIndex={navIndex}
        bottomInset={insets.bottom}
        hidden={
          (mapSheetOpen && (activeIndex === 0 || activeIndex === 1 || activeIndex === 2)) ||
          (cameraTracking && activeIndex === 2)
        }
        onSelect={setActiveIndex}
        tabs={TABS}
      />
    </View>
  )
}
