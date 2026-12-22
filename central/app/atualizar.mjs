// Atualização da central: procura uma versão nova de hora em hora (ou quando a pessoa pede em Configurações), baixa sozinha e instala quando a pessoa clica.
// Nunca ao fechar nem escondida: o Windows tira a versão antiga antes de pôr a nova, e o app parecia ter sumido.
// O endereço (repositório tipobox-central) vem do electron-builder.yml.
import { app, ipcMain } from "electron"
import { createRequire } from "node:module"
import path from "node:path"

/** estado.fase: "nada", "baixando", "pronta" (clicar instala) ou "erro". A tela mostra em components/atualizacao.tsx. */
export function vigiarAtualizacao({ janela, antesDeInstalar }) {
  let estado = { fase: "nada", versao: null, pct: 0, instalada: app.getVersion() }
  const mudar = (e) => {
    estado = { ...estado, ...e }
    const j = janela()
    if (j && !j.isDestroyed()) j.webContents.send("atualizacao", estado)
  }

  const atualizador = createRequire(import.meta.url)(path.join(process.resourcesPath, "vendor", "electron-updater.cjs")).autoUpdater
  atualizador.autoDownload = true
  atualizador.autoInstallOnAppQuit = false
  atualizador.on("update-available", (i) => { if (estado.versao !== i.version || estado.fase === "erro") mudar({ fase: "baixando", versao: i.version, pct: 0 }) })
  atualizador.on("download-progress", (p) => mudar({ fase: "baixando", pct: Math.round(p.percent) }))
  atualizador.on("update-downloaded", (i) => mudar({ fase: "pronta", versao: i.version, pct: 100 }))
  atualizador.on("error", (e) => { console.error("[atualização]", e?.message); if (estado.fase === "baixando" || estado.fase === "pronta") mudar({ fase: "erro" }) })
  // Sem internet: o erro já saiu no evento acima, tenta na próxima hora. Devolve se conseguiu conferir
  const procurar = async () => {
    if (estado.fase === "baixando" || estado.fase === "pronta") return true
    return atualizador.checkForUpdates().then(() => true, () => false)
  }

  ipcMain.handle("atualizacao-ver", () => estado)
  ipcMain.handle("atualizacao-procurar", async () => ({ conferiu: await procurar(), estado }))
  ipcMain.handle("atualizacao-instalar", async () => {
    if (estado.fase !== "pronta") return
    await antesDeInstalar()
    atualizador.quitAndInstall(false, true) // com a janela do instalador, e abre no fim
  })
  void procurar()
  setInterval(procurar, 3600_000)
}
