<?php

return [
    // La base guarda instantes en UTC (timestamptz). Esta zona es solo para
    // mostrar fechas y para cortar el día de caja y de reportes.
    'zona_horaria' => 'America/Lima',

    // Contra qué SUNAT se emite. Cualquier otro valor deja todo en pruebas.
    'sunat_ambiente' => env('SUNAT_AMBIENTE') === 'produccion' ? 'produccion' : 'beta',
];
