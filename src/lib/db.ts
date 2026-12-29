import { auth } from "./firebase";
import { User as FirebaseUser } from "firebase/auth";
import { Product } from "../types";
import { MENU_ITEMS } from "../data";
import {
  StoreHoursSettings,
  DEFAULT_STORE_HOURS,
  setCachedStoreHours,
  getCachedStoreHours,
} from "./storeHours";

export interface UserProfile {
  name: string;
  email: string;
  avatarUrl: string;
  xp: number;
  createdAt: any;
  cashbackAvailable?: boolean;
  cashbackPercent?: number;
  cashbackUnlockedAt?: any;
  cashbackSourceOrderTotal?: number;
  cashbackEarnedCount?: number;
  cashbackRedeemedCount?: number;
  firstPurchaseUsed?: boolean;
}

export interface Order {
  id?: string;
  items: any[];
  totalPrice: number;
  totalPoints: number;
  createdAt: any;
  status?: string;
  isPaid?: boolean;
  paymentStatus?: 'pago' | 'pendente' | 'recusado';
  paidAt?: any;
  userId?: string;
  userName?: string;
  paymentMethod?: string;
  whatsapp?: string;
  address?: string;
  orderNumber?: number;
  receiptAuthCode?: string;
  receiptTimestamp?: string;
  receiptNotes?: string;
  receiptFileName?: string;
  receiptSummary?: string;
  deliveryFee?: number;
  originalDeliveryFee?: number;
  cashbackMode?: 'none' | 'discount_10' | 'free_shipping';
  freeShippingCashback?: boolean;
  cashbackDiscountAmount?: number;
  couponCode?: string;
  changeFor?: string;
  region?: string;
  deliveryNotes?: string;
  adminNotes?: string;
}

export const isOrderPaid = (order: Partial<Order> | undefined | null): boolean => {
  if (!order) return false;
  if (order.isPaid === false || order.paymentStatus === 'pendente' || order.paymentStatus === 'recusado') {
    return false;
  }
  if (order.isPaid === true || order.paymentStatus === 'pago') {
    return true;
  }
  const method = (order.paymentMethod || '').toLowerCase();
  if (method.includes('aprovado') || method.includes('pago online') || method.includes('stripe')) {
    return true;
  }
  return false;
};

const LOCAL_ORDERS_KEY = 'nickel_local_orders_v1';
const LOCAL_DELETED_ORDERS_KEY = 'nickel_deleted_orders_v1';
const LOCAL_USER_BENEFITS_PREFIX = 'nickel_user_benefits_v1_';
const LOCAL_PRODUCTS_KEY = 'nickel_cached_products';
const LOCAL_PROMOS_KEY = 'nickel_cached_promos';
const LOCAL_BANNERS_KEY = 'nickel_cached_banners';
const LOCAL_FEEDBACKS_KEY = 'nickel_cached_feedbacks';
const LOCAL_SITE_SETTINGS_KEY = 'nickel_site_settings';
const LOCAL_PAYMENT_SETTINGS_KEY = 'nickel_payment_settings';
const LOCAL_PRINTER_SETTINGS_KEY = 'nickel_printer_settings';

interface LocalUserBenefits {
  cashbackAvailable: boolean;
  cashbackPercent: number;
  cashbackSourceOrderTotal?: number;
  cashbackEarnedCount?: number;
  cashbackRedeemedCount?: number;
  firstPurchaseUsed: boolean;
  xp?: number;
  updatedAtMs: number;
}

const getDeletedOrderIds = (): Set<string> => {
  try {
    const raw = localStorage.getItem(LOCAL_DELETED_ORDERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return new Set(parsed);
    }
  } catch {}
  return new Set();
};

const markOrderDeletedLocally = (orderId: string) => {
  try {
    const cur = Array.from(getDeletedOrderIds()).filter(id => id !== orderId);
    localStorage.setItem(LOCAL_DELETED_ORDERS_KEY, JSON.stringify([orderId, ...cur].slice(0, 80)));
  } catch {}
};

const getLocalUserBenefits = (userId: string): LocalUserBenefits | null => {
  try {
    const raw = localStorage.getItem(`${LOCAL_USER_BENEFITS_PREFIX}${userId}`);
    if (raw) return JSON.parse(raw) as LocalUserBenefits;
  } catch {}
  return null;
};

const saveLocalUserBenefits = (userId: string, benefits: LocalUserBenefits) => {
  try {
    localStorage.setItem(`${LOCAL_USER_BENEFITS_PREFIX}${userId}`, JSON.stringify(benefits));
  } catch {}
};

const getLocalCachedOrders = (): Order[] => {
  try {
    const deleted = getDeletedOrderIds();
    const raw = localStorage.getItem(LOCAL_ORDERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(o =>
          o &&
          o.id &&
          !deleted.has(o.id) &&
          o.id !== 'TESTE-PIX-1REAL' &&
          o.id !== 'TESTE-ANTERIOR-PIX' &&
          !o.items?.some((it: any) => it.id === 'teste_pix_1real' || (it.name && it.name.includes('Teste PIX')))
        );
      }
    }
  } catch {}
  return [];
};

const saveLocalCachedOrder = (order: Order) => {
  try {
    const current = getLocalCachedOrders().filter(o => o.id !== order.id);
    const updated = [order, ...current].slice(0, 150);
    localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('nickel-orders-updated'));
  } catch {}
};

