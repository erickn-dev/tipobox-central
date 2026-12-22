import { useEffect, useState, type FormEvent } from "react"
import { Link } from "@tanstack/react-router"
import { useServerFn } from "@tanstack/react-start"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ExternalLinkIcon, LockIcon } from "lucide-react"
import { toast } from "sonner"
import { conferirGithub, guardarGithub } from "@/lib/api"
import { EsqueletoLinhas } from "@/components/esqueleto"
import { useAtualizarNoGithub } from "@/components/no-github"
import { Feito } from "@/components/entrega"
import { Progresso, useTarefa } from "@/components/progresso"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

const COR = { novo: "text-emerald-500", mudou: "text-amber-500", saiu: "text-destructive" } as const

/** Mostra o que vai, para onde e com qual mensagem. Só envia quando a pessoa confirma. */
export function GuardarGithub({ slug, aberto, onAberto }: { slug: string; aberto: boolean; onAberto: (v: boolean) => void }) {
  const qc = useQueryClient()
  const atualizar = useAtualizarNoGithub()
  const conferir = useServerFn(conferirGithub)
  const guardar = useServerFn(guardarGithub)
  const { andamento, rodar } = useTarefa("guardar")
  const chave = ["guardar-github", slug]
  const { data, error } = useQuery({ queryKey: chave, queryFn: () => conferir({ data: { slug } }), enabled: aberto, retry: false, staleTime: Infinity, gcTime: 0 })
  const [form, setForm] = useState({ repo: "", branch: "", mensagem: "" })
  const [pronto, setPronto] = useState<{ url: string; mudou: boolean } | null>(null)
  useEffect(() => { if (data) setForm({ repo: data.repo, branch: data.branch, mensagem: data.mensagem }) }, [data])
  const campo = (nome: keyof typeof form) => ({ id: "gh-" + nome, value: form[nome], onChange: (e: { target: { value: string } }) => setForm({ ...form, [nome]: e.target.value }), required: true, spellCheck: false, autoComplete: "off" })

  function mudar(v: boolean) {
    if (andamento) return
    onAberto(v)
    if (!v) { setPronto(null); qc.removeQueries({ queryKey: chave }) }
  }
  async function enviar(e: FormEvent) {
    e.preventDefault()
    try {
      setPronto(await rodar((tarefa) => guardar({ data: { slug, tarefa, ...form } })))
      void atualizar()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.")
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={mudar}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Guardar no GitHub</DialogTitle>
          <DialogDescription>{pronto ? "O site está no seu GitHub." : "Confira antes de enviar. Senhas, contas e banco nunca vão."}</DialogDescription>
        </DialogHeader>
        {pronto ? (
          <div className="min-w-0 space-y-5">
            <Feito titulo={pronto.mudou ? "Site guardado" : "O GitHub já tinha tudo"}><span className="break-all">{pronto.url.replace("https://github.com/", "")}</span></Feito>
            <Button nativeButton={false} render={<a href={pronto.url} target="_blank" rel="noopener" />}><ExternalLinkIcon /> Abrir no GitHub</Button>
          </div>
        ) : andamento ? <Progresso tipo="guardar" andamento={andamento} />
          : error ? (
            <div className="space-y-4">
              <p role="alert" className="text-sm text-destructive">{error.message}</p>
              <Button variant="outline" nativeButton={false} render={<Link to="/configuracoes" />}>Abrir Configurações</Button>
            </div>
          ) : !data ? <EsqueletoLinhas linhas={4} className="h-12" /> : (
            <form id="guardar-github" onSubmit={enviar} className="min-w-0 space-y-4">
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="gh-repo">Repositório</Label>
                  <div className="flex items-center gap-2">
                    <span className="max-w-32 shrink-0 truncate text-sm text-muted-foreground">{data.conta} /</span>
                    <Input {...campo("repo")} pattern="[A-Za-z0-9_\-][A-Za-z0-9._\-]*" maxLength={100} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="gh-branch">Branch</Label>
                  <Input {...campo("branch")} pattern="[A-Za-z0-9][A-Za-z0-9._\/\-]*" maxLength={100} />
                </div>
              </div>
              <p className="flex items-center gap-2 text-xs text-muted-foreground"><LockIcon className="size-3.5 shrink-0" /> Sempre privado. Se o repositório não existir, a central cria.</p>
              <div className="space-y-2">
                <Label htmlFor="gh-mensagem">Mensagem do commit</Label>
                <Input {...campo("mensagem")} maxLength={500} />
              </div>
              <section className="space-y-2">
                <h3 className="text-sm font-medium">{data.total === 0 ? "Nada mudou desde a última vez" : data.total === 1 ? "1 arquivo vai" : data.total + " arquivos vão"}</h3>
                {data.total > 0 && (
                  <ul className="max-h-48 divide-y overflow-auto rounded-lg border text-sm">
                    {data.arquivos.map((a) => <li key={a.nome} className="flex gap-3 px-3 py-1.5"><span className={"w-12 shrink-0 text-xs leading-5 " + COR[a.tipo]}>{a.tipo}</span><span className="min-w-0 truncate" title={a.nome}>{a.nome}</span></li>)}
                    {data.total > data.arquivos.length && <li className="px-3 py-1.5 text-muted-foreground">e mais {data.total - data.arquivos.length}</li>}
                  </ul>
                )}
              </section>
            </form>
          )}
        {data && !pronto && !andamento && !error && (
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => mudar(false)}>Cancelar</Button>
            <Button type="submit" form="guardar-github">Enviar para o GitHub</Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
