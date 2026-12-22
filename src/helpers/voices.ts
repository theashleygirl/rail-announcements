import type { AnnouncementState, CustomAnnouncementButton, OptionsExplanation } from '@announcement-data/AnnouncementSystem'

/** Says why something is greyed out. */
export const NOT_RECORDED = 'Not recorded in this voice'

/** Whether a voice recorded something. Anything without a `voice` of its own is in all of them. Without a chosen voice, everything is. */
export function inVoice({ voice: recordedBy }: { voice?: string }, voice: string | undefined): boolean {
  return !recordedBy || !voice || recordedBy === voice
}

/** Whether one of a select's choices can be said, in this voice and with the tab's other options as they are. */
export function isRecorded(
  choice: { voice?: string; unrecorded?: (state: any) => boolean },
  state: AnnouncementState | undefined,
  voice: string | undefined,
): boolean {
  return inVoice(choice, voice) && !(state && choice.unrecorded?.(state))
}

/** The names of the options set to something which wasn't recorded, so that a pane can say why its announcement won't play. */
export function unrecordedOptions(options: Record<string, OptionsExplanation>, state: AnnouncementState, voice: string | undefined): string[] {
  return Object.entries(options).flatMap(([key, option]) => {
    if (option.type !== 'select' || option.onlyShowWhen?.(state) === false) return []

    const chosen = option.options.find(({ value }) => value === state[key])
    return chosen && !isRecorded(chosen, state, voice) ? [option.name] : []
  })
}

/**
 * One button for each label, so that a page looks the same in every voice. Each is the chosen voice's own, or else another voice's for the pane
 * to grey out.
 */
export function buttonsInVoice(buttons: CustomAnnouncementButton[], voice: string | undefined): CustomAnnouncementButton[] {
  if (!voice) return buttons

  const byLabel = new Map<string, CustomAnnouncementButton>()
  for (const button of buttons) {
    if (!byLabel.has(button.label) || inVoice(button, voice)) byLabel.set(button.label, button)
  }

  return [...byLabel.values()]
}

/** What the announcement service knows a button by. Two voices can share a label, so it includes the voice. */
export function buttonId({ label, voice }: CustomAnnouncementButton): string {
  return voice ? `${label} (${voice})` : label
}
