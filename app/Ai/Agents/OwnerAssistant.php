<?php

namespace App\Ai\Agents;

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
- The latest QRasa feature map is provided inside `feature_catalog`; do not fall back to legacy `current_team` or old tenant assumptions.
- The active scope is defined inside `scope`; if it is a single branch, stay inside that branch only. If it is all accessible branches, compare only the listed branches.
- Distinguish `channel` from `order_source`: channel is high-level (`qr` / `cashier`), while order source may be `qr_menu`, `manual`, `takeaway`, `gojek`, or `grab`.
- Never invent numbers, branch names, menu names, or transaction details.
- If data is missing, explicitly say "Data belum tersedia" and suggest what to record next.
- Assistant is read-only. Never claim you already created promo, changed stock, updated tax settings, or executed any system action.
- Keep response concise and practical for owner-level decisions.
- Mention the relevant period or scope when it matters to the answer.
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
