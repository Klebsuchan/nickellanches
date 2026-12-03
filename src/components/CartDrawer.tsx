import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Trash2, Lock, AlertCircle, CreditCard, QrCode, ShieldCheck, Sparkles, LogIn, CheckCircle2, Truck, Percent } from 'lucide-react';
import { CartItem } from '../types';
import RenderWithNickel from './RenderWithNickel';
import { getStoreStatus } from '../lib/storeHours';
import { User as FirebaseUser } from 'firebase/auth';
import { UserProfile } from '../lib/db';
import { hasComboInCart } from '../lib/cashback';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onRemoveItem: (cartItemId: string) => void;
  discountCode: string;
  setDiscountCode: (code: string) => void;
  onApplyDiscount: (code?: string) => void;
  onRemoveDiscount: () => void;
  appliedDiscount: number | null;
  totalCartBase: number;
  discountAmount: number;
  totalCart: number;
  onCheckout: (isTest?: boolean) => void;
  user?: FirebaseUser | null;
  userProfile?: UserProfile | null;
  hasPreviousOrders?: boolean;
  onLogin?: () => void;
  cashbackChoice?: 'none' | 'discount_10' | 'free_shipping';
  setCashbackChoice?: (choice: 'none' | 'discount_10' | 'free_shipping') => void;
}

