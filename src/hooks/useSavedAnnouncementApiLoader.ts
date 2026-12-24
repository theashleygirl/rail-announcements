import { selectedTabIdsState, selectedVoicesState, tabStateFamily } from '@atoms/index'
import { SystemTabState } from '@data/SystemTabState'
import { systemPaths } from '@data/systemList'
import { SnackbarKey, useSnackbar } from 'notistack'
import { useEffect } from 'react'
import { useSetAtom, useStore } from 'jotai'
import { useRouter } from 'next/router'

export default function useSavedAnnouncementApiLoader() {
  const { enqueueSnackbar, closeSnackbar } = useSnackbar()
  const router = useRouter()

  const setSelectedTabIds = useSetAtom(selectedTabIdsState)
  const store = useStore()

  useEffect(() => {
    const url = new URL(window.location.href)
    const params = url.searchParams

    let key: SnackbarKey | null = null

    if (params.has('announcementId')) {
      console.log('Restoring state from URL by ID')
      key = enqueueSnackbar("One moment… We're loading your saved announcement.", { variant: 'info' })

      const id = params.get('announcementId')!

      ;(async function restoreStateFromApi() {
        const state = await SystemTabState.fromApi(id)
        const path = state && systemPaths[state.systemId]

        if (state && path) {
          console.log('System ID', state.systemId)

          if (url.pathname.endsWith('/')) url.pathname = url.pathname.slice(0, -1)

          // Navigate to correct system page, then let it load it
          if (path !== url.pathname) {
            console.log('Navigating to', `${path}${url.search}`)

            router.push(`${path}${url.search}`)
            return
          }

          console.log('Setting selected tab', state.tabId)
          console.log('Setting state', { [`${state.systemId}::${state.tabId}`]: state.state })

          store.set(tabStateFamily(`${state.systemId}::${state.tabId}`), state.state)
          setSelectedTabIds(prev => ({ ...prev, [state.systemId]: state.tabId }))

          const { voice } = state.state as { voice?: unknown }
          if (typeof voice === 'string') store.set(selectedVoicesState, prev => ({ ...prev, [state.systemId]: voice }))

          enqueueSnackbar("We've loaded your shared announcement options", { variant: 'success' })

          // Remove ID from URL
          params.delete('announcementId')

          window.history.replaceState({}, '', `${window.location.pathname}${params.size > 0 ? '?' : ''}${params.toString()}`)
        } else {
          // Wipe state param
          const url = new URL(window.location.href)
          url.searchParams.delete('state')
          window.history.replaceState({}, '', url.toString())

          // Show error on next tick
          setTimeout(() =>
            alert(
              "We failed to load the shared announcement\n\nYou might have an incomplete or invalid URL, or the announcement system isn't available anymore or has changed significantly.",
            ),
          )
        }
      })().catch(err => {
        console.error(err)

        if (err instanceof Error) {
          alert(
            `We failed to load the shared announcement\n\nThe saved announcement may no longer be available, your internet connection may be down/patchy, or there was an error with the backend system.\n\nMessage: ${err.message}`,
          )
        }
      })
    }

    return () => {
      if (key) {
        closeSnackbar(key)
      }
    }
  }, [])
}