export const createUserProfile = async (user: FirebaseUser) => {
  const local = getLocalUserBenefits(user.uid);
  let serverData: any = null;
  try {
    const res = await fetch(`/api/users/${encodeURIComponent(user.uid)}`);
    if (res.ok) {
      serverData = await res.json();
    }
  } catch {}

  const payload = {
    name: user.displayName || serverData?.name || "Sem Nome",
    email: user.email || serverData?.email || "",
    avatarUrl: user.photoURL || serverData?.avatarUrl || "",
    xp: serverData?.xp ?? local?.xp ?? 0,
    cashbackAvailable: serverData?.cashbackAvailable ?? local?.cashbackAvailable ?? false,
    cashbackPercent: serverData?.cashbackPercent ?? local?.cashbackPercent ?? 0,
    cashbackSourceOrderTotal: serverData?.cashbackSourceOrderTotal ?? local?.cashbackSourceOrderTotal,
    cashbackEarnedCount: serverData?.cashbackEarnedCount ?? local?.cashbackEarnedCount ?? 0,
    cashbackRedeemedCount: serverData?.cashbackRedeemedCount ?? local?.cashbackRedeemedCount ?? 0,
    firstPurchaseUsed: serverData?.firstPurchaseUsed ?? local?.firstPurchaseUsed ?? false,
    createdAt: serverData?.createdAt || new Date().toISOString(),
  };

  saveLocalUserBenefits(user.uid, {
    cashbackAvailable: Boolean(payload.cashbackAvailable),
    cashbackPercent: Number(payload.cashbackPercent || 0),
    cashbackSourceOrderTotal: payload.cashbackSourceOrderTotal,
    cashbackEarnedCount: Number(payload.cashbackEarnedCount || 0),
    cashbackRedeemedCount: Number(payload.cashbackRedeemedCount || 0),
    firstPurchaseUsed: Boolean(payload.firstPurchaseUsed),
    xp: Number(payload.xp || 0),
    updatedAtMs: Date.now(),
  });

  try {
    await fetch(`/api/users/${encodeURIComponent(user.uid)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {}
};

export const getUserProfile = async (userId: string): Promise<UserProfile | null> => {
  const local = getLocalUserBenefits(userId);
  try {
    const res = await fetch(`/api/users/${encodeURIComponent(userId)}`);
    if (res.ok) {
      const data = await res.json();
      if (data) {
        const resolved: UserProfile = {
          name: data.name || auth.currentUser?.displayName || 'Cliente Nickel',
          email: data.email || auth.currentUser?.email || '',
          avatarUrl: data.avatarUrl || auth.currentUser?.photoURL || '',
          xp: Number(data.xp ?? local?.xp ?? 0),
          createdAt: data.createdAt || null,
          cashbackAvailable: data.cashbackAvailable !== undefined ? Boolean(data.cashbackAvailable) : Boolean(local?.cashbackAvailable),
          cashbackPercent: data.cashbackPercent !== undefined ? Number(data.cashbackPercent) : (local?.cashbackPercent || 0),
          cashbackSourceOrderTotal: data.cashbackSourceOrderTotal ?? local?.cashbackSourceOrderTotal,
          cashbackEarnedCount: data.cashbackEarnedCount ?? local?.cashbackEarnedCount ?? 0,
          cashbackRedeemedCount: data.cashbackRedeemedCount ?? local?.cashbackRedeemedCount ?? 0,
          firstPurchaseUsed: data.firstPurchaseUsed !== undefined ? Boolean(data.firstPurchaseUsed) : Boolean(local?.firstPurchaseUsed),
        };
        saveLocalUserBenefits(userId, {
          cashbackAvailable: Boolean(resolved.cashbackAvailable),
          cashbackPercent: Number(resolved.cashbackPercent || 0),
          cashbackSourceOrderTotal: resolved.cashbackSourceOrderTotal,
          cashbackEarnedCount: resolved.cashbackEarnedCount,
          cashbackRedeemedCount: resolved.cashbackRedeemedCount,
          firstPurchaseUsed: Boolean(resolved.firstPurchaseUsed),
          xp: resolved.xp,
          updatedAtMs: Date.now(),
        });
        return resolved;
      }
    }
  } catch {}

  if (local) {
    return {
      name: auth.currentUser?.displayName || 'Cliente Nickel',
      email: auth.currentUser?.email || '',
      avatarUrl: auth.currentUser?.photoURL || '',
      xp: local.xp || 0,
      createdAt: null,
      cashbackAvailable: local.cashbackAvailable,
      cashbackPercent: local.cashbackPercent,
      cashbackSourceOrderTotal: local.cashbackSourceOrderTotal,
      cashbackEarnedCount: local.cashbackEarnedCount || 0,
      cashbackRedeemedCount: local.cashbackRedeemedCount || 0,
      firstPurchaseUsed: local.firstPurchaseUsed,
    };
  }
  return null;
};

export const updateUserCashbackAndFirstPurchase = async (
  userId: string,
  params: {
    earnedCashback: boolean;
    consumedCashback: boolean;
    orderTotal: number;
    usedFirstPurchaseDiscount?: boolean;
  }
): Promise<UserProfile | null> => {
  if (!userId || userId === 'guest') return null;

  const currentProfile = await getUserProfile(userId);
  const currentAvailable = Boolean(currentProfile?.cashbackAvailable);
  const nextAvailable = params.earnedCashback
    ? true
    : params.consumedCashback
      ? false
      : currentAvailable;

  const nextEarnedCount = (currentProfile?.cashbackEarnedCount || 0) + (params.earnedCashback ? 1 : 0);
  const nextRedeemedCount = (currentProfile?.cashbackRedeemedCount || 0) + (params.consumedCashback ? 1 : 0);
  const nextFirstPurchaseUsed = Boolean(currentProfile?.firstPurchaseUsed || params.usedFirstPurchaseDiscount || true);

  const localBenefits: LocalUserBenefits = {
    cashbackAvailable: nextAvailable,
    cashbackPercent: nextAvailable ? 10 : 0,
    cashbackSourceOrderTotal: params.earnedCashback ? params.orderTotal : currentProfile?.cashbackSourceOrderTotal,
    cashbackEarnedCount: nextEarnedCount,
    cashbackRedeemedCount: nextRedeemedCount,
    firstPurchaseUsed: nextFirstPurchaseUsed,
    xp: currentProfile?.xp ?? 0,
    updatedAtMs: Date.now(),
  };
  saveLocalUserBenefits(userId, localBenefits);

  const patch: Record<string, any> = {
    name: auth.currentUser?.displayName || currentProfile?.name || "Cliente Nickel",
    email: auth.currentUser?.email || currentProfile?.email || "",
    avatarUrl: auth.currentUser?.photoURL || currentProfile?.avatarUrl || "",
    xp: currentProfile?.xp ?? 0,
    cashbackAvailable: nextAvailable,
    cashbackPercent: nextAvailable ? 10 : 0,
    cashbackEarnedCount: nextEarnedCount,
    cashbackRedeemedCount: nextRedeemedCount,
    firstPurchaseUsed: nextFirstPurchaseUsed,
  };
  if (params.earnedCashback) {
    patch.cashbackUnlockedAt = new Date().toISOString();
    patch.cashbackSourceOrderTotal = params.orderTotal;
  }

  try {
    await fetch(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
  } catch {}

  return {
    name: patch.name,
    email: patch.email,
    avatarUrl: patch.avatarUrl,
    xp: patch.xp,
    createdAt: currentProfile?.createdAt || null,
    ...localBenefits,
  };
};

export const addXpToUser = async (userId: string, xpToAdd: number) => {
  if (!userId || userId === 'guest') return;
  try {
    const profile = await getUserProfile(userId);
    const nextXp = (profile?.xp || 0) + xpToAdd;
    const local = getLocalUserBenefits(userId);
    if (local) {
      saveLocalUserBenefits(userId, { ...local, xp: nextXp, updatedAtMs: Date.now() });
    }
    await fetch(`/api/users/${encodeURIComponent(userId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ xp: nextXp }),
    });
  } catch {}
};

export const cleanObjectForFirestore = (obj: any): any => {
  if (obj === null || obj === undefined) return null;
  if (Array.isArray(obj)) {
    return obj.map(item => cleanObjectForFirestore(item));
  }
  if (typeof obj === 'object' && !(obj instanceof Date)) {
    const res: any = {};
    for (const key of Object.keys(obj)) {
      const val = obj[key];
      if (val !== undefined) {
        res[key] = cleanObjectForFirestore(val);
      }
    }
    return res;
  }
  return obj;
};

