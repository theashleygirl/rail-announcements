import type AnnouncementSystem from '@announcement-data/AnnouncementSystem'
import useIsPlayingAnnouncement from '@helpers/useIsPlayingAnnouncement'
import useVoice from '@hooks/useVoice'

interface IProps {
  system: AnnouncementSystem
}

/** Chooses the voice for every tab of a system. Shows nothing for a system without `voices`. */
export default function VoiceToggle({ system }: IProps) {
  const [voice, setVoice] = useVoice(system)
  const [isPlayingAnnouncement] = useIsPlayingAnnouncement()

  if (!system.voices) return null

  return (
    <div role="group" aria-label="Voice" css={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <strong aria-hidden="true">Voice</strong>

      <div className="buttonGroup">
        {system.voices.map(({ title, value }) => (
          <button
            key={value}
            type="button"
            className={value === voice ? undefined : 'outlined'}
            aria-pressed={value === voice}
            disabled={isPlayingAnnouncement}
            onClick={() => setVoice(value)}
          >
            {title}
          </button>
        ))}
      </div>
    </div>
  )
}
