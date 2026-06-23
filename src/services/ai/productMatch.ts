/**
 * Mise en correspondance des noms de produits (formulations libres du client)
 * avec le catalogue, via fuzzy search Fuse.js. Reprend la logique de
 * ChatWindow.parseAndMatchProducts en version réutilisable.
 */
import Fuse from "fuse.js";
import type { Product } from "@/services/api";

export interface ParsedOrderProduct {
  product: string;
  quantity?: number;
}

export interface MatchedItem {
  product: string; // productId si trouvé, sinon le nom brut
  quantity: number;
  price: number;
}

interface FuseEntry {
  productId: string;
  name: string;
  price: number;
}

function buildFuse(productList: Product[]): Fuse<FuseEntry> {
  const entries: FuseEntry[] = productList.map((p) => ({
    productId: p._id,
    name: p.name,
    price: parseInt(p.min_price || "0"),
  }));
  return new Fuse(entries, { keys: ["name"], threshold: 0.7 });
}

export function parseAndMatchProducts(
  orderProducts: ParsedOrderProduct[],
  productList: Product[]
): MatchedItem[] {
  const fuse = buildFuse(productList);
  return (orderProducts || []).map((orderProd) => {
    const result = fuse.search(orderProd?.product || "");
    if (result.length > 0) {
      const item = result[0].item;
      return {
        product: item.productId,
        quantity: orderProd?.quantity || 1,
        price: item.price,
      };
    }
    return {
      product: orderProd?.product,
      quantity: orderProd?.quantity || 1,
      price: 0,
    };
  });
}

export function searchProducts(
  query: string,
  productList: Product[],
  limit = 5
): Array<{ productId: string; name: string; price: number }> {
  if (!query?.trim()) {
    return productList.slice(0, limit).map((p) => ({
      productId: p._id,
      name: p.name,
      price: parseInt(p.min_price || "0"),
    }));
  }
  const fuse = buildFuse(productList);
  return fuse
    .search(query)
    .slice(0, limit)
    .map((r) => ({
      productId: r.item.productId,
      name: r.item.name,
      price: r.item.price,
    }));
}
