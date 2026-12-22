import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { etapa } from "./tarefas.server"
import { GH, conta, repoGuardado, rodar } from "./github.server"
import { tipobox } from "./sites.server"

/** Marca os repositórios que a central criou para publicar: em outro ela nunca escreve. */
const ASSUNTO = "tipobox-pages"
// Não pode ser "gh-pages": com esse nome o GitHub não deixa desligar o Pages
const RAMO = "main"

type Repo = { visibility: string; topics: string[]; size: number; default_branch: string }
const api = (...a: string[]) => rodar(GH, ["api", ...a])
const naoAchou = (e: Error) => { if (/404|Not Found/.test(e.message)) return null; throw e }
const verRepo = (repo: string) => api("repos/" + repo).then((t) => JSON.parse(t) as Repo, naoAchou)

// Em qual repositório cada site foi publicado. Sem registro (publicado de outro computador), vale o nome do site
const REGISTRO = path.join(process.env.TIPOBOX_CENTRAL_DADOS || path.join(os.homedir(), ".tipobox-central"), "github-pages.json")
const lerRegistro = () => fs.readFile(REGISTRO, "utf8").then((t) => JSON.parse(t) as Record<string, string>, () => ({}) as Record<string, string>)

export interface NoGithub {
  /** Cópia do projeto (tema, textos e fotos), no repositório privado. */
  guardado: { url: string; repo: string; em: string } | null
  /** Site no ar pelo GitHub Pages. */
  pages: { url: string; repo: string } | null
}

/** O que cada site deste computador tem no GitHub. null: conta não conectada. Uma consulta só para todos. */
export async function situacaoGithub(slugs: string[]): Promise<Record<string, NoGithub> | null> {
  const dono = await conta().then((c) => c.login, () => null)
  if (!dono) return null
  type Linha = { name: string; pushedAt: string; visibility: string; repositoryTopics: Array<{ name: string }> | null }
  const lista = JSON.parse(await rodar(GH, ["repo", "list", dono, "--limit", "500", "--json", "name,pushedAt,visibility,repositoryTopics"])) as Linha[]
  const achar = (nome: string) => lista.find((r) => r.name.toLowerCase() === nome.toLowerCase())
  const publicado = (r: Linha) => !!r.repositoryTopics?.some((t) => t.name === ASSUNTO)
  const registro = await lerRegistro()
  return Object.fromEntries(await Promise.all(slugs.map(async (slug) => {
    const g = achar(await repoGuardado(slug))
    const p = achar(registro[slug] ?? slug)
    return [slug, {
      guardado: g && !publicado(g) ? { url: "https://github.com/" + dono + "/" + g.name, repo: g.name, em: g.pushedAt } : null,
      // Fora do ar, a central deixa o repositório privado
      pages: p && publicado(p) && p.visibility === "PUBLIC" ? { url: endereco(dono, p.name), repo: p.name } : null,
    }] as const
  })))
}
const endereco = (login: string, nome: string) => "https://" + login.toLowerCase() + ".github.io" + (nome.toLowerCase() === login.toLowerCase() + ".github.io" ? "" : "/" + nome)

/** Desliga o Pages e deixa o repositório privado. Não apaga nada: publicar de novo traz o site de volta. */
export async function tirarDoPages(nome: string): Promise<void> {
  const repo = (await conta()).login + "/" + nome
  const existe = await verRepo(repo)
  if (!existe) return
  if (!existe.topics.includes(ASSUNTO)) throw new Error(`O repositório ${repo} não foi publicado pela central.`)
  await trocarRamoAntigo(repo, existe)
  // Logo depois de trocar a branch o GitHub ainda recusa por alguns segundos
  for (let i = 0; ; i++) {
    try { await api("-X", "DELETE", "repos/" + repo + "/pages").catch(naoAchou); break } catch (e) {
      if (i >= 10 || !/422/.test((e as Error).message)) throw e
      await new Promise((ok) => setTimeout(ok, 3000))
    }
  }
  if (existe.visibility === "public") await mudarVisibilidade(repo, "private").catch((e: Error) => { throw new Error("O site saiu do ar, mas o repositório continua público: " + e.message) })
}
/** Publicados antes da 0.2.3 usavam a branch gh-pages. */
async function trocarRamoAntigo(repo: string, r: Repo) {
  if (r.default_branch !== "gh-pages") return
  await api("-X", "POST", "repos/" + repo + "/branches/gh-pages/rename", "-f", "new_name=" + RAMO)
  await origemNoRamo(repo).catch(() => {})
}
const origemNoRamo = (repo: string) => api("-X", "PUT", "repos/" + repo + "/pages", "-f", "build_type=legacy", "-f", "source[branch]=" + RAMO, "-f", "source[path]=/")
const mudarVisibilidade = (repo: string, v: "public" | "private") => api("-X", "PATCH", "repos/" + repo, "-f", "visibility=" + v)

