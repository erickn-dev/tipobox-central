import { useEffect, useState } from "react"
import { noApp, type Atualizacao } from "@/lib/app"
import { Button } from "@/components/ui/button"

/** Aviso no pé da barra lateral: versão nova baixando ou pronta para instalar. */
export function AvisoAtualizacao() {
  const [estado, setEstado] = useState<Atualizacao | null>(null)
  const [saindo, setSaindo] = useState(false)
  useEffect(() => {
    void noApp?.atualizacao?.ver().then(setEstado)
    return noApp?.atualizacao?.aoMudar(setEstado)
  }, [])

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
