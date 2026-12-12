import { createHash } from "node:crypto";
import { getDeals } from "@/lib/deals";
import type { Tables } from "@/database.types";

type ExportedOrder = Omit<Tables<"orders">, "token" | "created_at">;

export function summarizeGoldenDeals(orders: ExportedOrder[]) {
  // The persisted-order exporter sorts by ID and omits the generated timestamp.
  // Preserve that order for profit ties and give every row a fixed timestamp.
  const createdAt = new Date("2000-01-01T00:00:00.000Z");
  const buyOrders = [];
  const sellOrders = [];
  for (const {
    action_type,
    id,
    item_type_id,
    item_group_type_id,
    location_id,
    tier,
    quality_level,
    enchantment_level,
    unit_price_silver,
    amount,
  } of orders) {
    const order = {
      id,
      item_type_id,
      item_group_type_id,
      location_id,
      quality_level,
      enchantment_level,
      unit_price_silver,
      amount,
      created_at: createdAt,
    };
    if (action_type === "request") {
      buyOrders.push(order);
    } else if (action_type === "offer") {
      sellOrders.push({ ...order, tier });
    } else {
      throw new Error(`Unexpected golden order action: ${action_type}`);
    }
  }

  const result = getDeals({
    buyOrders,
    sellOrders,
    premium: true,
    qualityUpgrade: true,
    enchantmentUpgrade: true,
    minProfit: 0,
    minPercentualProfit: 0,
    profitGate: "and",
  });
  return {
    buyOrderCount: buyOrders.length,
    sellOrderCount: sellOrders.length,
    potentialDealsCount: result.potentialDealsCount,
    dealsCount: result.deals.length,
    sha256: createHash("sha256").update(JSON.stringify(result)).digest("hex"),
    firstDeal: result.deals[0],
  };
}
