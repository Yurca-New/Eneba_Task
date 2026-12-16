<?php

use App\Http\Controllers\CatalogController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\SessionController;
use Illuminate\Support\Facades\Route;

Route::prefix('api')->group(function () {
    Route::get('/health', fn () => ['status' => 'ok']);
    Route::get('/home/banner', [CatalogController::class, 'banner']);
    Route::get('/home/deals', [CatalogController::class, 'deals']);
    Route::get('/home/new-releases', [CatalogController::class, 'releases']);
    Route::get('/products', [CatalogController::class, 'index']);
    Route::get('/products/{slug}', [CatalogController::class, 'show']);
    Route::post('/cart/quote', [CatalogController::class, 'quote']);

    Route::get('/me', [SessionController::class, 'current']);
    Route::middleware('throttle:10,1')->group(function () {
        Route::post('/auth/register', [SessionController::class, 'register']);
        Route::post('/auth/login', [SessionController::class, 'login']);
    });
    Route::middleware(['auth', 'cache.headers:private;no_store'])->group(function () {
        Route::post('/auth/logout', [SessionController::class, 'logout']);
        Route::post('/checkout', [OrderController::class, 'checkout'])->middleware('throttle:30,1');
        Route::get('/checkout/{requestId}', [OrderController::class, 'status'])->whereUuid('requestId');
        Route::get('/orders', [OrderController::class, 'index']);
        Route::get('/orders/{id}', [OrderController::class, 'show'])->where('id', '[1-9][0-9]{0,17}');
    });
});

Route::view('/{path?}', 'app')->where('path', '^(?!api(?:/|$)).*');
