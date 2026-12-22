; O app até a 0.2.1 chama o instalador escondido (/S). Atualizando, a janela com o andamento aparece sempre.
!macro customInit
  ${if} ${isUpdated}
  ${andIf} ${Silent}
    SetSilent normal
  ${endIf}
!macroend
