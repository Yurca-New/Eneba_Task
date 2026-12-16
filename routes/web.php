<?php

use Illuminate\Support\Facades\Route;

Route::prefix('api')->group(function () {
    Route::get('/health', fn () => ['status' => 'ok']);
});

Route::view('/{path?}', 'app')->where('path', '^(?!api(?:/|$)).*');
