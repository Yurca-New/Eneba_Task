<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class Checkout
{
    public function pay(int $userId, string $requestId, array $lines, string $outcome): int
    {
        $prices = [];
        foreach ($lines as $line) {
            $prices[(int) $line['id']] = (int) $line['price'];
        }
        ksort($prices, SORT_NUMERIC);
        $hash = hash('sha256', json_encode([$prices, $outcome], JSON_THROW_ON_ERROR));

        return DB::transaction(function () use ($userId, $requestId, $prices, $hash, $outcome) {
            // Serialize attempts by one buyer, including retries after a lost response.
            DB::table('users')->where('id', $userId)->lockForUpdate()->firstOrFail();
            $existing = DB::table('orders')->where('user_id', $userId)->where('request_id', $requestId)->first();
            if ($existing) {
                abort_unless(hash_equals($existing->request_hash, $hash), 409, 'This request was already used for a different payment.');

                return $existing->id;
            }
            abort_if($outcome === 'decline', 422, 'Demo payment declined. Your cart is unchanged. Try again when ready.');

            $order = DB::table('orders')->insertGetId([
                'user_id' => $userId, 'request_id' => $requestId, 'request_hash' => $hash,
                'total' => 0, 'created_at' => now(),
            ]);
            $total = 0;
            // Each buyer takes locks in the same order, even if cart order differs.
            foreach ($prices as $id => $expected) {
                $offer = DB::table('offers')->where('id', $id)->where('active', true)->lockForUpdate()->first();
                abort_if(! $offer || $offer->price !== $expected, 409, 'An offer changed. Please review the updated cart.');
                $key = DB::table('digital_keys')->where('offer_id', $id)->whereNull('order_item_id')
                    ->orderBy('id')->lockForUpdate()->value('id');
                abort_if(! $key, 409, 'An offer sold out. Please review your cart.');
                $product = DB::table('products')->find($offer->product_id);
                $line = DB::table('order_items')->insertGetId([
                    'order_id' => $order, 'offer_id' => $id, 'title' => $product->title, 'region' => $product->region,
                    'platform' => $product->platform, 'seller' => DB::table('sellers')->where('id', $offer->seller_id)->value('name'),
                    'price' => $offer->price,
                ]);
                DB::table('digital_keys')->where('id', $key)->update(['order_item_id' => $line]);
                $total += $offer->price;
            }
            DB::table('orders')->where('id', $order)->update(['total' => $total]);

            return $order;
        }, 3);
    }
}
