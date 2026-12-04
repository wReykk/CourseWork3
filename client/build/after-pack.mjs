// electron-builder afterPack hook: removes Chromium files the app never uses before the installer is built.
import { rm } from 'node:fs/promises'
import { join } from 'node:path'

// DirectX shader compiler for WebGPU (~25 MB). Resonance draws with HTML/CSS and SVG and never uses WebGPU;
// page compositing goes through ANGLE with d3dcompiler_47.dll, which stays.
const UNUSED = ['dxcompiler.dll', 'dxil.dll']

export default async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return
  for (const name of UNUSED) {
    await rm(join(context.appOutDir, name), { force: true })
  }
}
