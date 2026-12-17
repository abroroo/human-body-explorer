import { useRegisterSW } from 'virtual:pwa-register/react'
import { useApp } from '../core/store'
import { APP_UI, t } from './i18n'

/**
 * Registers the service worker (vite-plugin-pwa, registerType 'prompt') and, when a new version
 * has been downloaded, offers to switch to it. Never reloads by itself: the user may be in the
 * middle of a journey. Only the app's own files are cached; nothing third-party.
 */
export default function UpdatePrompt() {
  const lang = useApp((s) => s.lang)
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()
  if (!needRefresh) return null
  return (
    <div className="app-update app-panel app-enter" role="status">
      <span className="app-caption">{t(APP_UI.updateReady, lang)}</span>
      <button className="app-btn app-btn--primary" onClick={() => void updateServiceWorker(true)}>
        {t(APP_UI.update, lang)}
      </button>
    </div>
  )
}
