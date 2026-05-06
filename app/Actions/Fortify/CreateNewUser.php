<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\Branch;
use App\Models\User;
use App\Support\CurrencyOptions;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    /**
     * Validate and create a newly registered user.
     *
     * @param  array<string, string>  $input
     */
    public function create(array $input): User
    {
        Validator::make($input, [
            ...$this->profileRules(),
            'currency_code' => ['nullable', 'string', 'size:3', Rule::in(CurrencyOptions::codes())],
            'password' => $this->passwordRules(),
        ])->validate();

        return DB::transaction(function () use ($input) {
            $user = User::create([
                'name' => $input['name'],
                'email' => $input['email'],
                'password' => $input['password'],
            ]);

            // Create a default branch for the new user
            Branch::create([
                'user_id' => $user->id,
                'name' => $input['name']."'s Branch",
                'slug' => str($input['name'])->slug().'-'.Str::random(6),
                'phone' => null,
                'address' => null,
                'currency_code' => CurrencyOptions::normalize($input['currency_code'] ?? null),
                'is_active' => true,
            ]);

            return $user;
        });
    }
}