export const saveOrder = async (userId: string, orderData: Omit<Order, 'createdAt' | 'id'>) => {
  const paid = isOrderPaid(orderData);
  const orderId = 'NKL' + Date.now().toString(36).toUpperCase();
  const localOrder: Order = {
    ...cleanObjectForFirestore(orderData),
    id: orderId,
    isPaid: paid,
    paymentStatus: paid ? 'pago' : (orderData.paymentStatus || 'pendente'),
    userId,
    createdAt: new Date().toISOString(),
  };

  saveLocalCachedOrder(localOrder);

  try {
    await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(localOrder),
    });
  } catch (apiErr) {
    console.warn("Aviso ao salvar pedido na API do servidor:", apiErr);
  }

  if (paid) {
    try {
      await fetch('/api/print-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latestOrderId: localOrder.id,
          orderNumber: orderData.orderNumber || 1,
          isPaid: true,
        }),
      });
    } catch {}
  }

  return orderId;
};

export const markOrderAsPaid = async (orderId: string, orderNumber?: number) => {
  try {
    const localOrders = getLocalCachedOrders();
    const target = localOrders.find(o => o.id === orderId);
    const paidAt = new Date().toISOString();
    if (target) {
      saveLocalCachedOrder({ ...target, isPaid: true, paymentStatus: 'pago', paidAt });
    }

    const patchRes = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPaid: true, paymentStatus: 'pago', paidAt }),
    });

    if (patchRes.status === 404 && target) {
      await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...target, isPaid: true, paymentStatus: 'pago', paidAt }),
      });
    }

    await fetch('/api/print-signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        latestOrderId: orderId,
        orderNumber: orderNumber || target?.orderNumber || 1,
        isPaid: true,
      }),
    });
  } catch (e) {
    console.warn("Aviso ao marcar pedido como pago:", e);
  }
};

export const getLatestOrders = async (userId: string): Promise<Order[]> => {
  const map = new Map<string, Order>();
  getLocalCachedOrders()
    .filter(o => o.userId === userId)
    .forEach(o => { if (o.id) map.set(o.id, o); });

  try {
    const res = await fetch('/api/orders');
    if (res.ok) {
      const serverOrders: Order[] = await res.json();
      if (Array.isArray(serverOrders)) {
        serverOrders
          .filter(o => o && o.userId === userId)
          .forEach(o => { if (o.id) map.set(o.id, o); });
      }
    }
  } catch {}

  return Array.from(map.values())
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    .slice(0, 5);
};

export const getTopUsers = async (): Promise<(UserProfile & { id: string })[]> => {
  return [];
};

export interface Feedback {
  id?: string;
  userId: string;
  userName: string;
  userAvatar: string;
  text: string;
  location: string;
  rating: number;
  foodPhoto?: string;
  createdAt: any;
}