export interface PagesEntregue { url: string; repo: string; paginas: number; avisos: string[]; noAr: boolean }

/** Gera o site estático e publica no GitHub Pages, num repositório PÚBLICO só com o resultado (o código do site não vai). */
export async function publicarPages(slug: string, nome: string): Promise<PagesEntregue> {
  const { login, git } = await conta()
  const repo = login + "/" + nome
  const existe = await verRepo(repo)
  const daCentral = existe?.topics.includes(ASSUNTO) ?? false
  if (existe && !daCentral && existe.size > 0) throw new Error(`O repositório ${repo} já existe e tem outra coisa dentro. Escolha outro nome.`)
  if (existe && !daCentral && existe.visibility !== "public") throw new Error(`O repositório ${repo} é privado. O GitHub Pages grátis precisa de um público: escolha outro nome.`)
  // Domínio próprio configurado no GitHub continua valendo
  const cname = existe ? await api("repos/" + repo + "/pages", "--jq", ".cname // empty").catch(() => "") : ""
  const url = cname ? "https://" + cname : endereco(login, nome)

  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "tipobox-pages-"))
  try {
    const dir = path.join(tmp, "site")
    const saida = await tipobox(["estatico", slug, "--url=" + url, "--pasta=" + dir])
    await fs.writeFile(path.join(dir, ".nojekyll"), "")
    if (cname) await fs.writeFile(path.join(dir, "CNAME"), cname + "\n")

    etapa("repositorio")
    if (!existe) await rodar(GH, ["repo", "create", repo, "--public", "--description", "Site publicado pela Central TipoBox"])
    else if (existe.visibility !== "public") await mudarVisibilidade(repo, "public") // tinha saído do ar
    if (existe && daCentral) await trocarRamoAntigo(repo, existe)
    if (!daCentral) await rodar(GH, ["repo", "edit", repo, "--add-topic", ASSUNTO])

    etapa("enviar")
    const g = (...a: string[]) => rodar("git", [...git, ...a], dir)
    const remoto = `https://github.com/${repo}.git`
    await g("init", "-q", "-b", RAMO)
    if (await g("ls-remote", "--heads", remoto, RAMO)) {
      await g("fetch", "-q", "--depth=1", remoto, RAMO)
      await g("reset", "-q", "--soft", "FETCH_HEAD")
    }
    await g("add", "-A")
    const mudou = (await g("status", "--porcelain")) !== ""
    if (mudou) {
      await g("commit", "-q", "-m", "Site publicado pela Central TipoBox")
      await rodar("git", [...git, "push", "--progress", remoto, "HEAD:refs/heads/" + RAMO], dir, "enviar")
    }
    const envio = await g("rev-parse", "HEAD")
    await fs.writeFile(REGISTRO, JSON.stringify({ ...(await lerRegistro()), [slug]: nome }, null, 2))

    etapa("publicar")
    await api("-X", "POST", "repos/" + repo + "/pages", "-f", "source[branch]=" + RAMO, "-f", "source[path]=/").catch(async (e: Error) => {
      // Já existia: garante que volta a sair da branch
      if (/409|already/i.test(e.message)) await origemNoRamo(repo)
      else throw new Error("O site foi enviado, mas o GitHub não ligou o Pages: " + e.message)
    })
    let noAr = !mudou && !!existe && existe.visibility === "public"
    // Voltando ao ar sem mudança: o GitHub só publica se pedir
    if (!mudou && !noAr) await api("-X", "POST", "repos/" + repo + "/pages/builds").catch(() => {})
    for (const fim = Date.now() + 180_000; !noAr && Date.now() < fim;) {
      await new Promise((ok) => setTimeout(ok, 4000))
      const [estado, commit] = (await api("repos/" + repo + "/pages/builds/latest", "--jq", '.status + " " + .commit').catch(() => "")).split(" ")
      if (commit !== envio) continue
      if (estado === "errored") throw new Error("O site foi enviado, mas o GitHub não conseguiu publicar. Tente de novo em alguns minutos.")
      noAr = estado === "built"
    }
    return {
      url, repo, noAr, paginas: Number(/^Páginas: (\d+)/m.exec(saida)?.[1] ?? 0),
      avisos: [...saida.matchAll(/^Aviso: (.+?)\s*$/gm)].map((m) => m[1]),
    }
  } finally {
    await fs.rm(tmp, { recursive: true, force: true, maxRetries: 3 }).catch(() => {})
  }
}
