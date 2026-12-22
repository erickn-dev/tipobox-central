import { useState } from "react"
import { Link } from "@tanstack/react-router"
import { ArrowLeftIcon, ChevronDownIcon, CloudUploadIcon, EllipsisIcon, ExternalLinkIcon, FileArchiveIcon, FileCodeIcon, FolderIcon, GlobeOffIcon, LayoutDashboardIcon, PlayIcon, RocketIcon, ServerIcon, SquareIcon, Trash2Icon } from "lucide-react"
import { useNoAr } from "@/components/botao-no-ar"
import { ApagarSite } from "@/components/apagar-site"
import { GuardarGithub } from "@/components/guardar-github"
import { GerarEstatico } from "@/components/gerar-estatico"
import { FaixaGithub, TirarDoAr, useNoGithub } from "@/components/no-github"
import { GerarZip } from "@/components/gerar-zip"
import { InstalarVps } from "@/components/instalar-vps"
import { PublicarHostinger } from "@/components/publicar-hostinger"
import { noApp } from "@/lib/app"
import { Giro } from "@/components/giro"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

interface Props { slug: string; nome: string; url: string; noAr: boolean; local: boolean; dominio: string | null }

/** Topo da página do site: abrir à esquerda da ação principal (Publicar); o que é raro fica nos três pontos. */
export function CabecalhoSite({ slug, nome, url, noAr, local, dominio }: Props) {
  const [janela, setJanela] = useState<"hostinger" | "zip" | "estatico" | "github" | "tirar" | "vps" | "apagar" | null>(null)
  const { ocupado, alternar } = useNoAr(slug, noAr)
  const controle = (qual: NonNullable<typeof janela>) => ({ aberto: janela === qual, onAberto: (v: boolean) => setJanela(v ? qual : null) })
  const pages = useNoGithub(slug)?.pages
  const base = url.replace(/\/$/, "")

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
      <div className="flex min-w-0 items-center gap-2">
        <Button variant="ghost" size="icon" render={<Link to="/" />} aria-label="Voltar"><ArrowLeftIcon /></Button>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold">{nome}</h1>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            {local && (
              <span className="flex shrink-0 items-center gap-1.5 text-foreground">
                <span className={"size-2 rounded-full " + (noAr ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                {noAr ? "Ligado" : "Desligado"}
              </span>
            )}
            <span className="truncate">{slug}</span>
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {local && !noAr ? (
          <Button variant="outline" onClick={alternar} disabled={ocupado}>{ocupado ? <Giro /> : <PlayIcon />} Ligar</Button>
        ) : (
          <>
            <Button variant="outline" render={<a href={base} target="_blank" rel="noopener" />}><ExternalLinkIcon /> Ver site</Button>
            <Button variant="outline" render={<a href={base + "/tb-admin"} target="_blank" rel="noopener" />}><LayoutDashboardIcon /> Painel</Button>
          </>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button />}><RocketIcon /> Publicar <ChevronDownIcon /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={() => setJanela("hostinger")}><RocketIcon /> Publicar na Hostinger</DropdownMenuItem>
            {/* Precisa do terminal do Linux: no app do Windows ainda não */}
            {!noApp && <DropdownMenuItem onClick={() => setJanela("vps")}><ServerIcon /> Instalar numa VPS</DropdownMenuItem>}
            <DropdownMenuItem onClick={() => setJanela("zip")}><FileArchiveIcon /> Gerar zip</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setJanela("estatico")}><FileCodeIcon /> Site estático (grátis)</DropdownMenuItem>
            {pages && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => setJanela("tirar")}><GlobeOffIcon /> Tirar do GitHub Pages</DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Mais opções" title="Mais opções" />}>{ocupado && noAr ? <Giro /> : <EllipsisIcon />}</DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {local && noAr && (
              <>
                <DropdownMenuItem onClick={alternar} disabled={ocupado}><SquareIcon /> Desligar site local</DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem onClick={() => setJanela("github")}><CloudUploadIcon /> Guardar no GitHub</DropdownMenuItem>
            <DropdownMenuSeparator />
            {noApp && (
              <>
                <DropdownMenuItem onClick={() => noApp!.abrirPasta("site", slug)}><FolderIcon /> Abrir pasta do site</DropdownMenuItem>
                <DropdownMenuItem onClick={() => noApp!.abrirPasta("zips", slug)}><FileArchiveIcon /> Abrir pasta dos zips</DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem variant="destructive" onClick={() => setJanela("apagar")}><Trash2Icon /> Apagar site local</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <FaixaGithub slug={slug} onGuardar={() => setJanela("github")} onTirar={() => setJanela("tirar")} />

      <TirarDoAr slug={slug} {...controle("tirar")} />
      <GuardarGithub slug={slug} {...controle("github")} />
      <PublicarHostinger slug={slug} nome={nome} dominioAtual={dominio} {...controle("hostinger")} />
      <GerarZip slug={slug} nome={nome} {...controle("zip")} />
      <GerarEstatico slug={slug} {...controle("estatico")} onTirar={() => setJanela("tirar")} />
      <InstalarVps slug={slug} {...controle("vps")} />
      <ApagarSite slug={slug} temProducao={!!dominio} {...controle("apagar")} />
    </header>
  )
}
