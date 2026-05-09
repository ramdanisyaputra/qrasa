<?php

namespace App\Ai\Tools;

use App\Enums\OrderSource;
use App\Enums\PromoCampaignType;
use App\Enums\StockResetFrequency;
use App\Models\User;
use App\Services\OwnerAssistant\QrasaCrudOperator;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\JsonSchema\Types\Type as SchemaType;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

class QrasaCrudTool implements Tool
{
    public function __construct(
        private readonly User $user,
    ) {}

    public function description(): Stringable|string
    {
        return 'Create or update QRasa branches, dining tables, menu categories, menu items, and promos with tenant-safe permission checks. Delete requests are blocked and returned as confirmation_required.';
    }

    public function handle(Request $request): Stringable|string
    {
        $result = (new QrasaCrudOperator($this->user))->handle($request->all());

        return json_encode($result, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?: '{}';
    }

    public function schema(JsonSchema $schema): array
    {
        $optional = static fn (SchemaType $type): SchemaType => $type->nullable()->required();
        $nullableEnum = static fn (array $values): array => [...array_values($values), null];

        return [
            'action' => $schema->string()
                ->enum(['create', 'update', 'delete'])
                ->required()
                ->description('The CRUD action. Delete is never executed by this tool; it returns confirmation_required.'),
            'resource' => $schema->string()
                ->enum(['branch', 'dining_table', 'menu_category', 'menu_item', 'promo'])
                ->required()
                ->description('The QRasa resource to operate on. Use menu_item for actual sellable menu items.'),
            'id' => $optional($schema->integer())
                ->description('Existing resource id for update/delete when known.'),
            'lookup_name' => $optional($schema->string())
                ->description('Existing name/code to find a resource when id is unknown, for example old menu name, old table code, or promo code.'),
            'branch_id' => $optional($schema->integer())
                ->description('Branch id for branch-scoped resources. Required when the owner has multiple branches unless branch_name is provided.'),
            'branch_name' => $optional($schema->string())
                ->description('Branch name/slug when branch_id is unknown.'),
            'name' => $optional($schema->string())
                ->description('New or created display name, such as branch name, category name, menu item name, or promo name.'),
            'phone' => $optional($schema->string())
                ->description('Branch phone number.'),
            'address' => $optional($schema->string())
                ->description('Branch address.'),
            'is_active' => $optional($schema->boolean())
                ->description('Whether a branch, category, or promo is active.'),
            'code' => $optional($schema->string())
                ->description('Dining table code or promo code, depending on resource. For update with a new code, include lookup_name for the old code.'),
            'seats' => $optional($schema->integer())
                ->description('Dining table seat count. Defaults to 4 when creating a table.'),
            'status' => $optional($schema->string()->enum($nullableEnum(['available', 'occupied', 'reserved', 'maintenance'])))
                ->description('Dining table status.'),
            'table_codes' => $optional($schema->array()
                ->items($schema->string()))
                ->description('Multiple dining table codes to create in a single call, for example ["A1", "A2", "A3"]. Use with resource=dining_table and action=create.'),
            'code_ranges' => $optional($schema->array()
                ->items($schema->string()))
                ->description('Dining table code ranges to create in one call, for example ["A1-A10", "A11-A20"]. Shared seats/status apply unless table_groups is used. When branch_targets is present, these ranges apply to each target branch that does not provide its own codes.'),
            'table_groups' => $optional($schema->array()
                ->items($schema->object([
                    'code_range' => $optional($schema->string())
                        ->description('A dining table code range such as A1-A10 or A1 to A10.'),
                    'table_codes' => $optional($schema->array()
                        ->items($schema->string()))
                        ->description('Explicit dining table codes for this group.'),
                    'prefix' => $optional($schema->string())
                        ->description('Table code prefix for generated ranges, for example A.'),
                    'start_number' => $optional($schema->integer())
                        ->description('First table number for generated ranges.'),
                    'end_number' => $optional($schema->integer())
                        ->description('Last table number for generated ranges.'),
                    'seats' => $optional($schema->integer())
                        ->description('Seat count for this group.'),
                    'status' => $optional($schema->string()->enum($nullableEnum(['available', 'occupied', 'reserved', 'maintenance'])))
                        ->description('Status for this group.'),
                ])))
                ->description('Grouped dining table bulk creation. Use this for requests like A1-A10 with 4 seats and A11-A20 with 2 seats so all tables are created by one tool call.'),
            'branch_targets' => $optional($schema->array()
                ->items($schema->object([
                    'branch_id' => $optional($schema->integer())
                        ->description('Target branch id for this batch.'),
                    'branch_name' => $optional($schema->string())
                        ->description('Target branch name or slug when branch_id is unknown.'),
                    'code_range' => $optional($schema->string())
                        ->description('A dining table code range for this branch, such as A1-A10 or A1 to A10.'),
                    'table_codes' => $optional($schema->array()
                        ->items($schema->string()))
                        ->description('Explicit dining table codes for this branch.'),
                    'code_ranges' => $optional($schema->array()
                        ->items($schema->string()))
                        ->description('Dining table code ranges for this branch.'),
                    'table_groups' => $optional($schema->array()
                        ->items($schema->object([
                            'code_range' => $optional($schema->string())
                                ->description('A dining table code range such as A1-A10 or A1 to A10.'),
                            'table_codes' => $optional($schema->array()
                                ->items($schema->string()))
                                ->description('Explicit dining table codes for this group.'),
                            'prefix' => $optional($schema->string())
                                ->description('Table code prefix for generated ranges, for example A.'),
                            'start_number' => $optional($schema->integer())
                                ->description('First table number for generated ranges.'),
                            'end_number' => $optional($schema->integer())
                                ->description('Last table number for generated ranges.'),
                            'seats' => $optional($schema->integer())
                                ->description('Seat count for this group.'),
                            'status' => $optional($schema->string()->enum($nullableEnum(['available', 'occupied', 'reserved', 'maintenance'])))
                                ->description('Status for this group.'),
                        ])))
                        ->description('Grouped dining table bulk creation for this branch.'),
                    'prefix' => $optional($schema->string())
                        ->description('Table code prefix for generated ranges in this branch, for example A.'),
                    'start_number' => $optional($schema->integer())
                        ->description('First table number for generated ranges in this branch.'),
                    'end_number' => $optional($schema->integer())
                        ->description('Last table number for generated ranges in this branch.'),
                    'seats' => $optional($schema->integer())
                        ->description('Default seat count for this branch target.'),
                    'status' => $optional($schema->string()->enum($nullableEnum(['available', 'occupied', 'reserved', 'maintenance'])))
                        ->description('Default status for this branch target.'),
                    'menu_items' => $optional($schema->array()
                        ->items($schema->object([
                            'name' => $optional($schema->string())
                                ->description('Menu item name for this branch.'),
                            'category_name' => $optional($schema->string())
                                ->description('Menu category name for this branch.'),
                            'description' => $optional($schema->string())
                                ->description('Menu item description for this branch.'),
                            'price' => $optional($schema->number())
                                ->description('Explicit menu item price for this branch.'),
                            'is_available' => $optional($schema->boolean())
                                ->description('Whether this menu item is available to order.'),
                            'customization_options' => $optional($schema->string())
                                ->description('Menu customization options for this branch item.'),
                        ])))
                        ->description('Branch-specific menu items. If omitted, top-level menu_items are applied to this branch.'),
                ])))
                ->description('Use for one request that creates branch-scoped data in multiple branches, especially dining tables or menu items. Table codes and menu names may be the same across different branch targets because they are unique within each branch.'),
            'menu_category_id' => $optional($schema->integer())
                ->description('Menu category id for menu item create/update.'),
            'category_name' => $optional($schema->string())
                ->description('Menu category name. If creating a menu item and the named category does not exist, it will be created in the same branch.'),
            'sort_order' => $optional($schema->integer())
                ->description('Menu category sort order.'),
            'description' => $optional($schema->string())
                ->description('Menu item or promo description.'),
            'price' => $optional($schema->number())
                ->description('Menu item price in the selected branch currency.'),
            'use_default_prices' => $optional($schema->boolean())
                ->description('For menu item bulk creation only. Set true when the owner explicitly says pricing is up to the assistant/defaults are okay. The system will pick sensible starter prices per branch currency.'),
            'menu_items' => $optional($schema->array()
                ->items($schema->object([
                    'name' => $optional($schema->string())
                        ->description('Menu item name.'),
                    'category_name' => $optional($schema->string())
                        ->description('Menu category name. Created in the branch when missing.'),
                    'description' => $optional($schema->string())
                        ->description('Menu item description.'),
                    'price' => $optional($schema->number())
                        ->description('Explicit menu item price for this item. Omit only when use_default_prices is true.'),
                    'is_available' => $optional($schema->boolean())
                        ->description('Whether this menu item is available to order.'),
                    'track_inventory' => $optional($schema->boolean())
                        ->description('Whether this menu item tracks stock.'),
                    'stock_quantity' => $optional($schema->integer())
                        ->description('Menu item stock quantity.'),
                    'customization_options' => $optional($schema->string())
                        ->description('Menu customization options as lines like "Rice Type: Nasi Putih, Nasi Merah".'),
                ])))
                ->description('Bulk menu items to create in one request. Use with resource=menu_item and action=create, especially when creating the same menu in multiple branch_targets.'),
            'is_available' => $optional($schema->boolean())
                ->description('Whether a menu item is available to order.'),
            'track_inventory' => $optional($schema->boolean())
                ->description('Whether a menu item tracks stock.'),
            'stock_quantity' => $optional($schema->integer())
                ->description('Menu item stock quantity.'),
            'stock_reset_frequency' => $optional($schema->string()->enum($nullableEnum(StockResetFrequency::values())))
                ->description('Menu stock reset frequency.'),
            'stock_reset_quantity' => $optional($schema->integer())
                ->description('Menu stock reset quantity.'),
            'customization_options' => $optional($schema->string())
                ->description('Menu customization options as lines like "[Pedas][1][2][3]" or "Sambal: sedikit, sedang, banyak".'),
            'campaign_type' => $optional($schema->string()->enum($nullableEnum(array_map(fn (PromoCampaignType $type): string => $type->value, PromoCampaignType::cases()))))
                ->description('Promo campaign type. Defaults to voucher.'),
            'type' => $optional($schema->string()->enum($nullableEnum(['nominal', 'percent'])))
                ->description('Discount type for voucher/repeat_visit promos.'),
            'discount_value' => $optional($schema->number())
                ->description('Discount amount or percent depending on type.'),
            'max_discount_amount' => $optional($schema->number())
                ->description('Optional max discount cap for percent promos.'),
            'min_order_amount' => $optional($schema->number())
                ->description('Minimum order amount for promo eligibility. Defaults to 0.'),
            'usage_limit' => $optional($schema->integer())
                ->description('Optional promo usage limit.'),
            'per_customer_limit' => $optional($schema->integer())
                ->description('Optional per-customer promo usage limit. Defaults to 1.'),
            'valid_from' => $optional($schema->string())
                ->description('Promo start date. Defaults to today when omitted.'),
            'valid_until' => $optional($schema->string())
                ->description('Promo end date. Defaults to 30 days from today for new assistant-created promos when omitted.'),
            'channel_scopes' => $optional($schema->array()
                ->items($schema->string()->enum(array_map(fn (OrderSource $source): string => $source->value, OrderSource::cases()))))
                ->description('Optional order sources where promo is valid. Empty means all sources.'),
            'priority' => $optional($schema->integer())
                ->description('Promo priority. Lower number has higher priority.'),
            'required_items' => $optional($schema->array()
                ->items($schema->object([
                    'menu_item_id' => $optional($schema->integer())
                        ->description('Menu item id from the provided menu context when known. Use null when only the exact menu item name is known.'),
                    'menu_item_name' => $optional($schema->string())
                        ->description('Exact menu item name from the branch menu context when menu_item_id is unknown. Never ask the owner for raw ids.'),
                    'quantity' => $schema->integer()->required(),
                ])))
                ->description('Required menu items for bundle_price or buy_x_get_y promos. Prefer menu_item_id from context; otherwise use menu_item_name.'),
            'bundle_price' => $optional($schema->number())
                ->description('Bundle final price for bundle_price promos.'),
            'bundle_discount_percent' => $optional($schema->number())
                ->description('Optional discount percent used to calculate bundle_price from required item prices when the owner gives a percentage instead of a final bundle price.'),
            'reward_menu_item_id' => $optional($schema->integer())
                ->description('Reward menu item id for buy_x_get_y promos.'),
            'reward_quantity' => $optional($schema->integer())
                ->description('Reward quantity for buy_x_get_y promos.'),
            'reward_discount_percent' => $optional($schema->number())
                ->description('Reward discount percent for buy_x_get_y promos. Defaults to 100.'),
            'required_completed_orders' => $optional($schema->integer())
                ->description('Required completed orders for repeat_visit promos.'),
            'lookback_days' => $optional($schema->integer())
                ->description('Lookback days for repeat_visit promos.'),
        ];
    }
}
