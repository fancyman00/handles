import { createMedusaSdk } from "@/lib/sdk";

export type CarrierPickup = "ozon" | "yandex" | "wb";

export type SavedPickupPoint = {
  id: string;
  carrier: CarrierPickup;
  external_id: string | null;
  name: string;
  address: string;
  city: string;
  postal_code: string | null;
  latitude: number | null;
  longitude: number | null;
  last_used_at: string;
};

export type SavePickupInput = {
  carrier: CarrierPickup;
  external_id?: string | null;
  name: string;
  address: string;
  city: string;
  postal_code?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

export async function listSavedPickupPoints(
  carrier?: CarrierPickup
): Promise<SavedPickupPoint[]> {
  const sdk = createMedusaSdk();
  const qs = carrier ? `?carrier=${carrier}` : "";
  const data = await sdk.client.fetch<{ saved_pickup_points: SavedPickupPoint[] }>(
    `/store/customers/me/saved-pickup-points${qs}`
  );
  return data.saved_pickup_points;
}

export async function savePickupPoint(
  input: SavePickupInput
): Promise<SavedPickupPoint | null> {
  const sdk = createMedusaSdk();
  try {
    const data = await sdk.client.fetch<{ saved_pickup_point: SavedPickupPoint }>(
      "/store/customers/me/saved-pickup-points",
      { method: "POST", body: input }
    );
    return data.saved_pickup_point;
  } catch {
    // A Guest, or a non-pickup carrier — nothing to save.
    return null;
  }
}

export async function deleteSavedPickupPoint(id: string): Promise<void> {
  const sdk = createMedusaSdk();
  await sdk.client.fetch(`/store/customers/me/saved-pickup-points/${id}`, {
    method: "DELETE",
  });
}