export const addFeedback = async (feedbackData: Omit<Feedback, 'createdAt' | 'id'>) => {
  const newItem: Feedback = {
    ...feedbackData,
    id: `fb_${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  try {
    const raw = localStorage.getItem(LOCAL_FEEDBACKS_KEY);
    const cur: Feedback[] = raw ? JSON.parse(raw) : [];
    localStorage.setItem(LOCAL_FEEDBACKS_KEY, JSON.stringify([newItem, ...cur].slice(0, 50)));
  } catch {}

  try {
    await fetch('/api/feedbacks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(feedbackData),
    });
  } catch {}
};

export const getFeedbacks = async (): Promise<Feedback[]> => {
  try {
    const res = await fetch('/api/feedbacks');
    if (res.ok) {
      const list: Feedback[] = await res.json();
      if (Array.isArray(list)) {
        try {
          localStorage.setItem(LOCAL_FEEDBACKS_KEY, JSON.stringify(list));
        } catch {}
        return list;
      }
    }
  } catch {}

  try {
    const raw = localStorage.getItem(LOCAL_FEEDBACKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
};

export interface PromoCode {
  id?: string;
  code: string;
  discount: number;
}

async function fetchCatalogState(): Promise<{ products: Product[] | null; promos: PromoCode[] | null; banners: Banner[] | null }> {
  try {
    const res = await fetch('/api/catalog');
    if (res.ok) {
      return await res.json();
    }
  } catch {}
  return { products: null, promos: null, banners: null };
}

async function persistCatalogState(patch: { products?: Product[]; promos?: PromoCode[]; banners?: Banner[] }) {
  try {
    await fetch('/api/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
  } catch {}
  window.dispatchEvent(new CustomEvent('nickel-catalog-updated'));
}

function mergeProductsWithDefaults(storedProducts: Product[] | null): Product[] {
  const source = Array.isArray(storedProducts) && storedProducts.length > 0 ? storedProducts : [];
  const dbMap = new Map(source.filter(p => p?.id).map(p => [p.id!, p]));

  const merged = MENU_ITEMS.map(item => {
    const fromDb = dbMap.get(item.id!);
    if (!fromDb) return item;
    return {
      ...item,
      ...fromDb,
      image: fromDb.image || item.image,
      price: fromDb.price ?? item.price,
      paused: Boolean(fromDb.paused),
    };
  });

  const menuItemIds = new Set(MENU_ITEMS.map(i => i.id));
  for (const p of source) {
    if (p.id && p.id !== 'teste_pagamento_10cts' && p.id !== 'teste_pix_1real' && !menuItemIds.has(p.id)) {
      merged.push(p);
    }
  }

  return sortMenuItemsForTodos(
    merged.filter(p => p.id !== 'teste_pagamento_10cts' && p.id !== 'teste_pix_1real')
  );
}

export const getProducts = async (): Promise<Product[]> => {
  const cat = await fetchCatalogState();
  if (Array.isArray(cat.products) && cat.products.length > 0) {
    const merged = mergeProductsWithDefaults(cat.products);
    try {
      localStorage.setItem(LOCAL_PRODUCTS_KEY, JSON.stringify(merged));
    } catch {}
    return merged;
  }

  try {
    const cached = localStorage.getItem(LOCAL_PRODUCTS_KEY);
    if (cached) {
      return mergeProductsWithDefaults(JSON.parse(cached));
    }
  } catch {}

  return sortMenuItemsForTodos(MENU_ITEMS);
};

export const saveProduct = async (product: Omit<Product, 'id'>, id?: string) => {
  const current = await getProducts();
  const targetId = id || `prod_${Date.now()}`;
  const updatedItem = { ...product, id: targetId } as Product;
  const idx = current.findIndex(p => p.id === targetId);
  const next = idx >= 0
    ? current.map((p, i) => (i === idx ? updatedItem : p))
    : [...current, updatedItem];

  try {
    localStorage.setItem(LOCAL_PRODUCTS_KEY, JSON.stringify(next));
  } catch {}
  await persistCatalogState({ products: next });
};

export const toggleProductPause = async (product: Product, paused: boolean) => {
  if (!product.id) return;
  const current = await getProducts();
  const next = current.map(p => (p.id === product.id ? { ...p, ...product, paused } : p));
  try {
    localStorage.setItem(LOCAL_PRODUCTS_KEY, JSON.stringify(next));
  } catch {}
  await persistCatalogState({ products: next });
};

export const deleteProduct = async (id: string) => {
  const current = await getProducts();
  const next = current.filter(p => p.id !== id);
  try {
    localStorage.setItem(LOCAL_PRODUCTS_KEY, JSON.stringify(next));
  } catch {}
  await persistCatalogState({ products: next });
};

export const getPromos = async (): Promise<PromoCode[]> => {
  const cat = await fetchCatalogState();
  if (Array.isArray(cat.promos)) {
    try {
      localStorage.setItem(LOCAL_PROMOS_KEY, JSON.stringify(cat.promos));
    } catch {}
    return cat.promos;
  }
  try {
    const cached = localStorage.getItem(LOCAL_PROMOS_KEY);
    if (cached) return JSON.parse(cached);
  } catch {}
  return [];
};

export const savePromo = async (promo: Omit<PromoCode, 'id'>, id?: string) => {
  const current = await getPromos();
  const targetId = id || promo.code || `promo_${Date.now()}`;
  const updatedItem: PromoCode = { ...promo, id: targetId };
  const idx = current.findIndex(p => p.id === targetId || p.code === promo.code);
  const next = idx >= 0
    ? current.map((p, i) => (i === idx ? updatedItem : p))
    : [...current, updatedItem];

  try {
    localStorage.setItem(LOCAL_PROMOS_KEY, JSON.stringify(next));
  } catch {}
  await persistCatalogState({ promos: next });
};

export const deletePromo = async (id: string) => {
  const current = await getPromos();
  const next = current.filter(p => p.id !== id && p.code !== id);
  try {
    localStorage.setItem(LOCAL_PROMOS_KEY, JSON.stringify(next));
  } catch {}
  await persistCatalogState({ promos: next });
};

export const getAllOrders = async (): Promise<Order[]> => {
  const orderMap = new Map<string, Order>();
  const deleted = getDeletedOrderIds();

  getLocalCachedOrders().forEach(o => {
    if (o.id && !deleted.has(o.id)) orderMap.set(o.id, o);
  });

  try {
    const res = await fetch('/api/orders');
    if (res.ok) {
      const serverOrders: Order[] = await res.json();
      if (Array.isArray(serverOrders)) {
        serverOrders.forEach(o => {
          if (o?.id && !deleted.has(o.id)) {
            orderMap.set(o.id, { ...orderMap.get(o.id), ...o });
          }
        });
      }
    }
  } catch {}

  return Array.from(orderMap.values()).sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
};

export const updateOrderStatus = async (orderId: string, status: string) => {
  try {
    const local = getLocalCachedOrders();
    const target = local.find(o => o.id === orderId);
    if (target) {
      saveLocalCachedOrder({ ...target, status });
    }
    await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
  } catch {}
};

export const getStoreHoursSettings = async (): Promise<StoreHoursSettings> => {
  try {
    const res = await fetch('/api/store-hours');
    if (res.ok) {
      const data = await res.json();
      if (data && data.schedule) {
        const merged = { ...DEFAULT_STORE_HOURS, ...data } as StoreHoursSettings;
        setCachedStoreHours(merged);
        return merged;
      }
    }
  } catch {}
  return getCachedStoreHours();
};

export const saveStoreHoursSettings = async (settings: StoreHoursSettings) => {
  const payload: StoreHoursSettings = {
    ...settings,
    updatedAtMs: Date.now(),
  };
  setCachedStoreHours(payload);
  try {
    localStorage.setItem("nickel_simular_segunda", payload.mode === "closed" ? "true" : "false");
  } catch {}

  try {
    await fetch('/api/store-hours', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {}
  window.dispatchEvent(new CustomEvent('nickel-settings-updated'));
};

export const subscribeToStoreHours = (callback: (settings: StoreHoursSettings) => void) => {
  callback(getCachedStoreHours());

  const fetchServerHours = async () => {
    try {
      const res = await fetch('/api/store-hours');
      if (res.ok) {
        const data = await res.json();
        if (data && data.schedule) {
          const hasOldHours = Array.isArray(data.schedule) && data.schedule.some((d: any) => d.closeTime === '23:45' || d.closeTime === '23:59');
          const merged = {
            ...DEFAULT_STORE_HOURS,
            ...data,
            schedule: hasOldHours ? DEFAULT_STORE_HOURS.schedule : (data.schedule || DEFAULT_STORE_HOURS.schedule),
            mode: (data.mode === 'open' && !data.updatedAtMs) ? 'auto' : (data.mode || 'auto'),
          } as StoreHoursSettings;
          setCachedStoreHours(merged);
          try {
            localStorage.setItem("nickel_simular_segunda", merged.mode === "closed" ? "true" : "false");
          } catch {}
          callback(merged);
        }
      }
    } catch {}
  };

  fetchServerHours();
  const intervalId = setInterval(fetchServerHours, 8000);
  const onSettingsUpdate = () => callback(getCachedStoreHours());
  window.addEventListener('nickel-settings-updated', onSettingsUpdate);

  return () => {
    clearInterval(intervalId);
    window.removeEventListener('nickel-settings-updated', onSettingsUpdate);
  };
};

export const sortMenuItemsForTodos = (items: Product[]): Product[] => {
  const getRank = (item: Product): number => {
    const id = (item.id || '').trim().toLowerCase();
    const name = (item.name || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const cat = (item.category || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (id === '31' || name.includes('olympus')) return 0;
    if (id === '32' || name.includes('magma')) return 1;
    if (id === '33' || name.includes('cemuche') || name.includes('semushi')) return 2;
    if (id === '34' || name.includes('nickel mix')) return 3;
    if (id === '35' || name.includes('bomba')) return 4;
    if (id === '36' || (name.includes('prime') && cat !== 'bebidas' && !cat.includes('porc'))) return 5;

    if (id === 'c1' || name.includes('combo familia')) return 10;
    if (id === 'c2' || name.includes('combo kids')) return 11;
    if (id === 'c3' || name.includes('nickel trio')) return 12;
    if (id === 'c4' || name.includes('combo casal')) return 13;
    if (cat === 'combos' || cat.includes('combo') || /^c\d+$/.test(id) || name.includes('combo') || name.includes('trio')) return 14;

    if (cat === 'bebidas' || cat.includes('bebida') || /^b(_|\d+)/.test(id)) return 40;
    if (cat.includes('porc') || /^p\d+$/.test(id) || name.includes('batata') || name.includes('porcao')) return 30;
    if (name.includes('cachorro')) return 21;
    return 20;
  };

  return [...items].sort((a, b) => getRank(a) - getRank(b));
};

export const subscribeToProducts = (callback: (products: Product[]) => void) => {
  const emitLocal = () => {
    try {
      const cached = localStorage.getItem(LOCAL_PRODUCTS_KEY);
      if (cached) {
        callback(mergeProductsWithDefaults(JSON.parse(cached)));
        return;
      }
    } catch {}
    callback(sortMenuItemsForTodos(MENU_ITEMS));
  };

  emitLocal();

  const syncFromServer = async () => {
    const list = await getProducts();
    callback(list);
  };
  syncFromServer();

  const pollId = setInterval(syncFromServer, 15000);
  window.addEventListener('nickel-catalog-updated', emitLocal);

  return () => {
    clearInterval(pollId);
    window.removeEventListener('nickel-catalog-updated', emitLocal);
  };
};

export const subscribeToPromos = (callback: (promos: PromoCode[]) => void) => {
  const emitLocal = () => {
    try {
      const cached = localStorage.getItem(LOCAL_PROMOS_KEY);
      if (cached) {
        callback(JSON.parse(cached));
        return;
      }
    } catch {}
    callback([]);
  };

  emitLocal();

  const syncFromServer = async () => {
    const list = await getPromos();
    callback(list);
  };
  syncFromServer();

  const pollId = setInterval(syncFromServer, 20000);
  window.addEventListener('nickel-catalog-updated', emitLocal);

  return () => {
    clearInterval(pollId);
    window.removeEventListener('nickel-catalog-updated', emitLocal);
  };
};

export const subscribeToOrder = (orderId: string, callback: (order: Order) => void) => {
  const emitLocal = () => {
    const local = getLocalCachedOrders().find(o => o.id === orderId);
    if (local) callback(local);
  };

  emitLocal();
  window.addEventListener('nickel-orders-updated', emitLocal);
  window.addEventListener('storage', emitLocal);

  const pollServer = async () => {
    try {
      const res = await fetch('/api/orders');
      if (res.ok) {
        const orders: Order[] = await res.json();
        const found = Array.isArray(orders) ? orders.find(o => o?.id === orderId) : undefined;
        if (found) {
          saveLocalCachedOrder(found);
          callback(found);
        }
      }
    } catch {}
  };

  pollServer();
  const pollTimer = setInterval(pollServer, 2500);

  return () => {
    window.removeEventListener('nickel-orders-updated', emitLocal);
    window.removeEventListener('storage', emitLocal);
    clearInterval(pollTimer);
  };
};

export const subscribeToAllOrders = (callback: (orders: Order[]) => void) => {
  const orderMap = new Map<string, Order>();

  const getSortTime = (createdAt: any): number => {
    if (!createdAt) return 0;
    if (typeof createdAt?.toMillis === 'function') return createdAt.toMillis();
    if (typeof createdAt?.toDate === 'function') return createdAt.toDate().getTime();
    if (createdAt instanceof Date) return createdAt.getTime();
    const t = new Date(createdAt).getTime();
    return isNaN(t) ? 0 : t;
  };

  const notify = () => {
    const deleted = getDeletedOrderIds();
    deleted.forEach(id => orderMap.delete(id));
    const list = Array.from(orderMap.values()).sort((a, b) => {
      const timeA = getSortTime(a.createdAt);
      const timeB = getSortTime(b.createdAt);
      if (timeA && timeB && timeA !== timeB) return timeB - timeA;
      return (b.orderNumber || 0) - (a.orderNumber || 0);
    });
    try {
      localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(list.slice(0, 150)));
    } catch {}
    callback(list);
  };

  const initialLocal = getLocalCachedOrders();
  initialLocal.forEach(o => {
    if (o.id) orderMap.set(o.id, o);
  });
  notify();

  if (initialLocal.length > 0) {
    fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(initialLocal),
    }).catch(() => {});
  }

  const fetchServerOrders = async () => {
    try {
      const res = await fetch('/api/orders');
      if (res.ok) {
        const serverOrders: Order[] = await res.json();
        const deleted = getDeletedOrderIds();
        let changed = false;
        serverOrders.forEach(o => {
          if (!o?.id || deleted.has(o.id)) return;
          const existing = orderMap.get(o.id);
          if (!existing || JSON.stringify(existing) !== JSON.stringify(o)) {
            orderMap.set(o.id, { ...existing, ...o });
            changed = true;
          }
        });
        if (changed) {
          notify();
        }
      }
    } catch {}
  };

  fetchServerOrders();
  const pollInterval = setInterval(fetchServerOrders, 2500);

  const onLocalUpdate = () => {
    const fresh = getLocalCachedOrders();
    const deleted = getDeletedOrderIds();
    deleted.forEach(id => orderMap.delete(id));
    fresh.forEach(o => {
      if (o.id && !deleted.has(o.id)) {
        orderMap.set(o.id, { ...orderMap.get(o.id), ...o });
      }
    });
    notify();
  };
  window.addEventListener('nickel-orders-updated', onLocalUpdate);
  window.addEventListener('storage', onLocalUpdate);

  return () => {
    clearInterval(pollInterval);
    window.removeEventListener('nickel-orders-updated', onLocalUpdate);
    window.removeEventListener('storage', onLocalUpdate);
  };
};

export const seedDatabase = async (_initialProducts: Product[], initialPromos: { [key: string]: number }) => {
  try {
    if (localStorage.getItem('nickel_seed_version') === '28') return;
    const cat = await fetchCatalogState();
    if (!cat.promos && initialPromos && Object.keys(initialPromos).length > 0) {
      const promosList: PromoCode[] = Object.entries(initialPromos).map(([code, discount]) => ({
        id: code,
        code,
        discount,
      }));
      localStorage.setItem(LOCAL_PROMOS_KEY, JSON.stringify(promosList));
      await persistCatalogState({ promos: promosList });
    }
    localStorage.setItem('nickel_seed_version', '28');
  } catch {}
};

export interface SiteSettings {
  id?: string;
  heroVideoUrl: string;
  heroTitle: string;
  heroSubtitle: string;
}

const DEFAULT_SITE_SETTINGS: SiteSettings = {
  heroVideoUrl: '/videobackground.mp4',
  heroTitle: 'O MELHOR XIS E CACHORRO-QUENTE',
  heroSubtitle: 'Sabor de verdade que mata a sua fome e te deixa com gostinho de quero mais.',
};

export const getSiteSettings = async (): Promise<SiteSettings> => {
  try {
    const res = await fetch('/api/site-settings');
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data === 'object' && data.heroTitle) {
        const merged = { ...DEFAULT_SITE_SETTINGS, ...data };
        try {
          localStorage.setItem(LOCAL_SITE_SETTINGS_KEY, JSON.stringify(merged));
        } catch {}
        return merged;
      }
    }
  } catch {}
  try {
    const cached = localStorage.getItem(LOCAL_SITE_SETTINGS_KEY);
    if (cached) return { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(cached) };
  } catch {}
  return DEFAULT_SITE_SETTINGS;
};

export const saveSiteSettings = async (settings: SiteSettings) => {
  try {
    localStorage.setItem(LOCAL_SITE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {}
  try {
    await fetch('/api/site-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
  } catch (e) {
    console.error(e);
  }
  window.dispatchEvent(new CustomEvent('nickel-settings-updated'));
};

export const subscribeToSettings = (callback: (settings: SiteSettings) => void) => {
  const emitLocal = () => {
    try {
      const cached = localStorage.getItem(LOCAL_SITE_SETTINGS_KEY);
      if (cached) {
        callback({ ...DEFAULT_SITE_SETTINGS, ...JSON.parse(cached) });
        return;
      }
    } catch {}
    callback(DEFAULT_SITE_SETTINGS);
  };

  emitLocal();
  const sync = async () => callback(await getSiteSettings());
  sync();
  const pollId = setInterval(sync, 20000);
  window.addEventListener('nickel-settings-updated', emitLocal);

  return () => {
    clearInterval(pollId);
    window.removeEventListener('nickel-settings-updated', emitLocal);
  };
};

export interface Banner {
  id?: string;
  image: string;
  title: string;
  description: string;
}

const DEFAULT_BANNERS: Banner[] = [
  {
    id: '1',
    image: "/images/comboloucura.jpg",
    title: "Promoção Loucura",
    description: "4 X-Especiais por R$ 90 + Refri 2L Charrua",
  },
];

export const getBanners = async (): Promise<Banner[]> => {
  const cat = await fetchCatalogState();
  if (Array.isArray(cat.banners) && cat.banners.length > 0) {
    try {
      localStorage.setItem(LOCAL_BANNERS_KEY, JSON.stringify(cat.banners));
    } catch {}
    return cat.banners;
  }
  try {
    const cached = localStorage.getItem(LOCAL_BANNERS_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_BANNERS;
};

export const saveBanner = async (banner: Banner, id?: string) => {
  const current = await getBanners();
  const targetId = id || `ban_${Date.now()}`;
  const updated = { ...banner, id: targetId };
  const idx = current.findIndex(b => b.id === targetId);
  const next = idx >= 0 ? current.map((b, i) => (i === idx ? updated : b)) : [...current, updated];
  try {
    localStorage.setItem(LOCAL_BANNERS_KEY, JSON.stringify(next));
  } catch {}
  await persistCatalogState({ banners: next });
  return targetId;
};

export const deleteBanner = async (id: string) => {
  const current = await getBanners();
  const next = current.filter(b => b.id !== id);
  try {
    localStorage.setItem(LOCAL_BANNERS_KEY, JSON.stringify(next));
  } catch {}
  await persistCatalogState({ banners: next });
};

export const subscribeToBanners = (callback: (banners: Banner[]) => void) => {
  const emitLocal = () => {
    try {
      const cached = localStorage.getItem(LOCAL_BANNERS_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          callback(parsed);
          return;
        }
      }
    } catch {}
    callback(DEFAULT_BANNERS);
  };

  emitLocal();
  const sync = async () => callback(await getBanners());
  sync();
  const pollId = setInterval(sync, 20000);
  window.addEventListener('nickel-catalog-updated', emitLocal);

  return () => {
    clearInterval(pollId);
    window.removeEventListener('nickel-catalog-updated', emitLocal);
  };
};

export const deleteOrder = async (orderId: string) => {
  markOrderDeletedLocally(orderId);
  try {
    const remaining = getLocalCachedOrders().filter(o => o.id !== orderId);
    localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(remaining));
    window.dispatchEvent(new CustomEvent('nickel-orders-updated'));
    await fetch(`/api/orders/${encodeURIComponent(orderId)}`, { method: 'DELETE' });
  } catch {}
};

export const saveOrderAdmin = async (orderId: string, updates: Partial<Order>) => {
  try {
    const localOrders = getLocalCachedOrders();
    const target = localOrders.find(o => o.id === orderId);
    if (target) {
      saveLocalCachedOrder({ ...target, ...updates });
    }
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    if (res.status === 404 && target) {
      await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...target, ...updates }),
      });
    }
    if (updates.isPaid === true || updates.paymentStatus === 'pago') {
      await fetch('/api/print-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latestOrderId: orderId,
          orderNumber: updates.orderNumber || target?.orderNumber || 1,
          isPaid: true,
        }),
      }).catch(() => {});
    }
  } catch (e) {
    console.warn("Aviso ao atualizar pedido:", e);
  }
};

export interface PaymentSettings {
  id?: string;
  onlinePaymentsEnabled: boolean;
  pix: {
    enabled: boolean;
    keyType: 'telefone' | 'cpf' | 'cnpj' | 'email' | 'aleatoria';
    key: string;
    merchantName: string;
    merchantCity: string;
    instructions: string;
  };
  cardOnline: {
    enabled: boolean;
    paymentLinkUrl: string;
    acceptCredit: boolean;
    acceptDebit: boolean;
    instructions: string;
    customNote?: string;
  };
  bankAccount: {
    enabled: boolean;
    bankName: string;
    agency: string;
    accountNumber: string;
    accountType: 'corrente' | 'poupanca' | 'pagamento';
    holderName: string;
    holderDocument?: string;
    instructions?: string;
  };
  creditCardOnline?: {
    enabled?: boolean;
    paymentLinkUrl?: string;
    instructions?: string;
  };
  generalNotes?: string;
}

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  onlinePaymentsEnabled: true,
  pix: {
    enabled: true,
    keyType: 'telefone',
    key: '54999598389',
    merchantName: 'NICKEL LANCHES',
    merchantCity: 'PASSO FUNDO',
    instructions: 'A chave PIX é o próprio número de WhatsApp da lanchonete: (54) 99959-8389.',
  },
  cardOnline: {
    enabled: true,
    paymentLinkUrl: '',
    acceptCredit: true,
    acceptDebit: true,
    instructions: 'Pagamento rápido e seguro com Cartão de Crédito ou Débito.',
    customNote: 'Aceitamos as principais bandeiras: Visa, Mastercard, Elo e Hipercard.',
  },
  bankAccount: {
    enabled: false,
    bankName: 'Nubank (260)',
    agency: '0001',
    accountNumber: '99106460-4',
    accountType: 'corrente',
    holderName: 'Braian Kleber Camargo',
    holderDocument: '',
    instructions: 'Faça a transferência com o valor exato do seu pedido e anexe o comprovante com agência e conta.',
  },
  generalNotes: 'Após realizar o pagamento online, envie seu pedido pelo WhatsApp com a confirmação.',
};

const mergePaymentSettings = (data: any): PaymentSettings => ({
  ...DEFAULT_PAYMENT_SETTINGS,
  ...data,
  pix: { ...DEFAULT_PAYMENT_SETTINGS.pix, ...(data?.pix || {}) },
  cardOnline: { ...DEFAULT_PAYMENT_SETTINGS.cardOnline, ...(data?.cardOnline || {}) },
  bankAccount: { ...DEFAULT_PAYMENT_SETTINGS.bankAccount, ...(data?.bankAccount || {}) },
});

export const getPaymentSettings = async (): Promise<PaymentSettings> => {
  try {
    const res = await fetch('/api/payment-settings');
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data === 'object') {
        const merged = mergePaymentSettings(data);
        try {
          localStorage.setItem(LOCAL_PAYMENT_SETTINGS_KEY, JSON.stringify(merged));
        } catch {}
        return merged;
      }
    }
  } catch {}
  try {
    const cached = localStorage.getItem(LOCAL_PAYMENT_SETTINGS_KEY);
    if (cached) return mergePaymentSettings(JSON.parse(cached));
  } catch {}
  return DEFAULT_PAYMENT_SETTINGS;
};

export const savePaymentSettings = async (settings: PaymentSettings) => {
  try {
    localStorage.setItem(LOCAL_PAYMENT_SETTINGS_KEY, JSON.stringify(settings));
  } catch {}
  try {
    await fetch('/api/payment-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
  } catch (e) {
    console.error("Error saving payment settings: ", e);
    throw e;
  }
  window.dispatchEvent(new CustomEvent('nickel-settings-updated'));
};

export const subscribeToPaymentSettings = (callback: (settings: PaymentSettings) => void) => {
  const emitLocal = () => {
    try {
      const cached = localStorage.getItem(LOCAL_PAYMENT_SETTINGS_KEY);
      if (cached) {
        callback(mergePaymentSettings(JSON.parse(cached)));
        return;
      }
    } catch {}
    callback(DEFAULT_PAYMENT_SETTINGS);
  };

  emitLocal();
  const sync = async () => callback(await getPaymentSettings());
  sync();
  const pollId = setInterval(sync, 20000);
  window.addEventListener('nickel-settings-updated', emitLocal);

  return () => {
    clearInterval(pollId);
    window.removeEventListener('nickel-settings-updated', emitLocal);
  };
};

export interface PrinterSettings {
  autoPrint: boolean;
  printerType: 'thermal_80' | 'thermal_58' | 'normal';
  printerModel: 'ps80' | 'generic_80' | 'generic_58' | 'a4';
  connectionMode: 'spooler' | 'webusb';
  cutPaper: boolean;
  beepOnPrint: boolean;
  charsPerLine: number;
  fontSize: 'small' | 'medium' | 'large';
  printCopies: number; // 1 ou 2
  printHeader: string;
  printSubHeader: string;
  printPhone: string;
  printAddress: string;
  printFooter: string;
  showOrderNumber: boolean;
  showPassword: boolean;
  showCustomerPhone: boolean;
  showDeliveryAddress: boolean;
  showItemObservations: boolean;
  showPaymentDetails: boolean;
  feedLines: number;
}

export const DEFAULT_PRINTER_SETTINGS: PrinterSettings = {
  autoPrint: true,
  printerType: 'thermal_80',
  printerModel: 'ps80',
  connectionMode: 'spooler',
  cutPaper: true,
  beepOnPrint: false,
  charsPerLine: 48,
  fontSize: 'medium',
  printCopies: 2,
  printHeader: 'NICKEL LANCHES',
  printSubHeader: 'Delivery de Verdade!',
  printPhone: '(54) 99959-8389',
  printAddress: 'R. Uruguai, 919 - Petrópolis - Passo Fundo - RS',
  printFooter: 'Até a próxima!',
  showOrderNumber: true,
  showPassword: true,
  showCustomerPhone: true,
  showDeliveryAddress: true,
  showItemObservations: true,
  showPaymentDetails: true,
  feedLines: 4,
};

export const getPrinterSettings = async (): Promise<PrinterSettings> => {
  try {
    const res = await fetch('/api/printer-settings');
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data === 'object') {
        const merged = { ...DEFAULT_PRINTER_SETTINGS, ...data } as PrinterSettings;
        try {
          localStorage.setItem(LOCAL_PRINTER_SETTINGS_KEY, JSON.stringify(merged));
        } catch {}
        return merged;
      }
    }
  } catch {}
  try {
    const cached = localStorage.getItem(LOCAL_PRINTER_SETTINGS_KEY);
    if (cached) return { ...DEFAULT_PRINTER_SETTINGS, ...JSON.parse(cached) } as PrinterSettings;
  } catch {}
  return DEFAULT_PRINTER_SETTINGS;
};

export const savePrinterSettings = async (settings: PrinterSettings) => {
  try {
    localStorage.setItem(LOCAL_PRINTER_SETTINGS_KEY, JSON.stringify(settings));
  } catch {}
  try {
    await fetch('/api/printer-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
  } catch (e) {
    console.error("Erro ao salvar configurações de impressora:", e);
    throw e;
  }
  window.dispatchEvent(new CustomEvent('nickel-settings-updated'));
};

export const subscribeToPrinterSettings = (callback: (settings: PrinterSettings) => void) => {
  const emitLocal = () => {
    try {
      const cached = localStorage.getItem(LOCAL_PRINTER_SETTINGS_KEY);
      if (cached) {
        callback({ ...DEFAULT_PRINTER_SETTINGS, ...JSON.parse(cached) });
        return;
      }
    } catch {}
    callback(DEFAULT_PRINTER_SETTINGS);
  };

  emitLocal();
  const sync = async () => callback(await getPrinterSettings());
  sync();
  const pollId = setInterval(sync, 20000);
  window.addEventListener('nickel-settings-updated', emitLocal);

  return () => {
    clearInterval(pollId);
    window.removeEventListener('nickel-settings-updated', emitLocal);
  };
};

export interface CloudBridgeStatus {
  printerName: string;
  printedCount: number;
  lastSeenMs: number;
  lastPrintedOrder?: string;
  autoStartEnabled?: boolean;
  bridgeVersion?: number;
}

export const getCloudBridgeStatus = async (): Promise<{
  connected: boolean;
  printerName?: string;
  printedCount?: number;
  lastSeenMs?: number;
  bridgeVersion?: number;
}> => {
  try {
    const res = await fetch('/api/bridge-status');
    if (res.ok) {
      const data = (await res.json()) as CloudBridgeStatus;
      const lastSeen = Number(data?.lastSeenMs || 0);
      const bridgeVersion = Number(data?.bridgeVersion || 1);
      if (Date.now() - lastSeen < 60000) {
        return {
          connected: true,
          printerName: data.printerName || 'Impressora Padrão do Windows',
          printedCount: Number(data.printedCount || 0),
          lastSeenMs: lastSeen,
          bridgeVersion,
        };
      }
    }
  } catch {}
  return { connected: false };
};

export const subscribeToBridgeStatus = (
  callback: (status: {
    connected: boolean;
    printerName?: string;
    printedCount?: number;
    bridgeVersion?: number;
  }) => void
) => {
  const poll = async () => {
    const st = await getCloudBridgeStatus();
    callback(st);
  };
  poll();
  const intervalId = setInterval(poll, 5000);
  return () => clearInterval(intervalId);
};

export const enqueueCloudPrintJob = async (job: {
  orderId: string;
  orderNumber: string | number;
  text?: string;
  html?: string;
  imageBase64?: string;
  viasBase64?: string[];
  force?: boolean;
}): Promise<boolean> => {
  try {
    const jobId = `job_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const res = await fetch('/api/print-queue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jobId,
        orderId: String(job.orderId || 'manual'),
        orderNumber: String(job.orderNumber || '1'),
        imageBase64: job.imageBase64 || '',
        viasBase64: Array.isArray(job.viasBase64) ? job.viasBase64 : [],
        html: job.html || '',
        force: Boolean(job.force),
        createdAtMs: Date.now(),
      }),
    });
    return res.ok;
  } catch (e) {
    console.warn('Erro ao enviar comanda para fila do servidor:', e);
    return false;
  }
};

