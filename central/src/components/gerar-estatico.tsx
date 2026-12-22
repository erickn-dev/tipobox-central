import { useState, type FormEvent } from "react"
import { useServerFn } from "@tanstack/react-start"
import { ExternalLinkIcon, FolderIcon, TriangleAlertIcon } from "lucide-react"
import { toast } from "sonner"
import { gerarSiteEstatico } from "@/lib/api"
import type { EstaticoEntregue } from "@/lib/sites.server"
import { noApp } from "@/lib/app"
import { Dado, Dados, Feito } from "@/components/entrega"
import { Progresso, useTarefa } from "@/components/progresso"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

const HOSPEDAGENS = [["Netlify", "https://app.netlify.com/drop"], ["Cloudflare Pages", "https://dash.cloudflare.com/?to=/:account/pages/new/upload"]] as const

/** Site só com HTML, para hospedagem grátis. O /tb-admin fica neste computador. */
export function GerarEstatico({ slug, aberto, onAberto }: { slug: string; aberto: boolean; onAberto: (v: boolean) => void }) {
  const gerar = useServerFn(gerarSiteEstatico)
  const { andamento, rodar } = useTarefa("estatico")
  const [dominio, setDominio] = useState(slug + ".netlify.app")
  const [pronto, setPronto] = useState<EstaticoEntregue | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    try {
      const url = "https://" + dominio.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "")
      setPronto(await rodar((tarefa) => gerar({ data: { slug, url, tarefa } })))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.")
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => { if (enviando) return; onAberto(v); if (!v) setPronto(null) }}>
      <DialogContent className="max-h-[92svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Gerar site estático</DialogTitle>
          <DialogDescription>{pronto ? "Agora é só arrastar o zip para a hospedagem." : "Só HTML, para hospedagem grátis sem PHP. O painel fica neste computador: mudou algo, gere e envie de novo."}</DialogDescription>
        </DialogHeader>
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
            {pronto.avisos.length > 0 && (
              <ul className="space-y-2 text-sm">
                {pronto.avisos.map((a) => <li key={a} className="flex gap-3"><TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-amber-500" /><span className="min-w-0 break-words">{a}</span></li>)}
              </ul>
            )}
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
            <Button type="submit" form="estatico" disabled={enviando}>{enviando ? "Gerando…" : "Gerar"}</Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
