import { createMedusaSdk } from "@/lib/sdk";

export type StoreRegionInfo = {
  id: string;
  currencyCode: string;
  countryCode: string;
};

export async function resolveStoreRegion(): Promise<StoreRegionInfo> {
  const sdk = createMedusaSdk();
  const { regions } = await sdk.store.region.list({
    fields: "id,currency_code,*countries",
    limit: 50,
    offset: 0,
  });

  if (!regions?.length) {
    throw new Error("No regions returned from Medusa Store API.");
  }

  const prefer = process.env.NEXT_PUBLIC_DEFAULT_REGION?.trim().toLowerCase();
  if (prefer) {
    const hit = regions.find((r) =>
      r.countries?.some((c) => (c.iso_2 ?? "").toLowerCase() === prefer)
    );
    if (hit) {
      const cc = hit.countries?.find((c) => (c.iso_2 ?? "").toLowerCase() === prefer);
      return {
        id: hit.id,
        currencyCode: (hit.currency_code ?? "eur").toLowerCase(),
        countryCode: (cc?.iso_2 ?? hit.countries?.[0]?.iso_2 ?? prefer).toLowerCase(),
      };
    }
  }

  const first = regions[0]!;
  return {
    id: first.id,
    currencyCode: (first.currency_code ?? "eur").toLowerCase(),
    countryCode: (first.countries?.[0]?.iso_2 ?? "us").toLowerCase(),
  };
}
