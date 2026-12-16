<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\TestCase;

class CheckoutTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    private function payment(): array
    {
        $b = $this->getJson('/api/products/elden-ring')->json('offers.1.id');
        $a = $this->getJson('/api/products/cyberpunk-2077')->json('offers.0.id');

        return ['requestId' => (string) Str::uuid(), 'outcome' => 'success', 'lines' => [['id' => $b, 'price' => 2149], ['id' => $a, 'price' => 1799]]];
    }

    public function test_duplicate_payment_replays_the_receipt_even_if_stock_changes(): void
    {
        $this->actingAs(User::factory()->create());
        $payload = $this->payment();
        $status = '/api/checkout/'.$payload['requestId'];
        $this->getJson($status)->assertExactJson(['id' => null]);
        $id = $this->postJson('/api/checkout', $payload)->assertOk()->json('id');
        $this->getJson($status)->assertExactJson(['id' => $id])->assertHeaderContains('Cache-Control', 'no-store');
        DB::table('offers')->update(['active' => false]);
        $this->seed();
        $payload['lines'] = array_reverse($payload['lines']);
        $this->postJson('/api/checkout', $payload)->assertJsonPath('id', $id);
        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseCount('digital_keys', 2200);
        $this->assertEquals(2, DB::table('digital_keys')->whereNotNull('order_item_id')->count());
        $payload['lines'][0]['price']++;
        $this->postJson('/api/checkout', $payload)->assertConflict();
        $this->getJson('/api/orders')->assertDontSee('DEMO-')->assertJsonCount(1, 'orders');
        $this->getJson("/api/orders/$id")->assertJsonPath('total', 3948)->assertJsonPath('lines.0.seller', 'Nova Keys')
            ->assertJsonCount(2, 'lines')->assertSee('DEMO-');
        $this->actingAs(User::factory()->create());
        $this->getJson($status)->assertExactJson(['id' => null]);
        $this->getJson("/api/orders/$id")->assertNotFound()->assertDontSee('DEMO-');
        $this->getJson('/api/orders')->assertJsonCount(0, 'orders');
    }

    public function test_no_partial_purchase_after_decline_price_change_or_last_key_loss(): void
    {
        $this->actingAs(User::factory()->create());
        $payload = $this->payment();
        $this->postJson('/api/checkout', ['outcome' => 'decline'] + $payload)->assertUnprocessable();
        $payload['lines'][1]['price']++;
        $this->postJson('/api/checkout', $payload)->assertConflict();
        $payload['lines'][1]['price']--;
        DB::table('digital_keys')->where('offer_id', $payload['lines'][1]['id'])->delete();
        $this->postJson('/api/checkout', $payload)->assertConflict();
        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('order_items', 0);
        $this->assertEquals(0, DB::table('digital_keys')->whereNotNull('order_item_id')->count());
    }

    public function test_sessions_guard_checkout_and_order_history(): void
    {
        $this->getJson('/api/orders')->assertUnauthorized();
        $this->getJson('/api/orders/1')->assertUnauthorized();
        $this->postJson('/api/checkout', [])->assertUnauthorized();
        $this->getJson('/api/checkout/'.Str::uuid())->assertUnauthorized();
        $input = ['name' => 'Buyer', 'email' => 'Buyer@example.test', 'password' => Str::random(18)];
        $this->postJson('/api/auth/register', $input)->assertJsonPath('user.email', 'buyer@example.test')->assertDontSee($input['password']);
        $this->postJson('/api/auth/logout')->assertJsonPath('user', null);
        $this->postJson('/api/auth/register', $input)->assertUnprocessable();
        $this->postJson('/api/auth/login', ['password' => 'wrong'] + $input)->assertUnprocessable();
        $this->postJson('/api/auth/login', $input)->assertOk();
        $this->getJson('/api/orders')->assertOk()->assertHeaderContains('Cache-Control', 'no-store');
    }
}
