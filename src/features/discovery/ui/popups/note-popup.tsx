import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import { Pressable, ScrollView, Text, TextInput, View, type LayoutChangeEvent } from 'react-native'

import { truncateWallet, type DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { addNoteReply, voteOnNote } from '@/features/discovery/data/discoverable-store'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

const NOTE_PURPLE = '#9333EA'
const MAX_COMMENT_LENGTH = 280

/** Twitch-style per-user chat colors, chosen deterministically from the wallet string. */
const USERNAME_COLORS = ['#FF7BAC', '#7EE2A8', '#6EC3FF', '#FFD166', '#C084FC', '#2DD4BF', '#FB923C', '#F472B6']

function colorForAuthor(author: string): string {
  let hash = 0
  for (let index = 0; index < author.length; index++) {
    hash = (hash * 31 + author.charCodeAt(index)) >>> 0
  }
  return USERNAME_COLORS[hash % USERNAME_COLORS.length]
}

/**
 * Notes popup: a lightweight conversation, not an info card.
 * Author + message up top, functional up/down voting, the dummy reply
 * thread, and a working local comment composer at the bottom.
 */
export function NotePopup({
  item,
  onRequestExpand,
}: {
  item: Extract<DiscoverableItem, { category: 'note' }>
  /** Expands the sheet to full height when the composer gains focus. */
  onRequestExpand?: () => void
}) {
  const meta = item.metadata
  const [draft, setDraft] = useState('')
  const [threadScrollY, setThreadScrollY] = useState(0)
  const [threadViewportHeight, setThreadViewportHeight] = useState(0)
  const [replyLayouts, setReplyLayouts] = useState<Record<string, { height: number; y: number }>>({})

  const recordReplyLayout = (id: string) => (event: LayoutChangeEvent) => {
    const { height, y } = event.nativeEvent.layout
    setReplyLayouts((previous) =>
      previous[id]?.y === y && previous[id]?.height === height ? previous : { ...previous, [id]: { height, y } },
    )
  }

  // Thread fade: replies near the top stay opaque; ones toward the bottom
  // of the thread viewport fade down to 0.3 (same treatment as Engagements).
  const replyOpacity = (id: string) => {
    const layout = replyLayouts[id]
    if (!layout || threadViewportHeight <= 0) return 1
    const bottomOnScreen = layout.y + layout.height - threadScrollY
    const fadeStart = threadViewportHeight * 0.5
    if (bottomOnScreen <= fadeStart) return 1
    const t = Math.min((bottomOnScreen - fadeStart) / (threadViewportHeight - fadeStart || 1), 1)
    return 1 - 0.7 * t
  }
  const canSend = draft.trim().length > 0

  const handleSend = () => {
    if (!canSend) return
    addNoteReply(item.id, draft)
    setDraft('')
  }

  const voteButton = (direction: 'up' | 'down', count: number) => {
    const active = meta.userVote === direction
    return (
      <PressableScale onPress={() => voteOnNote(item.id, direction)}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}>
          <MaterialIcons
            color={active ? NOTE_PURPLE : 'rgba(255,255,255,0.7)'}
            name={direction === 'up' ? 'thumb-up' : 'thumb-down'}
            size={16}
          />
          <Text
            style={{
              color: active ? NOTE_PURPLE : 'rgba(255,255,255,0.7)',
              fontSize: 13,
              fontWeight: active ? '700' : '500',
            }}
          >
            {count}
          </Text>
        </View>
      </PressableScale>
    )
  }

  return (
    <View style={{ flex: 1, gap: 14 }}>
      {/* Author header */}
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text style={{ color: NOTE_PURPLE, fontSize: 15, fontWeight: '700' }}>{truncateWallet(meta.authorWallet)}</Text>
        <Text style={{ color: '#A855F7', fontSize: 12 }}>{`· ${meta.postedAgoText}`}</Text>
        <Text style={{ color: '#A855F7', fontSize: 12, marginLeft: 'auto' }}>{meta.expiresText}</Text>
      </View>

      {/* Message body */}
      <Text style={{ color: '#C084FC', fontSize: 16, lineHeight: 23 }}>{item.title}</Text>

      {/* Location + votes + replies */}
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 18 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 5 }}>
          <MaterialIcons color="rgba(255,255,255,0.7)" name="location-on" size={14} />
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12 }}>{meta.location}</Text>
        </View>
        {voteButton('up', meta.upvotes)}
        {voteButton('down', meta.downvotes)}
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 5, marginLeft: 'auto' }}>
          <MaterialIcons color="rgba(255,255,255,0.7)" name="forum" size={15} />
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12 }}>{item.amountText}</Text>
        </View>
      </View>

      {/* Conversation thread (unique dummy replies per note) */}
      <ScrollView
        contentContainerStyle={{ gap: 14, paddingTop: 14 }}
        onLayout={(event) => setThreadViewportHeight(event.nativeEvent.layout.height)}
        onScroll={(event) => setThreadScrollY(event.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        style={{ borderTopColor: 'rgba(255,255,255,0.1)', borderTopWidth: 1, flex: 1 }}
      >
        {meta.replies.map((reply) => (
          <View
            key={reply.id}
            onLayout={recordReplyLayout(reply.id)}
            style={{ gap: 3, opacity: replyOpacity(reply.id) }}
          >
            <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 6 }}>
              <Text style={{ color: colorForAuthor(reply.authorWallet), fontSize: 13, fontWeight: '700' }}>
                {truncateWallet(reply.authorWallet)}
              </Text>
              <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11 }}>{reply.timestampText}</Text>
              {reply.votes !== undefined ? (
                <View style={{ alignItems: 'center', flexDirection: 'row', gap: 4, marginLeft: 'auto' }}>
                  <MaterialIcons color="rgba(255,255,255,0.5)" name="thumb-up" size={12} />
                  <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 11 }}>{reply.votes}</Text>
                </View>
              ) : null}
            </View>
            <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14, lineHeight: 20 }}>{reply.message}</Text>
          </View>
        ))}
        {/* Blank end item so the last reply can scroll clear of the composer. */}
        <View style={{ height: 72 }} />
      </ScrollView>

      {/* Comment composer (local only) */}
      <View style={{ gap: 6, paddingTop: 4 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
          <TextInput
            onChangeText={(text) => setDraft(text.slice(0, MAX_COMMENT_LENGTH))}
            onFocus={() => onRequestExpand?.()}
            placeholder="Write a comment..."
            placeholderTextColor="#8A93A3"
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 999,
              color: '#000000',
              flex: 1,
              fontSize: 14,
              paddingHorizontal: 16,
              paddingVertical: 12,
            }}
            value={draft}
          />
          <Pressable
            accessibilityLabel="Send comment"
            disabled={!canSend}
            onPress={handleSend}
            style={{
              alignItems: 'center',
              backgroundColor: '#FFFFFF',
              borderRadius: 999,
              height: 42,
              justifyContent: 'center',
              width: 42,
            }}
          >
            <MaterialIcons color="#000000" name="send" size={18} />
          </Pressable>
        </View>
      </View>
    </View>
  )
}
