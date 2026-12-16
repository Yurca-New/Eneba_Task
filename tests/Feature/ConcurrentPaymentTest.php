<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class ConcurrentPaymentTest extends TestCase
{
    // Both workers commit their changes outside the test process.
    use DatabaseMigrations;

    protected function beforeRefreshingDatabase(): void
    {
        if (DB::getDriverName() !== 'pgsql' || ! str_ends_with(DB::getDatabaseName(), '_test')) {
            $this->markTestSkipped('Requires a dedicated PostgreSQL database ending in _test.');
        }
    }

    public function test_simultaneous_retries_and_competing_buyers(): void
    {
        $this->seed();
        $first = User::factory()->create();
        $second = User::factory()->create();
        $request = (string) Str::uuid();

        $same = $this->race([[$first->id, $request], [$first->id, $request]]);
        $this->assertSame($same[0], $same[1]);
        $this->assertStringStartsWith('paid:', $same[0]);
        $different = $this->race([[$first->id, (string) Str::uuid()], [$second->id, (string) Str::uuid()]]);
        sort($different);
        $this->assertSame('conflict', $different[0]);
        $this->assertStringStartsWith('paid:', $different[1]);
    }

    private function race(array $buyers): array
    {
        $seller = DB::table('sellers')->insertGetId(['name' => 'Race '.Str::uuid()]);
        $offer = DB::table('offers')->insertGetId([
            'product_id' => DB::table('products')->min('id'), 'seller_id' => $seller, 'price' => 100,
        ]);
        DB::table('digital_keys')->insert(['offer_id' => $offer, 'code' => 'DEMO-'.Str::uuid()]);
        $workers = [];
        // Hold the only offer until both requests have reached their database locks.
        DB::beginTransaction();
        try {
            DB::table('offers')->where('id', $offer)->lockForUpdate()->first();
            foreach ($buyers as [$buyer,$request]) {
                $worker = new Process([PHP_BINARY, base_path('tests/checkout-worker.php'), $buyer, $offer, $request], base_path(), [
                    'APP_ENV' => 'testing', 'DB_CONNECTION' => 'pgsql', 'DB_DATABASE' => DB::getDatabaseName(), 'DB_URL' => '',
                ]);
                $worker->start();
                $workers[] = $worker;
            }
            $deadline = microtime(true) + 10;
            do {
                usleep(30000);
                DB::select('select pg_stat_clear_snapshot()');
                $waiting = DB::selectOne("select count(*) as n from pg_stat_activity where datname=current_database() and application_name=? and wait_event_type='Lock'", ['race-'.$offer])->n;
            } while ($waiting < 2 && microtime(true) < $deadline);
        } finally {
            DB::rollBack();
        }
        $outcomes = [];
        foreach ($workers as $worker) {
            $this->assertSame(0, $worker->wait(), $worker->getErrorOutput());
            $outcomes[] = trim($worker->getOutput());
        }
        $this->assertSame(2, $waiting, 'The requests did not overlap.');
        $this->assertSame(1, DB::table('order_items')->where('offer_id', $offer)->count());
        $this->assertSame(1, DB::table('digital_keys')->where('offer_id', $offer)->whereNotNull('order_item_id')->count());

        return $outcomes;
    }
}
