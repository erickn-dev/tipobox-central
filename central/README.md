# Central TipoBox

Cria os sites, roda no computador, registra os que estão no ar e gera o que sobe para a hospedagem. É um app de Windows e Linux (Electron). Nenhum site de cliente depende dela: o `/tb-admin` é outro programa, fica no site e é do cliente final.

A publicação de versões do `/tb-admin` não fica aqui: é `bin/tipobox lancar`.

## O que cada pessoa conecta (tela Conexões)

- **PHP:** o app procura um PHP 8.2+ que sirva. Se não achar, pede para baixar o oficial (conferido por sha256) e guarda só para ele. No Linux o PHP já vem no app.
- **Supabase (opcional):** só para a aba Produção, que acompanha os sites no ar. A central não tem login. Cada programador usa o próprio projeto; o app copia o SQL das tabelas. Só aceita a chave publicável.
- **IA:** a aba IA conecta o Claude Code, o opencode, o Cursor ou outro programa que aceite MCP em `/mcp` (`src/lib/ia.server.ts`), com uma chave guardada em `~/.tipobox-central/ia.json`. O conteúdo passa por `executor/conteudo.php`, com as validações do `/tb-admin`. Publicar, apagar site e GitHub ficam fora do alcance da IA.
- **GitHub (opcional):** login pelo programa oficial `gh`. "Guardar no GitHub" mostra o que mudou, deixa escolher repositório, branch e mensagem e só então envia, sempre para repositório privado (o padrão é `site-<slug>`), com tema, `tipobox.json`, textos e fotos. "Trazer do GitHub" recria o site em outro computador, com conta local nova. Banco, contas e `config.php` nunca vão. O envio nunca é forçado: se o GitHub tem algo que não está aqui, para e avisa.

## Site estático

"Gerar site estático" (`bin/tipobox estatico <slug> --url=https://...`) desenha cada página, segue os links e junta tudo num zip só com HTML, CSS, JS e fotos, para hospedagem sem PHP. O `/tb-admin` e formulários em PHP ficam de fora. O endereço pode ser um domínio ou um domínio com uma pasta.

Pela central dá para publicar direto no **GitHub Pages**: ela cria um repositório público só com o resultado (branch `main`), liga o Pages e espera o site entrar no ar. Num repositório que já existe, ela pergunta antes e põe o site numa branch separada (`site`), sem mexer no resto. "Tirar do ar" desliga o Pages e deixa privado o repositório criado para isso; num que já existia, remove só a branch `site`.

## Pastas no Windows

- `%USERPROFILE%\TipoBox\sites\<slug>`: os sites
- `%USERPROFILE%\TipoBox\zips\<slug>`: o último zip; os anteriores ficam em `antigos`
- `%APPDATA%\Central TipoBox`: conexões e o PHP baixado. Desinstalar não apaga os sites.

## Código

- `app/`: o Electron. `principal.mjs` (janela e conexões), `servidor.mjs` (servidor interno, só 127.0.0.1), `php.mjs`, `github.mjs`, `conexoes.*`
- `src/`: as telas (TanStack Start + shadcn). `src/lib/api.ts` são as ações, todas com `soLocal` (só a própria tela da central pode chamar); `sites.server.ts` liga e desliga os sites; `github.server.ts` guarda e traz.
- `executor/tipobox.php`: cria, importa, empacota e apaga sites. O mesmo no Windows e no Linux. `vps`, `lancar` e `lancar-central` só no Linux.

## Desenvolver

```bash
cp .env.example .env   # opcional: Supabase da aba Produção
bun install
bun run dev            # o app, numa janela do Windows
bun run dev:navegador  # só no navegador, http://localhost:3333
```

O `bun run dev` roda no WSL e usa o PHP, o `.env` e os sites de lá (`clientes/`). Mudou uma tela, ela atualiza na hora; mudou algo em `app/`, a janela reabre. F12 abre o inspetor.

## Versões e atualização

`bin/tipobox lancar-central 0.2.0 --notas="O que mudou"` envia o código para o repositório `erickn-dev/tipobox-central` com a tag `v0.2.0`. O GitHub Actions (`publico-central/.github/workflows/versao.yml`) pega o núcleo e o painel da última versão do `erickn-dev/tipobox`, monta o app para Windows e Linux, abre cada um para conferir e publica. Com `--ensaio`, só gera os arquivos.

O app instalado procura versão nova de hora em hora (`app/atualizar.mjs`), baixa sozinho e instala quando a pessoa clica em "Reiniciar e atualizar", com a janela do instalador na tela. O que roda os sites vai em dois arquivos e é aberto em `<dados>/motor` na primeira vez (`app/motor.mjs`), para instalar rápido. Depois, põe o banco de cada site local em dia. O `/tb-admin` e o núcleo não esperam o app: a última versão publicada é baixada, conferida pela assinatura e trocada na próxima abertura (`app/nucleo.mjs`). O `bun run dev` não se atualiza: ele já usa o código da pasta.

O app não tem assinatura digital, então o Windows mostra um aviso na primeira vez.
