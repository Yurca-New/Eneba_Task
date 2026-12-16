<?php

use App\Services\Checkout;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
if (! $app->environment('testing') || ! str_ends_with(DB::getDatabaseName(), '_test')) {
    exit(2);
}
[, $user,$offer,$request] = $argv;
DB::select("select set_config('application_name', ?, false)", ['race-'.$offer]);
try {
    echo 'paid:'.$app->make(Checkout::class)->pay((int) $user, $request, [['id' => (int) $offer, 'price' => 100]], 'success');
} catch (HttpException $error) {
    if ($error->getStatusCode() !== 409) {
        throw $error;
    }
    echo 'conflict';
}
