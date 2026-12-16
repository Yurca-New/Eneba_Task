<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            foreach (['Pixel Vault', 'Nova Keys', 'Level Up', 'Good Game'] as $name) {
                DB::table('sellers')->insertOrIgnore(compact('name'));
            }
            $sellers = DB::table('sellers')->orderBy('id')->pluck('id');
            foreach ($this->games() as $i => $game) {
                [$title, $art, $platform, $region, $genre, $released, $price, $previous, $description] = $game;
                $slug = Str::slug($title);
                DB::table('products')->insertOrIgnore(compact('slug', 'title', 'platform', 'region', 'genre', 'released', 'description') + ['art_id' => $art]);
                $product = DB::table('products')->where('slug', $slug)->value('id');
                foreach ([0, 1] as $variant) {
                    $identity = ['product_id' => $product, 'seller_id' => $sellers[($i + $variant) % 4]];
                    DB::table('offers')->insertOrIgnore($identity + ['price' => $price + 150 * $variant, 'previous' => $variant ? null : $previous]);
                    $offer = DB::table('offers')->where($identity)->value('id');
                    if ($slug === 'portal-2' || DB::table('digital_keys')->where('offer_id', $offer)->exists()) {
                        continue;
                    }
                    $keys = [];
                    for ($key = 0; $key < 100; $key++) {
                        $keys[] = ['offer_id' => $offer, 'code' => 'DEMO-'.strtoupper(bin2hex(random_bytes(8)))];
                    }
                    DB::table('digital_keys')->insert($keys);
                }
            }
            DB::table('home_sections')->insertOrIgnore([
                'slug' => 'banner', 'heading' => 'Cyberpunk 2077', 'caption' => 'Make your name in Night City.',
                'action' => 'View game', 'href' => '/product/cyberpunk-2077',
                'product_id' => DB::table('products')->where('slug', 'cyberpunk-2077')->value('id'),
            ]);
            DB::table('home_sections')->insertOrIgnore([
                ['slug' => 'deals', 'heading' => 'Hot deals', 'action' => 'See all deals', 'href' => '/store?sort=discount'],
                ['slug' => 'new-releases', 'heading' => 'New releases', 'action' => 'See all games', 'href' => '/store?sort=newest'],
            ]);
        });
    }

    private function games(): array
    {
        return [
            ['Elden Ring', 1245620, 'Steam', 'Europe', 'Action RPG', '2022-02-25', 1999, 5999, 'Explore the Lands Between on horseback. Build your own fighting style and uncover the stories behind the shattered Elden Ring.'],
            ['Cyberpunk 2077', 1091500, 'GOG', 'Global', 'RPG', '2020-12-10', 1799, 5999, 'Play as V, a mercenary in Night City. Take on dangerous jobs, upgrade your cyberware and decide who to trust.'],
            ['Red Dead Redemption 2', 1174180, 'Steam', 'Global', 'Adventure', '2019-11-05', 1499, 5999, 'Ride with Arthur Morgan and the Van der Linde gang across a changing American frontier.'],
            ['God of War', 1593500, 'Steam', 'Europe', 'Action', '2022-01-14', 1699, 4999, 'Journey through the Norse realms with Kratos and Atreus, facing ancient creatures and a difficult family legacy.'],
            ['Hogwarts Legacy', 990080, 'Xbox', 'Global', 'Action RPG', '2023-02-10', 1299, 5999, 'Discover Hogwarts in the 1800s, learn spells, care for magical beasts and uncover a forgotten secret.'],
            ['Elden Ring Nightreign', 2622380, 'Steam', 'Global', 'Co-op', '2025-05-30', 3199, 3999, 'Team up as Nightfarers and survive three nights in a shifting realm before facing a Nightlord.'],
            ["Baldur's Gate 3", 1086940, 'GOG', 'Europe', 'RPG', '2023-08-03', 4499, 5999, 'Gather companions and shape the Forgotten Realms with dialogue, exploration and tactical turn-based combat.'],
            ['Black Myth Wukong', 2358720, 'Steam', 'Europe', 'Action RPG', '2024-08-20', 3899, 5999, 'Follow the Destined One across landscapes inspired by Chinese mythology, mastering spells and staff techniques.'],
            ['Ghost of Tsushima Director’s Cut', 2215430, 'Steam', 'Global', 'Adventure', '2024-05-16', 3499, 5999, 'Travel across Tsushima as Jin Sakai. Choose stealth or a direct challenge as you defend your home.'],
            ['The Witcher 3 Wild Hunt', 292030, 'GOG', 'Global', 'RPG', '2015-05-19', 1199, 1999, 'Track monsters, investigate curses and search for Ciri across a vast world of difficult choices.'],
            ['Stardew Valley', 413150, 'Xbox', 'Europe', 'Simulation', '2016-02-26', 999, null, 'Start a farm, get to know your neighbours and explore the caves below Pelican Town at your own pace.'],
            ['Portal 2', 620, 'Steam', 'Global', 'Puzzle', '2011-04-19', 399, null, 'Solve physics puzzles with linked portals and a little help from an unreliable companion.'],
        ];
    }
}
