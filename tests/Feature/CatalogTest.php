<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class CatalogTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    public function test_sections_are_data_driven_and_distinct(): void
    {
        DB::table('home_sections')->where('slug', 'banner')->update(['heading' => 'Test promotion']);
        $this->getJson('/api/home/banner')->assertJsonPath('heading', 'Test promotion');
        $this->getJson('/api/home/deals')->assertJsonCount(5, 'items')->assertJsonPath('items.0.slug', 'hogwarts-legacy');
        $this->getJson('/api/home/new-releases')->assertJsonPath('items.0.slug', 'elden-ring-nightreign');
    }

    public function test_search_filters_and_pagination_use_the_same_available_price(): void
    {
        $this->getJson('/api/products?q=eldn%20ring')->assertJsonPath('items.0.price', 1999)->assertJsonPath('total', 2);
        $this->getJson('/api/products?q=cyberpnk')->assertJsonPath('items.0.slug', 'cyberpunk-2077');
        $this->getJson('/api/products?q=zzqxvv')->assertJsonPath('total', 0);
        $this->getJson('/api/products?platform=Steam&region=Europe&maxCents=2000&sort=price-desc')->assertJsonPath('items.0.slug', 'elden-ring');
        $this->getJson('/api/products?minCents=501&maxCents=500')->assertUnprocessable();
        $one = $this->getJson('/api/products')->assertJsonCount(8, 'items')->json('items');
        $two = $this->getJson('/api/products?page=2')->assertJsonCount(4, 'items')->json('items');
        $this->assertCount(12, array_unique(array_column([...$one, ...$two], 'id')));
        $this->getJson('/api/products/portal-2')->assertJsonPath('price', null);
        $this->getJson('/api/products/missing')->assertNotFound();
    }

    public function test_quote_keeps_the_chosen_seller_and_never_leaks_keys(): void
    {
        $offers = $this->getJson('/api/products/elden-ring')->assertDontSee('DEMO-')->json('offers');
        $this->postJson('/api/cart/quote', ['ids' => [$offers[1]['id']]])->assertJsonPath('total', 2149)->assertDontSee('DEMO-');
        DB::table('digital_keys')->where('offer_id', $offers[0]['id'])->delete();
        $this->getJson('/api/products/elden-ring')->assertJsonPath('price', 2149)->assertJsonPath('discount', 0);
        $this->postJson('/api/cart/quote', ['ids' => [9999]])->assertJsonPath('lines.0.available', false);
    }
}
