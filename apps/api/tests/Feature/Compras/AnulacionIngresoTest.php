<?php

namespace Tests\Feature\Compras;

use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Feature\Catalogo\ConRepuestos;
use Tests\TestCase;

class AnulacionIngresoTest extends TestCase
{
    use ConIngresos, ConRepuestos, RefreshDatabase;

    private const MOTIVO = ['motivo' => 'Escribí 5 en vez de 3'];

    /** Un repuesto con un ingreso rápido de 5 pendiente: [repuesto, ingreso]. */
    private function pendiente(): array
    {
        $repuesto = $this->crear()['id'];

        return [$repuesto, $this->ingresar($repuesto)->assertCreated()->json('ingreso.id')];
    }

    private function anular(int $ingreso, array $datos = self::MOTIVO, ?string $clave = 'anular-0001')
    {
        return $this->admin($clave)->postJson("/api/ingresos-rapidos/{$ingreso}/anulacion", $datos);
    }

    private function salida(int $repuesto, int $cantidad): void
    {
        DB::table('movimientos_stock')->insert([
            'repuesto_id' => $repuesto, 'tipo' => 'ajuste', 'cantidad' => -$cantidad,
            'motivo' => 'Salió del anaquel', 'usuario_id' => $this->usuario('admin')->id,
        ]);
    }

    public function test_descuenta_el_ingreso_completo_y_lo_saca_de_la_lista(): void
    {
        [$repuesto, $ingreso] = $this->pendiente();

        $this->anular($ingreso)->assertCreated()->assertExactJson(['stock_actual' => '0.000']);

        $fila = DB::table('movimientos_stock')->where('tipo', 'anulacion_ingreso')->sole();
        $this->assertSame(['-5.000', self::MOTIVO['motivo'], $ingreso], [$fila->cantidad, $fila->motivo, $fila->regulariza_id]);
        $this->admin(null)->getJson('/api/ingresos-rapidos')->assertOk()->assertJsonPath('total', 0);
        $rastro = DB::table('auditoria')->where('accion', 'ingreso.anulado')->sole();
        $this->assertSame([$ingreso, $fila->usuario_id], [$rastro->entidad_id, $rastro->usuario_id]);
        $this->assertEquals(['repuesto_id' => $repuesto, 'cantidad' => '5.000', 'motivo' => self::MOTIVO['motivo']], json_decode($rastro->datos, true));
    }

    public function test_no_anula_si_el_stock_quedaria_negativo(): void
    {
        [$repuesto, $ingreso] = $this->pendiente();
        $this->salida($repuesto, 2);

        $this->anular($ingreso)->assertStatus(422)->assertJsonPath(
            'message', 'No se puede anular: quedan 3 en stock y el ingreso fue de 5. Parte de esa mercadería ya salió.',
        );

        $this->assertSame('3.000', $this->stock($repuesto));
        $this->assertSame(0, DB::table('auditoria')->where('accion', 'ingreso.anulado')->count());
    }

    public function test_solo_lo_pendiente_se_anula_una_vez(): void
    {
        [, $anulado] = $this->pendiente();
        $this->anular($anulado)->assertCreated();
        $mensaje = 'Ese ingreso ya no está pendiente: se anuló o ya tiene factura.';

        $this->anular($anulado, clave: 'anular-0002')->assertStatus(422)->assertJsonPath('message', $mensaje);

        $repuesto = $this->crear()['id'];
        $facturado = $this->ingresar($repuesto, clave: 'envio-0002')->json('ingreso.id');
        $this->regularizar($facturado, $repuesto);
        $this->anular($facturado, clave: 'anular-0003')->assertStatus(422)->assertJsonPath('message', $mensaje);
        $this->assertSame(1, DB::table('movimientos_stock')->where('tipo', 'anulacion_ingreso')->count());
    }

    public function test_exige_motivo_y_clave_de_envio(): void
    {
        [$repuesto, $ingreso] = $this->pendiente();

        foreach ([[], ['motivo' => 'mal'], ['motivo' => '      ']] as $datos) {
            $this->anular($ingreso, $datos)->assertStatus(422)->assertJsonValidationErrors('motivo');
        }
        $this->anular($ingreso, clave: null)->assertStatus(400);

        $this->assertSame('5.000', $this->stock($repuesto));
    }

    public function test_repetir_el_envio_no_descuenta_dos_veces(): void
    {
        [$repuesto, $ingreso] = $this->pendiente();
        $this->ingresar($repuesto, clave: 'envio-0002')->assertCreated();

        $primera = $this->anular($ingreso)->assertCreated();
        $segunda = $this->anular($ingreso)->assertCreated()->assertHeader('Idempotency-Replayed', 'true');

        $this->assertSame($primera->json(), $segunda->json());
        $this->assertSame('5.000', $this->stock($repuesto));
    }

    public function test_se_puede_anular_en_un_repuesto_dado_de_baja(): void
    {
        [$repuesto, $ingreso] = $this->pendiente();
        $this->como('admin')->patchJson("/api/repuestos/{$repuesto}", ['activo' => false])->assertOk();

        $this->anular($ingreso)->assertCreated();
    }

    public function test_solo_el_admin_anula_y_solo_ingresos_rapidos(): void
    {
        [$repuesto, $ingreso] = $this->pendiente();
        $url = "/api/ingresos-rapidos/{$ingreso}/anulacion";

        $this->con(null)->postJson($url, self::MOTIVO)->assertUnauthorized();
        foreach (['almacenero', 'vendedor', 'contador'] as $rol) {
            $this->como($rol)->withHeader('Idempotency-Key', "anular-{$rol}")->postJson($url, self::MOTIVO)->assertForbidden();
        }
        $this->salida($repuesto, 1);
        $ajuste = DB::table('movimientos_stock')->where('tipo', 'ajuste')->value('id');
        $this->anular($ajuste)->assertNotFound();
        $this->anular(999999)->assertNotFound();
    }

    /** Aunque la aplicación fallara, la base no deja descontar de más ni dos veces. */
    public function test_la_base_exige_anular_el_ingreso_completo_del_mismo_repuesto(): void
    {
        [$repuesto, $ingreso] = $this->pendiente();
        $otro = $this->crear()['id'];
        $this->ingresar($otro, clave: 'envio-0002')->assertCreated();
        $fila = [
            'repuesto_id' => $repuesto, 'tipo' => 'anulacion_ingreso', 'cantidad' => -5, 'motivo' => 'Prueba directa',
            'regulariza_id' => $ingreso, 'usuario_id' => $this->usuario('admin')->id,
        ];
        $rechaza = function (array $cambios) use ($fila) {
            try {
                DB::transaction(fn () => DB::table('movimientos_stock')->insert([...$fila, ...$cambios]));
                $this->fail('La base aceptó '.json_encode($cambios));
            } catch (QueryException) {
                $this->addToAssertionCount(1);
            }
        };

        foreach ([['cantidad' => -4], ['repuesto_id' => $otro], ['motivo' => null], ['regulariza_id' => null]] as $cambios) {
            $rechaza($cambios);
        }
        DB::table('movimientos_stock')->insert($fila);
        $rechaza([]);
    }
}
