<?php

namespace App\Services;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class Catalog
{
    /** No key values cross the public catalog boundary. */
    public function offers(?array $ids = null): Collection
    {
        $stock = DB::table('digital_keys')->select('offer_id')->whereNull('order_item_id')->distinct();

        return DB::table('offers as o')->join('sellers as s', 's.id', '=', 'o.seller_id')
            ->leftJoinSub($stock, 'stock', 'stock.offer_id', '=', 'o.id')
            ->when($ids !== null, fn ($query) => $query->whereIn('o.id', $ids))
            ->orderBy('o.price')->orderBy('o.id')
            ->get(['o.id', 'o.product_id', 'o.price', 'o.previous', 's.name as seller', 'o.active', 'stock.offer_id'])
            ->map(function ($o) {
                $o->available = $o->active && $o->offer_id !== null;
                unset($o->active,$o->offer_id);

                return $o;
            });
    }

    /** The fixture is small enough to group offers and rank titles in memory. */
    public function cards(?string $slug = null): Collection
    {
        $products = DB::table('products')->when($slug !== null, fn ($q) => $q->where('slug', $slug))->orderBy('id')->get();
        $offers = $this->offers()->groupBy('product_id');

        return $products->map(function ($product) use ($offers, $slug) {
            $lines = $offers->get($product->id, collect());
            $first = $lines->firstWhere('available', true);
            $product->price = $first?->price;
            $product->previous = $first?->previous;
            $product->discount = $first?->previous > $first?->price ? (int) round(100 * (1 - $first->price / $first->previous)) : 0;
            if ($slug !== null) {
                $product->offers = $lines->values();
            } else {
                unset($product->description);
            }

            return $product;
        });
    }

    public function quote(array $ids): array
    {
        $offers = $this->offers($ids)->keyBy('id');
        $products = DB::table('products')->whereIn('id', $offers->pluck('product_id'))->get()->keyBy('id');
        $lines = collect($ids)->map(function ($id) use ($offers, $products) {
            $offer = $offers->get($id);
            if (! $offer) {
                return ['id' => $id, 'available' => false, 'title' => 'Unknown offer', 'price' => null];
            }
            $product = $products->get($offer->product_id);

            return (array) $offer + (array) $product;
        });

        return ['lines' => $lines, 'total' => $lines->where('available', true)->sum('price')];
    }
}