// ============================================================================
// CONTABILIZAÇÃO DE VISITAS / ABERTURAS DO SITE
// ============================================================================
export interface SiteAnalytics {
  totalVisits: number;
  dailyVisits: Record<string, number>;
  hourlyVisits?: Record<string, Record<string, number>>;
  lastVisitAt?: string;
  todayKey?: string;
  updatedAtMs?: number;
}

const LOCAL_ANALYTICS_KEY = 'nickel_site_analytics_v1';

export const getSaoPauloDateKeyClient = (d: Date = new Date()): { dateKey: string; hourKey: string } => {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hour12: false,
    });
    const parts = formatter.formatToParts(d);
    const year = parts.find((p) => p.type === 'year')?.value || '2026';
    const month = parts.find((p) => p.type === 'month')?.value || '01';
    const day = parts.find((p) => p.type === 'day')?.value || '01';
    const rawHour = parseInt(parts.find((p) => p.type === 'hour')?.value || '0', 10) % 24;
    const hour = String(rawHour).padStart(2, '0');
    return { dateKey: `${year}-${month}-${day}`, hourKey: hour };
  } catch {
    const iso = d.toISOString();
    return { dateKey: iso.slice(0, 10), hourKey: iso.slice(11, 13) };
  }
};

const mergeAnalyticsSources = (...sources: (Partial<SiteAnalytics> | null | undefined)[]): SiteAnalytics => {
  const dailyVisits: Record<string, number> = {};
  const hourlyVisits: Record<string, Record<string, number>> = {};
  let maxTotal = 0;
  let latestVisitAt: string | undefined = undefined;
  let latestUpdatedMs = 0;

  for (const src of sources) {
    if (!src || typeof src !== 'object') continue;
    if (typeof src.totalVisits === 'number' && src.totalVisits > maxTotal) {
      maxTotal = src.totalVisits;
    }
    if (src.lastVisitAt && (!latestVisitAt || src.lastVisitAt > latestVisitAt)) {
      latestVisitAt = src.lastVisitAt;
    }
    if (typeof src.updatedAtMs === 'number' && src.updatedAtMs > latestUpdatedMs) {
      latestUpdatedMs = src.updatedAtMs;
    }
    if (src.dailyVisits && typeof src.dailyVisits === 'object') {
      for (const [k, v] of Object.entries(src.dailyVisits)) {
        const num = Number(v) || 0;
        if (num > (dailyVisits[k] || 0)) {
          dailyVisits[k] = num;
        }
      }
    }
    if (src.hourlyVisits && typeof src.hourlyVisits === 'object') {
      for (const [dateK, hoursObj] of Object.entries(src.hourlyVisits)) {
        if (!hoursObj || typeof hoursObj !== 'object') continue;
        if (!hourlyVisits[dateK]) hourlyVisits[dateK] = {};
        for (const [hK, hVal] of Object.entries(hoursObj)) {
          const num = Number(hVal) || 0;
          if (num > (hourlyVisits[dateK][hK] || 0)) {
            hourlyVisits[dateK][hK] = num;
          }
        }
      }
    }
  }

  const sumDaily = Object.values(dailyVisits).reduce((acc, v) => acc + (Number(v) || 0), 0);
  const { dateKey } = getSaoPauloDateKeyClient();

  return {
    totalVisits: Math.max(maxTotal, sumDaily),
    dailyVisits,
    hourlyVisits,
    lastVisitAt: latestVisitAt,
    todayKey: dateKey,
    updatedAtMs: latestUpdatedMs || Date.now(),
  };
};

