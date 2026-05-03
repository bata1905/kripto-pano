/**
 * CryptoCompare `categories` ile uyuşmayan Gecko id → etiket eşlemesi.
 * Diğer tüm coinlerde API’den gelen `symbol` büyük harf kullanılır.
 */
const CC_TAG_BY_GECKO_ID: Record<string, string> = {
  bitcoin: "BTC",
  ethereum: "ETH",
  ripple: "XRP",
  binancecoin: "BNB",
  solana: "SOL",
  cardano: "ADA",
  dogecoin: "DOGE",
  "matic-network": "MATIC",
  polkadot: "DOT",
  chainlink: "LINK",
  litecoin: "LTC",
  "avalanche-2": "AVAX",
  "shiba-inu": "SHIB",
  tron: "TRX",
  "wrapped-bitcoin": "WBTC",
  "usd-coin": "USDC",
  dai: "DAI",
};

/**
 * Haber API’si için kategori etiketi.
 * @param symbol CoinGecko markets cevabındaki sembol (örn. btc, eth)
 */
export function resolveNewsTag(
  geckoId: string,
  symbol?: string | null
): string | null {
  const id = geckoId.trim().toLowerCase();
  if (CC_TAG_BY_GECKO_ID[id]) return CC_TAG_BY_GECKO_ID[id];
  const s = symbol?.trim();
  if (!s) return null;
  const u = s.toUpperCase();
  if (!/^[A-Z0-9]{1,20}$/.test(u)) return null;
  return u;
}
