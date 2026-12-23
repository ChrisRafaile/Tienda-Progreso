<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Datos ficticios para desarrollo, tomados de docs/domain:
 *   php artisan db:seed --class=DatosDeEjemploSeeder
 */
class DatosDeEjemploSeeder extends Seeder
{
    public static function archivo(): string
    {
        return base_path('../../docs/domain/repuestos-seed-sample.json');
    }

    public function run(): void
    {
        if (app()->isProduction()) {
            throw new RuntimeException('Son datos ficticios: no se cargan en producción.');
        }

        $datos = json_decode(file_get_contents(self::archivo()), true, flags: JSON_THROW_ON_ERROR);

        DB::transaction(function () use ($datos) {
            array_map($this->proveedor(...), $datos['suppliers']);

            $usuario = $this->usuarioDeCarga();
            foreach ($datos['parts'] as $pieza) {
                if (DB::table('repuestos')->where('sku', $pieza['sku'])->doesntExist()) {
                    $this->repuesto($pieza, $usuario);
                }
            }
        });
    }

    private function proveedor(array $proveedor): void
    {
        DB::table('proveedores')->insertOrIgnore([
            'ruc' => $proveedor['ruc'],
            'razon_social' => $proveedor['business_name'],
            'nombre_comercial' => $proveedor['trade_name'],
            'direccion' => $proveedor['address'],
            'contacto' => $proveedor['contact_name'],
            'telefono' => $proveedor['phone'],
            'correo' => $proveedor['email'],
            'dias_credito' => $proveedor['payment_terms_days'],
            'dias_entrega' => $proveedor['lead_time_days'],
        ]);
    }

    /** El kardex exige un usuario. Queda inactivo y con una clave que nadie conoce. */
    private function usuarioDeCarga(): int
    {
        return DB::table('usuarios')->where('usuario', 'carga-ejemplo')->value('id')
            ?? DB::table('usuarios')->insertGetId([
                'nombre' => 'Carga de ejemplo',
                'usuario' => 'carga-ejemplo',
                'password' => Hash::make(Str::random(40)),
                'rol' => 'almacenero',
                'activo' => false,
            ]);
    }

    private function repuesto(array $pieza, int $usuario): void
    {
        $id = DB::table('repuestos')->insertGetId([
            'sku' => $pieza['sku'],
            'nombre' => $pieza['name'],
            'marca_id' => $this->idDe('marcas', ['nombre' => $pieza['brand']]),
            'categoria_id' => $this->idDe('categorias', ['nombre' => $pieza['category']]),
            'ubicacion' => $pieza['shelf_location'],
            'precio_venta' => $pieza['price_pen'],
            'costo_promedio' => $pieza['cost_pen'],
            'stock_minimo' => $pieza['min_stock'],
        ]);

        $this->codigos($id, $pieza);
        $this->compatibilidades($id, $pieza['compatible_vehicles']);

        if ($pieza['stock'] > 0) {
            DB::table('movimientos_stock')->insert([
                'repuesto_id' => $id,
                'tipo' => 'saldo_inicial',
                'cantidad' => $pieza['stock'],
                'costo_unitario' => $pieza['cost_pen'],
                'usuario_id' => $usuario,
            ]);
        }
    }

    private function codigos(int $repuesto, array $pieza): void
    {
        $codigos = [['oem', $pieza['oem_code']]];
        foreach ($pieza['equivalents'] as $equivalente) {
            $codigos[] = ['alterno', $equivalente];
        }

        foreach ($codigos as [$tipo, $codigo]) {
            DB::table('repuesto_codigos')->insert(['repuesto_id' => $repuesto, 'tipo' => $tipo, 'codigo' => $codigo]);
        }
    }

    private function compatibilidades(int $repuesto, array $vehiculos): void
    {
        foreach ($vehiculos as $vehiculo) {
            [$desde, $hasta] = array_pad(explode('-', $vehiculo['year']), 2, null);

            DB::table('compatibilidades')->insert([
                'repuesto_id' => $repuesto,
                'vehiculo_id' => $this->idDe('vehiculos', [
                    'marca' => $vehiculo['brand'],
                    'modelo' => $vehiculo['model'],
                    'motor' => $vehiculo['engine'],
                    'anio_desde' => $desde,
                    'anio_hasta' => $hasta ?: null,
                ]),
            ]);
        }
    }

    private function idDe(string $tabla, array $valores): int
    {
        return DB::table($tabla)->where($valores)->value('id') ?? DB::table($tabla)->insertGetId($valores);
    }
}
