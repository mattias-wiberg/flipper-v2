import { getDeals } from "./deals";
import { fetchAllPages, type KeysetQuery } from "./fetchAllPages";

type Row = { id: number };
type Call = { gt?: number; order?: boolean; limit?: number };

/** In-memory stand-in for a PostgREST query, capped like `max-rows`. */
function fakeSource<T extends Row>(
  table: T[],
  { maxRows = Infinity, failOnCall }: { maxRows?: number; failOnCall?: number } = {},
) {
  const calls: Call[] = [];
  const makeQuery = (): KeysetQuery<T> => {
    const call: Call = {};
    calls.push(call);
    const query: KeysetQuery<T> = {
      gt(_column, value) {
        call.gt = value;
        return query;
      },
      order(_column, { ascending }) {
        call.order = ascending;
        return query;
      },
      limit(count) {
        call.limit = count;
        if (calls.length === failOnCall) {
          return Promise.resolve({ data: null, error: { message: "boom" } });
        }
        const rows = [...table]
          .sort((a, b) => a.id - b.id)
          .filter((row) => call.gt === undefined || row.id > call.gt)
          .slice(0, Math.min(count, maxRows));
        return Promise.resolve({ data: rows, error: null });
      },
    };
    return query;
  };
  return { makeQuery, calls };
}

const order = {
  item_type_id: "T6_MAIN_SWORD",
  item_group_type_id: "T6_MAIN_SWORD",
  enchantment_level: 0,
  quality_level: 1,
  created_at: new Date("2026-01-01"),
  amount: 1,
};

describe("fetchAllPages", () => {
  it("fetches a profitable match that sits beyond the first page", async () => {
    // Unprofitable filler on the first page; the only profitable pair is last.
    const sells = [1, 2, 3, 4, 5].map((id) => ({
      ...order,
      id,
      tier: 6,
      location_id: 1000,
      unit_price_silver: id === 5 ? 100 : 10_000,
    }));
    const buys = [10, 11, 12].map((id) => ({
      ...order,
      id,
      location_id: 2000,
      item_type_id: id === 12 ? "T6_MAIN_SWORD" : "T6_OTHER",
      item_group_type_id: id === 12 ? "T6_MAIN_SWORD" : "T6_OTHER",
      unit_price_silver: 300,
    }));

    const sellOrders = await fetchAllPages(fakeSource(sells).makeQuery, 2);
    const buyOrders = await fetchAllPages(fakeSource(buys).makeQuery, 2);
    expect(sellOrders.error).toBeNull();
    expect(buyOrders.error).toBeNull();

    const { deals } = getDeals({
      sellOrders: sellOrders.data!,
      buyOrders: buyOrders.data!,
      premium: false,
      minProfit: 0,
      minPercentualProfit: 0,
      profitGate: "and",
      qualityUpgrade: false,
      enchantmentUpgrade: false,
    });
    expect(deals).toHaveLength(1);
    expect(deals[0].orders.sellOrder.id).toBe(5);
    expect(deals[0].orders.buyOrder.id).toBe(12);
  });

  it("orders by id and pages with an id cursor, not an offset", async () => {
    const source = fakeSource([{ id: 3 }, { id: 1 }, { id: 7 }]);
    const result = await fetchAllPages(source.makeQuery, 2);

    expect(result.data!.map((row) => row.id)).toEqual([1, 3, 7]);
    expect(source.calls).toEqual([
      { order: true, limit: 2 },
      { gt: 3, order: true, limit: 2 },
      { gt: 7, order: true, limit: 2 },
    ]);
  });

  it("keeps paging past short pages and stops only on an empty page", async () => {
    const table = Array.from({ length: 5 }, (_, i) => ({ id: i + 1 }));
    // max-rows of 2 truncates every page of 3 without an error.
    const source = fakeSource(table, { maxRows: 2 });
    const result = await fetchAllPages(source.makeQuery, 3);

    expect(result.data!.map((row) => row.id)).toEqual([1, 2, 3, 4, 5]);
    expect(source.calls).toHaveLength(4);
  });

  it("returns the error, not partial data, when a later page fails", async () => {
    const source = fakeSource([{ id: 1 }, { id: 2 }, { id: 3 }], {
      failOnCall: 2,
    });
    const result = await fetchAllPages(source.makeQuery, 2);

    expect(result).toEqual({ data: null, error: { message: "boom" } });
  });

  it("defaults to pages of 50,000", async () => {
    const source = fakeSource([{ id: 1 }]);
    await fetchAllPages(source.makeQuery);
    expect(source.calls[0].limit).toBe(50_000);
  });
});
