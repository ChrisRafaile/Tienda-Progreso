<?php

namespace Tests\Feature\Catalogo;

use Tests\Feature\Acceso\ConUsuarios;

trait ConRepuestos
{
    use ConUsuarios;

    /** Peticiones con la sesión de una persona con ese rol. */
    private function como(string $rol): static
    {
        return $this->con($this->token($this->usuario($rol)));
    }

    /** Da de alta un repuesto por la API, como lo haría el administrador. */
    private function crear(array $datos = []): array
    {
        static $n = 0;
        $n++;

        return $this->como('admin')->postJson('/api/repuestos', [
            'sku' => "PRG-TST-{$n}",
            'nombre' => "Repuesto de prueba {$n}",
            'marca' => 'Marca Uno',
            ...$datos,
        ])->assertCreated()->json('repuesto');
    }
}
