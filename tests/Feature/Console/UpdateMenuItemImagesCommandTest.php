<?php

namespace Tests\Feature\Console;

use App\Models\Branch;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class UpdateMenuItemImagesCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_updates_image_url_when_file_exists_and_sets_null_when_missing(): void
    {
        Storage::fake('public');

        $user = User::factory()->create();
        $branch = Branch::factory()->create(['user_id' => $user->id]);
        $category = MenuCategory::factory()->create(['branch_id' => $branch->id]);

        $itemWithPhoto = MenuItem::factory()->create([
            'branch_id' => $branch->id,
            'menu_category_id' => $category->id,
            'name' => 'Nasi Goreng Spesial',
            'slug' => 'nasi-goreng-spesial',
            'image_url' => null,
        ]);

        $itemWithoutPhoto = MenuItem::factory()->create([
            'branch_id' => $branch->id,
            'menu_category_id' => $category->id,
            'name' => 'Mie Goreng Jawa',
            'slug' => 'mie-goreng-jawa',
            'image_url' => 'some-old-url.jpg',
        ]);

        Storage::disk('public')->put('menu-items/nasi-goreng-spesial.jpg', 'fake-image-content');

        $this->artisan('menu:update-images', ['--branch' => $branch->id])
            ->expectsOutputToContain('1 item(s) updated with image_url:')
            ->expectsOutputToContain('1 item(s) missing image file in storage/app/public/menu-items/')
            ->assertSuccessful();

        $this->assertSame('storage/menu-items/nasi-goreng-spesial.jpg', $itemWithPhoto->fresh()->image_url);
        $this->assertNull($itemWithoutPhoto->fresh()->image_url);
    }
}
