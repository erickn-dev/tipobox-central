// electron-builder (afterPack): tira do Electron o que a central não usa.
// dxcompiler: só WebGPU. swiftshader e vulkan: WebGL sem placa de vídeo.
const fs = require("node:fs")
const path = require("node:path")

exports.default = async ({ appOutDir }) => {
  for (const nome of ["dxcompiler.dll", "dxil.dll", "vk_swiftshader.dll", "vk_swiftshader_icd.json", "vulkan-1.dll", "libvk_swiftshader.so", "libvulkan.so.1"]) {
    fs.rmSync(path.join(appOutDir, nome), { force: true })
  }
}
