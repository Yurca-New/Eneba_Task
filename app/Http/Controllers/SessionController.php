<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class SessionController extends Controller
{
    public function current(Request $request): array
    {
        return ['user' => $request->user()?->only('id', 'name', 'email'), 'csrf' => csrf_token()];
    }

    private function credentials(Request $request, bool $register = false): array
    {
        if (is_string($request->email)) {
            $request->merge(['email' => strtolower(trim($request->email))]);
        }

        return $request->validate([
            'email' => 'required|string|email|max:254'.($register ? '|unique:users' : ''),
            'password' => [
                'bail', 'required', 'string', $register ? 'min:8' : 'min:1',
                function (string $attribute, string $value, \Closure $fail): void {
                    // Bcrypt's input limit is measured in bytes, not Unicode characters.
                    if (strlen($value) > 72 || str_contains($value, "\0")) {
                        $fail('Use a password of up to 72 bytes without null characters.');
                    }
                },
            ],
        ] + ($register ? ['name' => 'required|string|max:64'] : []));
    }

    public function register(Request $request): array
    {
        Auth::login(User::create($this->credentials($request, true)));
        $request->session()->regenerate();

        return $this->current($request);
    }

    public function login(Request $request): array
    {
        if (! Auth::attempt($this->credentials($request))) {
            throw ValidationException::withMessages(['email' => 'Incorrect email or password.']);
        }
        $request->session()->regenerate();

        return $this->current($request);
    }

    public function logout(Request $request): array
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return $this->current($request);
    }
}
