import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { avisador, etapa } from "./tarefas.server"
import { PHP, RAIZ, dirSite, entregarSite, portaLivre, tipobox, type SiteEntregue } from "./sites.server"

/**
 * Cada site num repositório PRIVADO: tema, tipos, textos e fotos. Contas, senhas e banco nunca vão.
 * O nome padrão é "site-<slug>". Com outro nome, o assunto "tipobox-site" no GitHub é o que faz ele aparecer em "Trazer do GitHub".
 */
const exec = promisify(execFile)
export const GH = process.env.TIPOBOX_GH ?? "gh"
const PREFIXO = "site-"
const ASSUNTO = "tipobox-site"

/** Com "medir", avisa quanto já foi enviado ou baixado nessa etapa (o git conta em --progress). */
export async function rodar(prog: string, args: string[], cwd?: string, medir?: string): Promise<string> {
  try {
    const p = exec(prog, args, { cwd, timeout: medir ? 15 * 60_000 : 180_000, windowsHide: true, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, GIT_TERMINAL_PROMPT: "0", LC_ALL: "C" } })
    if (medir) {
      const avisar = avisador()
      p.child.stderr?.on("data", (t) => {
        const m = [...String(t).matchAll(/(?:Writing|Receiving) objects:\s+(\d+)%[^\r\n]*?(?:, ([\d.]+ [KMG]?i?B|[\d.]+ bytes))?(?= \||, done|\r|\n|$)/g)].at(-1)
        if (m) avisar(medir, Number(m[1]), m[2]?.replace(".", ",").replace("iB", "B") ?? null)
      })
    }
    return (await p).stdout.trim()
  } catch (e) {
    const err = e as { code?: string; stderr?: string; message: string }
    if (err.code === "ENOENT") throw new Error(prog === "git" ? "Falta o Git neste computador." : "O GitHub não está conectado. Conecte em Configurações.")
    throw new Error(err.stderr?.trim().split(/[\r\n]+/).filter((l) => !/objects:|deltas:|^Delta compression|^Total /.test(l)).slice(-3).join(" ") || err.message)
  }
}

/** Faz o Git usar a conta conectada no gh, sem mudar a configuração do computador. */
export function gitComConta(): string[] {
  return ["-c", "credential.helper=", "-c", "credential.helper=!'" + GH.replaceAll("\\", "/") + "' auth git-credential"]
}

export async function conta() {
  etapa("conta")
  if (!GH) throw new Error("O GitHub não está conectado. Conecte em Configurações.")
  const [login, id] = (await rodar(GH, ["api", "user", "--jq", '.login + " " + (.id|tostring)']).catch(() => { throw new Error("O GitHub não está conectado. Conecte em Configurações.") })).split(" ")
  // Os envios usam o acesso guardado pelo gh e o e-mail "noreply" do GitHub
  return { login, git: [...gitComConta(), "-c", "core.autocrlf=false", "-c", "user.name=" + login, "-c", `user.email=${id}+${login}@users.noreply.github.com`] }
}

/** Nome do repositório onde o site é guardado: o escolhido pela pessoa ou o padrão. */
export async function repoGuardado(slug: string): Promise<string> {
  const git = path.join(dirSite(slug), ".git")
  const escolhido = await fs.stat(git).then(() => rodar("git", ["config", "--file", path.join(git, "config"), "--get", "tipobox.repo"])).catch(() => "")
  return escolhido || PREFIXO + slug
}

// Em qual repositório cada site foi publicado no GitHub Pages (pages.server.ts)
export const REGISTRO = path.join(process.env.TIPOBOX_CENTRAL_DADOS || path.join(os.homedir(), ".tipobox-central"), "github-pages.json")
export const lerRegistro = () => fs.readFile(REGISTRO, "utf8").then((t) => JSON.parse(t) as Record<string, string>, () => ({}) as Record<string, string>)

export interface RepoGithub { nome: string; privado: boolean }
/** Repositórios da conta para escolher, do mexido por último ao mais antigo, e onde este site já está guardado. */
export async function listarRepos(slug: string): Promise<{ repos: RepoGithub[]; guardado: string | null }> {
  const { login } = await conta()
  const lista = JSON.parse(await rodar(GH, ["repo", "list", login, "--limit", "500", "--no-archived", "--json", "name,visibility,pushedAt"])) as Array<{ name: string; visibility: string; pushedAt: string }>
  const nome = await repoGuardado(slug)
  return {
    repos: lista.sort((a, b) => b.pushedAt.localeCompare(a.pushedAt)).map((r) => ({ nome: r.name, privado: r.visibility !== "PUBLIC" })),
    guardado: lista.find((r) => r.name.toLowerCase() === nome.toLowerCase())?.name ?? null,
  }
}

export interface Preparo {
  conta: string; repo: string; branch: string; mensagem: string
  arquivos: Array<{ tipo: "novo" | "mudou" | "saiu"; nome: string }>; total: number
  /** Já foi guardado antes: mostra para onde. */
  guardado: boolean
}

