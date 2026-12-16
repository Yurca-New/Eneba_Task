<?php

namespace Tests\Feature;

use Tests\TestCase;

class RoutingTest extends TestCase
{
    public function test_api_never_uses_the_client_fallback(): void
    {
        $this->get('/api/health')->assertOk()->assertJsonPath('status', 'ok');
        $this->get('/api/unknown')->assertNotFound()->assertHeader('Content-Type', 'application/json');
        $this->withoutVite()->get('/product/elden-ring')->assertOk()->assertSee('id="root"', false);
    }
}
