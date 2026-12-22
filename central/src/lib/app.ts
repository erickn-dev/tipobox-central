interface AppWindows {
  abrirPasta(qual: "site" | "zips", slug: string): Promise<void>
  escolherZip(): Promise<string | null>
  tema(tema: string): Promise<void>
  /** "Desligar" no ícone perto do relógio. Devolve como parar de ouvir. */
  aoPedirDesligar?(fn: (slugs: string[]) => void): () => void
  abrirConexoes(): Promise<void>
  atualizacao?: {
    ver(): Promise<Atualizacao | null>
    /** Confere agora, sem esperar a próxima hora. conferiu: false quando não deu para falar com o GitHub. */
    procurar(): Promise<{ conferiu: boolean; estado: Atualizacao }>
    instalar(): Promise<void>
    aoMudar(fn: (e: Atualizacao) => void): () => void
  }
}

/** Versão nova da central (app/atualizar.mjs). */
export interface Atualizacao { fase: "nada" | "baixando" | "pronta" | "erro"; versao: string | null; pct: number; instalada: string }

/** Só existe dentro do app (app/preload.cjs). No navegador é undefined. */
export const noApp = (globalThis as { tipobox?: AppWindows }).tipobox
