; Atualizar rápido e à vista. O padrão do electron-builder roda o desinstalador antigo, que move arquivo por arquivo
; e leva minutos. Aqui a pasta antiga só muda de nome, e quem apaga é o app novo, já aberto (app/principal.mjs).

; O app até a 0.2.1 chama o instalador escondido (/S). Atualizando, a janela com o andamento aparece sempre.
!macro customInit
  ${if} ${isUpdated}
  ${andIf} ${Silent}
    SetSilent normal
  ${endIf}
!macroend

!ifndef BUILD_UNINSTALLER
; O electron-builder só inclui estes dois quando a macro abaixo não existe
!include "getProcessInfo.nsh"
Var pid
!macro customCheckAppRunning
  Var /GLOBAL tbTrocada
  Var /GLOBAL tbVez
  StrCpy $tbTrocada "0"
  StrCpy $tbVez 0
  ${if} ${isUpdated}
  ${andIf} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    ; O instalador começa com a pasta do programa aberta, e assim ela não muda de nome
    SetOutPath $PLUGINSDIR
    RMDir /r "$INSTDIR.antigo"
    ; Enquanto o app fecha, o Windows não deixa: insiste, e com 5 s fecha ele à força
    ${do}
      ClearErrors
      Rename "$INSTDIR" "$INSTDIR.antigo"
      ${ifNot} ${Errors}
        StrCpy $tbTrocada "1"
        ${exitDo}
      ${endIf}
      IntOp $tbVez $tbVez + 1
      ${if} $tbVez == 10
        nsExec::Exec `"$CmdPath" /C taskkill /F /IM "${APP_EXECUTABLE_FILENAME}" /FI "USERNAME eq %USERNAME%"`
        Pop $0
      ${endIf}
      Sleep 500
    ${loopUntil} $tbVez > 30
    ClearErrors
  ${endIf}

  ${if} $tbTrocada == "1"
    ; Sem este registro o instalador não procura a versão antiga. Ele é escrito de novo no fim
    DeleteRegValue SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY}" UninstallString
    !ifdef UNINSTALL_REGISTRY_KEY_2
      DeleteRegValue SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY_2}" UninstallString
    !endif
    ClearErrors
    CreateDirectory "$INSTDIR"
  ${else}
    !insertmacro IS_POWERSHELL_AVAILABLE
    !insertmacro _CHECK_APP_RUNNING
  ${endIf}
!macroend
!endif
