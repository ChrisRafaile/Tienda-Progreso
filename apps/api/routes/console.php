<?php

use App\Actions\Comprobantes\EnviarPendientes;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('comprobantes:enviar', function (EnviarPendientes $enviar) {
    $this->info('Comprobantes atendidos: '.$enviar());
})->purpose('Envía a SUNAT los comprobantes pendientes y archiva los respondidos');
