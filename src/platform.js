import { isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { load } from '@tauri-apps/plugin-store'
import { enable, disable, isEnabled } from '@tauri-apps/plugin-autostart'
import { saveWindowState, StateFlags } from '@tauri-apps/plugin-window-state'

export const desktop = isTauri()
const key = 'offwork-panel'
let storePromise
function store() {
  return storePromise ??= load('panel.json', { defaults: {}, autoSave: false })
}
export async function readState() {
  return desktop ? (await store()).get(key) : JSON.parse(localStorage.getItem(key) ?? 'null')
}
export async function writeState(state) {
  if (desktop) {
    const file = await store()
    await file.set(key, state)
    await file.save()
  } else {
    localStorage.setItem(key, JSON.stringify(state))
  }
}
export const launchAtLogin = () => desktop ? isEnabled() : false
export const setLaunchAtLogin = value => value ? enable() : disable()
export const setOnTop = value => desktop ? getCurrentWindow().setAlwaysOnTop(value) : undefined
export async function hidePanel() {
  if (!desktop) return
  await saveWindowState(StateFlags.POSITION | StateFlags.SIZE)
  await getCurrentWindow().hide()
}
