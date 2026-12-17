// Accès boutique Shopify via l'Admin API GraphQL.
// Sans SHOPIFY_STORE_DOMAIN / SHOPIFY_ADMIN_TOKEN : mode démo (données fictives).

const API_VERSION = process.env.SHOPIFY_API_VERSION || "2026-10";

export function shopifyDemo(): boolean {
  return !process.env.SHOPIFY_STORE_DOMAIN || !process.env.SHOPIFY_ADMIN_TOKEN;
}

async function gql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(
    `https://${process.env.SHOPIFY_STORE_DOMAIN}/admin/api/${API_VERSION}/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": process.env.SHOPIFY_ADMIN_TOKEN!,
      },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
    },
  );
  if (!res.ok) throw new Error(`Shopify HTTP ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { data?: T; errors?: unknown };
  if (json.errors) throw new Error(`Shopify: ${JSON.stringify(json.errors)}`);
  return json.data as T;
}

export interface ProductInfo {
  id: string;
  title: string;
  status: string;
  prix: string[];
  stock: number | null;
  url: string | null;
  description: string;
}

const DEMO_PRODUCTS: ProductInfo[] = [
  {
    id: "gid://shopify/Product/DEMO1",
    title: "Lampe coucher de soleil (DÉMO)",
    status: "ACTIVE",
    prix: ["29.90"],
    stock: 120,
    url: null,
    description: "<p>Projette une lumière coucher de soleil. 16 couleurs. USB.</p>",
  },
];

export async function getProducts(): Promise<ProductInfo[]> {
  if (shopifyDemo()) return DEMO_PRODUCTS;
  type R = {
    products: {
      nodes: {
        id: string;
        title: string;
        status: string;
        totalInventory: number | null;
        onlineStoreUrl: string | null;
        descriptionHtml: string;
        variants: { nodes: { price: string }[] };
      }[];
    };
  };
  const data = await gql<R>(`{
    products(first: 20, sortKey: UPDATED_AT, reverse: true) {
      nodes {
        id title status totalInventory onlineStoreUrl descriptionHtml
        variants(first: 5) { nodes { price } }
      }
    }
  }`);
  return data.products.nodes.map((p) => ({
    id: p.id,
    title: p.title,
    status: p.status,
    prix: p.variants.nodes.map((v) => v.price),
    stock: p.totalInventory,
    url: p.onlineStoreUrl,
    description: p.descriptionHtml.slice(0, 3000),
  }));
}

export interface SalesSummary {
  commandes: number;
  chiffreAffairesEur: number;
  depuis: string;
}

export async function getSales(sinceIso: string): Promise<SalesSummary> {
  if (shopifyDemo()) return { commandes: 0, chiffreAffairesEur: 0, depuis: sinceIso };
  type R = {
    orders: { nodes: { totalPriceSet: { shopMoney: { amount: string } } }[] };
  };
  const data = await gql<R>(
    `query($q: String!) {
      orders(first: 250, query: $q) {
        nodes { totalPriceSet { shopMoney { amount } } }
      }
    }`,
    { q: `created_at:>=${sinceIso.slice(0, 10)}` },
  );
  const total = data.orders.nodes.reduce((sum, o) => sum + Number(o.totalPriceSet.shopMoney.amount), 0);
  return { commandes: data.orders.nodes.length, chiffreAffairesEur: total, depuis: sinceIso };
}

export async function updateProductDescription(productId: string, descriptionHtml: string): Promise<string> {
  if (shopifyDemo()) return `DÉMO : fiche ${productId} aurait été mise à jour.`;
  type R = { productUpdate: { product: { id: string } | null; userErrors: { message: string }[] } };
  const data = await gql<R>(
    `mutation($product: ProductUpdateInput!) {
      productUpdate(product: $product) { product { id } userErrors { message } }
    }`,
    { product: { id: productId, descriptionHtml } },
  );
  if (data.productUpdate.userErrors.length) {
    throw new Error(data.productUpdate.userErrors.map((e) => e.message).join("; "));
  }
  return `Fiche ${productId} mise à jour.`;
}
