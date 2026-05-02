<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OwnerAssistantMessage extends Model
{
    protected $fillable = [
        'user_id',
        'branch_id',
        'conversation_id',
        'request_id',
        'include_all_branches',
        'period',
        'role',
        'content',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'branch_id' => 'integer',
            'include_all_branches' => 'boolean',
        ];
    }
}
