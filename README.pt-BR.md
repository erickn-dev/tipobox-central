<div align="center">

<img src="central/public/favicon.svg" width="72" alt="">

# Central TipoBox

Crie, edite e publique sites no seu computador

[![Versão](https://img.shields.io/github/v/release/erickn-dev/tipobox-central?label=vers%C3%A3o&color=171717)](https://github.com/erickn-dev/tipobox-central/releases/latest)
![Windows e Linux](https://img.shields.io/badge/Windows%20e%20Linux-x64-171717)

**[Baixar a última versão](https://github.com/erickn-dev/tipobox-central/releases/latest)** · [Site](https://erickn-dev.github.io/tipobox/pt)

[English](README.md) · Português

</div>

Os sites são [TipoBox](https://github.com/erickn-dev/tipobox): PHP, com um painel em `/tb-admin` onde o dono troca textos, fotos e a ordem das seções. A central é o programa de quem faz esses sites.

| | | |
|---|---|---|
| <img src="central/public/modelos/saas.jpg" alt="Modelo SaaS"> | <img src="central/public/modelos/evento.jpg" alt="Modelo de evento"> | <img src="central/public/modelos/portfolio.jpg" alt="Modelo de portfólio"> |
| SaaS | Evento | Portfólio |

## O que faz

- **Cria** o site a partir de um modelo, já com banco e conteúdo de exemplo
- **Liga e desliga** cada site no computador
- **Deixa a IA trabalhar:** Claude Code, opencode, Cursor e outros programas com MCP criam e editam os sites
- **Guarda no GitHub**, em repositório privado, e traz de volta em outro computador
- **Gera o zip** que se instala sozinho na hospedagem, ou publica na Hostinger

## Instalar

| Sistema | Arquivo | Na primeira vez |
|---|---|---|
| Windows 10 ou mais novo | `.exe` | O app não tem assinatura paga e o Windows avisa: clique em "Mais informações" e "Executar assim mesmo" |
| Linux | `.AppImage` | Marque o arquivo como executável e abra |

No Windows, se faltar o PHP, a central oferece baixar o oficial. No Linux ele já vem junto. GitHub e Supabase são opcionais.

Depois disso, a central e o `/tb-admin` dos sites do seu computador se atualizam sozinhos.

## Desenvolver

A central usa as pastas `nucleo/` e `painel/` do outro repositório, ao lado de `central/`. Precisa de Git, Bun, Node 24, PHP 8.2 ou mais novo e Composer.

```bash
git clone https://github.com/erickn-dev/tipobox-central && cd tipobox-central
git clone https://github.com/erickn-dev/tipobox ../tipobox
cp -r ../tipobox/nucleo ../tipobox/painel .
(cd nucleo && composer install --no-dev)
(cd painel && bun install && bun run build)
cd central && bun install && bun run dev:navegador
```

| Pasta | O que é |
|---|---|
| [`central/`](central) | O app: Electron, TanStack Start e o executor em PHP |
| [`modelos/`](modelos) | Os modelos de site. Para criar um, leia a [especificação](modelos/ESPECIFICACAO.md) |

## Licença

[MIT](LICENSE). As bibliotecas de animação que vão nos modelos têm as próprias licenças: veja [`modelos/_base/tema/assets/vendor`](modelos/_base/tema/assets/vendor/LEIAME.md).
