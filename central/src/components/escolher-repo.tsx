import { useState } from "react"
import { useServerFn } from "@tanstack/react-start"
import { useQuery } from "@tanstack/react-query"
import { CheckIcon, GlobeIcon, LockIcon, PlusIcon } from "lucide-react"
import { verRepos } from "@/lib/api"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function useRepos(slug: string, ligado = true) {
  const ver = useServerFn(verRepos)
  return useQuery({ queryKey: ["repos", slug], queryFn: () => ver({ data: { slug } }), enabled: ligado, retry: false, staleTime: 30_000 })
}

/** Lista os repositórios da conta para selecionar. Digitar filtra, e um nome que não existe vira "criar". */
export function EscolherRepo({ slug, valor, onValor, soPrivados = false }: { slug: string; valor: string; onValor: (v: string) => void; soPrivados?: boolean }) {
  const { data, error } = useRepos(slug)
  const [busca, setBusca] = useState("")
  const texto = busca.trim()
  const lista = (data?.repos ?? []).filter((r) => !soPrivados || r.privado || r.nome === data?.guardado)
  const existe = (nome: string) => !!data?.repos.some((r) => r.nome.toLowerCase() === nome.toLowerCase())
  // O escolhido e o que guarda o projeto sobem
  const peso = (nome: string) => (nome === valor ? 0 : nome === data?.guardado ? 1 : 2)
  const vistos = lista.filter((r) => r.nome.toLowerCase().includes(texto.toLowerCase())).sort((a, b) => peso(a.nome) - peso(b.nome))
  const criar = texto ? (existe(texto) || !/^(?!\.)[A-Za-z0-9._-]{1,100}$/.test(texto) ? null : texto) : existe(valor) ? null : valor

  const linha = "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent aria-checked:bg-accent"
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor="gh-busca">Repositório</Label>
      <Input id="gh-busca" value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault() }} placeholder="Buscar ou digitar um nome novo" spellCheck={false} autoComplete="off" />
      {error ? <p role="alert" className="text-sm text-destructive">{error.message}</p> : (
        <div role="radiogroup" aria-label="Repositório" className="max-h-44 divide-y overflow-auto rounded-lg border">
          {criar && (
            <button type="button" role="radio" aria-checked={criar === valor} className={linha} onClick={() => onValor(criar)}>
              <PlusIcon className="size-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1 truncate">Criar {criar}</span>
              {criar === valor && <CheckIcon className="size-4 shrink-0" />}
            </button>
          )}
          {vistos.map((r) => (
            <button key={r.nome} type="button" role="radio" aria-checked={r.nome === valor} className={linha} onClick={() => onValor(r.nome)}>
              {r.privado ? <LockIcon className="size-4 shrink-0 text-muted-foreground" aria-label="Privado" /> : <GlobeIcon className="size-4 shrink-0 text-muted-foreground" aria-label="Público" />}
              <span className="min-w-0 flex-1 truncate">{r.nome}</span>
              {r.nome === data?.guardado && <span className="shrink-0 text-xs text-muted-foreground">projeto guardado aqui</span>}
              {r.nome === valor && <CheckIcon className="size-4 shrink-0" />}
            </button>
          ))}
          {!criar && vistos.length === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">Nenhum repositório com esse nome.</p>}
        </div>
      )}
    </div>
  )
}
