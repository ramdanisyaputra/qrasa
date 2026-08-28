<?php

use App\Support\MenuImageResolver;

test('it resolves null to null', function () {
    expect(MenuImageResolver::resolve(null))->toBeNull();
});

test('it resolves empty or whitespace string to null', function () {
    expect(MenuImageResolver::resolve(''))->toBeNull()
        ->and(MenuImageResolver::resolve('   '))->toBeNull();
});

test('it resolves storage prefix paths to normalized /storage/ URL', function () {
    expect(MenuImageResolver::resolve('storage/x.jpg'))->toBe('/storage/x.jpg')
        ->and(MenuImageResolver::resolve('/storage/x.jpg'))->toBe('/storage/x.jpg')
        ->and(MenuImageResolver::resolve('storage/menu-items/x.jpg'))->toBe('/storage/menu-items/x.jpg')
        ->and(MenuImageResolver::resolve('/storage/menu-items/x.jpg'))->toBe('/storage/menu-items/x.jpg')
        ->and(MenuImageResolver::resolve('menu-items/x.jpg'))->toBe('/storage/menu-items/x.jpg')
        ->and(MenuImageResolver::resolve('/menu-items/x.jpg'))->toBe('/storage/menu-items/x.jpg')
        ->and(MenuImageResolver::resolve('/storage/storage/menu-items/x.jpg'))->toBe('/storage/menu-items/x.jpg')
        ->and(MenuImageResolver::resolve('storage/storage/menu-items/x.jpg'))->toBe('/storage/menu-items/x.jpg');
});

test('it preserves absolute http and https URLs', function () {
    expect(MenuImageResolver::resolve('https://cdn.example.com/x.jpg'))->toBe('https://cdn.example.com/x.jpg')
        ->and(MenuImageResolver::resolve('http://cdn.example.com/x.jpg'))->toBe('http://cdn.example.com/x.jpg')
        ->and(MenuImageResolver::resolve('data:image/png;base64,abc123=='))->toBe('data:image/png;base64,abc123==');
});

test('it extracts relative disk path for public storage', function () {
    expect(MenuImageResolver::diskPath(null))->toBeNull()
        ->and(MenuImageResolver::diskPath(''))->toBeNull()
        ->and(MenuImageResolver::diskPath('https://cdn.example.com/x.jpg'))->toBeNull()
        ->and(MenuImageResolver::diskPath('storage/menu-items/x.jpg'))->toBe('menu-items/x.jpg')
        ->and(MenuImageResolver::diskPath('/storage/menu-items/x.jpg'))->toBe('menu-items/x.jpg')
        ->and(MenuImageResolver::diskPath('menu-items/x.jpg'))->toBe('menu-items/x.jpg')
        ->and(MenuImageResolver::diskPath('/storage/storage/menu-items/x.jpg'))->toBe('menu-items/x.jpg');
});
