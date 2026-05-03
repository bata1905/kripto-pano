/** newsCategory: CryptoCompare v2/news `categories` parametresi */
export const COINS = [
  { id: "bitcoin", label: "Bitcoin (BTC)", newsCategory: "BTC" },
  { id: "ethereum", label: "Ethereum (ETH)", newsCategory: "ETH" },
  { id: "solana", label: "Solana (SOL)", newsCategory: "SOL" },
  { id: "ripple", label: "XRP", newsCategory: "XRP" },
  { id: "cardano", label: "Cardano (ADA)", newsCategory: "ADA" },
  { id: "dogecoin", label: "Dogecoin (DOGE)", newsCategory: "DOGE" },
] as const;

export type CoinId = (typeof COINS)[number]["id"];

export function coinNewsCategory(coinId: string): string | null {
  const c = COINS.find((x) => x.id === coinId);
  return c?.newsCategory ?? null;
}
