<?php

namespace App\Console\Commands;

use App\Models\MenuItem;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class UpdateMenuItemImagesCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'menu:update-images {--branch=1 : The branch ID to update images for}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Update menu item image URLs for a branch based on existing photos in public storage';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        $branchId = (int) $this->option('branch');

        $this->info("Scanning menu items and image files for branch_id = {$branchId}...");

        $menuItems = MenuItem::query()
            ->where('branch_id', $branchId)
            ->orderBy('id')
            ->get();

        if ($menuItems->isEmpty()) {
            $this->warn("No menu items found for branch_id = {$branchId}.");

            return self::SUCCESS;
        }

        $updatedItems = [];
        $missingFiles = [];

        foreach ($menuItems as $menuItem) {
            // Slugify filename: lowercase, spaces -> hyphens, strip parens/commas/&
            $cleanedName = (string) preg_replace('/[(),&]/', '', $menuItem->name);
            $slug = Str::slug($cleanedName);
            $filename = "{$slug}.jpg";
            $relativePath = "menu-items/{$filename}";
            $storageUrl = "storage/menu-items/{$filename}";

            if (Storage::disk('public')->exists($relativePath)) {
                $menuItem->update([
                    'image_url' => $storageUrl,
                ]);

                $updatedItems[] = [
                    'id' => $menuItem->id,
                    'name' => $menuItem->name,
                    'file' => $filename,
                    'image_url' => $storageUrl,
                ];
            } else {
                $menuItem->update([
                    'image_url' => null,
                ]);

                $missingFiles[] = [
                    'id' => $menuItem->id,
                    'name' => $menuItem->name,
                    'expected_file' => $filename,
                ];
            }
        }

        $this->newLine();
        $this->info('=== Menu Items Image Update Summary ===');

        if (! empty($updatedItems)) {
            $this->info(count($updatedItems).' item(s) updated with image_url:');
            $this->table(['ID', 'Menu Item Name', 'Image File', 'image_url'], $updatedItems);
        } else {
            $this->warn('No items had matching image files.');
        }

        $this->newLine();

        if (! empty($missingFiles)) {
            $this->warn(count($missingFiles).' item(s) missing image file in storage/app/public/menu-items/ (image_url set to null):');
            $this->table(['ID', 'Menu Item Name', 'Expected File'], $missingFiles);
        } else {
            $this->info('All menu items have matching image files.');
        }

        $this->newLine();
        $this->info(sprintf(
            'Completed: %d items updated with image_url, %d files missing out of %d total items.',
            count($updatedItems),
            count($missingFiles),
            $menuItems->count()
        ));

        return self::SUCCESS;
    }
}
