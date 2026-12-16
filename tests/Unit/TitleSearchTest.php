<?php

namespace Tests\Unit;

use App\Services\TitleSearch;
use PHPUnit\Framework\TestCase;

class TitleSearchTest extends TestCase
{
    public function test_exact_prefix_partial_and_typo_matches_are_ranked(): void
    {
        $search = new TitleSearch;
        $title = 'Elden Ring';

        $this->assertSame(0, $search->rank('  ELDEN   ring  ', $title));
        $this->assertSame(1, $search->rank('Elden Ring', 'Elden Ring Nightreign'));
        $this->assertSame(2, $search->rank('ring', $title));
        $this->assertGreaterThan(2, $search->rank('eldn ring', $title));
        $this->assertNull($search->rank('el zx', $title));
        $this->assertNull($search->rank('zzqxvv', $title));
        $this->assertSame(0, $search->rank(' ', $title));
    }
}
