import { useState } from "react"
import { useServerFn } from "@tanstack/react-start"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { CloudCheckIcon, CloudOffIcon, GlobeIcon } from "lucide-react"
import { toast } from "sonner"
import { tirarPages, verGithub } from "@/lib/api"
import { Giro } from "@/components/giro"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

const CHAVE = ["no-github"]
const quando = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" })

/** O que o site tem no GitHub. undefined: ainda não se sabe, ou a conta não está conectada. */
export function useNoGithub(slug: string) {
  const ver = useServerFn(verGithub)
  return useQuery({ queryKey: CHAVE, queryFn: () => ver(), staleTime: 60_000, retry: false }).data?.[slug]
}
export function useAtualizarNoGithub() {
  const qc = useQueryClient()
  return () => Promise.all([qc.invalidateQueries({ queryKey: CHAVE }), qc.invalidateQueries({ queryKey: ["repos"] })])
}

/** Selos do cartão, na lista de sites. */
export function SelosGithub({ slug }: { slug: string }) {
  const s = useNoGithub(slug)
  if (!s) return null
  return (
    <>
      {s.guardado
        ? <Badge variant="secondary" title={"Guardado em " + s.guardado.repo + ", " + quando.format(new Date(s.guardado.em))}><CloudCheckIcon className="text-emerald-500" /> no GitHub</Badge>
        : <Badge variant="outline" className="text-muted-foreground" title="Este projeto ainda não foi guardado no GitHub"><CloudOffIcon /> só neste computador</Badge>}
      {s.pages && <Badge variant="secondary" title={s.pages.url}><GlobeIcon className="text-emerald-500" /> no ar</Badge>}
    </>
  )
}

/** Faixa no topo da página do site: onde o projeto está guardado e onde está no ar. */
export function FaixaGithub({ slug, onGuardar, onTirar }: { slug: string; onGuardar: () => void; onTirar: () => void }) {
  const s = useNoGithub(slug)
  if (!s) return null
  return (
    <div className="flex w-full flex-wrap gap-x-8 gap-y-2 rounded-lg border px-4 py-2 text-sm">
      <div className="flex min-w-0 items-center gap-2">
        {s.guardado ? (
          <>
            <CloudCheckIcon className="size-4 shrink-0 text-emerald-500" />
            <span className="min-w-0 truncate">Guardado em <a href={s.guardado.url} target="_blank" rel="noopener" className="underline underline-offset-4">{s.guardado.repo}</a> <span className="text-muted-foreground">{quando.format(new Date(s.guardado.em))}</span></span>
          </>
        ) : <><CloudOffIcon className="size-4 shrink-0 text-muted-foreground" /><span className="text-muted-foreground">Projeto só neste computador</span></>}
        <Button variant="ghost" size="sm" onClick={onGuardar}>{s.guardado ? "Atualizar" : "Guardar no GitHub"}</Button>
      </div>
      {s.pages && (
        <div className="flex min-w-0 items-center gap-2">
          <GlobeIcon className="size-4 shrink-0 text-emerald-500" />
          <span className="min-w-0 truncate">No ar em <a href={s.pages.url} target="_blank" rel="noopener" className="underline underline-offset-4">{s.pages.url.replace("https://", "")}</a></span>
          <Button variant="ghost" size="sm" onClick={onTirar}>Tirar do ar</Button>
        </div>
      )}
    </div>
  )
}

/** Desliga o GitHub Pages, com confirmação. */
export function TirarDoAr({ slug, aberto, onAberto }: { slug: string; aberto: boolean; onAberto: (v: boolean) => void }) {
  const tirar = useServerFn(tirarPages)
  const atualizar = useAtualizarNoGithub()
  const pages = useNoGithub(slug)?.pages
  const [ocupado, setOcupado] = useState(false)

  async function confirmar() {
    if (!pages) return
    setOcupado(true)
    try {
      await tirar({ data: { slug, repo: pages.repo } })
      toast.success("O site saiu do ar. Pode levar alguns minutos para sumir do navegador.")
      onAberto(false)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falhou.")
    } finally {
      await atualizar()
      setOcupado(false)
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => { if (!ocupado) onAberto(v) }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tirar do GitHub Pages?</DialogTitle>
          <DialogDescription>{pages && <span className="break-words">{pages.url.replace("https://", "")} para de funcionar e {pages.projeto ? `o repositório ${pages.repo} volta a ser privado, com o projeto guardado nele.` : pages.aParte ? `a branch site sai do repositório ${pages.repo}. O resto dele não muda.` : `o repositório ${pages.repo} fica privado.`} </span>}O projeto continua neste computador, e dá para publicar de novo quando quiser.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" disabled={ocupado} onClick={() => onAberto(false)}>Cancelar</Button>
          <Button variant="destructive" disabled={ocupado || !pages} onClick={confirmar}>{ocupado && <Giro />} Tirar do ar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
