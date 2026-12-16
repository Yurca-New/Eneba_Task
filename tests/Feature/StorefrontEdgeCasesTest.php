<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class StorefrontEdgeCasesTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    public function test_a_swapped_pair_of_letters_finds_the_game_but_short_tokens_stay_literal(): void
    {
        $this->getJson('/api/products?q=elden%20rign')->assertOk()->assertJsonPath('items.0.slug', 'elden-ring');
        $this->getJson('/api/products?q=eldne%20ring')->assertJsonPath('total', 2);
        $this->getJson('/api/products?q=zx')->assertJsonPath('total', 0);
        $this->getJson('/api/products?q=CYBER')->assertJsonPath('total', 1);
        $this->getJson('/api/products?q=ring&minCents=2149')->assertJsonPath('total', 1)
            ->assertJsonPath('items.0.slug', 'elden-ring-nightreign');
    }

    public function test_sorting_unavailable_items_and_rejected_cart_inputs(): void
    {
        foreach (['price-desc', 'price-asc'] as $sort) {
            $this->getJson('/api/products?sort='.$sort.'&page=2')->assertJsonPath('items.3.price', null);
        }
        $this->getJson('/api/products?minCents=0')->assertJsonPath('total', 11);
        $this->postJson('/api/cart/quote', ['ids' => [1, 1]])->assertUnprocessable();
        $this->postJson('/api/cart/quote', ['ids' => range(1, 11)])->assertUnprocessable();
        $this->postJson('/api/cart/quote', ['ids' => []])->assertExactJson(['lines' => [], 'total' => 0]);
        $this->getJson('/api/products?sort=bogus')->assertUnprocessable();
        $this->getJson('/api/products?page=0')->assertUnprocessable();
    }

    public function test_long_unicode_passwords_have_a_clear_validation_error(): void
    {
        $this->postJson('/api/auth/register', [
            'email' => 'demo@example.test', 'name' => 'Demo', 'password' => str_repeat('🌍', 20),
        ])->assertUnprocessable()->assertJsonValidationErrors('password');
        $this->assertDatabaseCount('users', 0);
    }

    public function test_history_and_receipt_do_not_change_when_catalog_prices_or_names_change(): void
    {
        $owner = User::factory()->create();
        $this->actingAs($owner);
        $offer = $this->getJson('/api/products/elden-ring')->json('offers.1');
        $line = ['id' => $offer['id'], 'price' => $offer['price']];
        $request = ['requestId' => (string) Str::uuid(), 'lines' => [$line], 'outcome' => 'success'];
        $this->postJson('/api/checkout', ['lines' => [$line, $line]] + $request)->assertUnprocessable();
        $id = $this->postJson('/api/checkout', $request)->assertOk()->json('id');
        DB::table('sellers')->update(['name' => DB::raw("name || ' Ltd'")]);
        DB::table('products')->where('slug', 'elden-ring')->update(['title' => 'Edited title']);
        DB::table('offers')->where('id', $offer['id'])->update(['price' => 3000]);
        $this->getJson('/api/orders')->assertJsonPath('orders.0.games.0', 'Elden Ring')->assertDontSee('DEMO-');
        $this->getJson('/api/orders/'.$id)->assertOk()->assertHeaderContains('Cache-Control', 'no-store')
            ->assertJsonPath('lines.0.title', 'Elden Ring')->assertJsonPath('lines.0.seller', 'Nova Keys')
            ->assertJsonPath('lines.0.price', 2149)->assertJsonPath('total', 2149);
        $this->getJson('/api/orders/999999999999999999999999')->assertNotFound();
    }
}
