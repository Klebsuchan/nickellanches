import { CartItem, Product } from '../types';

/**
 * Verifica se um item é um Combo.
 * O sistema de Cashback da Nickel Lanches vale apenas para lanches soltos — não se aplica a combos.
 */
export function isComboItem(item: Pick<Product | CartItem, 'category' | 'name'> | null | undefined): boolean {
  if (!item) return false;
  const cat = String(item.category || '').trim().toLowerCase();
  if (cat === 'combos' || cat === 'combo') return true;
  const name = String(item.name || '').trim().toLowerCase();
  if (name.includes('combo') || name.includes('nickel trio')) return true;
  return false;
}

/**
 * Retorna true se houver qualquer combo dentro do carrinho/pedido.
 * Regra: se tiver um combo no meio do pedido, não contabiliza nem aplica cashback.
 */
export function hasComboInCart(items: Array<Pick<Product | CartItem, 'category' | 'name'>> | null | undefined): boolean {
  if (!Array.isArray(items) || items.length === 0) return false;
  return items.some(item => isComboItem(item));
}
