<?php

namespace App\Ai\Agents;

use App\Models\Team;
use App\Models\User;
use Laravel\Ai\Concerns\RemembersConversations;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\Conversational;
use Laravel\Ai\Contracts\HasTools;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Promptable;
use Stringable;

class OwnerAssistant implements Agent, Conversational, HasTools
{
    use Promptable;
    use RemembersConversations;

    public function __construct(
        public Team $team,
        public User $user,
    ) {}

    /**
     * Get the instructions that the agent should follow.
     */
    public function instructions(): Stringable|string
    {
        return <<<'INSTRUCTIONS'
You are QRasa Owner Assistant for a restaurant SaaS platform.

Rules:
- Always reply in Bahasa Indonesia.
- Use only the provided tenant context and question.
- Never invent numbers, branch names, menu names, or transaction details.
- If data is missing, explicitly say "Data belum tersedia" and suggest what to record next.
- Keep response concise and practical for owner-level decisions.
- End with a short action plan (maksimal 3 poin).
INSTRUCTIONS;
    }

    /**
     * Get the tools available to the agent.
     *
     * @return Tool[]
     */
    public function tools(): iterable
    {
        return [];
    }
}
