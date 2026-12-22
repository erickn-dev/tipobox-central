import { useState, type FormEvent } from "react"
import { Link } from "@tanstack/react-router"
import { useServerFn } from "@tanstack/react-start"
import { useQuery } from "@tanstack/react-query"
import { ExternalLinkIcon, FileArchiveIcon, FolderIcon, GlobeIcon, TriangleAlertIcon } from "lucide-react"
import { toast } from "sonner"
import { gerarSiteEstatico, publicarGithubPages, verContas } from "@/lib/api"
import type { Aceite, PagesConfirmar, PagesEntregue } from "@/lib/pages.server"
import { EsqueletoLinhas } from "@/components/esqueleto"
import type { EstaticoEntregue } from "@/lib/sites.server"
import { noApp } from "@/lib/app"
import { EscolherRepo, useRepos } from "@/components/escolher-repo"
import { Dado, Dados, Feito } from "@/components/entrega"
import { useAtualizarNoGithub, useNoGithub } from "@/components/no-github"
import { Progresso, useTarefa } from "@/components/progresso"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

const HOSPEDAGENS = [["Netlify", "https://app.netlify.com/drop"], ["Cloudflare Pages", "https://dash.cloudflare.com/?to=/:account/pages/new/upload"]] as const

const Avisos = ({ avisos }: { avisos: string[] }) => avisos.length > 0 && (
  <ul className="space-y-2 text-sm">
    {avisos.map((a) => <li key={a} className="flex gap-3"><TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-amber-500" /><span className="min-w-0 break-words">{a}</span></li>)}
  </ul>
)

/** Site só com HTML, para hospedagem grátis. O /tb-admin fica neste computador. */
export function GerarEstatico({ slug, aberto, onAberto, onTirar }: { slug: string; aberto: boolean; onAberto: (v: boolean) => void; onTirar: () => void }) {
  const [destino, setDestino] = useState<"pages" | "zip">("pages")
  const [ocupado, setOcupado] = useState(false)
  return (
    <Dialog open={aberto} onOpenChange={(v) => { if (!ocupado) onAberto(v) }}>
      <DialogContent className="max-h-[92svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Site estático</DialogTitle>
          <DialogDescription>Só HTML, para hospedagem grátis sem PHP. O painel fica neste computador: mudou algo, publique de novo.</DialogDescription>
        </DialogHeader>
        <div role="group" aria-label="Onde publicar" className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" className="aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary" aria-pressed={destino === "pages"} disabled={ocupado} onClick={() => setDestino("pages")}><GlobeIcon /> GitHub Pages</Button>
          <Button type="button" variant="outline" className="aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary" aria-pressed={destino === "zip"} disabled={ocupado} onClick={() => setDestino("zip")}><FileArchiveIcon /> Zip</Button>
        </div>
        {destino === "pages" ? <NoPages slug={slug} onOcupado={setOcupado} onTirar={onTirar} /> : <NoZip slug={slug} onOcupado={setOcupado} />}
      </DialogContent>
    </Dialog>
  )
}

const PERGUNTAS: Record<Aceite, { titulo: (repo: string) => string; texto: string; botao: string }> = {
  codigo: { titulo: (r) => "Usar o repositório " + r + "?", texto: "Ele já existe e tem outras coisas. O site vai numa branch separada, chamada site. O que já está lá não muda.", botao: "Usar este repositório" },
  site: { titulo: (r) => "Trocar o site que está em " + r + "?", texto: "Outro site já foi publicado nele pela central. Este entra no lugar.", botao: "Trocar o site" },
  publico: { titulo: (r) => "Deixar " + r + " público?", texto: "No plano grátis, o GitHub só publica de repositório público. Tudo o que está nele fica visível para qualquer pessoa, inclusive o histórico.", botao: "Deixar público e publicar" },
}

function NoPages({ slug, onOcupado, onTirar }: { slug: string; onOcupado: (v: boolean) => void; onTirar: () => void }) {
  const contas = useServerFn(verContas)
  const publicar = useServerFn(publicarGithubPages)
  const { andamento, rodar } = useTarefa("pages")
  const { data } = useQuery({ queryKey: ["contas"], queryFn: () => contas(), staleTime: 60_000 })
  const [escolhido, setRepo] = useState<string | null>(null)
  const [pronto, setPronto] = useState<PagesEntregue | null>(null)
  const login = data?.conta?.login
  const noAr = useNoGithub(slug)?.pages
  const repos = useRepos(slug, !!login)
  // Onde está no ar, onde já esteve, onde o projeto está guardado ou um novo com o nome do site
  const repo = escolhido ?? noAr?.repo ?? localStorage.getItem("pages:" + slug) ?? repos.data?.guardado ?? slug
  const privado = repos.data?.repos.find((r) => r.nome === repo)?.privado
  const atualizar = useAtualizarNoGithub()

  const [pergunta, setPergunta] = useState<(PagesConfirmar & { aceitos: Aceite[] }) | null>(null)

  async function enviar(aceitos: Aceite[]) {
    onOcupado(true)
    try {
      const r = await rodar((tarefa) => publicar({ data: { slug, repo, aceitos, tarefa } }))
      if ("confirmar" in r) return setPergunta({ ...r, aceitos })
      setPergunta(null)
      setPronto(r)
      localStorage.setItem("pages:" + slug, repo)
      void atualizar()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.")
    } finally {
      onOcupado(false)
    }
  }

  if (pronto) {
    return (
      <div className="min-w-0 space-y-5">
        <Feito titulo={pronto.noAr ? "Site no ar" : "Site enviado"}><span className="break-all">{pronto.url.replace("https://", "")}</span></Feito>
        {!pronto.noAr && <p className="text-sm text-muted-foreground">O GitHub ainda está publicando. Costuma levar mais alguns minutos.</p>}
        <div className="flex flex-wrap gap-2">
          <Button nativeButton={false} render={<a href={pronto.url} target="_blank" rel="noopener" />}><ExternalLinkIcon /> Abrir o site</Button>
          <Button variant="outline" nativeButton={false} render={<a href={"https://github.com/" + pronto.repo} target="_blank" rel="noopener" />}>Ver no GitHub</Button>
        </div>
        <Avisos avisos={pronto.avisos} />
      </div>
    )
  }
  if (andamento) return <Progresso tipo="pages" andamento={andamento} />
  if (!data || (login && repos.isLoading)) return <EsqueletoLinhas linhas={2} className="h-12" />
  if (!login) {
    return (
      <div className="space-y-4 text-sm">
        <p>Conecte o GitHub para publicar direto daqui.</p>
        <Button variant="outline" nativeButton={false} render={<Link to="/configuracoes" />}>Abrir Configurações</Button>
      </div>
    )
  }
  if (pergunta) {
    return (
      <div className="space-y-4">
        <div className="space-y-2 text-sm">
          <p className="font-medium break-words">{PERGUNTAS[pergunta.confirmar].titulo(pergunta.repo)}</p>
          <p className="text-muted-foreground">{pergunta.confirmar === "publico" && pergunta.projeto
            ? "No plano grátis, o GitHub só publica de repositório público. Neste está o projeto: o tema, todos os textos e as fotos ficam visíveis para qualquer pessoa, com o histórico. Senhas, contas e banco não estão nele. Para manter o projeto privado, escolha ou crie outro."
            : PERGUNTAS[pergunta.confirmar].texto}</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setPergunta(null)}>Escolher outro</Button>
          <Button onClick={() => enviar([...pergunta.aceitos, pergunta.confirmar])}>{PERGUNTAS[pergunta.confirmar].botao}</Button>
        </DialogFooter>
      </div>
    )
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); void enviar([]) }} className="min-w-0 space-y-4">
      {noAr && (
        <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
          <div className="min-w-0 text-sm">
            <p className="font-medium">No ar</p>
            <a href={noAr.url} target="_blank" rel="noopener" className="block truncate text-muted-foreground underline-offset-4 hover:underline">{noAr.url.replace("https://", "")}</a>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onTirar}>Tirar do ar</Button>
        </div>
      )}
      <EscolherRepo slug={slug} valor={repo} onValor={setRepo} />
      <p className="text-xs break-all text-muted-foreground">Endereço: {login.toLowerCase()}.github.io{repo.toLowerCase() === login.toLowerCase() + ".github.io" ? "" : "/" + repo}</p>
      <p className="text-sm text-muted-foreground">{privado
        ? "Este repositório é privado. Se o seu plano do GitHub não publicar de um privado, a central pergunta antes de mudar algo."
        : "O repositório é público: qualquer pessoa vê as páginas e as fotos. Senhas, contas e banco não vão."}</p>
      <DialogFooter><Button type="submit">{noAr?.repo === repo ? "Publicar de novo" : "Publicar no GitHub Pages"}</Button></DialogFooter>
    </form>
  )
}

