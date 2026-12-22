import type { AudioItem, CustomAnnouncementButton } from './AnnouncementSystem'

/** Every recording a system holds: clip ID to the words it says. */
export type ClipTable = Record<string, string>

/** The pause before each sentence after the first, in milliseconds. */
export const SENTENCE_GAP = 500

/** The clip after a pause, for one which starts a new sentence. */
export function sentence(id: string): AudioItem {
  return { id, opts: { delayStart: SENTENCE_GAP } }
}

/** The chosen sentence after a pause, or nothing where the option's "None" is chosen. */
export function optionalSentence(id: string): AudioItem[] {
  return id ? [sentence(id)] : []
}

/** Select options for the clips under a prefix. Each value is the clip ID without the prefix. */
export function clipOptions(clips: ClipTable, prefix: string): { title: string; value: string }[] {
  return Object.entries(clips)
    .filter(([id]) => id.startsWith(prefix))
    .map(([id, title]) => ({ title, value: id.slice(prefix.length) }))
}

/**
 * One button for each label, which plays the clip or clips beside it. For recordings too long to be their own label. `voice` is the one of the
 * system's voices which says them, for a system with more than one.
 */
export function labelledButtons(clipsByLabel: Record<string, string | string[]>, voice?: string): CustomAnnouncementButton[] {
  return Object.entries(clipsByLabel).map(([label, ids]) => ({ label, voice, files: [ids].flat() }))
}
