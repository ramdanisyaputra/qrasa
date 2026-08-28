<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Default AI Provider Names
    |--------------------------------------------------------------------------
    |
    | Here you may specify which of the AI providers below should be the
    | default for AI operations when no explicit provider is provided
    | for the operation. This should be any provider defined below.
    |
    */

    'default' => env('AI_PROVIDER') ?: 'openai',
    'default_for_images' => env('AI_IMAGE_PROVIDER') ?: 'gemini',
    'default_for_audio' => env('AI_AUDIO_PROVIDER') ?: 'openai',
    'default_for_transcription' => env('AI_TRANSCRIPTION_PROVIDER') ?: 'openai',
    'default_for_embeddings' => env('AI_EMBEDDING_PROVIDER') ?: 'openai',
    'default_for_reranking' => env('AI_RERANKING_PROVIDER') ?: 'cohere',

    /*
    |--------------------------------------------------------------------------
    | QRasa Owner Assistant
    |--------------------------------------------------------------------------
    |
    | These values let production choose the AI provider/model from the
    | environment without changing the agent class. OWNER_ASSISTANT_MODEL
    | takes priority over the global AI_MODEL / OPENAI_MODEL fallback.
    |
    */

    'owner_assistant' => [
        'provider' => env('OWNER_ASSISTANT_PROVIDER') ?: (env('AI_PROVIDER') ?: 'openai'),
        'model' => env('OWNER_ASSISTANT_MODEL') ?: ((env('AI_MODEL') ?: env('OPENAI_MODEL')) ?: 'gpt-5.4'),
        'rate_limit_cooldown_seconds' => (int) env('OWNER_ASSISTANT_RATE_LIMIT_COOLDOWN_SECONDS', 300),
    ],

    /*
    |--------------------------------------------------------------------------
    | Caching
    |--------------------------------------------------------------------------
    |
    | Below you may configure caching strategies for AI related operations
    | such as embedding generation. You are free to adjust these values
    | based on your application's available caching stores and needs.
    |
    */

    'caching' => [
        'embeddings' => [
            'cache' => false,
            'store' => env('CACHE_STORE', 'database'),
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | AI Providers
    |--------------------------------------------------------------------------
    |
    | Below are each of your AI providers defined for this application. Each
    | represents an AI provider and API key combination which can be used
    | to perform tasks like text, image, and audio creation via agents.
    |
    */

    'providers' => [
        'anthropic' => [
            'driver' => 'anthropic',
            'key' => env('ANTHROPIC_API_KEY'),
            'url' => env('ANTHROPIC_URL', 'https://api.anthropic.com/v1'),
        ],

        'azure' => [
            'driver' => 'azure',
            'key' => env('AZURE_OPENAI_API_KEY'),
            'url' => env('AZURE_OPENAI_URL'),
            'api_version' => env('AZURE_OPENAI_API_VERSION', '2024-10-21'),
            'deployment' => env('AZURE_OPENAI_DEPLOYMENT', 'gpt-4o'),
            'embedding_deployment' => env('AZURE_OPENAI_EMBEDDING_DEPLOYMENT', 'text-embedding-3-small'),
        ],

        'cohere' => [
            'driver' => 'cohere',
            'key' => env('COHERE_API_KEY'),
        ],

        'deepseek' => [
            'driver' => 'deepseek',
            'key' => env('DEEPSEEK_API_KEY'),
            'models' => [
                'text' => [
                    'default' => env('DEEPSEEK_MODEL', 'deepseek-v4-flash'),
                    'cheapest' => 'deepseek-v4-flash',
                    'smartest' => 'deepseek-v4-pro',
                ],
            ],
        ],

        'eleven' => [
            'driver' => 'eleven',
            'key' => env('ELEVENLABS_API_KEY'),
        ],

        'gemini' => [
            'driver' => 'gemini',
            'key' => env('GEMINI_API_KEY'),
        ],

        'groq' => [
            'driver' => 'groq',
            'key' => env('GROQ_API_KEY'),
            'url' => env('GROQ_URL', 'https://api.groq.com/openai/v1'),
        ],

        'jina' => [
            'driver' => 'jina',
            'key' => env('JINA_API_KEY'),
        ],

        'mistral' => [
            'driver' => 'mistral',
            'key' => env('MISTRAL_API_KEY'),
            'url' => env('MISTRAL_URL', 'https://api.mistral.ai/v1'),
        ],

        'ollama' => [
            'driver' => 'ollama',
            'key' => env('OLLAMA_API_KEY', ''),
            'url' => env('OLLAMA_BASE_URL', 'http://localhost:11434'),
        ],

        'openai' => [
            'driver' => 'openai',
            'key' => env('OPENAI_API_KEY'),
            'url' => env('OPENAI_URL', 'https://api.openai.com/v1'),
            'models' => [
                'text' => [
                    'default' => (env('OPENAI_MODEL') ?: env('AI_MODEL')) ?: 'gpt-5.4',
                    'cheapest' => env('OPENAI_CHEAPEST_MODEL') ?: 'gpt-5.4-nano',
                    'smartest' => env('OPENAI_SMARTEST_MODEL') ?: 'gpt-5.4-pro',
                ],
                'image' => [
                    'default' => env('OPENAI_IMAGE_MODEL') ?: 'gpt-image-1.5',
                ],
                'audio' => [
                    'default' => env('OPENAI_AUDIO_MODEL') ?: 'gpt-4o-mini-tts',
                ],
                'transcription' => [
                    'default' => env('OPENAI_TRANSCRIPTION_MODEL') ?: 'gpt-4o-transcribe-diarize',
                ],
                'embeddings' => [
                    'default' => env('OPENAI_EMBEDDING_MODEL') ?: 'text-embedding-3-small',
                    'dimensions' => (int) (env('OPENAI_EMBEDDING_DIMENSIONS') ?: 1536),
                ],
            ],
        ],

        'openrouter' => [
            'driver' => 'openrouter',
            'key' => env('OPENROUTER_API_KEY'),
        ],

        'voyageai' => [
            'driver' => 'voyageai',
            'key' => env('VOYAGEAI_API_KEY'),
        ],

        'xai' => [
            'driver' => 'xai',
            'key' => env('XAI_API_KEY'),
            'url' => env('XAI_URL', 'https://api.x.ai/v1'),
        ],
    ],

];
