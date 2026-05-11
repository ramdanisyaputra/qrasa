<?php

namespace App\Support;

use Illuminate\Http\Client\RequestException;
use Laravel\Ai\Exceptions\RateLimitedException;
use Throwable;

final class OwnerAssistantProviderErrors
{
    /**
     * @var array<int, int>
     */
    public const RATE_LIMIT_BACKOFF_SECONDS = [60, 120, 240, 480];

    public static function isRateLimit(Throwable $exception): bool
    {
        foreach (self::exceptionChain($exception) as $current) {
            if ($current instanceof RateLimitedException) {
                return true;
            }

            if ($current instanceof RequestException && $current->response?->status() === 429) {
                return true;
            }
        }

        return false;
    }

    public static function rateLimitReleaseDelay(Throwable $exception, int $attempts): int
    {
        $retryAfter = self::retryAfterSeconds($exception);
        $attemptIndex = max(0, $attempts - 1);
        $fallback = self::RATE_LIMIT_BACKOFF_SECONDS[$attemptIndex] ?? 600;

        return max($retryAfter ?? 0, $fallback);
    }

    public static function retryAfterSeconds(Throwable $exception): ?int
    {
        foreach (self::exceptionChain($exception) as $current) {
            if (! $current instanceof RequestException || $current->response === null) {
                continue;
            }

            $retryAfter = $current->response->header('Retry-After');

            if ($retryAfter === null) {
                continue;
            }

            if (is_numeric($retryAfter)) {
                return max(1, min(900, (int) ceil((float) $retryAfter)));
            }

            $timestamp = strtotime($retryAfter);

            if ($timestamp !== false) {
                return max(1, min(900, $timestamp - now()->timestamp));
            }
        }

        return null;
    }

    public static function happenedAfterToolExecution(Throwable $exception): bool
    {
        foreach (self::exceptionChain($exception) as $current) {
            foreach ($current->getTrace() as $frame) {
                if (($frame['function'] ?? null) === 'continueWithToolResults') {
                    return true;
                }
            }
        }

        return false;
    }

    public static function rateLimitMessage(string $responseLanguage, string $prompt): string
    {
        if (OwnerAssistantLanguage::useIndonesianForDirectReply($responseLanguage, $prompt)) {
            return 'AI sedang kena rate limit dari provider. Jika tadi ada aksi data, sebagian mungkin sudah tersimpan; cek data terbaru lalu kirim "lanjut" untuk meneruskan batch berikutnya.';
        }

        return 'The AI provider is rate limited right now. If this request ran data actions, some changes may already be saved; check the latest data and send "continue" to process the next batch.';
    }

    public static function unavailableMessage(string $responseLanguage, string $prompt): string
    {
        if (OwnerAssistantLanguage::useIndonesianForDirectReply($responseLanguage, $prompt)) {
            return 'AI assistant sedang tidak tersedia sementara. Coba lagi sebentar lagi, atau kirim "lanjut" untuk meneruskan proses terakhir.';
        }

        return 'The AI assistant is temporarily unavailable. Please try again in a moment, or send "continue" to resume the last step.';
    }

    /**
     * @return array<int, Throwable>
     */
    private static function exceptionChain(Throwable $exception): array
    {
        $chain = [];

        do {
            $chain[] = $exception;
            $exception = $exception->getPrevious();
        } while ($exception instanceof Throwable);

        return $chain;
    }
}
