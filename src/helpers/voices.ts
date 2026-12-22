import type { AnnouncementState, CustomAnnouncementButton, OptionsExplanation } from '@announcement-data/AnnouncementSystem'

/**
 * Whether something is available in a voice. Anything without a `voice` of its own is available in all of them, and a system without voices
 * offers everything.
 */
export function inVoice({ voice: recordedBy }: { voice?: string }, voice: string | undefined): boolean {
  return !recordedBy || !voice || recordedBy === voice
}

/**
 * A tab's state in the voice chosen at the top of the page. A choice which that voice didn't record becomes the option's default, or else the
 * first choice it did record. The stored state keeps the listener's own choice, so it comes back along with the voice.
 */
export function stateInVoice(options: Record<string, OptionsExplanation>, state: AnnouncementState, voice: string): AnnouncementState {
  const next: AnnouncementState = { ...state, voice }

  for (const [key, option] of Object.entries(options)) {
    if (key === 'voice' || option.type !== 'select') continue

    const available = option.options.filter(choice => inVoice(choice, voice))
    if (available.length === 0 || available.some(({ value }) => value === next[key])) continue

    next[key] = (available.find(({ value }) => value === option.default) ?? available[0]).value
  }

  return next
}

/** What the announcement service knows a button by. Two voices can share a label, so it includes the voice. */
export function buttonId({ label, voice }: CustomAnnouncementButton): string {
  return voice ? `${label} (${voice})` : label
}
