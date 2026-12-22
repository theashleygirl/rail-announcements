import { useCallback } from 'react'
import { useAtom } from 'jotai'
import { selectedVoicesState } from '@atoms/index'

import type AnnouncementSystem from '@announcement-data/AnnouncementSystem'

/** The voice chosen at the top of a system's page, or `undefined` for a system without `voices`. */
export default function useVoice(system: AnnouncementSystem): [voice: string | undefined, setVoice: (voice: string) => void] {
  const { ID, voices } = system
  const [selectedVoices, setSelectedVoices] = useAtom(selectedVoicesState)

  const setVoice = useCallback((voice: string) => setSelectedVoices(prev => ({ ...prev, [ID]: voice })), [ID, setSelectedVoices])
  const selected = voices?.find(({ value }) => value === selectedVoices?.[ID]) ?? voices?.[0]

  return [selected?.value, setVoice]
}
