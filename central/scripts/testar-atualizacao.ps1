# GitHub Actions (Windows): instala a versão pública atual, cria um site ligado a ela e atualiza para a que acabou de ser gerada,
# do jeito que o app faz. Falha se a central não voltar sozinha ou se o site perder os arquivos.
$ErrorActionPreference = "Stop"
$programa = "$env:LOCALAPPDATA\Programs\tipobox-central"
$sites = "$env:USERPROFILE\TipoBox\sites"
$motor = "$env:APPDATA\Central TipoBox\motor"

# Mostra quando cada etapa começa, para saber onde o tempo vai
$etapas = [ordered]@{
  "pasta antiga saiu do caminho" = { Test-Path "$programa.antigo" }
  "abrindo o pacote"             = { Test-Path "$env:TEMP\ns*.tmp\7z-out\*" }
  "copiando para o lugar"        = { (Test-Path "$env:TEMP\ns*.tmp\7z-out\resources") -and (Test-Path "$programa\*.pak") }
  "app abriu"                    = { Get-Process "Central TipoBox" -ErrorAction SilentlyContinue | Where-Object { $_.StartTime -gt $script:inicio } }
  "motor pronto"                 = { (Get-Item "$motor\.versao" -ErrorAction SilentlyContinue).LastWriteTime -gt $script:inicio }
}
function Esperar($oque, $segundos, $teste) {
  $t = [Diagnostics.Stopwatch]::StartNew()
  $script:inicio = Get-Date
  $vistas = @{}
  while ($t.Elapsed.TotalSeconds -lt $segundos) {
    foreach ($e in $etapas.Keys) { if (-not $vistas[$e] -and (& $etapas[$e])) { $vistas[$e] = 1; Write-Host ("  {0,5:n0} s  {1}" -f $t.Elapsed.TotalSeconds, $e) } }
    if (& $teste) { Write-Host ("{0}: {1:n0} s" -f $oque, $t.Elapsed.TotalSeconds); return }
    Start-Sleep -Milliseconds 500
  }
  Get-Process | Where-Object { $_.Name -match "TipoBox" } | Format-Table Name, Id, StartTime
  throw "$oque não aconteceu em $segundos s"
}
function Responde { try { (Invoke-WebRequest http://127.0.0.1:47333/ -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 } catch { $false } }
function Versao { if (Test-Path "$programa\resources\app\package.json") { (Get-Content "$programa\resources\app\package.json" | ConvertFrom-Json).version } }

$novo = (Get-Item app-dist\saida\Central-TipoBox-*.exe)[0].FullName
$versaoNova = (Get-Content package.json | ConvertFrom-Json).version

gh release download --repo erickn-dev/tipobox-central --pattern "*.exe" --dir antiga
$antigo = (Get-Item antiga\*.exe)[0].FullName
Start-Process $antigo "/S"
Esperar "Instalar a versão publicada" 600 { (Test-Path "$programa\Central TipoBox.exe") -and (Test-Path "$programa\Uninstall Central TipoBox.exe") -and -not (Get-Process -Name "Central-TipoBox-*" -ErrorAction SilentlyContinue) }
Write-Host "Versão de antes: $(Versao)"

# Site como os que a versão antiga criava, com atalhos para onde o motor dela fica
$alvo = if (Test-Path "$programa\resources\motor") { "$programa\resources\motor" } else { $motor }
New-Item -ItemType Directory -Force "$sites\teste" | Out-Null
New-Item -ItemType Directory -Force "$alvo\nucleo", "$alvo\painel\dist" | Out-Null
New-Item -ItemType Junction "$sites\teste\tipobox" -Target "$alvo\nucleo" | Out-Null
New-Item -ItemType Junction "$sites\teste\tb-admin" -Target "$alvo\painel\dist" | Out-Null
Set-Content "$sites\teste\tipobox.json" '{"site":{"nome":"Teste","url":"http://localhost:8099"},"tipos":{}}'

# /S é como a 0.2.1 chama; as novas chamam sem ele
Start-Process $novo "--updated", "/S", "--force-run"
Esperar "Atualizar e abrir sozinha" 420 { (Versao) -eq $versaoNova -and (Responde) }
foreach ($a in "tipobox\bootstrap.php", "tb-admin\index.html", "tipobox.json") {
  if (-not (Test-Path "$sites\teste\$a")) { throw "O site perdeu $a" }
}
if ((Get-Item "$sites\teste\tipobox").Target -notmatch "Central TipoBox") { throw "O atalho do site não foi trocado" }
Write-Host "Site inteiro depois de atualizar."

# De novo, com a central aberta e do jeito novo: é o que toda atualização daqui para frente vai fazer
$antes = (Get-Process "Central TipoBox" | Sort-Object StartTime)[0].StartTime
Start-Process $novo "--updated", "--force-run"
Esperar "Atualizar outra vez" 420 { $p = Get-Process "Central TipoBox" -ErrorAction SilentlyContinue | Sort-Object StartTime; $p -and $p[0].StartTime -gt $antes -and (Responde) }
Esperar "Apagar a versão antiga" 90 { -not (Test-Path "$programa.antigo") }
"{0:n0} MB instalados" -f ((Get-ChildItem $programa -Recurse -File | Measure-Object Length -Sum).Sum / 1MB)
