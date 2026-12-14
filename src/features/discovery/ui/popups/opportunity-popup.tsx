import { Text, View } from 'react-native'

import type { DiscoverableItem } from '@/features/discovery/data/discoverable-items'
import { applyOpportunity } from '@/features/discovery/data/discoverable-store'
import { MetaRow, POPUP_MUTED, PopupCTA } from '@/features/discovery/ui/popups/popup-shared'

const OPPORTUNITY_PINK = '#F472B6'

const KIND_LABELS: Record<string, string> = {
  bounty: 'BOUNTY',
  grant: 'GRANT',
  hackathon: 'HACKATHON',
  job: 'JOB',
  meetup: 'MEETUP',
}

const APPLIED_LABELS: Record<string, string> = {
  hackathon: 'Registered',
  job: 'Applied',
  meetup: 'RSVP confirmed',
}

/** Opportunity popup: reward-forward job/bounty/event card. */
export function OpportunityPopup({ item }: { item: Extract<DiscoverableItem, { category: 'opportunity' }> }) {
  const meta = item.metadata
  const applied = meta.applied === true
  const appliedLabel = APPLIED_LABELS[meta.kind] ?? 'Confirmed'

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 6 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
          <Text style={{ color: OPPORTUNITY_PINK, fontSize: 26, fontWeight: '800' }}>{meta.rewardText}</Text>
          <View style={{ backgroundColor: `${OPPORTUNITY_PINK}26`, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
            <Text style={{ color: OPPORTUNITY_PINK, fontSize: 10, fontWeight: '800', letterSpacing: 0.8 }}>
              {KIND_LABELS[meta.kind] ?? meta.kind.toUpperCase()}
            </Text>
          </View>
        </View>
        <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 15, lineHeight: 22 }}>{meta.description}</Text>
      </View>

      <View style={{ borderTopColor: 'rgba(255,255,255,0.1)', borderTopWidth: 1, gap: 6, paddingTop: 12 }}>
        <MetaRow icon="business" label="Organizer" value={meta.organizer} />
        <MetaRow icon="schedule" label="Deadline" value={meta.deadlineText} />
        <MetaRow icon={meta.remote ? 'wifi' : 'location-on'} label="Location" value={meta.locationText} />
        {meta.eligibility ? <MetaRow icon="how-to-reg" label="Eligibility" value={meta.eligibility} /> : null}
      </View>

      {meta.requirements && meta.requirements.length > 0 ? (
        <View style={{ gap: 6 }}>
          <Text style={{ color: POPUP_MUTED, fontSize: 12, fontWeight: '800', letterSpacing: 1 }}>
            REQUIREMENTS
          </Text>
          {meta.requirements.map((requirement) => (
            <View key={requirement} style={{ flexDirection: 'row', gap: 8, paddingLeft: 2 }}>
              <View
                style={{
                  backgroundColor: OPPORTUNITY_PINK,
                  borderRadius: 999,
                  height: 5,
                  marginTop: 7,
                  width: 5,
                }}
              />
              <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14 }}>{requirement}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <PopupCTA
        disabled={applied}
        label={applied ? appliedLabel : meta.actionLabel}
        onPress={() => applyOpportunity(item.id)}
      />
    </View>
  )
}
