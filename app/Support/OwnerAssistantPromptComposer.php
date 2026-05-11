<?php

namespace App\Support;

class OwnerAssistantPromptComposer
{
    /**
     * Compose owner prompt with user-scoped context.
     *
     * @param  array<string, mixed>  $context
     */
    public function compose(string $question, array $context, string $responseLanguage): string
    {
        $contextJson = json_encode($context, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        $languageInstruction = OwnerAssistantLanguage::promptInstruction($responseLanguage);

        return <<<PROMPT
Use the JSON below as the only source of truth.
- `feature_catalog` contains the QRasa features that are actually available right now.
- `scope` contains the active branch or all branches currently selected by the user in the dashboard.
- If the user asks to create/update branches, tables, menu, or promos, use the available tool and do not claim success until the tool returns success.
- Keep mutating tool work small: run at most two create/update tool actions in one assistant turn, then ask the owner to reply "continue" or "lanjut" for the next batch.
- If `scope.mode` is `all_accessible_branches`, combine data for report/chart/insight questions and pass `include_all_branches: true` to report tools.
- If `scope.mode` is `all_accessible_branches` and the user asks to create/update branch-scoped data, ask which branch first. Do not guess a branch.
- For delete requests, do not execute directly; ask for confirmation/manual action according to the tool result.
- Response language: {$languageInstruction}
- Use natural operational terms for the response language, such as branch/table/report in English or cabang/meja/laporan in Bahasa Indonesia. Preserve real saved branch/menu/supplier/item names exactly.
- Reply in practical restaurant-owner language. Do not mention raw JSON field names unless the user asks for technical detail.
- Distinguish paid revenue from unpaid order value.
- Use each branch's `currency_code` when discussing money. If all-branch scope contains multiple currencies, do not imply currency conversion; explain totals as combined nominal amounts by branch currency when needed.

QRasa operational context (JSON):
{$contextJson}

User question:
{$question}
PROMPT;
    }
}
