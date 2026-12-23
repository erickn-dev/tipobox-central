// Aberto pelo menu do Linux, a saída de texto do app pode já estar fechada. Sem isto, qualquer console.* derruba o app com "write EPIPE".
// Importar antes de tudo em cada processo (principal.mjs e servidor.mjs).
for (const s of [process.stdout, process.stderr]) s.on("error", () => {})
