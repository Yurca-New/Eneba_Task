<?php

use App\Http\Controllers\CatalogController;
use Illuminate\Support\Facades\Route;

Route::prefix('api')->group(function () {
    Route::get('/health', fn () => ['status' => 'ok']);
    Route::get('/home/banner', [CatalogController::class, 'banner']);
    Route::get('/home/deals', [CatalogController::class, 'deals']);
    Route::get('/home/new-releases', [CatalogController::class, 'releases']);
    Route::get('/products', [CatalogController::class, 'index']);
    Route::get('/products/{slug}', [CatalogController::class, 'show']);
    Route::post('/cart/quote', [CatalogController::class, 'quote']);
});

Route::view('/{path?}', 'app')->where('path', '^(?!api(?:/|$)).*');