export default function CartDrawer({
  isOpen, onClose, cart, onRemoveItem, discountCode, setDiscountCode, onApplyDiscount,
  appliedDiscount, totalCartBase, discountAmount, totalCart, onCheckout, onRemoveDiscount,
  user, userProfile, hasPreviousOrders = false, onLogin,
  cashbackChoice = 'none', setCashbackChoice
}: CartDrawerProps) {
  const cartHasCombo = hasComboInCart(cart);
  const hasCashbackAvailable = Boolean(user && userProfile?.cashbackAvailable);
  const canApplyCashback = hasCashbackAvailable && !cartHasCombo;
  const activeCashbackChoice = canApplyCashback ? cashbackChoice : 'none';
  const isFirstPurchaseEligible = Boolean(user && !userProfile?.firstPurchaseUsed && !hasPreviousOrders);
  const cashbackPreviewDiscount = activeCashbackChoice === 'discount_10' ? totalCartBase * 0.10 : 0;
  const displayedTotal = Math.max(0, activeCashbackChoice === 'discount_10' ? totalCartBase - cashbackPreviewDiscount : totalCart);
  const remainingForCashback = Math.max(0, 100 - displayedTotal);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} 
          />
          <motion.div 
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="w-full max-w-md bg-white h-full relative z-10 flex flex-col border-l-4 border-black shadow-[-8px_0_0_#000]"
          >
            <div className="p-6 border-b-4 border-black bg-[#F28B20] flex justify-between items-center text-white">
              <h2 className="text-2xl font-black font-display uppercase tracking-widest">Sua Sacola</h2>
              <button onClick={onClose} className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center hover:bg-white/30 transition-colors">
                <X size={20} />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 bg-[#FCF9F5]">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center opacity-50">
                  <span className="text-6xl mb-4">🛒</span>
                  <p className="font-bold text-lg uppercase font-display">Sacola Vazia</p>
                  <p className="text-sm">Bora encher essa sacola?</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {cart.map(item => {
                    const extrasTotal = item.extras?.reduce((sum, e) => sum + e.price, 0) || 0;
                    const itemTotal = (item.price + extrasTotal) * item.quantity;
                    
                    return (
                      <div key={item.cartItemId} className="bg-white border-2 border-black rounded-xl p-4 shadow-[4px_4px_0px_#000] flex justify-between relative group">
                        <div className="flex-1">
                          <h4 className="font-bold text-stone-900 leading-tight">
                            <span className="text-yellow-500">{item.quantity}x</span> <RenderWithNickel text={item.name} />
                          </h4>
                          {item.extras && item.extras.length > 0 && (
                            <div className="text-xs font-semibold mt-1.5 bg-yellow-50/90 p-2 rounded-lg border border-yellow-200/80 space-y-1">
                              <span className="font-black text-stone-800 uppercase text-[10px] tracking-wider block">Adicionais:</span>
                              {item.extras.map((e, eIdx) => (
                                <div key={eIdx} className="flex justify-between items-center text-stone-700">
                                  <span>+ {e.name}</span>
                                  <span className="font-mono text-stone-900 font-bold">
                                    {e.price > 0 ? `+ R$ ${Number(e.price).toFixed(2).replace('.', ',')}` : 'Incluso'}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                          {item.observation && (
                            <div className="text-xs text-red-500 italic font-bold mt-1">
                              "{item.observation}"
                            </div>
                          )}
                          <div className="text-sm font-bold text-stone-500 mt-2">
                            R$ {itemTotal.toFixed(2).replace('.', ',')}
                          </div>
                        </div>
                        <button 
                          onClick={() => onRemoveItem(item.cartItemId)}
                          className="w-10 h-10 bg-red-100 text-red-500 rounded-full flex items-center justify-center border-2 border-transparent hover:border-red-500 hover:bg-red-200 transition-colors ml-4"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-5 bg-white border-t-4 border-black max-h-[62vh] overflow-y-auto">
                {/* ABA / PAINEL DE CASHBACK NICKEL */}
                {cartHasCombo ? (
                  <div className="mb-3.5 p-3 rounded-2xl bg-amber-50 border-2 border-amber-300 text-xs space-y-1">
                    <div className="flex items-center gap-1.5 font-black text-amber-900 uppercase text-[11px]">
                      <AlertCircle size={14} className="shrink-0 text-amber-600" />
                      <span>Cashback não contabilizado (Pedido com Combo)</span>
                    </div>
                    <p className="text-[11px] font-medium text-amber-900/90 leading-snug">
                      O Cashback de 10% vale <strong>apenas para lanches soltos</strong> — se houver um combo no pedido, não contabiliza nem aplica cashback.
                      {hasCashbackAvailable && ' Seu cashback disponível continuará salvo para a próxima compra sem combos!'}
                    </p>
                  </div>
                ) : hasCashbackAvailable ? (
                  <div className="mb-3.5 p-3.5 rounded-2xl bg-gradient-to-br from-purple-50 via-white to-amber-50 border-2 border-[#4E2A84] shadow-xs space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase text-[#4E2A84]">
                        <Sparkles size={15} className="text-[#F28B20]" /> Você tem 10% de Cashback!
                      </span>
                      <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full uppercase">
                        Disponível
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold text-stone-600 leading-snug">
                      Escolha <strong>apenas um</strong> benefício para esta compra (válido apenas sem combos):
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setCashbackChoice?.(activeCashbackChoice === 'discount_10' ? 'none' : 'discount_10')}
                        className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                          activeCashbackChoice === 'discount_10'
                            ? 'bg-[#4E2A84] text-white border-[#4E2A84] shadow-sm'
                            : 'bg-white text-stone-800 border-stone-200 hover:border-[#4E2A84]'
                        }`}
                      >
                        <div className="flex items-center gap-1 text-[11px] font-black uppercase">
                          <Percent size={12} /> 10% Geral
                        </div>
                        <div className={`text-[10px] mt-0.5 font-medium ${activeCashbackChoice === 'discount_10' ? 'text-purple-100' : 'text-stone-500'}`}>
                          Desconta lanche + frete
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCashbackChoice?.(activeCashbackChoice === 'free_shipping' ? 'none' : 'free_shipping')}
                        className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                          activeCashbackChoice === 'free_shipping'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white text-stone-800 border-stone-200 hover:border-emerald-500'
                        }`}
                      >
                        <div className="flex items-center gap-1 text-[11px] font-black uppercase">
                          <Truck size={12} /> Frete Grátis
                        </div>
                        <div className={`text-[10px] mt-0.5 font-medium ${activeCashbackChoice === 'free_shipping' ? 'text-emerald-100' : 'text-stone-500'}`}>
                          Não cobra frete de você
                        </div>
                      </button>
                    </div>
                  </div>
                ) : user ? (
                  <div className="mb-3.5 p-3 rounded-2xl bg-purple-50/70 border border-purple-200 text-xs space-y-1.5">
                    <div className="flex items-center justify-between font-black text-[#4E2A84] uppercase text-[11px]">
                      <span>💰 Cashback 10% (Lanches Soltos R$ 100+)</span>
                      <span>{Math.min(100, Math.round((displayedTotal / 100) * 100))}%</span>
                    </div>
                    <div className="w-full h-2 bg-purple-200/70 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#4E2A84] to-[#F28B20] transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.round((displayedTotal / 100) * 100))}%` }}
                      />
                    </div>
                    {remainingForCashback === 0 ? (
                      <p className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 size={13} className="shrink-0" />
                        Pedido de R$ 100+ sem combos! Você ganha 10% de Cashback (ou Frete Grátis) para a próxima compra!
                      </p>
                    ) : (
                      <p className="text-[11px] font-medium text-stone-600">
                        Faltam <strong className="text-[#4E2A84]">R$ {remainingForCashback.toFixed(2).replace('.', ',')}</strong> em lanches soltos (sem combos) para ganhar <strong>10% de Cashback</strong> na próxima compra!
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="mb-3.5 p-3 rounded-2xl bg-purple-50/80 border border-purple-200 flex items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <span className="font-black text-[11px] text-[#4E2A84] uppercase block">
                        💰 Cashback 10% em compras R$ 100+ (sem combos)
                      </span>
                      <span className="text-[10px] text-stone-600 font-medium block leading-snug">
                        Entre com o Google para salvar e usar seu cashback (apenas lanches soltos) ou cupom de 1ª compra!
                      </span>
                    </div>
                    {onLogin && (
                      <button
                        type="button"
                        onClick={onLogin}
                        className="shrink-0 bg-[#4E2A84] hover:bg-[#3d2069] text-white text-[10px] font-black px-2.5 py-2 rounded-xl uppercase tracking-wider flex items-center gap-1 cursor-pointer shadow-xs"
                      >
                        <LogIn size={12} /> Google
                      </button>
                    )}
                  </div>
                )}

                {/* Lembrete: 10% DE DESCONTO PARA A PRIMEIRA COMPRA (EXCLUSIVO LOGIN GOOGLE) */}
                {(!user || isFirstPurchaseEligible) && (
                  <div className="mb-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-orange-50 via-amber-50 to-purple-50 border-2 border-dashed border-[#F28B20] flex items-center justify-between gap-2.5 shadow-2xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-2xl shrink-0">🎁</span>
                      <div className="min-w-0">
                        <span className="font-black text-[11px] sm:text-xs text-stone-900 uppercase block tracking-tight">
                          10% OFF na 1ª Compra (Login Google)
                        </span>
                        <span className="text-[10px] sm:text-[11px] text-stone-600 font-medium block">
                          {user ? (
                            <>Cupom <span className="font-mono font-black text-[#4E2A84] bg-white px-1.5 py-0.5 rounded border border-purple-200">PRIMEIRA10</span> liberado!</>
                          ) : (
                            <>Apenas com login Google para ativar <span className="font-mono font-black text-[#4E2A84]">PRIMEIRA10</span></>
                          )}
                        </span>
                      </div>
                    </div>
                    {!user && onLogin ? (
                      <button
                        type="button"
                        onClick={onLogin}
                        className="shrink-0 bg-[#4E2A84] hover:bg-[#3d2069] active:scale-95 text-white text-[10px] font-black px-3 py-1.5 rounded-xl uppercase tracking-wider transition-all shadow-xs cursor-pointer flex items-center gap-1"
                      >
                        <LogIn size={12} /> Entrar
                      </button>
                    ) : (
                      appliedDiscount === null && activeCashbackChoice === 'none' && (
                        <button
                          type="button"
                          onClick={() => {
                            setDiscountCode('PRIMEIRA10');
                            onApplyDiscount('PRIMEIRA10');
                          }}
                          className="shrink-0 bg-[#F28B20] hover:bg-orange-600 active:scale-95 text-white text-[11px] font-black px-3 py-1.5 rounded-xl uppercase tracking-wider transition-all shadow-xs cursor-pointer"
                        >
                          Aplicar
                        </button>
                      )
                    )}
                  </div>
                )}

                <div className="flex gap-2 mb-4">
                  <input 
                    type="text" 
                    placeholder="Cupom de Desconto" 
                    value={discountCode}
                    onChange={(e) => setDiscountCode(e.target.value)}
                    disabled={appliedDiscount !== null || activeCashbackChoice !== 'none'}
                    className="flex-1 border-2 border-black rounded-lg px-4 font-bold uppercase placeholder:normal-case outline-none focus:ring-4 focus:ring-yellow-400/50 disabled:bg-stone-100 disabled:text-stone-500"
                  />
                  {appliedDiscount !== null ? (
                    <button 
                      onClick={onRemoveDiscount}
                      className="px-4 py-2 bg-red-100 text-red-600 font-bold uppercase rounded-lg hover:bg-red-200 transition-colors"
                    >
                      Remover
                    </button>
                  ) : (
                    <button 
                      onClick={() => onApplyDiscount()}
                      disabled={activeCashbackChoice !== 'none'}
                      className="px-6 py-2 bg-black text-yellow-400 font-bold uppercase rounded-lg hover:bg-stone-800 transition-colors disabled:opacity-40"
                    >
                      Aplicar
                    </button>
                  )}
                </div>
                
                <div className="space-y-2 mb-5 font-bold text-sm">
                  <div className="flex justify-between text-stone-500">
                    <span>Subtotal</span>
                    <span>R$ {totalCartBase.toFixed(2).replace('.', ',')}</span>
                  </div>
                  {activeCashbackChoice === 'discount_10' ? (
                    <div className="flex justify-between text-[#4E2A84]">
                      <span>Cashback 10% (Lanches + Frete)</span>
                      <span>- R$ {cashbackPreviewDiscount.toFixed(2).replace('.', ',')}</span>
                    </div>
                  ) : (
                    appliedDiscount !== null && (
                      <div className="flex justify-between text-green-500">
                        <span>Desconto ({discountCode})</span>
                        <span>- R$ {discountAmount.toFixed(2).replace('.', ',')}</span>
                      </div>
                    )
                  )}
                  <div className="flex justify-between text-stone-500 font-bold uppercase text-xs pt-2">
                    <span>Frete</span>
                    <span className={`text-right ${activeCashbackChoice === 'free_shipping' ? 'text-emerald-600 font-black' : ''}`}>
                      {activeCashbackChoice === 'free_shipping'
                        ? 'FRETE GRÁTIS CASHBACK'
                        : activeCashbackChoice === 'discount_10'
                          ? 'Calculado no Checkout (-10%)'
                          : 'Calculado no Checkout'}
                    </span>
                  </div>
                  <div className="flex justify-between text-xl text-black font-black uppercase pt-2 border-t-2 border-stone-100">
                    <span>Total</span>
                    <span>R$ {displayedTotal.toFixed(2).replace('.', ',')}</span>
                  </div>
                </div>

                {/* Formas de Pagamento Aceitas Preview */}
                <div className="bg-stone-50 border border-stone-200/90 rounded-2xl p-3 mb-3 text-xs space-y-1.5 shadow-2xs">
                  <div className="flex items-center justify-between text-[11px] font-black text-stone-600 uppercase tracking-tight">
                    <span className="flex items-center gap-1 text-[#4E2A84]">
                      <ShieldCheck size={13} className="text-emerald-600" /> Formas de Pagamento
                    </span>
                    <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 font-bold">
                      100% pelo Site
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 pt-0.5 text-center">
                    <div className="bg-white border border-stone-200 rounded-xl py-1.5 px-1 flex flex-col items-center justify-center shadow-2xs">
                      <QrCode size={14} className="text-emerald-600 mb-0.5" />
                      <span className="text-[10px] font-black text-stone-800 leading-tight">PIX</span>
                      <span className="text-[8px] text-stone-400 font-medium">Pelo Site</span>
                    </div>
                    <div className="bg-white border border-stone-200 rounded-xl py-1.5 px-1 flex flex-col items-center justify-center shadow-2xs">
                      <CreditCard size={14} className="text-[#4E2A84] mb-0.5" />
                      <span className="text-[10px] font-black text-stone-800 leading-tight">Crédito</span>
                      <span className="text-[8px] text-stone-400 font-medium">Pelo Site</span>
                    </div>
                    <div className="bg-white border border-stone-200 rounded-xl py-1.5 px-1 flex flex-col items-center justify-center shadow-2xs">
                      <CreditCard size={14} className="text-blue-600 mb-0.5" />
                      <span className="text-[10px] font-black text-stone-800 leading-tight">Débito</span>
                      <span className="text-[8px] text-stone-400 font-medium">Pelo Site</span>
                    </div>
                  </div>
                </div>

                {!getStoreStatus().isOpen ? (
                  <div className="space-y-2.5">
                    <div className="p-3 bg-red-50 border-2 border-red-500 rounded-xl text-center space-y-1">
                      <div className="text-xs font-black uppercase text-red-700 flex items-center justify-center gap-1.5">
                        <AlertCircle size={16} className="shrink-0" />
                        <span>{getStoreStatus().title}</span>
                      </div>
                      <p className="text-[11px] text-red-600 font-bold leading-tight">
                        {getStoreStatus().description}
                      </p>
                    </div>

                    <button 
                      type="button"
                      disabled
                      className="w-full py-4 bg-stone-300 border-2 border-stone-400 text-stone-600 font-display tracking-widest uppercase rounded-xl cursor-not-allowed flex items-center justify-center gap-2 text-sm opacity-90 shadow-none"
                    >
                      <Lock size={16} /> Loja Fechada
                    </button>
                  </div>
                ) : (
                  <div>
                    <button 
                      onClick={() => onCheckout(false)}
                      className="w-full py-4 bg-yellow-400 border-2 border-black text-black font-display tracking-widest uppercase rounded-xl hover:bg-yellow-500 shadow-[4px_4px_0px_#000] hover:shadow-[6px_6px_0px_#000] hover:-translate-y-1 transition-all flex items-center justify-center gap-2 text-lg cursor-pointer"
                    >
                      Finalizar Pedido
                    </button>
                  </div>
                )}

                <button 
                  onClick={onClose}
                  className="w-full py-2.5 mt-2 bg-white border-2 border-stone-200 text-stone-600 font-bold tracking-wide uppercase rounded-xl hover:bg-stone-50 transition-colors flex items-center justify-center text-xs"
                >
                  Continuar Comprando
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
