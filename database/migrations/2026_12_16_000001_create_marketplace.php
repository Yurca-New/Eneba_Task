<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('title');
            $table->text('description');
            $table->string('platform');
            $table->string('region');
            $table->string('genre');
            $table->integer('art_id');
            $table->date('released');
        });
        Schema::create('sellers', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
        });
        Schema::create('offers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained();
            $table->foreignId('seller_id')->constrained();
            $table->integer('price');
            $table->integer('previous')->nullable();
            $table->boolean('active')->default(true);
            $table->unique(['product_id', 'seller_id']);
        });
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained();
            $table->uuid('request_id');
            $table->char('request_hash', 64);
            $table->integer('total');
            $table->timestamp('created_at');
            $table->unique(['user_id', 'request_id']);
        });
        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained();
            $table->foreignId('offer_id')->constrained();
            $table->string('title');
            $table->string('platform');
            $table->string('region');
            $table->string('seller');
            $table->integer('price');
            $table->unique(['order_id', 'offer_id']);
        });
        Schema::create('digital_keys', function (Blueprint $table) {
            $table->id();
            $table->foreignId('offer_id')->constrained();
            $table->string('code')->unique();
            $table->foreignId('order_item_id')->nullable()->unique()->constrained();
            $table->index(['offer_id', 'order_item_id']);
        });
        Schema::create('home_sections', function (Blueprint $table) {
            $table->string('slug')->primary();
            $table->string('heading');
            $table->string('caption')->nullable();
            $table->string('action');
            $table->string('href');
            $table->foreignId('product_id')->nullable()->constrained();
            $table->integer('size')->default(5);
        });
    }

    public function down(): void
    {
        foreach (['home_sections', 'digital_keys', 'order_items', 'orders', 'offers', 'sellers', 'products'] as $name) {
            Schema::dropIfExists($name);
        }
    }
};