function NoZip({ slug, onOcupado }: { slug: string; onOcupado: (v: boolean) => void }) {
  const gerar = useServerFn(gerarSiteEstatico)
  const { andamento, rodar } = useTarefa("estatico")
  const [dominio, setDominio] = useState(slug + ".netlify.app")
  const [pronto, setPronto] = useState<EstaticoEntregue | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    onOcupado(true)
    try {
      const url = "https://" + dominio.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "")
      setPronto(await rodar((tarefa) => gerar({ data: { slug, url, tarefa } })))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.")
    } finally {
      setEnviando(false)
      onOcupado(false)
    }
  }

  return (
    <>
        {pronto ? (
          <div className="min-w-0 space-y-5">
            <Feito titulo="Site estático pronto">
              {pronto.paginas === 1 ? "1 página" : pronto.paginas + " páginas"}, {pronto.mb} MB<br /><span className="break-all">{pronto.nome}</span>
            </Feito>
            <div className="flex flex-wrap gap-2">
              {noApp && <Button onClick={() => noApp!.abrirPasta("zips", slug)}><FolderIcon /> Abrir pasta do zip</Button>}
              {HOSPEDAGENS.map(([nome, url]) => (
                <Button key={nome} variant="outline" nativeButton={false} render={<a href={url} target="_blank" rel="noopener" />}><ExternalLinkIcon /> {nome}</Button>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">Agora é só arrastar o zip para a hospedagem.</p>
            <Avisos avisos={pronto.avisos} />
            {!noApp && <Dados titulo="Arquivo"><Dado rotulo="Onde está" valor={pronto.arquivo} /></Dados>}
          </div>
        ) : andamento ? <Progresso tipo="estatico" andamento={andamento} /> : (
          <form id="estatico" onSubmit={enviar} className="space-y-2">
            <Label htmlFor="endereco">Endereço do site</Label>
            <Input id="endereco" value={dominio} onChange={(e) => setDominio(e.target.value)} placeholder="meusite.netlify.app" pattern="(https?://)?[A-Za-z0-9.\-]+/?" required autoFocus />
            <p className="text-xs text-muted-foreground">O Google e a prévia no WhatsApp usam este endereço. Se na hospedagem ele ficar diferente, gere de novo com o certo.</p>
          </form>
        )}
        {!pronto && (
          <DialogFooter>
            <Button type="submit" form="estatico" disabled={enviando}>{enviando ? "Gerando…" : "Gerar zip"}</Button>
          </DialogFooter>
        )}
    </>
  )
}
