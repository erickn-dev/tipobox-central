import { useEffect, useState } from "react"
import { noApp, type Atualizacao } from "@/lib/app"
import { Giro } from "@/components/giro"
import { Button } from "@/components/ui/button"

/** null fora do app instalado, que é quem se atualiza. */
function useAtualizacao() {
  const [estado, setEstado] = useState<Atualizacao | null>(null)
  useEffect(() => {
    void noApp?.atualizacao?.ver().then(setEstado)
    return noApp?.atualizacao?.aoMudar(setEstado)
  }, [])
  return estado
}

/** Em Configurações: a versão instalada e o botão para procurar outra. Baixar e instalar seguem no aviso da barra lateral. */
export function ProcurarAtualizacao() {
  const estado = useAtualizacao()
  const [procurando, setProcurando] = useState(false)
  const [resposta, setResposta] = useState<string | null>(null)
  if (!estado) return null

  async function procurar() {
    setProcurando(true)
    setResposta(null)
    const r = await noApp?.atualizacao?.procurar().catch(() => null)
    setProcurando(false)
    if (!r?.conferiu) setResposta("Não consegui conferir. Veja a internet e tente de novo.")
    else if (r.estado.fase === "nada") setResposta("Você já tem a versão mais nova.")
  }

  const texto = estado.fase === "baixando" ? `Baixando a versão ${estado.versao}: ${estado.pct}%`
    : estado.fase === "pronta" ? `Versão ${estado.versao} pronta. Instale pelo aviso na barra lateral.`
    : resposta ?? (estado.fase === "erro" ? `A versão ${estado.versao} não instalou.` : "A central também procura sozinha de hora em hora.")
  return (
    <section className="mb-6 flex items-center justify-between gap-4 rounded-xl border p-5">
      <div>
        <h2 className="font-medium">Central {estado.instalada}</h2>
        <p role="status" className="text-sm text-muted-foreground">{texto}</p>
      </div>
      {(estado.fase === "nada" || estado.fase === "erro") && (
        <Button variant="outline" size="sm" disabled={procurando} onClick={procurar}>{procurando && <Giro />} Procurar atualização</Button>
      )}
    </section>
  )
}

/** Aviso no pé da barra lateral: versão nova baixando ou pronta para instalar. */
export function AvisoAtualizacao() {
  const estado = useAtualizacao()
  const [saindo, setSaindo] = useState(false)

  if (!estado || estado.fase === "nada") return null
  if (estado.fase === "baixando") {
    return (
      <div className="space-y-2 border-t p-3 text-xs text-muted-foreground">
        <p className="flex justify-between"><span>Baixando a versão {estado.versao}</span><span className="tabular-nums">{estado.pct}%</span></p>
        <div role="progressbar" aria-label="Baixando a atualização" aria-valuenow={estado.pct} aria-valuemin={0} aria-valuemax={100} className="h-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-[width]" style={{ width: estado.pct + "%" }} />
        </div>
      </div>
    )
  }
  if (estado.fase === "erro") {
    return (
      <div className="space-y-2 border-t p-3 text-sm" role="alert">
        <p className="font-medium">A versão {estado.versao} não instalou</p>
        <p className="text-xs text-muted-foreground">A central tenta de novo em uma hora. Se preferir, baixe e instale por cima: os sites ficam.</p>
        <Button size="sm" variant="outline" className="w-full" nativeButton={false} render={<a href="https://github.com/erickn-dev/tipobox-central/releases/latest" target="_blank" rel="noopener" />}>Baixar pelo site</Button>
      </div>
    )
  }
  return (
    <div className="space-y-2 border-t p-3 text-sm" role="status">
      <p className="font-medium">Versão {estado.versao} pronta</p>
      <p className="text-xs text-muted-foreground">A central fecha, instala e abre sozinha. Os sites ficam como estão.</p>
      <Button size="sm" className="w-full" disabled={saindo} onClick={() => { setSaindo(true); void noApp?.atualizacao?.instalar().catch(() => setSaindo(false)) }}>
        {saindo ? "Reiniciando…" : "Reiniciar e atualizar"}
      </Button>
    </div>
  )
}
