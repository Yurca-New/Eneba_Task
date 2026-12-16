<?php

namespace App\Http\Controllers;

use App\Services\Checkout;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class OrderController extends Controller
{
    public function checkout(Request $request, Checkout $checkout): array
    {
        $input = $request->validate([
            'requestId' => 'required|uuid',
            'lines' => 'required|array|list|min:1|max:10',
            'lines.*' => 'array:id,price',
            'lines.*.id' => 'required|integer|min:1|distinct',
            'lines.*.price' => 'required|integer|min:0',
            'outcome' => 'required|in:success,decline',
        ]);
        $id = $checkout->pay($request->user()->id, $input['requestId'], $input['lines'], $input['outcome']);

        return ['id' => $id];
    }

    public function status(Request $request, string $requestId): array
    {
        $id = DB::table('orders')->where('user_id', $request->user()->id)
            ->where('request_id', $requestId)->value('id');

        return ['id' => $id];
    }

    public function index(Request $request): array
    {
        $orders = DB::table('orders')->where('user_id', $request->user()->id)->orderByDesc('id')
            ->get(['id', 'total', 'created_at']);
        $items = DB::table('order_items')->whereIn('order_id', $orders->pluck('id'))->orderBy('id')
            ->get(['order_id', 'title'])->groupBy('order_id');
        foreach ($orders as $order) {
            $order->games = $items[$order->id]->pluck('title');
        }

        return ['orders' => $orders];
    }

    public function show(Request $request, int $id): object
    {
        $order = DB::table('orders')->where('user_id', $request->user()->id)->where('id', $id)
            ->first(['id', 'total', 'created_at']) ?? abort(404, 'Order not found.');
        $order->lines = DB::table('order_items as i')->join('digital_keys as k', 'k.order_item_id', '=', 'i.id')
            ->where('i.order_id', $id)->orderBy('i.id')->get(['i.title', 'i.seller', 'i.platform', 'i.region', 'i.price', 'k.code']);

        return $order;
    }
}
