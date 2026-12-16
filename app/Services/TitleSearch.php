<?php

namespace App\Services;

use Illuminate\Support\Str;

class TitleSearch
{
    private function normalize(string $text): string
    {
        return trim(preg_replace('/[^a-z0-9]+/', ' ', strtolower(Str::ascii($text))));
    }

    private function wordDistance(string $token, string $word): int
    {
        if (str_contains($word, $token)) {
            return 0;
        }

        // A single adjacent swap is common when typing quickly, e.g. "rign".
        if (strlen($token) === strlen($word) && strlen($token) >= 3) {
            for ($i = 0; $i < strlen($token) - 1; $i++) {
                if ($token[$i] !== $word[$i]) {
                    $swapped = substr_replace($token, $token[$i + 1].$token[$i], $i, 2);
                    if ($swapped === $word) {
                        return 1;
                    }
                    break;
                }
            }
        }

        return levenshtein($word, $token);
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
                $best = min($best, $this->wordDistance($token, $word));
            }
            if ($best > $limit) {
                return null;
            }
            $edits += $best;
        }

        return 3 + $edits;
    }
}
