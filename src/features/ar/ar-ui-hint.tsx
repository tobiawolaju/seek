import { StyleSheet, Text, View } from 'react-native'

export function ArUiHint({ text }: { text: string }) {
  return (
    <View className="absolute bottom-24 left-4 right-4 items-center" pointerEvents="none">
      <Text className="rounded-full bg-black/60 px-4 py-2 text-center text-sm text-white/80">{text}</Text>
    </View>
  )
}

export function ArUiScanFrame() {
  return (
    <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
      <View style={styles.frame}>
        <View style={[styles.corner, styles.topLeft]} />
        <View style={[styles.corner, styles.topRight]} />
        <View style={[styles.corner, styles.bottomLeft]} />
        <View style={[styles.corner, styles.bottomRight]} />
      </View>
    </View>
  )
}

const CORNER_SIZE = 42

const styles = StyleSheet.create({
  bottomLeft: {
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 20,
    bottom: 0,
    left: 0,
  },
  bottomRight: {
    borderBottomWidth: 3,
    borderBottomRightRadius: 20,
    borderRightWidth: 3,
    bottom: 0,
    right: 0,
  },
  corner: {
    borderColor: '#14F195',
    height: CORNER_SIZE,
    position: 'absolute',
    width: CORNER_SIZE,
  },
  frame: {
    height: 220,
    width: 220,
  },
  topLeft: {
    borderLeftWidth: 3,
    borderTopLeftRadius: 20,
    borderTopWidth: 3,
    left: 0,
    top: 0,
  },
  topRight: {
    borderRightWidth: 3,
    borderTopRightRadius: 20,
    borderTopWidth: 3,
    right: 0,
    top: 0,
  },
})