/** Separa o que mudou e devolve para a pessoa conferir. Nada sai do computador aqui. */
export async function prepararGithub(slug: string): Promise<Preparo> {
  const novo = !(await fs.stat(path.join(dirSite(slug), ".git")).catch(() => null))
  const dir = dirSite(slug)
  const { login, git } = await conta()
  const g = (...a: string[]) => rodar("git", [...git, ...a], dir)
  await exec(PHP, [path.join(RAIZ, "nucleo/bin/exportar.php"), dir, path.join(dir, "conteudo.json")], { windowsHide: true, timeout: 60_000 })
  if (!(await fs.stat(path.join(dir, ".git")).catch(() => null))) await g("init", "-q", "-b", "main")
  // Sem histórico aqui, mas já guardado lá: continua do que está lá. O commit novo vai por cima, sem apagar o histórico
  if (novo) {
    const remoto = `https://github.com/${login}/${PREFIXO}${slug}.git`
    if (await g("ls-remote", "--heads", remoto, "main").catch(() => "")) {
      await g("fetch", "-q", remoto, "main")
      await g("reset", "-q", "--soft", "FETCH_HEAD")
    }
  }
  await fs.writeFile(path.join(dir, ".gitignore"), "# Só o que é do site. Banco, contas e config.php nunca\n/*\n!/tema/\n!/uploads/\n!/tipobox.json\n!/conteudo.json\n!/.gitignore\n!/README.md\n")
  await g("add", "-A")
  const primeira = await g("rev-parse", "-q", "--verify", "HEAD").then(() => false, () => true)
  const linhas = (await g("-c", "core.quotepath=false", "diff", "--cached", "--no-renames", "--name-status")).split("\n").filter(Boolean)
  const guardar = (chave: string) => g("config", "--local", "--get", "tipobox." + chave).catch(() => "")
  const repo = await guardar("repo")
  return {
    conta: login, repo: repo || PREFIXO + slug, branch: (await guardar("branch")) || "main", guardado: repo !== "",
    mensagem: primeira ? "Primeira versão do site" : "Atualiza o site",
    arquivos: linhas.slice(0, 200).map((l) => { const [t, ...n] = l.split("\t"); return { tipo: t === "A" ? "novo" : t === "D" ? "saiu" : "mudou", nome: n.join("\t") } as const }), total: linhas.length,
  }
}

/** Envia exatamente o que prepararGithub() mostrou, para onde a pessoa escolheu. */
export async function guardarNoGithub(slug: string, para: { repo: string; branch: string; mensagem: string }): Promise<{ url: string; mudou: boolean }> {
  const dir = dirSite(slug)
  const { login, git } = await conta()
  const g = (...a: string[]) => rodar("git", [...git, ...a], dir)
  const { branch } = para
  await g("check-ref-format", "refs/heads/" + branch).catch(() => { throw new Error("O nome da branch não é válido.") })
  const repo = login + "/" + para.repo
  etapa("repositorio")
  const existe = await rodar(GH, ["repo", "view", repo, "--json", "isPrivate", "--jq", ".isPrivate"]).catch(() => null)
  // Público só se a pessoa abriu este mesmo repositório para publicar o site dela
  if (existe === "false" && (await lerRegistro())[slug] !== para.repo) throw new Error(`O repositório ${repo} é público. Deixe privado no GitHub ou escolha outro nome.`)
  if (existe === null) await rodar(GH, ["repo", "create", repo, "--private", "--description", "Site TipoBox"])
  etapa("registrar")
  const mudou = (await g("diff", "--cached", "--name-only")) !== ""
  if (mudou) await g("commit", "-q", "-m", para.mensagem)
  try {
    etapa("enviar")
    await rodar("git", [...git, "push", "--progress", `https://github.com/${repo}.git`, "HEAD:refs/heads/" + branch], dir, "enviar")
  } catch (e) {
    // Nunca força: o que está lá pode ter vindo de outro computador, ou ser de outro projeto
    if (/rejected|fetch first|fast-forward|git pull/.test((e as Error).message)) throw new Error(`A branch ${branch} de ${repo} tem algo que não está aqui. Não enviei nada, para não apagar. Escolha outra branch ou outro repositório.`)
    throw e
  }
  await g("config", "--local", "tipobox.repo", para.repo)
  await g("config", "--local", "tipobox.branch", branch)
  await rodar(GH, ["repo", "edit", repo, "--add-topic", ASSUNTO]).catch(() => {})
  return { url: "https://github.com/" + repo + (branch === "main" ? "" : "/tree/" + branch), mudou }
}

/** Nome do site a partir do nome do repositório. */
const slugDe = (repo: string) => (repo.startsWith(PREFIXO) ? repo.slice(PREFIXO.length) : repo).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+/, "").slice(0, 40)

export async function sitesNoGithub(): Promise<Array<{ repo: string; slug: string; em: string }>> {
  const { login } = await conta()
  const lista = JSON.parse(await rodar(GH, ["repo", "list", login, "--limit", "500", "--json", "name,pushedAt,repositoryTopics"])) as Array<{ name: string; pushedAt: string; repositoryTopics: Array<{ name: string }> | null }>
  return lista.filter((r) => r.name.startsWith(PREFIXO) || r.repositoryTopics?.some((t) => t.name === ASSUNTO)).map((r) => ({ repo: r.name, slug: slugDe(r.name), em: r.pushedAt }))
}

export async function trazerDoGithub(repo: string): Promise<SiteEntregue> {
  const slug = slugDe(repo)
  const { login, git } = await conta()
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "tipobox-github-"))
  try {
    const copia = path.join(tmp, "site")
    etapa("baixar")
    await rodar("git", [...git, "clone", "--progress", `https://github.com/${login}/${repo}.git`, copia], undefined, "baixar")
    const saida = await tipobox(["importar", slug, "--pasta=" + copia, "--porta=" + (await portaLivre())])
    // O histórico vem junto: o próximo "Guardar" continua dele
    await fs.cp(path.join(copia, ".git"), path.join(dirSite(slug), ".git"), { recursive: true })
    const g = (...a: string[]) => rodar("git", [...git, ...a], dirSite(slug))
    await g("config", "--local", "tipobox.repo", repo)
    await g("config", "--local", "tipobox.branch", await g("symbolic-ref", "--short", "HEAD"))
    return await entregarSite(slug, saida)
  } finally {
    await fs.rm(tmp, { recursive: true, force: true, maxRetries: 3 }).catch(() => {})
  }
}
