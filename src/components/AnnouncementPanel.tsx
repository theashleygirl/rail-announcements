import React, { useCallback, useEffect, useMemo, useState } from 'react'

import Tabs from './Tabs'
import AnnouncementTabErrorBoundary from './AnnouncementTabErrorBoundary'
import VoiceToggle from './VoiceToggle'

import { useAtom } from 'jotai'
import { selectedTabIdsState } from '@atoms'
import { inVoice } from '@helpers/voices'
import useVoice from '@hooks/useVoice'
import { deletePersonalPreset, getPersonalPresets, initPersonalPresetsDb, savePersonalPreset } from '@data/db'

import * as Sentry from '@sentry/nextjs'

import type AnnouncementSystem from '@announcement-data/AnnouncementSystem'
import type { AnnouncementSystemClass } from '@announcement-data/AnnouncementSystem'

interface IProps {
  system: AnnouncementSystemClass
}

function AnnouncementPanel({ system }: IProps) {
  const AnnouncementSystem = system

  const [isPresetsDbReady, setIsPresetsDbReady] = useState<boolean>(false)
  const [presetsDbError, setPresetsDbError] = useState<boolean>(false)

  if (typeof window !== 'undefined') {
    window.__system = AnnouncementSystem
  }

  const AnnouncementSystemInstance = useMemo<AnnouncementSystem>(() => new AnnouncementSystem(), [AnnouncementSystem])
  const [voice] = useVoice(AnnouncementSystemInstance)

  const customTabs = useMemo(
    () => Object.fromEntries(Object.entries(AnnouncementSystemInstance.customAnnouncementTabs).filter(([, tab]) => inVoice(tab, voice))),
    [AnnouncementSystemInstance, voice],
  )

  const TabPanelMap = useMemo(
    () =>
      !AnnouncementSystem || !AnnouncementSystemInstance
        ? null
        : Object.entries(customTabs).reduce(
            (acc, [id, { component: TabComponent, ...opts }]) => {
              acc[opts.name] = (
                <AnnouncementTabErrorBoundary
                  key={opts.name}
                  systemId={AnnouncementSystemInstance.ID}
                  systemName={AnnouncementSystemInstance.NAME}
                >
                  <TabComponent
                    {...opts.props}
                    name={opts.name}
                    tabId={id}
                    system={AnnouncementSystem}
                    systemId={AnnouncementSystemInstance.ID}
                    isPersonalPresetsReady={isPresetsDbReady}
                    personalPresetsError={presetsDbError}
                    savePersonalPreset={savePersonalPreset}
                    getPersonalPresets={getPersonalPresets}
                    deletePersonalPreset={deletePersonalPreset}
                    defaultState={JSON.stringify(opts.defaultState)}
                    importStateFromRttService={opts.importStateFromRttService ?? null}
                  />
                </AnnouncementTabErrorBoundary>
              )

              return acc
            },
            {} as Record<string, React.ReactElement>,
          ),
    [customTabs, AnnouncementSystem, AnnouncementSystemInstance, isPresetsDbReady, presetsDbError],
  )

  const TabPanels: React.ReactElement[] = useMemo(() => Object.values(TabPanelMap ?? {}), [TabPanelMap])

  const tabNames = useMemo(() => Object.values(customTabs).map(tab => tab.name), [customTabs])

  const [selectedTabIds, setSelectedTabIds] = useAtom(selectedTabIdsState)

  function getSelectedTab() {
    const tabId = selectedTabIds?.[AnnouncementSystemInstance?.ID ?? '']

    if (tabId) {
      const index = Object.keys(customTabs).findIndex(tab => tab === tabId)

      if (index !== -1) {
        return index
      }
    }

    return 0
  }

  const setSelectedTab = useCallback(
    (index: number) => {
      const tabId = Object.keys(customTabs)[index]

      setSelectedTabIds(prevState => ({
        ...(prevState || {}),
        [AnnouncementSystemInstance?.ID ?? '']: tabId,
      }))
    },
    [setSelectedTabIds, AnnouncementSystemInstance, customTabs],
  )

  async function initialisePresetsDb() {
    try {
      const status = await initPersonalPresetsDb()

      if (status) {
        setIsPresetsDbReady(true)
      }
    } catch (e) {
      console.log('Failed to initialise personal presets database', e)
      Sentry.captureException(e)
      setPresetsDbError(true)
    }
  }

  useEffect(() => {
    if (!isPresetsDbReady) {
      initialisePresetsDb()
    }
  }, [isPresetsDbReady])

  return (
    <div>
      <div
        css={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          marginTop: 32,
          marginBottom: 32,
        }}
      >
        <h2 css={{ margin: 0 }}>{AnnouncementSystemInstance.NAME}</h2>
        <VoiceToggle system={AnnouncementSystemInstance} />
      </div>

      <div
        css={{
          marginTop: 24,
        }}
      >
        <div
          css={{
            marginBottom: 16,
          }}
        >
          {AnnouncementSystemInstance?.headerComponent()}
        </div>

        <Tabs
          // Reach Tabs keeps stale positions when tabs come and go with the voice, so it starts afresh with each set of them.
          key={[AnnouncementSystemInstance.ID, ...tabNames].join('::')}
          selectedTabIndex={getSelectedTab()}
          onTabChange={setSelectedTab}
          tabNames={tabNames}
          tabItems={TabPanels ?? []}
          customKeyPrefix={AnnouncementSystemInstance?.ID}
        />
      </div>
    </div>
  )
}

export default AnnouncementPanel
