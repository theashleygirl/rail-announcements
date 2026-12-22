import { useMemo, useState } from 'react'

import useIsPlayingAnnouncement from '@helpers/useIsPlayingAnnouncement'
import { buttonId, buttonsInVoice, inVoice, NOT_RECORDED } from '@helpers/voices'
import useVoice from '@hooks/useVoice'
import DownloadIcon from 'mdi-react/DownloadIcon'
import PlayIcon from 'mdi-react/PlayIcon'

import { addBreadcrumb } from '@sentry/react'

import { useAtom } from 'jotai'
import { serviceAudioState } from '@atoms/index'

import type { AnnouncementSystemClass, CustomAnnouncementButton } from '@announcement-data/AnnouncementSystem'
import AnnouncementSystem from '@announcement-data/AnnouncementSystem'
import { ANNOUNCEMENT_SERVICE_AVAILABLE } from '../../live/announcementService'

export interface ICustomButtonPaneProps {
  buttons?: CustomAnnouncementButton[]
  buttonSections?: Record<string, CustomAnnouncementButton[]>
  system: AnnouncementSystemClass
  tabId: string
}

function CustomButtonPane({ system, tabId, buttons, buttonSections }: ICustomButtonPaneProps) {
  const [playError, setPlayError] = useState<Error | null>(null)

  const AnnouncementSystemInstance: AnnouncementSystem = useMemo(() => new system(), [system])

  const [voice] = useVoice(AnnouncementSystemInstance)
  const [isDisabled, setIsDisabled] = useIsPlayingAnnouncement()
  const [serviceAudio] = useAtom(serviceAudioState)

  function createClickHandler(handler: () => Promise<void>, section: string, label: string, type: 'play' | 'download'): () => Promise<void> {
    return async () => {
      if (isDisabled) return
      setIsDisabled(true)

      addBreadcrumb({
        category: `announcement.${type}`,
        data: {
          systemId: AnnouncementSystemInstance.ID,
          type: 'button',
          label,
        },
      })

      // A button has no option state of its own, so the service knows one by the section it sits
      // under and its `buttonId`.
      AnnouncementSystem.serviceRequest = serviceAudio && ANNOUNCEMENT_SERVICE_AVAILABLE ? { tabId, state: { section, label } } : null

      try {
        await handler()
      } catch (err) {
      } finally {
        AnnouncementSystem.serviceRequest = null
      }

      setIsDisabled(false)
    }
  }

  // Copied rather than mutated in place: `buttonSections` belongs to the announcement system, and is
  // reused across every render of the tab.
  const sections: Record<string, CustomAnnouncementButton[]> = useMemo(() => {
    const sections = { ...buttonSections }

    if (buttons?.length) {
      sections.Announcements = [...(sections.Announcements ?? []), ...buttons]
    }

    return Object.fromEntries(Object.entries(sections).map(([name, all]) => [name, buttonsInVoice(all, voice)]))
  }, [buttons, buttonSections, voice])

  if (playError) {
    throw playError
  }

  return (
    <div
      css={{
        padding: 24,
        backgroundColor: '#eee',
      }}
    >
      <div
        inert={isDisabled || undefined}
        data-scrim-message={isDisabled ? 'Playing announcement...' : undefined}
        css={{
          position: 'relative',
          '&[inert]::after': {
            content: 'attr(data-scrim-message)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '2em',
            position: 'absolute',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.25)',
            zIndex: 1,
          },
        }}
      >
        {Object.entries(sections).map(([sectionName, sectionButtons]) => (
          <fieldset key={sectionName}>
            <h3>{sectionName}</h3>

            {sectionButtons.length === 0 && <p>No announcements available</p>}

            <div
              css={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              {sectionButtons.map(btn => {
                const play = 'play' in btn ? btn.play : () => AnnouncementSystemInstance.playAudioFiles(btn.files)
                const download = 'download' in btn ? btn.download : () => AnnouncementSystemInstance.playAudioFiles(btn.files, true)

                const isRecorded = inVoice(btn, voice)

                return (
                  <div key={buttonId(btn)} className="buttonGroup" title={isRecorded ? undefined : NOT_RECORDED}>
                    <button
                      disabled={!isRecorded}
                      onClick={() =>
                        createClickHandler(play, sectionName, buttonId(btn), 'play')().catch(e => {
                          setPlayError(e)
                        })
                      }
                    >
                      <span className="buttonLabel">
                        <PlayIcon />
                        {btn.label}
                      </span>
                    </button>
                    <button
                      disabled={!isRecorded}
                      onClick={() =>
                        createClickHandler(download, sectionName, buttonId(btn), 'download')().catch(e => {
                          setPlayError(e)
                        })
                      }
                      className="icon"
                      aria-label="Download announcement"
                    >
                      <DownloadIcon />
                    </button>
                  </div>
                )
              })}
            </div>
          </fieldset>
        ))}
      </div>
    </div>
  )
}

export default CustomButtonPane
