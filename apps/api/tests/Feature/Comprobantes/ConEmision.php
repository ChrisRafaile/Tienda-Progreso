<?php

namespace Tests\Feature\Comprobantes;

use Illuminate\Support\Facades\DB;
use Tests\Feature\Ventas\ConVentas;

/** Deja la tienda lista para emitir, con un certificado autofirmado creado al vuelo. */
trait ConEmision
{
    use ConVentas;

    private static ?string $pem = null;

    private string $certificado;

    private function activarEmision(): void
    {
        $this->certificado = tempnam(sys_get_temp_dir(), 'cert');
        file_put_contents($this->certificado, self::$pem ??= self::autofirmado());
        config(['negocio.sunat_certificado' => $this->certificado]);

        DB::table('configuracion_empresa')->insert([
            'ruc' => '20000001016', 'razon_social' => 'Repuestos de Ejemplo E.I.R.L.', 'nombre_comercial' => 'Tienda de Ejemplo',
            'direccion_fiscal' => 'Av. de Ejemplo 101', 'ubigeo' => '150101',
        ]);
        foreach ([['01', 'F001'], ['03', 'B001']] as [$tipo, $serie]) {
            DB::table('series_comprobante')->insert(['ambiente' => 'beta', 'tipo' => $tipo, 'serie' => $serie]);
        }
    }

    private static function autofirmado(): string
    {
        $clave = openssl_pkey_new(['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
        $solicitud = openssl_csr_new(['commonName' => 'Certificado de prueba'], $clave);
        openssl_x509_export(openssl_csr_sign($solicitud, null, $clave, 2), $certificado);
        openssl_pkey_export($clave, $privada);

        return $privada.$certificado;
    }

    protected function tearDown(): void
    {
        if (isset($this->certificado) && is_file($this->certificado)) {
            unlink($this->certificado);
        }
        parent::tearDown();
    }

    private function cliente(string $tipo, ?string $numero, string $nombre = 'Cliente de Ejemplo'): int
    {
        return DB::table('clientes')->insertGetId(['tipo_documento' => $tipo, 'numero_documento' => $numero, 'nombre' => $nombre]);
    }

    /** Una venta de una unidad a ese precio, pagada con Yape. */
    private function cobrar(int $repuesto, string $precio, array $extra = [], ?string $clave = null)
    {
        return $this->envio('/api/ventas', [
            'lineas' => [$this->item($repuesto, 1, $precio)], 'pagos' => [$this->pago('yape', $precio)], ...$extra,
        ], $clave);
    }

    private function ultimo(string $serie): int
    {
        return (int) DB::table('series_comprobante')->where('serie', $serie)->value('ultimo_numero');
    }
}
