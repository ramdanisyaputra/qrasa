<?php

namespace App\Http\Requests;

use App\Support\OwnerAssistantLanguage;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Validation\Rule;

class OwnerAssistantPromptRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'prompt' => ['required', 'string', 'min:1', 'max:2000'],
            'conversation_id' => ['nullable', 'string', 'uuid'],
            'request_id' => ['nullable', 'string', 'uuid'],
            'period' => ['nullable', Rule::in(['today', '7d', '30d'])],
            'branch_id' => ['nullable', 'integer', 'min:1'],
            'include_all_branches' => ['nullable', 'boolean'],
            'response_language' => ['nullable', Rule::in(OwnerAssistantLanguage::allowed())],
        ];
    }

    /**
     * Return readable JSON for assistant validation failures, including SSE-preferring requests.
     */
    protected function failedValidation(Validator $validator): void
    {
        if ($this->ajax() || $this->expectsJson() || $this->accepts('text/event-stream')) {
            throw new HttpResponseException(response()->json([
                'message' => $validator->errors()->first() ?: 'The given data was invalid.',
                'errors' => $validator->errors(),
            ], 422));
        }

        parent::failedValidation($validator);
    }
}
