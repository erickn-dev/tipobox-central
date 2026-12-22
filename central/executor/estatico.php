<?php
declare(strict_types=1);

// Desenha uma página do site como o visitante veria e escreve o resultado. O executor chama uma vez por página
// (comando "estatico"), porque o tema pode guardar coisas em variáveis de uma página para outra.
// Uso: php estatico.php <raiz-do-site> </caminho>. Na saída de erro vai "@status 200".
if (PHP_SAPI !== 'cli') {
    exit(1);
}
[$_, $raiz, $caminho] = $argv + [null, null, null];
define('TB_RAIZ', realpath((string) $raiz));
$_SERVER['REQUEST_METHOD'] = 'GET';
$_SERVER['REQUEST_URI'] = implode('/', array_map('rawurlencode', explode('/', (string) $caminho)));
$_GET = ['estatico' => '1']; // com parâmetro, o tema não usa nem grava o cache de páginas
$_COOKIE = [];
require TB_RAIZ . '/tipobox/bootstrap.php';

// Aviso do PHP não pode ir parar dentro da página (sites locais mostram os erros na tela)
set_error_handler(function (int $n, string $msg, string $arq, int $linha): bool {
    if (error_reporting() & $n) {
        fwrite(STDERR, "@aviso {$msg} em " . basename($arq) . ":{$linha}\n");
    }
    return true;
});
http_response_code(200);
ob_start();
register_shutdown_function(function (): void {
    $erro = error_get_last();
    $fatal = $erro && in_array($erro['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true);
    $html = (string) ob_get_clean();
    fwrite(STDERR, '@status ' . ($fatal ? 500 : http_response_code()) . "\n");
    $fatal || print($html);
});
TipoBox\App::rodar();
