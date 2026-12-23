<?php

namespace Tests\Feature\Compras;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Feature\Catalogo\ConRepuestos;
use Tests\TestCase;

class AnulacionCompraTest extends TestCase
{
    use ConCompras, ConRepuestos, RefreshDatabase;

    public function test_deja_el_stock_y_el_costo_como_antes_y_libera_el_documento(): void
    {
        $repuesto = $this->crear()['id'];
        $this->conStock($repuesto, '10', '5');
        $lineas = [$this->linea($repuesto, 10, 100)];
        $compra = $this->borrador($lineas);
        $this->registrar($compra)->assertOk();
        // Aunque ya se haya vendido parte, el costo vuelve al de antes.
        $this->salida($repuesto, 4);

        $this->anularCompra($compra)->assertOk()->assertJsonPath('compra.estado', 'anulada');

        $this->assertSame(['6.000', '5.0000'], [$this->stock($repuesto), $this->promedio($repuesto)]);
        $this->assertSame('-10.000', DB::table('movimientos_stock')->where('tipo', 'anulacion_compra')->value('cantidad'));
        $this->assertSame(1, DB::table('auditoria')->where('accion', 'compra.anulada')->count());
        $this->crearCompra($lineas)->assertCreated();
    }

    public function test_el_ingreso_rapido_que_cubria_vuelve_a_estar_pendiente(): void
    {
        $repuesto = $this->crear()['id'];
        $ingreso = $this->ingresar($repuesto)->json('ingreso.id');
        $compra = $this->borrador([$this->linea($repuesto, 8, 10)]);
        $this->registrar($compra, ['regularizar' => [$ingreso]])->assertOk();

        $this->anularCompra($compra)->assertOk();

        $this->assertSame('5.000', $this->stock($repuesto));
        $this->admin(null)->getJson('/api/ingresos-rapidos')->assertJsonPath('total', 1)
            ->assertJsonPath('ingresos.0.cantidad', '5.000')
            ->assertJsonPath('ingresos.0.motivo', 'Vuelve a estar pendiente: se anuló la compra F001-123.');
    }

    public function test_no_anula_si_ya_salio_tanto_que_quedaria_negativo(): void
    {
        $repuesto = $this->crear(['nombre' => 'Correa de prueba'])['id'];
        $compra = $this->borrador([$this->linea($repuesto, 10, 1)]);
        $this->registrar($compra)->assertOk();
        $this->salida($repuesto, 8);

        $this->anularCompra($compra)->assertStatus(422)->assertJsonPath(
            'message', 'No se puede anular: de Correa de prueba quedan 2 en stock y la compra trajo 10. Parte ya salió.',
        );

        $this->assertSame('2.000', $this->stock($repuesto));
        $this->assertSame('registrada', DB::table('compras')->value('estado'));
    }

    public function test_con_una_compra_posterior_quita_solo_su_parte_del_costo(): void
    {
        $repuesto = $this->crear()['id'];
        $primera = $this->borrador([$this->linea($repuesto, 10, 10)]);
        $this->registrar($primera)->assertOk();
        $segunda = $this->borrador([$this->linea($repuesto, 10, 20)], ['numero' => '124']);
        $this->registrar($segunda)->assertOk();

        $this->anularCompra($primera)->assertOk();
        $this->assertSame(['10.000', '20.0000'], [$this->stock($repuesto), $this->promedio($repuesto)]);

        // El costo que había antes de la segunda incluía la primera, que ya no existe.
        $this->anularCompra($segunda)->assertOk();
        $this->assertSame(['0.000', '20.0000'], [$this->stock($repuesto), $this->promedio($repuesto)]);
    }

    public function test_solo_el_admin_anula_una_compra_registrada_y_una_vez(): void
    {
        $repuesto = $this->crear()['id'];
        $compra = $this->borrador([$this->linea($repuesto, 3, 1)]);
        $mensaje = 'Solo se puede anular una compra registrada.';
        $this->anularCompra($compra)->assertStatus(422)->assertJsonPath('message', $mensaje);
        $this->registrar($compra)->assertOk();

        $this->como('almacenero')->withHeader('Idempotency-Key', 'anula-almacen')
            ->postJson("/api/compras/{$compra}/anulacion", ['motivo' => 'Prueba'])->assertForbidden();
        $this->anularCompra($compra, ['motivo' => 'ya'])->assertStatus(422)->assertJsonValidationErrors('motivo');
        $this->anularCompra($compra, clave: 'anula-0001')->assertOk();
        $this->anularCompra($compra, clave: 'anula-0001')->assertOk()->assertHeader('Idempotency-Replayed', 'true');
        $this->anularCompra($compra)->assertStatus(422)->assertJsonPath('message', $mensaje);

        $this->assertSame('0.000', $this->stock($repuesto));
    }
}
