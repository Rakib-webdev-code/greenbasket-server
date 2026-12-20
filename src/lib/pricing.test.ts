import { describe, expect, it } from "vitest";
import {
  computeTotals,
  DELIVERY_CHARGE,
  FREE_DELIVERY_THRESHOLD,
  roundMoney,
} from "./pricing.js";

describe("roundMoney", () => {
  it("rounds to two decimal places", () => {
    expect(roundMoney(1.005)).toBe(1.01);
    expect(roundMoney(12.345)).toBe(12.35);
  });
});

describe("computeTotals", () => {
  it("adds delivery below the free delivery threshold", () => {
    expect(computeTotals([{ price: 100, quantity: 2 }])).toMatchObject({
      subtotal: 200,
      discount: 0,
      deliveryCharge: DELIVERY_CHARGE,
      total: 260,
    });
  });

  it("waives delivery at exactly 1500 after discount", () => {
    expect(
      computeTotals([{ price: 1600, discountPrice: 1500, quantity: 1 }]),
    ).toMatchObject({
      subtotal: 1600,
      discount: 100,
      deliveryCharge: 0,
      total: 1500,
    });
  });

  it("calculates discounts using discounted unit prices", () => {
    expect(
      computeTotals([{ price: 120, discountPrice: 100, quantity: 3 }]),
    ).toMatchObject({ subtotal: 360, discount: 60, total: 360 });
  });

  it("returns zero totals for an empty cart", () => {
    expect(computeTotals([])).toEqual({
      totalQuantity: 0,
      subtotal: 0,
      discount: 0,
      deliveryCharge: 0,
      total: 0,
      freeDeliveryRemaining: FREE_DELIVERY_THRESHOLD,
    });
  });
});

import { canTransitionOrderStatus } from "../services/orders.js";

describe("canTransitionOrderStatus", () => {
  it("allows only configured forward steps and cancellation points", () => {
    expect(canTransitionOrderStatus("pending", "confirmed")).toBe(true);
    expect(canTransitionOrderStatus("pending", "cancelled")).toBe(true);
    expect(canTransitionOrderStatus("pending", "delivered")).toBe(false);
    expect(canTransitionOrderStatus("delivered", "cancelled")).toBe(false);
  });
});
