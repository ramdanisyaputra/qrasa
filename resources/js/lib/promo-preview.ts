export type ActivePromoPreview = {
    id: number;
    code: string | null;
    name: string;
    description: string | null;
    campaign_type: 'voucher' | 'bundle_price' | 'buy_x_get_y' | 'repeat_visit';
    campaign_label: string;
    is_auto_applied: boolean;
    min_order_amount: number;
    channel_scopes: string[];
    required_items: Array<{
        menu_item_id: number;
        menu_item_name: string;
        quantity: number;
        unit_price: number;
    }>;
    bundle_price: number;
    reward_item: {
        menu_item_id: number;
        menu_item_name: string;
        unit_price: number;
        quantity: number;
        discount_percent: number;
    } | null;
    repeat_requirement: {
        required_completed_orders: number;
        lookback_days: number | null;
    };
    discount_type: 'nominal' | 'percent' | null;
    discount_value: number;
    max_discount_amount: number | null;
    summary: string;
};

export type PromoPreviewCartLine = {
    menu_item_id: number;
    quantity: number;
    unit_price: number;
};

export type ResolvedPromoPreview = {
    promo_id: number;
    name: string;
    campaign_type: ActivePromoPreview['campaign_type'];
    discount_amount: number;
    summary: string;
    bonus_items: Array<{
        menu_item_id: number;
        menu_item_name: string;
        quantity: number;
        unit_price: number;
    }>;
};

const roundCurrency = (value: number): number => Math.round(value * 100) / 100;

const quantityMapFromCart = (cartItems: PromoPreviewCartLine[]): Record<number, number> =>
    cartItems.reduce<Record<number, number>>((accumulator, item) => {
        accumulator[item.menu_item_id] = (accumulator[item.menu_item_id] ?? 0) + item.quantity;

        return accumulator;
    }, {});

const matchedBundleCount = (
    requiredItems: ActivePromoPreview['required_items'],
    quantityMap: Record<number, number>,
): number => {
    if (requiredItems.length === 0) {
        return 0;
    }

    return Math.min(
        ...requiredItems.map((item) => {
            const quantity = quantityMap[item.menu_item_id] ?? 0;

            return Math.floor(quantity / item.quantity);
        }),
    );
};

const evaluateBundlePromo = (
    promo: ActivePromoPreview,
    quantityMap: Record<number, number>,
): ResolvedPromoPreview | null => {
    const bundleCount = matchedBundleCount(promo.required_items, quantityMap);

    if (bundleCount < 1 || promo.bundle_price <= 0) {
        return null;
    }

    const regularPrice = promo.required_items.reduce((total, item) => {
        return total + (item.unit_price * item.quantity * bundleCount);
    }, 0);
    const discountAmount = roundCurrency(regularPrice - (promo.bundle_price * bundleCount));

    if (discountAmount <= 0) {
        return null;
    }

    return {
        promo_id: promo.id,
        name: promo.name,
        campaign_type: promo.campaign_type,
        discount_amount: discountAmount,
        summary: `${promo.name} x${bundleCount}`,
        bonus_items: [],
    };
};

const evaluateBuyXGetYPromo = (
    promo: ActivePromoPreview,
    quantityMap: Record<number, number>,
): ResolvedPromoPreview | null => {
    if (promo.reward_item === null) {
        return null;
    }

    const bundleCount = matchedBundleCount(promo.required_items, quantityMap);

    if (bundleCount < 1) {
        return null;
    }

    const rewardQuantity = promo.reward_item.quantity * bundleCount;
    const rewardLineSubtotal = promo.reward_item.unit_price * rewardQuantity;
    const discountAmount = roundCurrency(rewardLineSubtotal * (promo.reward_item.discount_percent / 100));

    if (discountAmount <= 0) {
        return null;
    }

    return {
        promo_id: promo.id,
        name: promo.name,
        campaign_type: promo.campaign_type,
        discount_amount: discountAmount,
        summary: `Bonus ${rewardQuantity}x ${promo.reward_item.menu_item_name}`,
        bonus_items: [{
            menu_item_id: promo.reward_item.menu_item_id,
            menu_item_name: promo.reward_item.menu_item_name,
            quantity: rewardQuantity,
            unit_price: promo.reward_item.unit_price,
        }],
    };
};

export const resolveBestAutomaticPromoPreview = (
    promos: ActivePromoPreview[],
    cartItems: PromoPreviewCartLine[],
    orderSource: string,
): ResolvedPromoPreview | null => {
    const quantityMap = quantityMapFromCart(cartItems);

    const candidates = promos
        .filter((promo) => promo.is_auto_applied)
        .filter((promo) => promo.channel_scopes.length === 0 || promo.channel_scopes.includes(orderSource))
        .filter((promo) => {
            const subtotal = cartItems.reduce((total, item) => total + (item.unit_price * item.quantity), 0);

            return subtotal >= promo.min_order_amount;
        })
        .map((promo) => {
            switch (promo.campaign_type) {
                case 'bundle_price':
                    return evaluateBundlePromo(promo, quantityMap);
                case 'buy_x_get_y':
                    return evaluateBuyXGetYPromo(promo, quantityMap);
                default:
                    return null;
            }
        })
        .filter((promo): promo is ResolvedPromoPreview => promo !== null)
        .sort((left, right) => {
            if (right.discount_amount !== left.discount_amount) {
                return right.discount_amount - left.discount_amount;
            }

            return left.promo_id - right.promo_id;
        });

    return candidates[0] ?? null;
};
