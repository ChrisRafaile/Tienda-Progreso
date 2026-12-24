<?php

namespace Tests\Feature\Inventario;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Feature\Catalogo\ConRepuestos;
use Tests\Feature\Compras\ConCompras;
use Tests\TestCase;

class AjustesTest extends TestCase
{
    use ConCompras, ConRepuestos, RefreshDatabase;

    private const MOTIVO = 'Se rompió en el anaquel';

    private function ajustar(int $repuesto, array $datos = [], ?string $clave = null): TestResponse
    {
        return $this->admin($clave ?? $this->clave())
            ->postJson("/api/repuestos/{$repuesto}/ajustes", ['sentido' => 'salida', 'cantidad' => 3, 'motivo' => self::MOTIVO, ...$datos]);
    }

    /** Un repuesto con 10 unidades compradas a 8 soles. */
    private function conDiez(): int
    {
        $repuesto = $this->crear()['id'];
        $this->conStock($repuesto, '10', '8');

        return $repuesto;
    }

    private function ajustes(int $repuesto): array
    {
        return DB::table('movimientos_stock')->where('repuesto_id', $repuesto)->where('tipo', 'ajuste')
            ->orderBy('id')->pluck('cantidad')->all();
    }

    public function test_una_salida_descuenta_y_queda_el_motivo(): void
    {
        $repuesto = $this->conDiez();

        $this->ajustar($repuesto)->assertCreated()->assertJsonPath('stock_actual', '7.000');

        $this->assertSame('7.000', $this->stock($repuesto));
        $this->assertSame(['-3.000'], $this->ajustes($repuesto));
        $this->assertDatabaseHas('movimientos_stock', ['repuesto_id' => $repuesto, 'motivo' => self::MOTIVO]);
        $this->assertDatabaseHas('auditoria', ['accion' => 'stock.ajustado', 'entidad_id' => $repuesto]);
    }

    public function test_una_entrada_suma_sin_tocar_el_costo(): void
    {
        $repuesto = $this->conDiez();

        $this->ajustar($repuesto, ['sentido' => 'entrada', 'cantidad' => '2.5'])->assertCreated()
            ->assertJsonPath('stock_actual', '12.500');

        $this->assertSame(['2.500'], $this->ajustes($repuesto));
        $this->assertSame('8.0000', $this->promedio($repuesto));
    }

    public function test_no_deja_el_stock_en_negativo(): void
    {
        $repuesto = $this->conDiez();

        $this->ajustar($repuesto, ['cantidad' => '10.001'])->assertUnprocessable()
            ->assertJsonPath('errors.cantidad.0', 'No alcanza: en el sistema hay 10.');
        $this->assertSame([], $this->ajustes($repuesto));

        $this->ajustar($repuesto, ['cantidad' => 10])->assertCreated()->assertJsonPath('stock_actual', '0.000');
    }

    public function test_repetir_el_envio_no_ajusta_dos_veces(): void
    {
        $repuesto = $this->conDiez();

        $primera = $this->ajustar($repuesto, clave: 'ajuste-0001')->assertCreated()->json();
        $this->ajustar($repuesto, clave: 'ajuste-0001')->assertCreated()->assertExactJson($primera);

        $this->assertSame(['-3.000'], $this->ajustes($repuesto));
    }

    public function test_sin_clave_de_envio_no_entra(): void
    {
        $repuesto = $this->conDiez();

        $this->admin(null)->postJson("/api/repuestos/{$repuesto}/ajustes", ['sentido' => 'salida', 'cantidad' => 1, 'motivo' => self::MOTIVO])
            ->assertStatus(400);

        $this->assertSame([], $this->ajustes($repuesto));
    }

    public function test_solo_el_admin_ajusta(): void
    {
        $repuesto = $this->conDiez();

        foreach (['almacenero', 'vendedor', 'contador'] as $rol) {
            $this->como($rol)->withHeader('Idempotency-Key', $this->clave())
                ->postJson("/api/repuestos/{$repuesto}/ajustes", ['sentido' => 'entrada', 'cantidad' => 1, 'motivo' => self::MOTIVO])
                ->assertForbidden();
        }

        $this->assertSame([], $this->ajustes($repuesto));
    }

    public function test_exige_sentido_cantidad_y_motivo(): void
    {
        $repuesto = $this->conDiez();

        $this->ajustar($repuesto, ['sentido' => '', 'cantidad' => 0, 'motivo' => '    ab   '])
            ->assertUnprocessable()->assertJsonValidationErrors(['sentido', 'cantidad', 'motivo']);
        $this->ajustar($repuesto, ['sentido' => 'otro', 'cantidad' => 7501234567890])
            ->assertUnprocessable()->assertJsonValidationErrors(['sentido', 'cantidad']);

        $this->assertSame([], $this->ajustes($repuesto));
    }

    public function test_tambien_corrige_lo_que_quedo_de_un_repuesto_de_baja(): void
    {
        $repuesto = $this->conDiez();
        DB::table('repuestos')->where('id', $repuesto)->update(['activo' => false]);

        $this->ajustar($repuesto, ['cantidad' => 10])->assertCreated()->assertJsonPath('stock_actual', '0.000');
    }
}
