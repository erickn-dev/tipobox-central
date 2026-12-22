// O que roda os sites (núcleo, painel, executor, modelos) vem no app em dois arquivos, para instalar rápido:
// milhares de arquivos pequenos faziam o instalador do Windows levar minutos. Aqui eles são abertos em <dados>/motor,
// e só de novo quando mudam. Fora da pasta do programa, atualizar o app não mexe no que os sites usam.
import fs from "node:fs/promises"
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { spawn } from "node:child_process"
import { maior, versaoNucleo } from "./nucleo.mjs"

const WINDOWS = process.platform === "win32"
const TAR = WINDOWS ? path.join(process.env.SystemRoot || "C:/Windows", "System32", "tar.exe") : "tar"
const PASTAS = { nucleo: ["nucleo", "painel"], motor: ["central", "modelos"] }

/** O antivírus pode segurar uma pasta recém-criada por um instante. */
async function insistir(fazer) {
  for (let i = 0; ; i++) {
    try { return await fazer() } catch (e) {
      if (i >= 20 || !["EPERM", "EBUSY", "EACCES", "ENOTEMPTY"].includes(e.code)) throw e
      await new Promise((ok) => setTimeout(ok, 250))
    }
  }
}
const apagar = (p) => fs.rm(p, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })

function abrirTar(arquivo, destino, aoAbrir) {
  return new Promise((ok, falha) => {
    const p = spawn(TAR, ["-xvf", arquivo, "-C", destino], { windowsHide: true })
    let fim = ""
    const contar = (d) => { const t = String(d); fim = (fim + t).slice(-400); aoAbrir(t.split("\n").length - 1) }
    p.stdout.on("data", contar)
    p.stderr.on("data", contar) // no Windows a lista sai aqui
    p.once("error", falha)
    p.once("close", (c) => (c === 0 ? ok() : falha(new Error("Não consegui abrir os arquivos da central. " + fim.trim().split("\n").at(-1)))))
  })
}

/** aviso(pct) só é chamado se houver o que abrir. */
export async function prepararMotor({ recursos, raiz, aviso }) {
  const pecas = path.join(recursos, "pecas")
  const info = JSON.parse(await fs.readFile(path.join(pecas, "pecas.json"), "utf8"))
  const marca = path.join(raiz, ".versao")
  const abrir = []
  // O /tb-admin baixado do repositório (nucleo.mjs) pode ser mais novo que o do app: fica o mais novo
  if (!existsSync(path.join(raiz, "nucleo/bootstrap.php")) || !existsSync(path.join(raiz, "painel/dist/index.html")) || maior(info.nucleo.versao, versaoNucleo(raiz))) abrir.push("nucleo")
  if (!existsSync(marca) || readFileSync(marca, "utf8") !== info.motor.id) abrir.push("motor")
  if (!abrir.length) return
  aviso(0)
  const total = abrir.reduce((n, p) => n + info[p].arquivos, 0)
  let feitos = 0
  await fs.mkdir(raiz, { recursive: true })
  for (const peca of abrir) {
    const novo = path.join(raiz, ".novo-" + peca)
    await apagar(novo)
    await fs.mkdir(novo)
    await abrirTar(path.join(pecas, peca + ".tar"), novo, (n) => { feitos += n; aviso(Math.min(99, Math.round((100 * feitos) / total))) })
    for (const pasta of PASTAS[peca]) {
      const para = path.join(raiz, pasta)
      await apagar(para + ".antigo")
      if (existsSync(para)) await insistir(() => fs.rename(para, para + ".antigo"))
      await insistir(() => fs.rename(path.join(novo, pasta), para))
      await apagar(para + ".antigo").catch(() => {})
    }
    await apagar(novo).catch(() => {})
  }
  // No Linux o PHP vem no app
  const php = path.join(recursos, "php")
  if (!WINDOWS && existsSync(php)) { await apagar(path.join(raiz, "php")); await fs.cp(php, path.join(raiz, "php"), { recursive: true }) }
  if (abrir.includes("motor")) await fs.writeFile(marca, info.motor.id)
  aviso(100)
}

/** Sites criados por versões antigas apontam para dentro da pasta do programa: passa os atalhos para o motor de agora. */
export async function religarSites({ sites, raiz }) {
  for (const slug of await fs.readdir(sites).catch(() => [])) {
    for (const [nome, alvo] of [["tipobox", path.join(raiz, "nucleo")], ["tb-admin", path.join(raiz, "painel/dist")]]) {
      const atalho = path.join(sites, slug, nome)
      try {
        // Só mexe em atalho, nunca numa pasta de verdade
        if (!(await fs.lstat(atalho)).isSymbolicLink() || path.resolve(await fs.readlink(atalho)) === path.resolve(alvo)) continue
        await fs.unlink(atalho + ".novo").catch(() => {})
        await fs.symlink(alvo, atalho + ".novo", "junction")
        await fs.unlink(atalho)
        await insistir(() => fs.rename(atalho + ".novo", atalho))
      } catch (e) {
        if (e.code !== "ENOENT" && e.code !== "ENOTDIR") console.error("[atalhos]", slug, e.message)
      }
    }
  }
}
