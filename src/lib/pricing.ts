export const DELIVERY_CHARGE = 60;
export const FREE_DELIVERY_THRESHOLD = 1500;

export interface PricedItem {
  price: number;
  discountPrice?: number | null;
  quantity: number;
}

export function computeTotals(items: PricedItem[]) {
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const discount = items.reduce((sum, item) => sum + (item.price - (item.discountPrice ?? item.price)) * item.quantity, 0);
  const payableItems = subtotal - discount;
  const deliveryCharge = payableItems >= FREE_DELIVERY_THRESHOLD || items.length === 0 ? 0 : DELIVERY_CHARGE;
  return {
    totalQuantity,
    subtotal,
    discount,
    deliveryCharge,
    total: payableItems + deliveryCharge,
    freeDeliveryRemaining: Math.max(0, FREE_DELIVERY_THRESHOLD - payableItems),
  };
}
