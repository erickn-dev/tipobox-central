import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { etapa } from "./tarefas.server"
import { GH, REGISTRO, conta, lerRegistro, repoGuardado, rodar } from "./github.server"
import { tipobox } from "./sites.server"

/** Marca os repositórios que a central criou só para publicar. Nos outros ela só usa a branch RAMO_A_PARTE. */
const ASSUNTO = "tipobox-pages"
// Não pode ser "gh-pages": com esse nome o GitHub não deixa desligar o Pages
const RAMO = "main"
/** Num repositório que já tinha outra coisa, o site fica nesta branch, separado do código. */
const RAMO_A_PARTE = "site"
const MENSAGEM = "Site publicado pela Central TipoBox"

type Repo = { visibility: string; topics: string[]; size: number; default_branch: string; has_pages: boolean }
type Pages = { cname: string | null; build_type: string; source: { branch: string; path: string } | null }
const verPages = (repo: string) => api("repos/" + repo + "/pages").then((t) => JSON.parse(t) as Pages, naoAchou)
/** A central já publicou na branch à parte. Um ajuste à mão depois disso não atrapalha: fica no histórico. null: não existe. */
const ramoNosso = (repo: string) => api("repos/" + repo + "/commits?per_page=100&sha=" + RAMO_A_PARTE, "--jq", ".[].commit.message").then((m) => m.split("\n").includes(MENSAGEM), (e: Error) => { if (/HTTP 409/.test(e.message)) return null; return naoAchou(e) })
const api = (...a: string[]) => rodar(GH, ["api", ...a])
const naoAchou = (e: Error) => { if (/404|Not Found/.test(e.message)) return null; throw e }
const verRepo = (repo: string) => api("repos/" + repo).then((t) => JSON.parse(t) as Repo, naoAchou)

export interface NoGithub {
  /** Cópia do projeto (tema, textos e fotos), no repositório privado. */
  guardado: { url: string; repo: string; em: string } | null
  /** Site no ar pelo GitHub Pages. */
  pages: { url: string; repo: string; aParte: boolean; projeto: boolean } | null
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
    // Sem registro (publicado de outro computador), vale o nome do site
    const p = achar(registro[slug] ?? slug)
    // Publicado num repositório que já existia: só perguntando se o Pages ainda sai da branch da central
    const aParte = !!p && !publicado(p) && registro[slug] === p.name && (await verPages(dono + "/" + p.name).catch(() => null))?.source?.branch === RAMO_A_PARTE
    // Projeto e site no mesmo repositório: a data do último envio pode ser a do site, então olha a do projeto
    const em = aParte && g === p ? await api("repos/" + dono + "/" + p.name + "/branches/main", "--jq", ".commit.commit.committer.date").catch(() => p.pushedAt) : g?.pushedAt
    return [slug, {
      guardado: g && !publicado(g) ? { url: "https://github.com/" + dono + "/" + g.name, repo: g.name, em: em ?? g.pushedAt } : null,
      // Fora do ar, a central deixa o repositório privado
      pages: p && (aParte || (publicado(p) && p.visibility === "PUBLIC")) ? { url: endereco(dono, p.name), repo: p.name, aParte, projeto: g === p } : null,
    }] as const
  })))
}
const endereco = (login: string, nome: string) => "https://" + login.toLowerCase() + ".github.io" + (nome.toLowerCase() === login.toLowerCase() + ".github.io" ? "" : "/" + nome)

/**
 * Desliga o Pages. Repositório criado para isso, ou o do projeto guardado, fica privado; em outro que já existia, sai só a branch do site.
 * O projeto está neste computador: publicar de novo traz o site de volta.
 */
export async function tirarDoPages(slug: string, nome: string): Promise<void> {
  const repo = (await conta()).login + "/" + nome
  const existe = await verRepo(repo)
  if (!existe) return
  const aParte = !existe.topics.includes(ASSUNTO)
  if (aParte) {
    const origem = (await verPages(repo))?.source?.branch
    if ((origem && origem !== RAMO_A_PARTE) || !(await ramoNosso(repo))) throw new Error(`O site de ${repo} não foi publicado pela central. Não mexi em nada.`)
  } else await trocarRamoAntigo(repo, existe)
  // Logo depois de trocar a branch o GitHub ainda recusa por alguns segundos
  for (let i = 0; ; i++) {
    try { await api("-X", "DELETE", "repos/" + repo + "/pages").catch(naoAchou); break } catch (e) {
      if (i >= 10 || !/422/.test((e as Error).message)) throw e
      await new Promise((ok) => setTimeout(ok, 3000))
    }
  }
  if (aParte) await api("-X", "DELETE", "repos/" + repo + "/git/refs/heads/" + RAMO_A_PARTE).catch(naoAchou)
  if ((!aParte || (await repoGuardado(slug)) === nome) && existe.visibility === "public") await mudarVisibilidade(repo, "private").catch((e: Error) => { throw new Error("O site saiu do ar, mas o repositório continua público: " + e.message) })
}
/** Publicados antes da 0.2.3 usavam a branch gh-pages. */
async function trocarRamoAntigo(repo: string, r: Repo) {
  if (r.default_branch !== "gh-pages") return
  await api("-X", "POST", "repos/" + repo + "/branches/gh-pages/rename", "-f", "new_name=" + RAMO)
  await origemNoRamo(repo).catch(() => {})
}
const origemNoRamo = (repo: string, ramo = RAMO) => api("-X", "PUT", "repos/" + repo + "/pages", "-f", "build_type=legacy", "-f", "source[branch]=" + ramo, "-f", "source[path]=/")
const mudarVisibilidade = (repo: string, v: "public" | "private") => api("-X", "PATCH", "repos/" + repo, "-f", "visibility=" + v)

