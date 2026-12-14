import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'

import type { DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { addNoteReply, voteOnNote } from '@/features/discovery/data/discoverable-store'
import { PressableScale } from '@/features/shell/ui/pressable-scale'

const NOTE_PURPLE = '#9333EA'
const MAX_COMMENT_LENGTH = 280

/**
 * Notes popup: a lightweight conversation, not an info card.
 * Author + message up top, functional up/down voting, the dummy reply
 * thread, and a working local comment composer at the bottom.
 */
export function NotePopup({ item }: { item: Extract<DiscoverableItem, { category: 'note' }> }) {
  const meta = item.metadata
  const [draft, setDraft] = useState('')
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
              color: active ? NOTE_PURPLE : 'rgba(255,255,255,0.75)',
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
    <View style={{ gap: 14 }}>
      {/* Author header */}
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text style={{ color: NOTE_PURPLE, fontSize: 15, fontWeight: '700' }}>{meta.author}</Text>
        <Text style={{ color: '#A855F7', fontSize: 12 }}>{`· ${meta.postedAgoText}`}</Text>
        <Text style={{ color: '#A855F7', fontSize: 12, marginLeft: 'auto' }}>{meta.expiresText}</Text>
      </View>

      {/* Message body */}
      <Text style={{ color: '#C084FC', fontSize: 16, lineHeight: 23 }}>{item.title}</Text>

      {/* Location + votes + replies */}
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 18 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 5 }}>
          <MaterialIcons color="rgba(255,255,255,0.7)" name="location-on" size={14} />
          <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12 }}>{meta.location}</Text>
        </View>
        {voteButton('up', meta.upvotes)}
        {voteButton('down', meta.downvotes)}
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 5, marginLeft: 'auto' }}>
          <MaterialIcons color="rgba(255,255,255,0.7)" name="forum" size={15} />
          <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12 }}>{item.amountText}</Text>
        </View>
      </View>

      {/* Conversation thread (unique dummy replies per note) */}
      <View style={{ borderTopColor: 'rgba(255,255,255,0.1)', borderTopWidth: 1, gap: 14, paddingTop: 14 }}>
        {meta.replies.map((reply) => (
          <View key={reply.id} style={{ gap: 3 }}>
            <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 6 }}>
              <Text style={{ color: NOTE_PURPLE, fontSize: 13, fontWeight: '700' }}>{reply.author}</Text>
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
      </View>

      {/* Comment composer (local only) */}
      <View style={{ gap: 6, paddingTop: 4 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
          <TextInput
            onChangeText={(text) => setDraft(text.slice(0, MAX_COMMENT_LENGTH))}
            placeholder="Write a comment..."
            placeholderTextColor="rgba(255,255,255,0.35)"
            style={{
              backgroundColor: 'rgba(255,255,255,0.06)',
              borderRadius: 999,
              color: '#FFFFFF',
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
              backgroundColor: NOTE_PURPLE,
              borderRadius: 999,
              height: 42,
              justifyContent: 'center',
              opacity: canSend ? 1 : 0.4,
              width: 42,
            }}
          >
            <MaterialIcons color="#FFFFFF" name="send" size={18} />
          </Pressable>
        </View>
        <Text style={{ color: 'rgba(255,255,255,0.35)', fontSize: 11, textAlign: 'right' }}>
          {`${draft.length}/${MAX_COMMENT_LENGTH}`}
        </Text>
      </View>
    </View>
  )
}
