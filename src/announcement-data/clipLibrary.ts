import CustomAnnouncementPane from '@components/PanelPanes/CustomAnnouncementPane'
import type AnnouncementSystem from './AnnouncementSystem'
import type { AudioItem, CustomAnnouncementButton, CustomAnnouncementTab } from './AnnouncementSystem'

/** Every recording a system holds: clip ID to the words it says. */
export type ClipTable = Record<string, string>

/** The pause before each sentence after the first, in milliseconds. */
export const SENTENCE_GAP = 500

export interface IClipLibraryOptions {
  clip: string
}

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
 * One button for each label, which plays the clip beside it. For recordings too long to be their own label. `voice` is the only one of the
 * system's voices to show them in.
 */
export function labelledButtons(clipsByLabel: Record<string, string>, voice?: string): CustomAnnouncementButton[] {
  return Object.entries(clipsByLabel).map(([label, id]) => ({ label, voice, files: [id] }))
}

/**
 * A searchable list of every recording a system holds, for the ones no other tab offers. `voiceOf` names the one of the system's voices which
 * says a clip, if any, so that the list only holds the chosen voice.
 */
export function clipLibraryTab(
  system: AnnouncementSystem,
  clips: ClipTable,
  voiceOf: (id: string) => string | undefined = () => undefined,
): CustomAnnouncementTab<IClipLibraryOptions> {
  const options = Object.entries(clips).map(([id, words]) => ({ title: `${words} (${id})`, value: id, voice: voiceOf(id) }))

  return {
    name: 'All recordings',
    component: CustomAnnouncementPane,
    defaultState: { clip: options[0].value },
    props: {
      playHandler: ({ clip }, download = false) => system.playAudioFiles([clip], download),
      options: {
        clip: { name: 'Recording (type to search)', type: 'select', default: options[0].value, options },
      },
    },
  }
}
