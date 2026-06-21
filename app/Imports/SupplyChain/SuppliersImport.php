<?php

namespace App\Imports\SupplyChain;

use App\Models\Branch;
use App\Models\Supplier;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Maatwebsite\Excel\Concerns\SkipsEmptyRows;
use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use Throwable;

class SuppliersImport implements SkipsEmptyRows, ToCollection, WithHeadingRow
{
    private int $created = 0;

    private int $updated = 0;

    private int $skipped = 0;

    /**
     * @var array<int, string>
     */
    private array $errors = [];

    public function __construct(
        private readonly Branch $branch,
        private readonly ?int $createdByUserId,
    ) {}

    /**
     * @param  Collection<int, Collection<string, mixed>>  $collection
     */
    public function collection(Collection $collection): void
    {
        foreach ($collection as $index => $row) {
            $rowNumber = $index + 2;

            if (! $row instanceof Collection) {
                $this->skip($rowNumber, 'Row could not be read.');

                continue;
            }

            try {
                $this->importRow($row->all(), $rowNumber);
            } catch (Throwable $exception) {
                report($exception);

                $this->skip($rowNumber, 'Unexpected import error.');
            }
        }
    }

    /**
     * @return array{created:int, updated:int, skipped:int, errors:array<int, string>}
     */
    public function result(): array
    {
        return [
            'created' => $this->created,
            'updated' => $this->updated,
            'skipped' => $this->skipped,
            'errors' => $this->errors,
        ];
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function importRow(array $row, int $rowNumber): void
    {
        $name = $this->stringValue($this->value($row, ['name', 'supplier_name', 'pemasok', 'nama_pemasok']));

        if ($name === null) {
            $this->skip($rowNumber, 'Supplier name is required.');

            return;
        }

        if (Str::length($name) > 160) {
            $this->skip($rowNumber, 'Supplier name is too long.');

            return;
        }

        $contactPerson = $this->stringValue($this->value($row, ['contact_person', 'pic', 'kontak', 'orang_kontak']));
        if ($contactPerson !== null && Str::length($contactPerson) > 120) {
            $this->skip($rowNumber, 'Contact person name is too long.');

            return;
        }

        $phone = $this->stringValue($this->value($row, ['phone', 'telp', 'telepon', 'no_telp', 'no_hp']));
        if ($phone !== null && Str::length($phone) > 50) {
            $this->skip($rowNumber, 'Phone number is too long.');

            return;
        }

        $email = $this->stringValue($this->value($row, ['email', 'surel']));
        if ($email !== null) {
            if (Str::length($email) > 160) {
                $this->skip($rowNumber, 'Email address is too long.');

                return;
            }
            if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $this->skip($rowNumber, 'Email address format is invalid.');

                return;
            }
        }

        $address = $this->stringValue($this->value($row, ['address', 'alamat']));
        if ($address !== null && Str::length($address) > 2000) {
            $this->skip($rowNumber, 'Address is too long.');

            return;
        }

        $paymentTerms = $this->stringValue($this->value($row, ['payment_terms', 'terms', 'payment', 'syarat_pembayaran']));
        if ($paymentTerms !== null) {
            $paymentTerms = Str::lower(preg_replace('/\s+/', '_', trim($paymentTerms)));
            $paymentTerms = str_replace('-', '_', $paymentTerms);
            if (! in_array($paymentTerms, ['cod', 'net_7', 'net_14', 'net_30'])) {
                if ($paymentTerms === 'net7') {
                    $paymentTerms = 'net_7';
                } elseif ($paymentTerms === 'net14') {
                    $paymentTerms = 'net_14';
                } elseif ($paymentTerms === 'net30') {
                    $paymentTerms = 'net_30';
                } else {
                    $paymentTerms = 'cod'; // default to cod
                }
            }
        } else {
            $paymentTerms = 'cod';
        }

        $isActive = $this->booleanValue($this->value($row, ['is_active', 'active', 'aktif']));
        $notes = $this->stringValue($this->value($row, ['notes', 'catatan']));
        if ($notes !== null && Str::length($notes) > 2000) {
            $this->skip($rowNumber, 'Notes are too long.');

            return;
        }

        $supplier = $this->findExistingSupplier($name);

        if ($supplier === null) {
            $this->createSupplier(
                name: $name,
                contactPerson: $contactPerson,
                phone: $phone,
                email: $email,
                address: $address,
                paymentTerms: $paymentTerms,
                isActive: $isActive,
                notes: $notes,
            );
        } else {
            $this->updateSupplier(
                supplier: $supplier,
                row: $row,
                name: $name,
                contactPerson: $contactPerson,
                phone: $phone,
                email: $email,
                address: $address,
                paymentTerms: $paymentTerms,
                isActive: $isActive,
                notes: $notes,
            );
        }
    }

