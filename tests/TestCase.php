<?php

namespace Tests;

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use LogicException;

abstract class TestCase extends BaseTestCase
{
    public function createApplication(): Application
    {
        $app = parent::createApplication();
        $name = $app['db']->connection()->getDatabaseName();
        if ($name !== ':memory:' && ! str_ends_with($name, '_test')) {
            throw new LogicException('Use an isolated test database ending in _test or in-memory SQLite.');
        }

        return $app;
    }
}
