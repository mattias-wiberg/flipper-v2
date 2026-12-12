import { createClient } from "@supabase/supabase-js";

export const credentials = {
  email: "deal-smoke@example.com",
  password: "local-chromium-deal-fixture",
};

export async function seedDeal(apiUrl, serviceRoleKey) {
  const supabase = createClient(apiUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } =
    await supabase.auth.admin.createUser({
      ...credentials,
      email_confirm: true,
    });
  if (userError) {
    throw new Error(
      `Creating the smoke test user failed: ${userError.message}`,
    );
  }

  const { data: tokenData, error: tokenError } = await supabase
    .from("tokens")
    .insert({ user_id: userData.user.id })
    .select("token")
    .single();
  if (tokenError) {
    throw new Error(
      `Creating the smoke test token failed: ${tokenError.message}`,
    );
  }

  const bag = {
    token: tokenData.token,
    item_type_id: "T4_BAG",
    item_group_type_id: "T4_BAG",
    tier: 4,
    quality_level: 1,
    enchantment_level: 0,
    amount: 1,
    expires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  };
  const { error: ordersError } = await supabase.from("orders").insert([
    {
      ...bag,
      id: 1,
      action_type: "offer",
      location_id: 2004,
      unit_price_silver: 200,
    },
    {
      ...bag,
      id: 2,
      action_type: "request",
      location_id: 3005,
      unit_price_silver: 500,
    },
  ]);
  if (ordersError) {
    throw new Error(
      `Creating the smoke test orders failed: ${ordersError.message}`,
    );
  }
}