export interface PagesEntregue { url: string; repo: string; paginas: number; avisos: string[]; noAr: boolean }

/**
 * A pessoa precisa confirmar antes. "codigo": o repositório tem outras coisas, o site vai numa branch à parte. "site": troca o que está no ar.
 * "publico": o plano da conta não publica de repositório privado, e abrir mostra tudo o que está nele.
 */
export type Aceite = "codigo" | "site" | "publico"
export interface PagesConfirmar { confirmar: Aceite; repo: string; projeto: boolean }

/** Gera o site estático e publica no GitHub Pages, num repositório PÚBLICO. Vai só o resultado, não o projeto. */
export async function publicarPages(slug: string, nome: string, aceitos: Aceite[]): Promise<PagesEntregue | PagesConfirmar> {
  const { login, git } = await conta()
  const repo = login + "/" + nome
  const existe = await verRepo(repo)
  const daCentral = existe?.topics.includes(ASSUNTO) ?? false
  const registro = await lerRegistro()
  const aParte = !!existe && !daCentral && existe.size > 0
  const ramo = aParte ? RAMO_A_PARTE : RAMO
  const privado = !!existe && !daCentral && existe.visibility !== "public"
  const projeto = (await repoGuardado(slug)) === nome
  const pages = existe?.has_pages ? await verPages(repo) : null
  if (aParte) {
    if (pages && pages.source?.branch !== RAMO_A_PARTE) throw new Error(`O repositório ${repo} já tem outro site no GitHub Pages. Não mexi nele: escolha outro repositório.`)
    if ((await ramoNosso(repo)) === false) throw new Error(`O repositório ${repo} já tem uma branch "${RAMO_A_PARTE}" que não é da central. Não mexi nela: escolha outro repositório.`)
  }
  if (registro[slug] !== nome) {
    const outro = Object.entries(registro).some(([s, r]) => s !== slug && r === nome) || (aParte && !!pages)
    if (outro && !aceitos.includes("site")) return { confirmar: "site", repo, projeto }
    if (!outro && aParte && !projeto && !aceitos.includes("codigo")) return { confirmar: "codigo", repo, projeto }
  }
  // Domínio próprio configurado no GitHub continua valendo
  const cname = pages?.cname ?? ""
  const url = cname ? "https://" + cname : endereco(login, nome)

  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "tipobox-pages-"))
  try {
    const dir = path.join(tmp, "site")
    const saida = await tipobox(["estatico", slug, "--url=" + url, "--pasta=" + dir])
    await fs.writeFile(path.join(dir, ".nojekyll"), "")
    if (cname) await fs.writeFile(path.join(dir, "CNAME"), cname + "\n")

    etapa("repositorio")
    if (!existe) await rodar(GH, ["repo", "create", repo, "--public", "--description", "Site publicado pela Central TipoBox"])
    else if (daCentral && existe.visibility !== "public") await mudarVisibilidade(repo, "public") // tinha saído do ar
    if (existe && daCentral) await trocarRamoAntigo(repo, existe)
    if (!daCentral && !aParte) await rodar(GH, ["repo", "edit", repo, "--add-topic", ASSUNTO])

    etapa("enviar")
    const g = (...a: string[]) => rodar("git", [...git, ...a], dir)
    const remoto = `https://github.com/${repo}.git`
    await g("init", "-q", "-b", ramo)
    if (await g("ls-remote", "--heads", remoto, "refs/heads/" + ramo)) {
      await g("fetch", "-q", "--depth=1", remoto, "refs/heads/" + ramo)
      await g("reset", "-q", "--soft", "FETCH_HEAD")
    }
    await g("add", "-A")
    const mudou = (await g("status", "--porcelain")) !== ""
    if (mudou) {
      await g("commit", "-q", "-m", MENSAGEM)
      await rodar("git", [...git, "push", "--progress", remoto, "HEAD:refs/heads/" + ramo], dir, "enviar")
    }
    const envio = await g("rev-parse", "HEAD")

    etapa("publicar")
    const ligar = () => api("-X", "POST", "repos/" + repo + "/pages", "-f", "source[branch]=" + ramo, "-f", "source[path]=/").catch(async (e: Error) => {
      // Já existia: garante que volta a sair da branch
      if (/409|already/i.test(e.message)) await origemNoRamo(repo, ramo)
      else throw new Error("O site foi enviado, mas o GitHub não ligou o Pages: " + e.message)
    })
    try { await ligar() } catch (e) {
      if (!privado) throw e
      if (!aceitos.includes("publico")) return { confirmar: "publico", repo, projeto }
      await mudarVisibilidade(repo, "public")
      // O GitHub leva alguns segundos para perceber que ficou público
      for (let i = 0; ; i++) {
        try { await ligar(); break } catch (e2) {
          if (i >= 6) throw e2
          await new Promise((ok) => setTimeout(ok, 3000))
        }
      }
    }
    await fs.writeFile(REGISTRO, JSON.stringify({ ...(await lerRegistro()), [slug]: nome }, null, 2))
    let noAr = !mudou && !!pages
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
