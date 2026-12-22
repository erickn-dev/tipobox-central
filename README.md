<div align="center">

<img src="central/public/favicon.svg" width="72" alt="">

# TipoBox Central

Create, edit and publish websites from your computer

[![Version](https://img.shields.io/github/v/release/erickn-dev/tipobox-central?label=version&color=171717)](https://github.com/erickn-dev/tipobox-central/releases/latest)
![Windows and Linux](https://img.shields.io/badge/Windows%20and%20Linux-x64-171717)

**[Download the latest version](https://github.com/erickn-dev/tipobox-central/releases/latest)** · [Website](https://erickn-dev.github.io/tipobox/)

English · [Português](README.pt-BR.md)

</div>

The sites are [TipoBox](https://github.com/erickn-dev/tipobox): PHP, with a panel at `/tb-admin` where the owner changes text, photos and the order of the sections. Central is the program for whoever builds those sites.

| | | |
|---|---|---|
| <img src="central/public/modelos/saas.jpg" alt="SaaS template"> | <img src="central/public/modelos/evento.jpg" alt="Event template"> | <img src="central/public/modelos/portfolio.jpg" alt="Portfolio template"> |
| SaaS | Event | Portfolio |

## What it does

- **Creates** the site from a template, with a database and sample content
- **Turns each site on and off** on your computer
- **Lets AI do the work:** Claude Code, opencode, Cursor and other programs with MCP create and edit the sites
- **Saves to GitHub**, in a private repository, and brings the site back on another computer
- **Generates the zip** that installs itself on your hosting, or publishes to Hostinger

## Install

| System | File | The first time |
|---|---|---|
| Windows 10 or later | `.exe` | The app has no paid signature, so Windows shows a warning: click "More info" and "Run anyway" |
| Linux | `.AppImage` | Mark the file as executable and open it |

On Windows, if PHP is missing, Central offers to download the official one. On Linux it is included. GitHub and Supabase are optional.

After that, Central and the `/tb-admin` of the sites on your computer update themselves.

The interface is in Portuguese.

## Develop

Central uses the `nucleo/` and `painel/` folders from the other repository, next to `central/`. You need Git, Bun, Node 24, PHP 8.2 or later and Composer.

```bash
git clone https://github.com/erickn-dev/tipobox-central && cd tipobox-central
git clone https://github.com/erickn-dev/tipobox ../tipobox
cp -r ../tipobox/nucleo ../tipobox/painel .
(cd nucleo && composer install --no-dev)
(cd painel && bun install && bun run build)
cd central && bun install && bun run dev:navegador
```

| Folder | What it is |
|---|---|
| [`central/`](central) | The app: Electron, TanStack Start and the PHP executor |
| [`modelos/`](modelos) | The site templates. To create one, read the [specification](modelos/ESPECIFICACAO.md) (in Portuguese) |

## License

[MIT](LICENSE). The animation libraries that ship with the templates have their own licenses: see [`modelos/_base/tema/assets/vendor`](modelos/_base/tema/assets/vendor/LEIAME.md).
