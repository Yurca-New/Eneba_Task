<?php

namespace App\Services;

use Illuminate\Support\Str;

class TitleSearch
{
    private function normalize(string $text): string
    {
        return trim(preg_replace('/[^a-z0-9]+/', ' ', strtolower(Str::ascii($text))));
    }

    public function rank(string $input, string $title): ?int
    {
        $query = $this->normalize($input);
        $name = $this->normalize($title);
        if ($query === '') {
            return trim($input) === '' ? 0 : null;
        }
        if ($query === $name) {
            return 0;
        }
        if (str_starts_with($name, $query)) {
            return 1;
        }
        if (str_contains($name, $query)) {
            return 2;
        }

        $edits = 0;
        foreach (explode(' ', $query) as $token) {
            $limit = strlen($token) < 3 ? 0 : (strlen($token) < 8 ? 1 : 2);
            $best = $limit + 1;
            foreach (explode(' ', $name) as $word) {
                $best = min($best, str_contains($word, $token) ? 0 : levenshtein($word, $token));
            }
            if ($best > $limit) {
                return null;
            }
            $edits += $best;
        }

        return 3 + $edits;
    }
}
