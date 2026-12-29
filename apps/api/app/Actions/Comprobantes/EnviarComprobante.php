<?php

namespace App\Actions\Comprobantes;

use App\Models\Comprobante;
use App\Models\ConfiguracionEmpresa;
use App\Support\ClienteSunat;
use Greenter\Model\Response\BillResult;
use Greenter\Ws\Services\BillSender;
use Illuminate\Support\Facades\DB;
use Throwable;

use function Illuminate\Support\defer;

/** Manda a SUNAT un comprobante pendiente, anota lo que responde y lo archiva (ADR-08). */
class EnviarComprobante
{
    /** Minutos hasta el siguiente intento, según los que van; el último se repite. */
    private const ESPERAS = [5, 15, 60, 180, 360];

    public function __construct(private readonly ArchivarComprobante $archivar) {}

    public function __invoke(int $id): void
    {
        if (self::configurado() && $comprobante = $this->reservar($id)) {
            $this->anotar($comprobante, $this->enviar($comprobante));
        }
        ($this->archivar)($id);
    }

    /**
     * El primer intento, sin hacer esperar a quien cobra. Donde el hosting corta la CPU al responder
     * se apaga, y lo hace la tarea de reintentos.
     */
    public function alResponder(int $id): void
    {
        if (config('negocio.sunat_envio_al_responder')) {
            defer(fn () => $this($id));
        }
    }

    public static function configurado(): bool
    {
        return filled(config('negocio.sunat_usuario')) && filled(config('negocio.sunat_clave'));
    }

    /** Lo envía un solo proceso: el que consigue correr la fecha del siguiente intento. */
    private function reservar(int $id): ?Comprobante
    {
        $reservados = Comprobante::listosParaEnviar()->whereKey($id)->update([
            'proximo_intento_en' => now()->addMinutes(self::ESPERAS[0]),
            'intentos' => DB::raw('intentos + 1'), 'enviado_en' => now(),
        ]);

        return $reservados === 1 ? Comprobante::find($id) : null;
    }

    private function enviar(Comprobante $comprobante): ?BillResult
    {
        $ruc = ConfiguracionEmpresa::firstOrFail()->ruc;
        $envio = new BillSender;
        $envio->setClient(new ClienteSunat($ruc.config('negocio.sunat_usuario'), config('negocio.sunat_clave')));

        try {
            return $envio->send($comprobante->nombreArchivo($ruc), $comprobante->xml_firmado);
        } catch (Throwable $error) {
            // Una constancia ilegible: se anota como un intento fallido.
            report($error);

            return null;
        }
    }

    private function anotar(Comprobante $comprobante, ?BillResult $resultado): void
    {
        $constancia = $resultado?->getCdrResponse();
        $codigo = $constancia?->getCode() ?? $resultado?->getError()?->getCode();
        $textos = $constancia
            ? [$constancia->getDescription(), ...$constancia->getNotes()]
            : [$resultado?->getError()?->getMessage() ?? 'La respuesta de SUNAT no se pudo leer.'];
        $estado = $this->estado((string) $codigo, $constancia !== null, $constancia?->getNotes() ?? []);
        $espera = self::ESPERAS[min($comprobante->intentos, count(self::ESPERAS)) - 1];

        $comprobante->update([
            'estado_sunat' => $estado, 'cdr_codigo' => $codigo,
            'cdr_descripcion' => mb_substr(implode(' | ', $textos), 0, 1000),
            'cdr_zip' => $constancia ? base64_encode($resultado->getCdrZip()) : null,
            'respondido_en' => in_array($estado, ['aceptado', 'observado', 'rechazado']) ? now() : null,
            'proximo_intento_en' => $estado === 'pendiente' ? now()->addMinutes($espera) : null,
        ]);
    }

    /**
     * Con constancia, 0 es aceptado y desde 4000 observado; 2000 a 3999 es rechazo. El 1033 dice que
     * SUNAT ya lo tiene. Cualquier otra cosa no procesó el documento: se reintenta.
     */
    private function estado(string $codigo, bool $conConstancia, array $observaciones): string
    {
        $numero = is_numeric($codigo) ? (int) $codigo : -1;

        return match (true) {
            $conConstancia && $numero === 0 => $observaciones === [] ? 'aceptado' : 'observado',
            $conConstancia && $numero >= 4000 => 'observado',
            $numero >= 2000 && $numero < 4000 => 'rechazado',
            $numero === 1033 => 'enviado',
            default => 'pendiente',
        };
    }
}