const getLocalCachedAnalytics = (): SiteAnalytics => {
  try {
    const raw = localStorage.getItem(LOCAL_ANALYTICS_KEY);
    if (raw) {
      return mergeAnalyticsSources(JSON.parse(raw));
    }
  } catch {}
  return mergeAnalyticsSources({});
};

const saveLocalCachedAnalytics = (data: SiteAnalytics) => {
  try {
    localStorage.setItem(LOCAL_ANALYTICS_KEY, JSON.stringify(data));
  } catch {}
};

export const recordSiteVisit = async (): Promise<SiteAnalytics> => {
  const { dateKey, hourKey } = getSaoPauloDateKeyClient();
  const nowIso = new Date().toISOString();

  let serverData: Partial<SiteAnalytics> | null = null;
  try {
    const res = await fetch('/api/analytics/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    if (res.ok) {
      serverData = await res.json();
    }
  } catch {}

  const localCurrent = getLocalCachedAnalytics();
  const baseMerged = mergeAnalyticsSources(localCurrent);

  if (!serverData) {
    baseMerged.dailyVisits[dateKey] = (Number(baseMerged.dailyVisits[dateKey]) || 0) + 1;
    if (!baseMerged.hourlyVisits) baseMerged.hourlyVisits = {};
    if (!baseMerged.hourlyVisits[dateKey]) baseMerged.hourlyVisits[dateKey] = {};
    baseMerged.hourlyVisits[dateKey][hourKey] = (Number(baseMerged.hourlyVisits[dateKey][hourKey]) || 0) + 1;
    const sumDaily = Object.values(baseMerged.dailyVisits).reduce((a, b) => a + b, 0);
    baseMerged.totalVisits = Math.max(baseMerged.totalVisits + 1, sumDaily);
    baseMerged.lastVisitAt = nowIso;
    baseMerged.updatedAtMs = Date.now();
  }

  const finalMerged = mergeAnalyticsSources(baseMerged, serverData, {
    lastVisitAt: nowIso,
    updatedAtMs: Date.now(),
  });

  saveLocalCachedAnalytics(finalMerged);

  try {
    fetch('/api/analytics/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(finalMerged),
    }).catch(() => {});
  } catch {}

  return finalMerged;
};

export const subscribeToSiteAnalytics = (callback: (data: SiteAnalytics) => void) => {
  let latestServer: Partial<SiteAnalytics> | null = null;

  const emitMerged = () => {
    const local = getLocalCachedAnalytics();
    const merged = mergeAnalyticsSources(local, latestServer);
    saveLocalCachedAnalytics(merged);
    callback(merged);
  };

  const fetchFromServer = async () => {
    try {
      const res = await fetch('/api/analytics');
      if (res.ok) {
        latestServer = await res.json();
        emitMerged();
      }
    } catch {}
  };

  emitMerged();
  fetchFromServer();
  const pollInterval = setInterval(fetchFromServer, 5000);

  return () => {
    clearInterval(pollInterval);
  };
};
