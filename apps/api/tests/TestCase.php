<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\DB;
use RuntimeException;

abstract class TestCase extends BaseTestCase
{
    /** Las pruebas borran la base: nunca correrlas contra una que no sea desechable. */
    protected function setUpTraits()
    {
        $base = DB::connection()->getDatabaseName();

        if (! str_ends_with($base, '_test')) {
            throw new RuntimeException("Las pruebas solo corren sobre una base *_test, no «{$base}».");
        }

        return parent::setUpTraits();
    }
}