    private function createSupplier(
        string $name,
        ?string $contactPerson,
        ?string $phone,
        ?string $email,
        ?string $address,
        string $paymentTerms,
        ?bool $isActive,
        ?string $notes,
    ): void {
        DB::transaction(function () use (
            $name,
            $contactPerson,
            $phone,
            $email,
            $address,
            $paymentTerms,
            $isActive,
            $notes,
        ): void {
            Supplier::query()->create([
                'user_id' => $this->branch->user_id,
                'branch_id' => $this->branch->id,
                'name' => $name,
                'contact_person' => $contactPerson,
                'phone' => $phone,
                'email' => $email,
                'address' => $address,
                'payment_terms' => $paymentTerms,
                'is_active' => $isActive ?? true,
                'notes' => $notes,
            ]);

            $this->created++;
        });
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function updateSupplier(
        Supplier $supplier,
        array $row,
        string $name,
        ?string $contactPerson,
        ?string $phone,
        ?string $email,
        ?string $address,
        string $paymentTerms,
        ?bool $isActive,
        ?string $notes,
    ): void {
        DB::transaction(function () use (
            $supplier,
            $row,
            $name,
            $contactPerson,
            $phone,
            $email,
            $address,
            $paymentTerms,
            $isActive,
            $notes,
        ): void {
            $updates = [
                'name' => $name,
            ];

            if ($this->hasAnyHeading($row, ['contact_person', 'pic', 'kontak', 'orang_kontak'])) {
                $updates['contact_person'] = $contactPerson;
            }

            if ($this->hasAnyHeading($row, ['phone', 'telp', 'telepon', 'no_telp', 'no_hp'])) {
                $updates['phone'] = $phone;
            }

            if ($this->hasAnyHeading($row, ['email', 'surel'])) {
                $updates['email'] = $email;
            }

            if ($this->hasAnyHeading($row, ['address', 'alamat'])) {
                $updates['address'] = $address;
            }

            if ($this->hasAnyHeading($row, ['payment_terms', 'terms', 'payment', 'syarat_pembayaran'])) {
                $updates['payment_terms'] = $paymentTerms;
            }

            if ($isActive !== null) {
                $updates['is_active'] = $isActive;
            }

            if ($this->hasAnyHeading($row, ['notes', 'catatan'])) {
                $updates['notes'] = $notes;
            }

            $supplier->update($updates);

            $this->updated++;
        });
    }

    private function findExistingSupplier(string $name): ?Supplier
    {
        return Supplier::query()
            ->where('branch_id', $this->branch->id)
            ->whereRaw('LOWER(name) = ?', [Str::lower($name)])
            ->first();
    }

    /**
     * @param  array<string, mixed>  $row
     * @param  array<int, string>  $keys
     */
    private function value(array $row, array $keys): mixed
    {
        foreach ($keys as $key) {
            if (array_key_exists($key, $row) && $row[$key] !== null && (is_bool($row[$key]) || trim((string) $row[$key]) !== '')) {
                return $row[$key];
            }
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $row
     * @param  array<int, string>  $keys
     */
    private function hasAnyHeading(array $row, array $keys): bool
    {
        foreach ($keys as $key) {
            if (array_key_exists($key, $row)) {
                return true;
            }
        }

        return false;
    }

    private function stringValue(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }

    private function booleanValue(mixed $value): ?bool
    {
        if (is_bool($value)) {
            return $value;
        }

        if ($value === null || trim((string) $value) === '') {
            return null;
        }

        $normalizedValue = Str::lower(trim((string) $value));

        return match ($normalizedValue) {
            '1', 'true', 'yes', 'y', 'aktif', 'active', 'ya', 'iya' => true,
            '0', 'false', 'no', 'n', 'nonaktif', 'inactive', 'tidak' => false,
            default => null,
        };
    }

    private function skip(int $rowNumber, string $message): void
    {
        $this->skipped++;

        if (count($this->errors) < 10) {
            $this->errors[] = "Row {$rowNumber}: {$message}";
        }
    }
}
