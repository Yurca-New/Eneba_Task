<?php

namespace App\Http\Controllers;

use App\Services\Catalog;
use App\Services\TitleSearch;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CatalogController extends Controller
{
    public function __construct(private Catalog $catalog) {}

    public function banner(): object
    {
        return DB::table('home_sections')->join('products', 'products.id', '=', 'home_sections.product_id')
            ->where('home_sections.slug', 'banner')->firstOrFail(['heading', 'caption', 'href', 'action', 'art_id']);
    }

    public function deals(): array
    {
        $section = DB::table('home_sections')->where('slug', 'deals')->firstOrFail();
        $items = $this->catalog->cards()->where('discount', '>', 0)->sortByDesc('discount');

        return (array) $section + ['items' => $items->take($section->size)->values()];
    }

    public function releases(): array
    {
        $section = DB::table('home_sections')->where('slug', 'new-releases')->firstOrFail();
        $items = $this->catalog->cards()->whereNotNull('price')->sortByDesc('released');

        return (array) $section + ['items' => $items->take($section->size)->values()];
    }

    public function index(Request $request, TitleSearch $search): array
    {
        $filters = $request->validate([
            'q' => 'nullable|string|max:100', 'platform' => 'nullable|string|max:40', 'region' => 'nullable|string|max:40',
            'minCents' => 'nullable|integer|between:0,10000000',
            'maxCents' => 'nullable|integer|between:0,10000000'.($request->filled('minCents') ? '|gte:minCents' : ''),
            'page' => 'integer|between:1,10000', 'sort' => 'in:relevance,newest,price-asc,price-desc,discount',
        ]);
        $cards = $this->catalog->cards();
        $page = (int) ($filters['page'] ?? 1);
        $size = 8;
        $matches = $cards->filter(function ($p) use ($filters, $search) {
            foreach (['region', 'platform'] as $name) {
                if (isset($filters[$name]) && $filters[$name] !== $p->$name) {
                    return false;
                }
            }
            if (isset($filters['minCents']) || isset($filters['maxCents'])) {
                if ($p->price === null || $p->price < ($filters['minCents'] ?? 0) || $p->price > ($filters['maxCents'] ?? PHP_INT_MAX)) {
                    return false;
                }
            }
            $p->rank = $search->rank($filters['q'] ?? '', $p->title);

            return $p->rank !== null;
        })->sortBy(fn ($p) => match ($filters['sort'] ?? 'relevance') {
            'newest' => -strtotime($p->released),
            'price-asc' => $p->price ?? PHP_INT_MAX,
            'price-desc' => $p->price === null ? PHP_INT_MAX : -$p->price,
            'discount' => -$p->discount,
            default => $p->rank,
        });

        return [
            'items' => $matches->forPage($page, $size)->values(), 'total' => $matches->count(), 'page' => $page, 'size' => $size,
            'platforms' => $cards->pluck('platform')->unique()->sort()->values(),
            'regions' => $cards->pluck('region')->unique()->sort()->values(),
        ];
    }

    public function show(string $slug): object
    {
        return $this->catalog->cards($slug)->first() ?? abort(404, 'Game not found.');
    }

    public function quote(Request $request): array
    {
        $input = $request->validate(['ids' => 'present|array|list|max:10', 'ids.*' => 'integer|min:1|distinct']);

        return $this->catalog->quote($input['ids']);
    }
}
