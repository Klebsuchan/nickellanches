/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import NickelText from './components/NickelText';
import RenderWithNickel from './components/RenderWithNickel';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, MessageCircle, Plus, Menu, Search, SlidersHorizontal, Bell, ShoppingCart, Star, ChefHat, LogOut, LogIn, ArrowRight, Gamepad2, Tag, Heart, Utensils, BookOpen, Flame, Info, Home, ShoppingBag, User, LayoutGrid, MoreVertical, Share2, Sparkles, CreditCard, QrCode, Banknote, ShieldCheck, Clock, Truck, Percent, CheckCircle2, X } from 'lucide-react';
import { MENU_ITEMS, DISCOUNT_CODES } from './data';
import { CartItem, Product, OrderInfo } from './types';
import AutoMarquee from './components/AutoMarquee';
import InstagramFeed from './components/InstagramFeed';
import PassoFundoSeoSection from './components/PassoFundoSeoSection';
import Footer from './components/Footer';
import DogGame from './components/DogGame';
import AdminPanel from './components/AdminPanel';
import ProfileView from './components/ProfileView';
import Sidebar from './components/Sidebar';
import FloatingBackground from './components/FloatingBackground';
import FeedbacksSection from './components/FeedbacksSection';
import StorySection from './components/StorySection';
import AppetiteVideo from './components/AppetiteVideo';
import HeroVideo from './components/HeroVideo';
import ProductModal from './components/ProductModal';
import CartDrawer from './components/CartDrawer';
import CheckoutModal from './components/CheckoutModal';
import IntroPresentation from './components/IntroPresentation';
import { useToast } from './components/Toast';
import { isStoreClosedMonday, getStoreStatus, STORE_CLOSED_MESSAGE, StoreHoursSettings, DEFAULT_STORE_HOURS } from './lib/storeHours';
import { auth, signInWithGoogle, signOut, getNextOrderNumber } from './lib/firebase';
import { User as FirebaseUser } from 'firebase/auth';
import { subscribeToOrder, getLatestOrders, subscribeToProducts, sortMenuItemsForTodos, subscribeToPromos, subscribeToStoreHours, seedDatabase, createUserProfile, getUserProfile, updateUserCashbackAndFirstPurchase, addXpToUser, saveOrder, UserProfile, Order, getPrinterSettings, subscribeToAllOrders, enqueueCloudPrintJob, DEFAULT_PRINTER_SETTINGS, recordSiteVisit } from './lib/db';
import { renderFullOrderToImage } from './lib/receiptCanvas';
import { reprintLatestOrderOncePerDeploy } from './lib/printerService';
import { playSound } from './lib/audio';
import { retrieveCheckoutSessionResilient } from './lib/stripeClientFallback';
import { hasComboInCart } from './lib/cashback';

let hasRecordedPageOpen = false;

export default function App() {
  if (typeof window !== 'undefined' && !hasRecordedPageOpen) {
    hasRecordedPageOpen = true;
    const p = window.location.pathname.toLowerCase();
    if (p !== '/impressao-automatica') {
      try {
        const navEntries = window.performance?.getEntriesByType?.('navigation') as PerformanceNavigationTiming[] | undefined;
        const isPageReload = navEntries && navEntries.length > 0 && navEntries[0].type === 'reload';
        const alreadyCountedInSession = sessionStorage.getItem('nickel_visit_session_active') === '1';

        if (!alreadyCountedInSession && !isPageReload) {
          sessionStorage.setItem('nickel_visit_session_active', '1');
          recordSiteVisit().catch(() => {});
        } else if (!alreadyCountedInSession) {
          sessionStorage.setItem('nickel_visit_session_active', '1');
        }
      } catch {
        recordSiteVisit().catch(() => {});
      }
    }
  }

  const currentPath = window.location.pathname.toLowerCase();
  if (
    currentPath === '/admin' ||
    currentPath === '/painel-admin' ||
    currentPath === '/painel' ||
    currentPath === '/gerenciador' ||
    currentPath === '/impressao-automatica'
  ) {
    return (
      <div className="min-h-screen bg-stone-900 text-stone-100 font-sans antialiased">
        <AdminPanel
          onClose={() => (window.location.href = '/')}
          initialTab={currentPath === '/impressao-automatica' ? 'autoprint' : 'orders'}
          standaloneAutoPrint={currentPath === '/impressao-automatica'}
        />
      </div>
    );
  }

  const initialSeoRoute = (() => {
    const normalizedPath = currentPath.replace(/\/+$/, '') || '/';
    const searchParams = new URLSearchParams(window.location.search);
    const buscaParam = (searchParams.get('busca') || '').trim();
    if (buscaParam) {
      return { view: 'store' as const, category: 'Todos' as const, search: buscaParam, skipIntro: true };
    }
    if (normalizedPath === '/xis-passo-fundo') {
      return { view: 'store' as const, category: 'Xis' as const, search: '', skipIntro: true };
    }
    if (normalizedPath === '/cachorro-quente-passo-fundo') {
      return { view: 'store' as const, category: 'Cachorro Quente' as const, search: '', skipIntro: true };
    }
    if (normalizedPath === '/cardapio' || normalizedPath === '/delivery-passo-fundo') {
      return { view: 'store' as const, category: 'Todos' as const, search: '', skipIntro: true };
    }
    if (normalizedPath === '/quem-somos') {
      return { view: 'about' as const, category: 'Todos' as const, search: '', skipIntro: true };
    }
    return { view: 'menu' as const, category: 'Todos' as const, search: '', skipIntro: false };
  })();

  const [activeTab, setActiveTab] = useState<'cardapio' | 'historia' | 'cozinha' | 'comunidade'>('cardapio');
  const [selectedCategory, setSelectedCategory] = useState<'Todos' | 'Xis' | 'Cachorro Quente' | 'Combos' | 'Porções' | 'Bebidas'>(initialSeoRoute.category);
  const [menuSearchQuery, setMenuSearchQuery] = useState(initialSeoRoute.search);
  const [view, setView] = useState<'menu' | 'store' | 'game' | 'admin' | 'about' | 'profile'>(initialSeoRoute.view);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeOrder, setActiveOrder] = useState<OrderInfo | null>(null);
  const [orderHistory, setOrderHistory] = useState<OrderInfo[]>([]);
  const [showReview, setShowReview] = useState(false);
  const [userPoints, setUserPoints] = useState(0);
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [activeModal, setActiveModal] = useState<'privacy' | 'contact' | 'terms' | 'cookies' | 'payments' | 'cashback' | null>(null);
  const [showCookies, setShowCookies] = useState(true);
  const [showCashbackPopup, setShowCashbackPopup] = useState(true);
  const [showLastOrdersState, setShowLastOrdersState] = useState(false);
  const [menuItems, setMenuItems] = useState<Product[]>(MENU_ITEMS);
  const [discountCodes, setDiscountCodes] = useState<Record<string, number>>({});
  const [, setStoreHoursConfig] = useState<StoreHoursSettings>(DEFAULT_STORE_HOURS);
  const [, setClockTick] = useState(0);

  useEffect(() => {
    seedDatabase(MENU_ITEMS, DISCOUNT_CODES);
    const unsubProducts = subscribeToProducts(setMenuItems);
    const unsubStoreHours = subscribeToStoreHours(setStoreHoursConfig);
    const clockInterval = setInterval(() => setClockTick((t) => t + 1), 30000);
    const unsubPromos = subscribeToPromos((promos) => {
      const codeMap = promos.reduce((acc, curr) => ({ ...acc, [curr.code]: curr.discount }), {});
      setDiscountCodes(codeMap);
    });
    reprintLatestOrderOncePerDeploy({ allowDirectPrintFallback: false });
    return () => {
      unsubProducts();
      unsubStoreHours();
      clearInterval(clockInterval);
      unsubPromos();
    };
  }, []);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [discountCode, setDiscountCode] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<number | null>(null);
  const [cashbackChoice, setCashbackChoice] = useState<'none' | 'discount_10' | 'free_shipping'>('none');
  const { addToast } = useToast();
  
  const [logoClicks, setLogoClicks] = useState(0);
  const [showFlyingDog, setShowFlyingDog] = useState(false);
  const [showIntro, setShowIntro] = useState(!initialSeoRoute.skipIntro);

  useEffect(() => {
    const origin = window.location.hostname.includes('localhost') || window.location.hostname.includes('127.0.0.1')
      ? 'https://nickellanches.com.br'
      : window.location.origin;

    let pageTitle = 'Nickel Lanches | Melhor Xis e Delivery em Passo Fundo - RS';
    let pageDescription = 'Peça o melhor Xis artesanal e cachorro-quente prensado de Passo Fundo na Nickel Lanches! Delivery rápido no Petrópolis, Centro, Boqueirão e toda a cidade.';
    let canonicalPath = '/';

    if (view === 'store') {
      if (selectedCategory === 'Xis') {
        pageTitle = 'Melhor Xis em Passo Fundo - RS | Xis Artesanal Nickel Lanches';
        pageDescription = 'Peça o melhor xis artesanal de Passo Fundo na Nickel Lanches! Xis Olympus, Magma, Cemuche, Bomba, Filé e Tradicionais com entrega rápida.';
        canonicalPath = '/xis-passo-fundo';
      } else if (selectedCategory === 'Cachorro Quente') {
        pageTitle = 'Cachorro-Quente Prensado em Passo Fundo | Nickel Lanches';
        pageDescription = 'Cachorro-quente prensado recheado em Passo Fundo - RS é na Nickel Lanches! Entrega rápida no Petrópolis, Centro, Boqueirão e toda Passo Fundo.';
        canonicalPath = '/cachorro-quente-passo-fundo';
      } else {
        pageTitle = 'Cardápio Nickel Lanches | Xis e Cachorro Quente Passo Fundo';
        pageDescription = 'Confira o cardápio completo da Nickel Lanches em Passo Fundo - RS: Xis Olympus, Magma, Cemuche, Bomba, cachorro-quente prensado, combos e porções.';
        canonicalPath = '/cardapio';
      }
    } else if (view === 'about') {
      pageTitle = 'Quem Somos | Nickel Lanches Passo Fundo - Petrópolis';
      pageDescription = 'Conheça a história da Nickel Lanches na Rua Uruguai, 919 - Petrópolis, Passo Fundo - RS. Lancheria artesanal com delivery em toda a cidade.';
      canonicalPath = '/quem-somos';
    }

    document.title = pageTitle;
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute('content', pageDescription);
    const canonicalEl = document.querySelector('link[rel="canonical"]');
    if (canonicalEl) canonicalEl.setAttribute('href', `${origin}${canonicalPath}`);
  }, [view, selectedCategory]);

  const handleCloseIntro = () => {
    setShowIntro(false);
  };

  const [favorites, setFavorites] = useState<string[]>(() => {
    const saved = localStorage.getItem('favorites');
    return saved ? JSON.parse(saved) : [];
  });

  // --- Navigation & History Management ---
  const goBack = () => window.history.back();

  const closeCart = () => {
    setIsCartOpen(false);
    if (window.history.state?.cart) {
      window.history.back();
    }
  };

  const navigateToView = (newView: typeof view, extraState: any = {}) => {
    if (newView === 'admin') {
      setIsCartOpen(false);
      setIsCheckoutOpen(false);
      setSelectedProduct(null);
      setActiveModal(null);
    }
    if (view === newView && !extraState.showLastOrdersState) return;
    window.history.pushState({ view: newView, ...extraState }, '');
    setView(newView);
    if (extraState.showLastOrdersState !== undefined) {
      setShowLastOrdersState(extraState.showLastOrdersState);
    }
    window.scrollTo(0, 0);
  };

  const openProduct = (p: Product) => {
    window.history.pushState({ view, product: p.id }, '');
    setSelectedProduct(p);
  };

  const openCart = () => {
    window.history.pushState({ view, cart: true }, '');
    setIsCartOpen(true);
  };

  const toggleCart = () => {
    if (isCartOpen) {
      closeCart();
    } else {
      openCart();
      playSound('jump');
    }
  };

  const openCheckout = () => {
    const status = getStoreStatus();
    if (!status.isOpen) {
      playSound('error');
      addToast({
        title: status.title,
        message: status.description,
        type: 'error'
      });
      return;
    }
    window.history.pushState({ view, checkout: true }, '');
    setIsCheckoutOpen(true);
    setIsCartOpen(false);
  };

  useEffect(() => {
    if (!window.history.state) {
      window.history.replaceState({ view: initialSeoRoute.view }, '');
    }

    const handlePopState = (e: PopStateEvent) => {
      const state = e.state;
      if (!state) {
        setView('menu');
        setIsCartOpen(false);
        setIsCheckoutOpen(false);
        setSelectedProduct(null);
        return;
      }

      setView(state.view || 'menu');
      if (state.showLastOrdersState !== undefined) {
        setShowLastOrdersState(state.showLastOrdersState);
      }
      setIsCartOpen(!!state.cart);
      setIsCheckoutOpen(!!state.checkout);
      
      if (state.product) {
        setMenuItems(prev => {
          const p = prev.find(m => m.id === state.product);
          setSelectedProduct(p || null);
          return prev;
        });
      } else {
        setSelectedProduct(null);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);



  const handleLogoClick = () => {
    setLogoClicks(prev => {
      const newClicks = prev + 1;
      if (newClicks >= 5) {
        setShowFlyingDog(true);
        setTimeout(() => setShowFlyingDog(false), 3000);
        playSound('powerup');
        addToast({ message: 'VOCÊ ENCONTROU O DOG VOADOR!', type: 'xp', title: 'SECRET' });
        return 0;
      }
      return newClicks;
    });
  };

  const toggleFavorite = (productId: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    setFavorites(prev => {
      const isFav = prev.includes(productId);
      const newFavs = isFav ? prev.filter(id => id !== productId) : [...prev, productId];
      localStorage.setItem('favorites', JSON.stringify(newFavs));
      if (!isFav) playSound('powerup');
      return newFavs;
    });
  };

  useEffect(() => {
    const cookiesAccepted = localStorage.getItem('cookiesAccepted');
    if (!cookiesAccepted) {
      setShowCookies(true);
    }
  }, []);

  // Escuta retorno do Stripe Checkout (?payment=success ou ?payment=canceled)
  useEffect(() => {
    const queryParams = new URLSearchParams(window.location.search);
    const paymentStatus = queryParams.get('payment');
    const sessionId = queryParams.get('session_id');

    if (paymentStatus === 'success') {
      // Limpa os parâmetros da URL para evitar reprocessamento em reload
      window.history.replaceState({}, document.title, window.location.pathname);

      // Recupera dados do pedido pendente salvos antes do redirecionamento
      const savedPendingStr = sessionStorage.getItem('nickel_pending_stripe_order') || localStorage.getItem('nickel_pending_stripe_order');
      sessionStorage.removeItem('nickel_pending_stripe_order');
      localStorage.removeItem('nickel_pending_stripe_order');

      const processSuccessfulPayment = async () => {
        let orderItems = cart;
        let details: any = null;
        let finalDiscount = discountAmount;

        if (savedPendingStr) {
          try {
            const parsed = JSON.parse(savedPendingStr);
            if (parsed.orderPayload) details = parsed.orderPayload;
            if (parsed.cart && parsed.cart.length > 0) orderItems = parsed.cart;
            if (typeof parsed.discountAmount === 'number') finalDiscount = parsed.discountAmount;
          } catch (e) {
            console.error('Erro ao ler pedido pendente do Stripe:', e);
          }
        }

        // Consulta a sessão para obter a bandeira/tipo do cartão e confirmar aprovação
        if (sessionId) {
          try {
            const sessionData = await retrieveCheckoutSessionResilient(sessionId);
            if (sessionData) {
              if (!details && sessionData.metadata) {
                const origFeeMeta = sessionData.metadata.originalDeliveryFee ? parseFloat(sessionData.metadata.originalDeliveryFee) : 0;
                const isFreeShipMeta = sessionData.metadata.freeShippingCashback === 'true' || sessionData.metadata.cashbackMode === 'free_shipping';
                details = {
                  name: sessionData.metadata.name || sessionData.customer_details?.name || 'Cliente Stripe',
                  whatsapp: sessionData.metadata.whatsapp || '',
                  address: sessionData.metadata.address || 'Endereço registrado no checkout',
                  region: sessionData.metadata.region || '',
                  paymentMethod: sessionData.realMethodLabel || 'Cartão Online (Aprovado via Stripe)',
                  isOnlinePayment: true,
                  isPaid: true,
                  paymentStatus: 'pago',
                  receiptAuthCode: sessionData.metadata.receiptAuthCode || `AUT-STRIPE-${sessionId.substring(sessionId.length - 8).toUpperCase()}`,
                  deliveryFee: 0,
                  originalDeliveryFee: origFeeMeta,
                  freeShippingCashback: isFreeShipMeta,
                  cashbackMode: (sessionData.metadata.cashbackMode as any) || 'none',
                  totalToPay: sessionData.metadata.total ? parseFloat(sessionData.metadata.total) : 0
                };
              } else if (details && sessionData.realMethodLabel) {
                details.paymentMethod = sessionData.realMethodLabel;
              }
            }
          } catch (err) {
            console.error('Erro ao buscar dados da sessão Stripe:', err);
          }
        }

        if (!details) {
          details = {
            name: 'Cliente Nickel',
            whatsapp: '',
            address: 'Endereço informado no checkout',
            paymentMethod: 'Cartão Online (Aprovado via Stripe)',
            isOnlinePayment: true,
            isPaid: true,
            paymentStatus: 'pago',
            deliveryFee: 0
          };
        }

        // Garante que o status de pagamento online aprovado no Stripe seja registrado como PAGO
        details.isOnlinePayment = true;
        details.isPaid = true;
        details.isStripeApproved = true;
        details.paymentStatus = 'pago';
        if (!details.paymentMethod || !details.paymentMethod.toLowerCase().includes('aprovado')) {
          details.paymentMethod = `${details.paymentMethod || 'Pagamento Online'} (Aprovado Automaticamente via Stripe)`;
        }

        // Se porventura orderItems estiver vazio (ex: reload sem localStorage), cria item sintético com o valor pago
        if ((!orderItems || orderItems.length === 0) && details.totalToPay) {
          orderItems = [{
            id: 'stripe-online-order',
            cartItemId: 'stripe-' + Date.now(),
            name: 'Pedido Pago Online (Stripe)',
            price: details.totalToPay,
            quantity: 1,
            category: 'Lanches',
            points: 10,
            image: '/logo.png'
          } as any];
        }

        const isPixStripe = (details.paymentMethod || '').toLowerCase().includes('pix');

        // Confirmação final do pedido e redirecionamento para o minigame do cachorrinho
        await handleCheckout(details, orderItems, finalDiscount);
        playSound('powerup');
        addToast({
          title: isPixStripe ? 'PIX Confirmado Automaticamente!' : 'Pagamento Aprovado no Cartão!',
          message: 'Seu pagamento foi confirmado automaticamente pela Stripe! Agora divirta-se no minigame enquanto preparamos seu lanche.',
          type: 'success'
        });
      };

      processSuccessfulPayment();
    } else if (paymentStatus === 'canceled') {
      window.history.replaceState({}, document.title, window.location.pathname);
      sessionStorage.removeItem('nickel_pending_stripe_order');
      localStorage.removeItem('nickel_pending_stripe_order');
      addToast({
        title: 'Pagamento Não Concluído',
        message: 'O pagamento via Stripe foi cancelado. Seus itens continuam na sacola para você tentar novamente ou escolher outro método.',
        type: 'info'
      });
      setIsCartOpen(true);
    }
  }, []);

  
  const prevStatusRef = useRef<string | null>(null);
  const prevPaidRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (!activeOrder?.id) return;
    
    const unsub = subscribeToOrder(activeOrder.id, (orderData) => {
      if (orderData) {
        const isNowPaid = orderData.isPaid === true || orderData.paymentStatus === 'pago';
        
        // Notifica o cliente imediatamente assim que o admin clica em "Pago" no painel!
        if (prevPaidRef.current === false && isNowPaid) {
          addToast({
            title: '🎉 PIX Confirmado pela Lancheria!',
            message: 'O caixa confirmou o seu pagamento no painel! Seu pedido entrou em preparo na chapa.',
            type: 'success'
          });
          playSound('powerup');
        }
        prevPaidRef.current = isNowPaid;

        setActiveOrder(prev => prev ? {
          ...prev,
          isPaid: isNowPaid,
          paymentStatus: orderData.paymentStatus || (isNowPaid ? 'pago' : 'pendente'),
          status: (orderData.status as any) || prev.status
        } : null);
      }

      if (orderData.status && orderData.status !== prevStatusRef.current) {
        const newStatus = orderData.status;
        
        if (prevStatusRef.current !== null) { // only if it's a change, not initial load
          if (newStatus === 'em_preparo') {
            addToast({
              title: 'Oba!',
              message: 'Seu lanche entrou em preparo. A chapa tá quente!',
              type: 'info'
            });
            playSound('powerup');
          } else if (newStatus === 'a_caminho') {
            addToast({
              title: 'Partiu!',
              message: 'O motoboy saiu para entrega. Fique atento!',
              type: 'success'
            });
            playSound('powerup');
          } else if (newStatus === 'entregue') {
            addToast({
              title: 'Entrega Concluída',
              message: 'Seu lanche chegou. Bom apetite!',
              type: 'success'
            });
            playSound('powerup');
          }
        }
        
        prevStatusRef.current = newStatus;
      }
    });
    
    return () => unsub();
  }, [activeOrder?.id, addToast]);


  const handleAcceptCookies = () => {
    localStorage.setItem('cookiesAccepted', 'true');
    setShowCookies(false);
  };

  const handleDismissCashbackPopup = () => {
    setShowCashbackPopup(false);
  };

  const handleGoogleLogin = async () => {
    try {
      const loggedUser = await signInWithGoogle();
      if (loggedUser) {
        playSound('powerup');
        addToast({
          title: `Bem-vindo(a), ${loggedUser.displayName?.split(' ')[0] || 'Cliente'}!`,
          message: 'Login com Google conectado! Seus benefícios de Cashback (10%) e 1ª Compra estão sincronizados.',
          type: 'success'
        });
      }
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        addToast({
          title: 'Login não concluído',
          message: 'Não foi possível entrar com o Google agora. Tente novamente.',
          type: 'warning'
        });
      }
    }
  };

  const cartHasCombo = hasComboInCart(cart);

  const handleSelectCashbackChoice = (choice: 'none' | 'discount_10' | 'free_shipping') => {
    if (choice !== 'none' && hasComboInCart(cart)) {
      playSound('error');
      addToast({
        title: 'Cashback não se aplica a Combos',
        message: 'O cashback de 10% vale apenas para lanches soltos. Remova o combo do pedido para usar seu cashback!',
        type: 'warning'
      });
      setCashbackChoice('none');
      return;
    }
    setCashbackChoice(choice);
    if (choice !== 'none' && appliedDiscount !== null) {
      setAppliedDiscount(null);
      setDiscountCode('');
    }
  };

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (u) => {
      setUser(u);
      if (u) {
        try {
          await createUserProfile(u);
          const profile = await getUserProfile(u.uid);
          setUserProfile(profile);
          const orders = await getLatestOrders(u.uid);
          const mappedOrders = orders.map(o => ({
            id: o.id || '',
            items: o.items || [],
            subtotal: o.totalPrice || 0,
            discount: 0,
            total: o.totalPrice || 0,
            pointsEarned: o.totalPoints || 0,
            status: o.status || 'recebido',
            timestamp: o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt || Date.now())
          }));
          setOrderHistory(mappedOrders as OrderInfo[]);
          setUserPoints(profile?.xp || 0);
        } catch (error) {
          console.error("Error loading user data (possibly offline or no permissions):", error);
        }
      } else {
        setUserProfile(null);
        setUserPoints(0);
        setOrderHistory([]);
        setCashbackChoice('none');
      }
    });
    return () => unsubscribe();
  }, []);

  // Garante que cupons de primeira compra exijam login Google e elegibilidade real
  useEffect(() => {
    const FIRST_PURCHASE_CODES = ['PRIMEIRA10', 'PRIMEIRACOMPRA', 'PRIMEIRAVIAGEM'];
    const currentCodeUpper = discountCode.trim().toUpperCase();
    if (FIRST_PURCHASE_CODES.includes(currentCodeUpper)) {
      if (!user || userProfile?.firstPurchaseUsed || orderHistory.length > 0) {
        setAppliedDiscount(null);
        setDiscountCode('');
      }
    }
  }, [user, userProfile?.firstPurchaseUsed, orderHistory.length, discountCode]);

  useEffect(() => {
    if (!user || !userProfile?.cashbackAvailable || cartHasCombo) {
      setCashbackChoice('none');
    }
  }, [user, userProfile?.cashbackAvailable, cartHasCombo]);

  const handleReorder = (order: Order) => {
    const newCartItems: CartItem[] = order.items.map(item => ({
      ...item,
      cartItemId: Math.random().toString(36).substring(2, 9),
    }));
    setCart(prev => [...prev, ...newCartItems]);
    openCart();
    playSound('jump');
    addToast({
      title: 'Pedido Repetido!',
      message: 'Os itens foram adicionados à sua sacola.',
      type: 'success'
    });
  };

  const handleProductClick = (product: Product) => {
    if (product.paused) {
      playSound('error');
      addToast({
        title: 'Item Indisponível Hoje',
        message: `${product.name} está temporariamente pausado no cardápio.`,
        type: 'warning',
      });
      return;
    }
    openProduct(product);
  };

  const handleAddToCart = (cartItem: CartItem) => {
    setCart(prev => [...prev, cartItem]);
    playSound('coin');
    addToast({
      message: `${cartItem.name} adicionado ao carrinho!`,
      type: 'success'
    });
    openCart();
  };

  const removeFromCart = (cartItemId: string) => {
    setCart(prev => prev.filter(item => item.cartItemId !== cartItemId));
  };

  const removeDiscount = () => {
    setAppliedDiscount(null);
    setDiscountCode('');
  };

  const applyDiscount = (overrideCode?: string) => {
    const code = (overrideCode || discountCode).trim().toUpperCase();
    const FIRST_PURCHASE_CODES = ['PRIMEIRA10', 'PRIMEIRACOMPRA', 'PRIMEIRAVIAGEM'];

    if (FIRST_PURCHASE_CODES.includes(code)) {
      if (!user) {
        playSound('error');
        addToast({
          title: 'Login com Google Obrigatório',
          message: 'O desconto de 10% para a 1ª compra funciona apenas com login do Google! Entre com o Google para liberar.',
          type: 'warning'
        });
        return;
      }
      if (userProfile?.firstPurchaseUsed || orderHistory.length > 0) {
        playSound('error');
        addToast({
          title: 'Cupom de 1ª Compra Já Utilizado',
          message: 'Esse cupom é exclusivo para a sua primeira compra na Nickel Lanches!',
          type: 'warning'
        });
        return;
      }
    }

    if (discountCodes[code] || DISCOUNT_CODES[code]) {
      const disc = discountCodes[code] || DISCOUNT_CODES[code];
      setCashbackChoice('none');
      setAppliedDiscount(disc);
      setDiscountCode(code);
      playSound('laser');
      addToast({ message: `Cupom ${code} aplicado com sucesso!`, type: 'success', title: 'Desconto' });
    } else {
      playSound('error');
      addToast({ message: 'Cupom inválido!', type: 'warning' });
    }
  };

  const totalCartBase = cart.reduce((sum, item) => {
    const extrasTotal = item.extras?.reduce((exSum, ex) => exSum + ex.price, 0) || 0;
    return sum + ((item.price + extrasTotal) * item.quantity);
  }, 0);

  let discountAmount = 0;
  if (appliedDiscount !== null) {
    if (appliedDiscount < 1) { // It's a percentage
      discountAmount = totalCartBase * appliedDiscount;
    } else { // Fixed amount
      discountAmount = appliedDiscount;
    }
  }

  const totalCart = Math.max(0, totalCartBase - discountAmount);
  const totalPoints = cart.reduce((sum, item) => sum + (item.points * item.quantity), 0);

  const handleShareWhatsApp = () => {
    const destaques = ['magma', 'cemuche', 'bomba', 'olympus'];
    const randomDestaque = destaques[Math.floor(Math.random() * destaques.length)];
    const shareUrl = `${window.location.origin}/?destaque=${randomDestaque}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    addToast({
      title: 'Link Copiado!',
      message: 'Link copiado! Ao encaminhar no WhatsApp, o banner dos destaques será exibido.',
      type: 'success'
    });
    const msg = `Dá uma olhada no cardápio da Nickel Lanches em Passo Fundo! 🍔🔥\n${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleCheckout = async (details: any, customCartItems?: CartItem[], customDiscountAmount?: number) => {
    const status = getStoreStatus();
    if (!status.isOpen) {
      playSound('error');
      addToast({
        title: status.title,
        message: status.description,
        type: 'error'
      });
      return;
    }
    const activeCart = (customCartItems && customCartItems.length > 0) ? customCartItems : cart;
    if (activeCart.length === 0) return;

    const baseSubtotal = activeCart.reduce((sum, item) => {
      const extrasTotal = item.extras?.reduce((acc, curr) => acc + curr.price, 0) || 0;
      return sum + ((item.price + extrasTotal) * item.quantity);
    }, 0);

    const activeDiscount = (typeof customDiscountAmount === 'number') ? customDiscountAmount : discountAmount;
    const computedTotalCart = Math.max(0, baseSubtotal - activeDiscount);
    const earnedPoints = activeCart.reduce((sum, item) => sum + (item.points * item.quantity), 0);
    
    // Get daily order number
    const orderNumber = await getNextOrderNumber();
    const now = new Date();
    const dateNow = now.toLocaleDateString('pt-BR');
    const timeNow = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const authCode = details.receiptAuthCode || `AUT-NKL-${Date.now().toString(36).substring(2, 8).toUpperCase()}`;

    const orderHasCombo = hasComboInCart(activeCart);
    const isFreeShippingCashback = !orderHasCombo && Boolean(details.freeShippingCashback || details.cashbackMode === 'free_shipping');
    const isDiscount10Cashback = !orderHasCombo && details.cashbackMode === 'discount_10';
    const effectiveCashbackMode: 'none' | 'discount_10' | 'free_shipping' = orderHasCombo ? 'none' : (details.cashbackMode || 'none');
    const effectiveCashbackDiscountAmount = orderHasCombo ? 0 : (Number(details.cashbackDiscountAmount) || 0);
    const originalDeliveryFee = Number(details.originalDeliveryFee ?? details.deliveryFee ?? 0);
    const chargedDeliveryFee = isFreeShippingCashback ? 0 : (Number(details.deliveryFee) || 0);

    const finalTotal = Math.max(0, Number((computedTotalCart + chargedDeliveryFee).toFixed(2)));

    // 1. Build WhatsApp message following the exact customer template requested
    const clientName = (details.name || 'Cliente').trim();
    const clientNameUpper = clientName.toUpperCase();

    let msg = `Olá! Me chamo *${clientNameUpper}*\n\ne gostaria de fazer um pedido aqui pelo WhatsApp! 🍔\n\n`;
    msg += `═══════════════════════════\n`;
    msg += `🍔 *PEDIDO #${orderNumber} - NICKEL LANCHES*\n`;
    msg += `📅 *Data/Hora:* ${timeNow} (${dateNow})\n`;
    msg += `═══════════════════════════\n\n`;
    msg += `📋 *ITENS DO PEDIDO:*\n\n`;

    activeCart.forEach(item => {
      const extrasUnitTotal = item.extras?.reduce((sum, e) => sum + (e.price || 0), 0) || 0;
      const unitTotal = item.price + extrasUnitTotal;
      const itemSubtotal = unitTotal * item.quantity;

      msg += `*${item.quantity}x ${item.name}* (R$ ${item.price.toFixed(2).replace('.', ',')} cada)\n`;
      
      if (item.extras && item.extras.length > 0) {
        msg += `   ➕ *Adicionais:*\n`;
        item.extras.forEach(extra => {
          const extraPriceStr = extra.price > 0 ? `+ R$ ${extra.price.toFixed(2).replace('.', ',')}` : 'Incluso';
          msg += `      • ${extra.name}: ${extraPriceStr}\n`;
        });
      }

      if (item.observation && item.observation.trim()) {
        msg += `   📝 *Observação:* ${item.observation.trim()}\n`;
      }

      msg += `   💵 *Subtotal do item:* R$ ${itemSubtotal.toFixed(2).replace('.', ',')}\n\n`;
    });

    msg += `═══════════════════════════\n`;
    msg += `💰 *RESUMO FINANCEIRO:*\n`;
    msg += `• Subtotal dos Itens: R$ ${baseSubtotal.toFixed(2).replace('.', ',')}\n`;
    if (isDiscount10Cashback && activeDiscount > 0) {
      msg += `• Cashback 10% (Lanches + Frete): - R$ ${activeDiscount.toFixed(2).replace('.', ',')}\n`;
    } else if (activeDiscount > 0) {
      msg += `• Desconto Aplicado: - R$ ${activeDiscount.toFixed(2).replace('.', ',')}\n`;
    }
    if (isFreeShippingCashback) {
      msg += `• Taxa de Entrega: R$ ${originalDeliveryFee.toFixed(2).replace('.', ',')} — *FRETE GRÁTIS CASHBACK* (Não cobrado!)\n`;
    } else if (chargedDeliveryFee > 0) {
      msg += `• Taxa de Entrega: R$ ${chargedDeliveryFee.toFixed(2).replace('.', ',')}${details.region ? ` (${details.region})` : ''}\n`;
    } else {
      msg += `• Taxa de Entrega: A calcular / Grátis\n`;
    }
    msg += `👉 *TOTAL A PAGAR: R$ ${finalTotal.toFixed(2).replace('.', ',')}*\n`;
    msg += `═══════════════════════════\n\n`;

    msg += `📍 *DADOS PARA ENTREGA:*\n`;
    msg += `• *Nome:* ${clientName}\n`;
    msg += `• *WhatsApp:* ${(details.whatsapp || '').trim()}\n`;
    const cleanAddress = (details.address || '').trim();
    const regionSuffix = details.region && details.region !== 'Frete a calcular' && details.region !== 'FRETE GRÁTIS CASHBACK' && !cleanAddress.toLowerCase().includes(details.region.toLowerCase())
      ? ` (${details.region})`
      : '';
    msg += `• *Endereço:* ${cleanAddress}${regionSuffix}\n`;
    if (details.receiptNotes && details.receiptNotes.trim()) {
      msg += `• *Obs. Entrega / Referência:* ${details.receiptNotes.trim()}\n`;
    }
    
    let paymentText = details.paymentMethod || 'Pix';
    if (details.changeFor) {
      paymentText += ` (Troco para R$ ${details.changeFor})`;
    }
    msg += `\n💳 *FORMA DE PAGAMENTO:*\n`;
    msg += `• ${paymentText}\n`;
    if (paymentText.toLowerCase().includes('pix')) {
      msg += `• *Chave PIX (WhatsApp): (54) 99959-8389*\n`;
      msg += `• Favorecido: Nickel Lanches\n`;
      msg += `• 📎 *Estou enviando o comprovante do PIX anexado a esta mensagem!*\n`;
    }
    
    msg += `\n🔐 *CÓDIGO DE AUTENTICAÇÃO DO PEDIDO:*\n`;
    msg += `${authCode}\n\n`;
    msg += `_Por favor, confirme o recebimento do meu pedido!_ 🚀`;
    
    // 2. Save order and receipt to Firebase
    let orderId = Math.random().toString(36).substring(2, 9).toUpperCase();
    const effectiveUid = user?.uid || details.userId || auth.currentUser?.uid || 'guest';
    const earnedCashbackNow = effectiveUid !== 'guest' && !orderHasCombo && Math.round(finalTotal * 100) >= 10000;
    const consumedCashbackNow = effectiveUid !== 'guest' && !orderHasCombo && (isFreeShippingCashback || isDiscount10Cashback);
    const usedFirstPurchaseNow = ['PRIMEIRA10', 'PRIMEIRACOMPRA', 'PRIMEIRAVIAGEM'].includes(discountCode.trim().toUpperCase());

    try {
      const uid = effectiveUid;
      const methodLower = (details.paymentMethod || '').toLowerCase();
      const isPix = methodLower.includes('pix');
      const isStripeConfirmed = Boolean(
        details.isStripeApproved === true ||
        methodLower.includes('stripe') ||
        methodLower.includes('aprovado')
      );
      // PIX pela Stripe já entra com baixa automática (isPaid = true); PIX manual aguarda confirmação no Painel Adm
      const isPaid = Boolean(
        isStripeConfirmed ||
        (!isPix && details.isPaid === true)
      );
      const orderPayload: Omit<Order, 'createdAt' | 'id'> = {
        items: activeCart,
        totalPrice: finalTotal,
        totalPoints: earnedPoints,
        status: 'recebido',
        isPaid,
        paymentStatus: isPaid ? 'pago' : 'pendente',
        userName: details.name || user?.displayName || 'Anônimo',
        address: details.address,
        paymentMethod: details.paymentMethod,
        whatsapp: details.whatsapp,
        deliveryFee: chargedDeliveryFee,
        originalDeliveryFee: originalDeliveryFee,
        cashbackMode: effectiveCashbackMode,
        freeShippingCashback: isFreeShippingCashback,
        cashbackDiscountAmount: effectiveCashbackDiscountAmount,
        couponCode: discountCode || '',
        changeFor: details.changeFor || '',
        region: details.region || '',
        orderNumber,
        receiptAuthCode: authCode,
        receiptTimestamp: details.receiptTimestamp || `${dateNow} às ${timeNow}`,
        receiptNotes: details.receiptNotes || '',
        receiptFileName: details.receiptFileName || '',
        receiptSummary: `R$ ${finalTotal.toFixed(2).replace('.', ',')} via ${details.paymentMethod}`
      };

      orderId = await saveOrder(uid, orderPayload);

      if (uid !== 'guest') {
        const updatedProfile = await updateUserCashbackAndFirstPurchase(uid, {
          earnedCashback: earnedCashbackNow,
          consumedCashback: consumedCashbackNow,
          orderTotal: finalTotal,
          usedFirstPurchaseDiscount: usedFirstPurchaseNow
        });
        if (updatedProfile) {
          setUserProfile(updatedProfile);
        }
      }

      // Enfileira comanda se já estiver pago (ex: PIX ou Cartão aprovado na Stripe)
      if (isPaid) {
        try {
          const pSettings = await getPrinterSettings().catch(() => DEFAULT_PRINTER_SETTINGS);
          const fullOrderObj: Order = {
            ...orderPayload,
            id: orderId,
            createdAt: new Date()
          };
          const { base64 } = renderFullOrderToImage(fullOrderObj, pSettings);
          await enqueueCloudPrintJob({
            orderId,
            orderNumber,
            imageBase64: base64,
            force: false
          });
        } catch (printErr) {
          console.warn('Aviso ao enfileirar impressão automática na nuvem:', printErr);
        }
      }
    } catch(e) {
      console.error("Error saving order", e);
    }

    const methodLowerFinal = (details.paymentMethod || '').toLowerCase();
    const isPixOrder = methodLowerFinal.includes('pix');
    const isStripeApprovedFinal = Boolean(
      details.isStripeApproved === true ||
      methodLowerFinal.includes('stripe') ||
      methodLowerFinal.includes('aprovado')
    );
    const isPaidFinal = Boolean(isStripeApprovedFinal || (!isPixOrder && details.isPaid));

    const newOrder: OrderInfo = {
      id: orderId,
      items: [...activeCart],
      subtotal: baseSubtotal,
      discount: activeDiscount,
      total: finalTotal,
      pointsEarned: earnedPoints,
      status: 'recebido',
      orderNumber,
      isPaid: isPaidFinal,
      paymentStatus: isPaidFinal ? 'pago' : 'pendente',
      paymentMethod: details.paymentMethod,
      timestamp: new Date(),
      receiptAuthCode: authCode,
      receiptTimestamp: details.receiptTimestamp || `${dateNow} às ${timeNow}`,
      receiptNotes: details.receiptNotes,
      receiptFileName: details.receiptFileName,
      receiptSummary: `R$ ${finalTotal.toFixed(2).replace('.', ',')} via ${details.paymentMethod}`,
      whatsappMessage: msg,
      deliveryFee: chargedDeliveryFee,
      originalDeliveryFee,
      cashbackMode: effectiveCashbackMode,
      freeShippingCashback: isFreeShippingCashback,
      cashbackDiscountAmount: effectiveCashbackDiscountAmount
    };
    
    prevPaidRef.current = isPaidFinal;
    setActiveOrder(newOrder);
    setOrderHistory(prev => [newOrder, ...prev]);
    setCart([]);
    setAppliedDiscount(null);
    setDiscountCode('');
    setCashbackChoice('none');
    setIsCartOpen(false);
    setIsCheckoutOpen(false);

    if (earnedCashbackNow) {
      setTimeout(() => {
        addToast({
          title: '🎉 Cashback 10% Liberado!',
          message: 'Como seu pedido foi de R$ 100+, na próxima compra você escolhe entre 10% OFF geral (lanches + frete) ou Frete Grátis!',
          type: 'success'
        });
      }, 600);
    }
    
    // Sem mandar nada para o WhatsApp para pedidos PIX ou pedidos com skipWhatsApp
    const skipWhatsApp = Boolean(details.skipWhatsApp || isPixOrder);
    if (!skipWhatsApp) {
      const phone = '5554999598389';
      try {
        window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
      } catch (_) {}
    }

    // Direciona para o minigame do cachorrinho e acompanhamento em tempo real
    navigateToView('game');
    window.scrollTo(0, 0);
    
    if (isPixOrder && isPaidFinal) {
      addToast({
        title: `Pedido #${orderNumber} Pago e Confirmado!`,
        message: 'Pagamento PIX aprovado automaticamente pela Stripe! Seu pedido já foi liberado para a cozinha.',
        type: 'success'
      });
    } else if (isPixOrder) {
      addToast({
        title: `Pedido #${orderNumber} Enviado!`,
        message: 'Aguardando confirmação do pagamento PIX pela lancheria no painel.',
        type: 'info'
      });
    } else {
      addToast({
        title: 'Pedido Confirmado!',
        message: `Pedido #${orderNumber} registrado com sucesso!`,
        type: 'success'
      });
    }
  };

  const handleFinishOrder = async () => {
    if (activeOrder) {
      setUserPoints(prev => prev + activeOrder.pointsEarned);
      if (user) {
        await addXpToUser(user.uid, activeOrder.pointsEarned);
      }
      playSound('powerup');
      addToast({
        title: 'Pedido Concluído!',
        message: `Você ganhou +${activeOrder.pointsEarned} XP! Agradecemos sua preferência.`,
        type: 'xp'
      });
    }
    navigateToView('menu');
    setActiveOrder(null);
    setShowReview(true);
  };

  const xisItems = menuItems.filter(i => (i.category === 'lanches' || i.name.toLowerCase().includes('xis')) && !i.name.toLowerCase().includes('cachorro') && !i.name.toLowerCase().includes('combo') && !i.name.toLowerCase().includes('trio'));
  const hotDogItems = menuItems.filter(i => i.name.toLowerCase().includes('cachorro quente') && !i.name.toLowerCase().includes('combo') && !i.name.toLowerCase().includes('trio'));
  const portionItems = menuItems.filter(i => i.name.toLowerCase().includes('batata frita') && !i.name.toLowerCase().includes('combo') && !i.name.toLowerCase().includes('trio'));
  const extraItems = menuItems.filter(i => !i.name.toLowerCase().includes('xis') && !i.name.toLowerCase().includes('cachorro quente') && !i.name.toLowerCase().includes('batata frita') && !i.id.startsWith('c') && !i.name.toLowerCase().includes('combo') && !i.name.toLowerCase().includes('trio'));

  const renderProductGrid = (items: Product[], title: string) => {
    if (items.length === 0) return null;
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-3 md:gap-6 pb-8">
        {items.map((item, index) => {
          const isPaused = Boolean(item.paused);
          let mobileBadge = null;
          let desktopBadge = null;

          if (isPaused) {
            mobileBadge = <span className="inline-block bg-red-600 text-white text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider mb-1">Indisponível</span>;
            desktopBadge = <span className="bg-red-600 text-white text-[9px] font-bold px-3 py-1.5 rounded-full uppercase tracking-widest absolute top-4 left-4 z-20 shadow-sm">Indisponível</span>;
          } else if (item.badge) {
            mobileBadge = <span className="inline-block bg-emerald-600 text-white text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider mb-1">{item.badge}</span>;
            desktopBadge = <span className="bg-emerald-600 text-white text-[9px] font-bold px-3 py-1.5 rounded-full uppercase tracking-widest absolute top-4 left-4 z-20 shadow-sm animate-pulse">{item.badge}</span>;
          } else if (index === 0) {
            mobileBadge = <span className="inline-block bg-[#4E2A84] text-white text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider mb-1">Mais Pedido</span>;
            desktopBadge = <span className="bg-[#4E2A84] text-white text-[9px] font-bold px-3 py-1.5 rounded-full uppercase tracking-widest absolute top-4 left-4 z-20 shadow-sm">Bestseller</span>;
          } else if (index === 1) {
            mobileBadge = <span className="inline-block bg-[#F28B20] text-white text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider mb-1">Popular</span>;
            desktopBadge = <span className="bg-[#F28B20] text-white text-[9px] font-bold px-3 py-1.5 rounded-full uppercase tracking-widest absolute top-4 left-4 z-20 shadow-sm">Popular</span>;
          } else if (index === 2) {
            mobileBadge = <span className="inline-block bg-[#4E2A84] text-white text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider mb-1">Destaque</span>;
            desktopBadge = <span className="bg-[#4E2A84] text-white text-[9px] font-bold px-3 py-1.5 rounded-full uppercase tracking-widest absolute top-4 left-4 z-20 shadow-sm">Save 15%</span>;
          }

          return (
            <motion.div
              key={item.id}
              whileHover={isPaused ? undefined : { y: -4 }}
              className={`bg-white rounded-2xl md:rounded-3xl p-3.5 md:p-5 flex flex-row md:flex-col items-stretch justify-between gap-3 md:gap-0 shadow-xs md:shadow-[0_6px_24px_rgb(0,0,0,0.06)] relative border md:border-2 ${
                isPaused ? 'opacity-70 grayscale-[45%] cursor-not-allowed border-stone-200' : 'cursor-pointer border-stone-200 hover:border-stone-300 active:bg-stone-50 md:active:bg-white'
              }`}
              onClick={() => handleProductClick(item)}
            >
              {/* Desktop badge & favorite */}
              <div className="hidden md:block">
                {desktopBadge}
              </div>
              <div className="hidden md:block absolute top-4 right-4 z-20">
                <button 
                  onClick={(e) => toggleFavorite(item.id, e)} 
                  className="w-8 h-8 rounded-full flex items-center justify-center text-stone-400 hover:text-red-500 transition-colors bg-white/70 backdrop-blur-sm"
                >
                  <Heart size={22} className={favorites.includes(item.id) ? 'fill-red-500 text-red-500' : ''} strokeWidth={2} />
                </button>
              </div>
              
              {/* Imagem: direita no mobile (estilo iFood), topo no desktop */}
              <div className="order-2 md:order-1 w-28 h-28 sm:w-32 sm:h-32 md:w-full md:h-44 shrink-0 bg-[#FCF9F5] rounded-xl md:rounded-[24px] md:mb-4 flex items-center justify-center relative overflow-hidden group border border-stone-200/70 md:border-0 self-center md:self-auto">
                 {item.image ? (
                   <img loading="lazy" decoding="async" src={item.image} alt={item.name} className={`w-full h-full object-cover transition-transform duration-300 ${isPaused ? '' : 'group-hover:scale-105'}`} />
                 ) : (
                   <span className={`text-5xl md:text-8xl transition-transform duration-300 drop-shadow-xl md:translate-y-2 ${isPaused ? '' : 'group-hover:scale-110'}`}>
                      {item.emoji}
                   </span>
                 )}
                 <button
                   onClick={(e) => toggleFavorite(item.id, e)}
                   className="md:hidden absolute top-1.5 right-1.5 z-20 w-7 h-7 rounded-full flex items-center justify-center text-stone-500 bg-white/85 backdrop-blur-xs shadow-xs"
                   aria-label="Favoritar"
                 >
                   <Heart size={15} className={favorites.includes(item.id) ? 'fill-red-500 text-red-500' : ''} strokeWidth={2.2} />
                 </button>
                 {isPaused && (
                   <div className="absolute inset-0 bg-black/45 flex items-center justify-center p-1">
                     <span className="bg-black/85 text-white text-[9px] md:text-[10px] font-black uppercase tracking-wider px-2 py-1 rounded-md border border-white/20 text-center">
                       Pausado
                     </span>
                   </div>
                 )}
              </div>
              
              {/* Infos: esquerda no mobile (estilo iFood), embaixo no desktop */}
              <div className="order-1 md:order-2 flex-1 min-w-0 flex flex-col justify-between gap-1 z-10 relative md:px-1">
                <div>
                  <div className="md:hidden">{mobileBadge}</div>
                  <h4 className="font-extrabold md:font-bold text-stone-900 leading-snug line-clamp-2 md:line-clamp-1 text-[15px] md:text-lg tracking-tight">
                    <RenderWithNickel text={item.name} />
                  </h4>
                  <p className="text-xs text-stone-600 md:text-stone-500 line-clamp-2 leading-relaxed font-medium mt-1 md:min-h-[2rem] mb-1.5">
                    {item.description}
                  </p>
                </div>
                
                <div className="flex items-center justify-between mt-1 md:mt-3 pt-1 md:pt-0">
                  <span className="text-base md:text-2xl font-black text-stone-900 tracking-tight">
                    R$ {item.price.toFixed(2).replace('.', ',')}
                  </span>
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleProductClick(item); }}
                    disabled={isPaused}
                    className={`h-8 px-3 md:px-0 md:w-10 md:h-10 rounded-full flex items-center justify-center gap-1 transition-transform text-xs font-black uppercase ${
                      isPaused
                        ? 'bg-stone-200 text-stone-400 cursor-not-allowed'
                        : 'bg-[#F28B20] text-white hover:bg-orange-500 hover:scale-105 shadow-xs md:shadow-[0_4px_15px_rgba(242,139,32,0.4)]'
                    }`}
                  >
                    <Plus size={15} strokeWidth={3} className="md:w-5 md:h-5" />
                    <span className="md:hidden">Pedir</span>
                  </button>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    );
  };

  
  const renderStore = () => {
    // Collect unique products from order history if needed
    const lastOrderedProducts = [];
    if (showLastOrdersState && orderHistory.length > 0) {
      const seenIds = new Set();
      orderHistory.forEach(order => {
        order.items.forEach(item => {
          if (!seenIds.has(item.id)) {
            seenIds.add(item.id);
            lastOrderedProducts.push(item);
          }
        });
      });
    }

    const categoryItems =
      selectedCategory === 'Todos'
        ? sortMenuItemsForTodos(menuItems)
        : selectedCategory === 'Xis'
          ? xisItems
        : selectedCategory === 'Cachorro Quente'
          ? hotDogItems
        : selectedCategory === 'Combos'
          ? menuItems.filter(item => item.category === 'combos')
        : selectedCategory === 'Porções'
          ? menuItems.filter(item => item.category === 'porcoes' || item.category === 'porções')
        : menuItems.filter(item => item.category === selectedCategory.toLowerCase());

    const normalizedSearch = menuSearchQuery
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const displayedItems = normalizedSearch
      ? categoryItems.filter(item => {
          const itemName = (item.name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          const itemDesc = (item.description || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          return itemName.includes(normalizedSearch) || itemDesc.includes(normalizedSearch);
        })
      : categoryItems;

    return (
      <div className="w-full pb-0 bg-white min-h-screen">
        {/* Aviso de Loja Fechada no Cardápio */}
        {!getStoreStatus().isOpen && (
          <div className="bg-red-600 text-white py-2 px-4 text-center text-xs sm:text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm">
            <span className="text-amber-300">⏰</span>
            <span>{getStoreStatus().bannerText}</span>
          </div>
        )}

        {/* Header Store */}
        <header className="sticky top-0 z-50 bg-white border-b border-stone-200 shadow-sm">
          <div className="max-w-7xl mx-auto px-3.5 md:px-8 xl:px-0 py-2.5 md:py-4 flex justify-between items-center">
            <div className="flex items-center gap-3 md:gap-4">
              <button onClick={() => { navigateToView('menu'); window.scrollTo(0,0); }} className="w-9 h-9 md:w-10 md:h-10 bg-stone-100 rounded-full flex items-center justify-center text-stone-900 hover:bg-stone-200 transition-colors border border-stone-200">
                <ArrowRight size={18} className="rotate-180 md:w-5 md:h-5" />
              </button>
              <h1 className="text-base sm:text-xl md:text-2xl font-black text-[#4E2A84] font-display uppercase tracking-wider md:tracking-widest leading-none mt-0.5">VOLTAR AO INÍCIO</h1>
            </div>
            
            <div className="flex items-center gap-2 md:gap-3">
              <button onClick={() => openCart()} className="w-9 h-9 md:w-12 md:h-12 bg-[#F28B20] rounded-full flex items-center justify-center text-white relative shadow-md hover:bg-orange-500 transition-colors">
                <ShoppingBag size={18} className="md:w-5 md:h-5" />
                {cart.reduce((sum, item) => sum + item.quantity, 0) > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#4E2A84] rounded-full flex items-center justify-center text-[10px] text-white font-bold border-2 border-white">
                    {cart.reduce((sum, item) => sum + item.quantity, 0)}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        {showLastOrdersState && lastOrderedProducts.length > 0 && (
          <AutoMarquee items={lastOrderedProducts} onItemClick={openProduct} />
        )}

        <div id="cardapio" className="max-w-7xl mx-auto px-3.5 md:px-8 xl:px-0 pt-4 pb-24 md:py-10">
          {/* Aba de Cashback Nickel */}
          <div className={`mb-4 md:mb-6 rounded-2xl md:rounded-3xl p-3.5 sm:p-5 border-2 shadow-xs transition-all ${
            cartHasCombo
              ? 'bg-amber-50 text-amber-950 border-amber-300'
              : user && userProfile?.cashbackAvailable
                ? 'bg-gradient-to-r from-[#4E2A84] via-purple-800 to-[#F28B20] text-white border-[#F28B20]'
                : 'bg-gradient-to-r from-purple-50 via-white to-orange-50 text-stone-900 border-purple-200'
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3">
                <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0 font-black text-lg ${
                  cartHasCombo
                    ? 'bg-amber-400 text-black'
                    : user && userProfile?.cashbackAvailable
                      ? 'bg-yellow-400 text-black'
                      : 'bg-[#4E2A84] text-yellow-300'
                }`}>
                  {user && userProfile?.cashbackAvailable && !cartHasCombo ? <Sparkles size={22} /> : <Percent size={22} />}
                </div>
                <div>
                  {cartHasCombo ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-400 text-black">
                          Aviso de Cashback
                        </span>
                        <span className="text-[11px] font-bold text-amber-800">
                          Combo detectado na sacola
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-black uppercase tracking-tight text-amber-950 mt-0.5">
                        Pedidos com Combo não contabilizam Cashback
                      </h3>
                      <p className="text-[11px] sm:text-xs font-semibold text-amber-900/90 mt-0.5">
                        O Cashback de 10% se aplica <strong>apenas a lanches soltos</strong> (sem combos no pedido).
                        {user && userProfile?.cashbackAvailable ? ' Seu cashback disponível continua salvo para a próxima compra sem combos!' : ''}
                      </p>
                    </>
                  ) : user && userProfile?.cashbackAvailable ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-yellow-400 text-black">
                          Cashback Desbloqueado
                        </span>
                        <span className="text-[11px] font-bold text-orange-100">
                          Apenas lanches soltos (sem combos)
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-lg font-black uppercase tracking-tight mt-0.5">
                        Você tem 10% de Cashback disponível neste pedido!
                      </h3>
                      <p className="text-[11px] sm:text-xs font-medium text-purple-100 mt-0.5">
                        Escolha entre <strong>10% OFF no pedido + frete</strong> OU <strong>Frete Grátis Cashback</strong> (não cobrado de você).
                      </p>
                    </>
                  ) : user ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#4E2A84] text-white">
                          Cashback Nickel 10%
                        </span>
                        <span className="text-[11px] font-bold text-emerald-700">
                          Google conectado ({user.displayName?.split(' ')[0] || 'Cliente'})
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-black uppercase tracking-tight text-stone-900 mt-0.5">
                        {totalCartBase >= 100
                          ? '✅ Este pedido de lanches soltos já garante 10% de Cashback na próxima compra!'
                          : `Pedidos de R$ 100+ em lanches soltos liberam 10% de Cashback!`}
                      </h3>
                      <p className="text-[11px] sm:text-xs font-semibold text-stone-600 mt-0.5">
                        {totalCartBase >= 100
                          ? 'Ao finalizar seu pedido sem combos de R$ 100+, seu próximo pedido terá 10% OFF geral ou Frete Grátis.'
                          : `Faltam R$ ${(100 - totalCartBase).toFixed(2).replace('.', ',')} na sacola (válido apenas para lanches soltos — não se aplica a combos).`}
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#4E2A84] text-white">
                          Cashback 10% + 1ª Compra
                        </span>
                        <span className="text-[11px] font-bold text-[#F28B20]">
                          Login Google • Apenas lanches soltos
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-black uppercase tracking-tight text-stone-900 mt-0.5">
                        Temos Cashback na Nickel Lanches!
                      </h3>
                      <p className="text-[11px] sm:text-xs font-semibold text-stone-600 mt-0.5">
                        Entre com o Google: pedidos de <strong>R$ 100+ em lanches soltos (sem combos)</strong> liberam <strong>10% de Cashback</strong> na próxima compra (10% OFF geral ou Frete Grátis), e a <strong>1ª compra (PRIMEIRA10)</strong> também exige Google!
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {user && userProfile?.cashbackAvailable && !cartHasCombo ? (
                  <button
                    type="button"
                    onClick={() => openCart()}
                    className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-black font-black text-xs uppercase tracking-wider shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Escolher Benefício
                  </button>
                ) : !user ? (
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    className="px-3.5 py-2 rounded-xl bg-[#4E2A84] hover:bg-[#3d2069] text-white font-black text-xs uppercase tracking-wider shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <LogIn size={14} /> Entrar c/ Google
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setActiveModal('cashback')}
                  className={`px-3 py-2 rounded-xl font-black text-xs uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                    user && userProfile?.cashbackAvailable && !cartHasCombo
                      ? 'bg-white/15 hover:bg-white/25 text-white border border-white/30'
                      : 'bg-white hover:bg-stone-100 text-stone-800 border border-stone-300'
                  }`}
                >
                  Como Funciona
                </button>
              </div>
            </div>
          </div>

          <div className="bg-stone-50 border-2 border-stone-200 rounded-2xl md:rounded-3xl p-3.5 sm:p-6 mb-5 md:mb-8 shadow-xs md:shadow-sm">
            <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center mb-3.5 md:mb-6 gap-3 md:gap-4">
              <div className="flex items-center gap-2.5 md:gap-3">
                <span className="w-2 h-7 sm:h-11 rounded-full bg-gradient-to-b from-[#4E2A84] to-[#F28B20] shrink-0" />
                <div>
                  <h2 className="text-xl sm:text-4xl font-black uppercase tracking-tight text-stone-900 leading-none">Nosso Cardápio</h2>
                  <p className="text-[11px] sm:text-sm font-bold text-stone-600 mt-0.5 md:mt-1">Selecione uma categoria ou busque pelo nome</p>
                </div>
              </div>
              <div className="bg-white rounded-xl md:rounded-2xl px-3.5 md:px-4 py-2 md:py-2.5 shadow-2xs md:shadow-sm border-2 border-stone-300 focus-within:border-[#F28B20] focus-within:ring-4 focus-within:ring-[#F28B20]/15 flex items-center w-full md:w-80 transition-all">
                <Search size={18} className="text-stone-700 mr-2 shrink-0" strokeWidth={2.5} />
                <input
                  type="text"
                  value={menuSearchQuery}
                  onChange={(e) => setMenuSearchQuery(e.target.value)}
                  placeholder="Buscar no cardápio..."
                  className="bg-transparent border-none outline-none text-stone-900 w-full font-bold placeholder:text-stone-500 text-sm"
                />
                {menuSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setMenuSearchQuery('')}
                    className="ml-2 text-xs font-black text-stone-600 hover:text-stone-900 px-1.5 py-0.5 rounded-md bg-stone-100 cursor-pointer"
                    aria-label="Limpar busca"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            <div className="flex md:grid md:grid-cols-6 overflow-x-auto gap-2 md:gap-3 pb-1 md:pb-0 hide-scrollbar">
              {[
                { id: 'Todos', emoji: '🍔', label: 'Todos' },
                { id: 'Xis', emoji: '🍔', label: 'Xis' },
                { id: 'Cachorro Quente', emoji: '🌭', label: 'Cachorros' },
                { id: 'Combos', emoji: '🥤', label: 'Combos' },
                { id: 'Porções', emoji: '🍟', label: 'Porções' },
                { id: 'Bebidas', emoji: '🥤', label: 'Bebidas' }
              ].map(cat => {
                const isActive = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id as any)}
                    className={`shrink-0 flex flex-row md:flex-col items-center justify-center gap-2 px-3 py-2 md:py-3 md:px-2 rounded-xl md:rounded-2xl border-2 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#FFF5E6] border-[#F28B20] shadow-[0_3px_0_#F28B20] md:shadow-[0_4px_0_#F28B20] md:-translate-y-0.5'
                        : 'bg-white hover:bg-stone-100/70 border-stone-300 hover:border-stone-500 shadow-[0_2px_0_#d6d3d1] md:shadow-[0_3px_0_#d6d3d1] active:translate-y-0.5'
                    }`}
                  >
                    <div className={`w-7 h-7 md:w-12 md:h-12 rounded-lg md:rounded-xl flex items-center justify-center text-lg md:text-3xl border ${
                      isActive ? 'bg-white border-[#F28B20]/40' : 'bg-stone-50 border-stone-200'
                    }`}>
                      {cat.emoji}
                    </div>
                    <span className={`text-xs md:text-sm font-black uppercase tracking-wide leading-tight whitespace-nowrap ${
                      isActive ? 'text-[#4E2A84]' : 'text-stone-900'
                    }`}>
                      {cat.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between mb-3 md:mb-5 px-0.5">
            <h3 className="text-sm md:text-lg font-black uppercase tracking-wide text-stone-900">
              {selectedCategory === 'Todos' ? 'Todos os Lanches' : selectedCategory}
            </h3>
            <span className="text-xs font-bold text-stone-600 bg-stone-100 border border-stone-200 px-2.5 py-1 rounded-full">
              {displayedItems.length} {displayedItems.length === 1 ? 'item' : 'itens'}
            </span>
          </div>

          {displayedItems.length > 0 ? (
            renderProductGrid(
              displayedItems,
              selectedCategory === 'Todos' ? 'Todos os Lanches' : selectedCategory
            )
          ) : (
            <div className="bg-stone-50 border-2 border-stone-200 rounded-3xl p-10 text-center">
              <p className="text-lg font-black text-stone-800 uppercase">Nenhum item encontrado</p>
              <p className="text-sm font-medium text-stone-600 mt-1">Tente buscar outro nome ou limpar o filtro.</p>
              {menuSearchQuery && (
                <button
                  type="button"
                  onClick={() => setMenuSearchQuery('')}
                  className="mt-4 px-5 py-2.5 bg-[#4E2A84] text-white text-xs font-black uppercase tracking-wider rounded-xl hover:bg-[#3d2069] transition-colors cursor-pointer"
                >
                  Limpar Busca
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };


  const renderMenu = () => (
    <div className="w-full pb-0 bg-transparent">
      {/* Top Banner com Slogan Oficial ou Aviso de Loja Fechada */}
      {!getStoreStatus().isOpen ? (
        <div className="bg-red-600 text-white py-2 px-4 text-center text-xs sm:text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm animate-in fade-in">
          <span className="text-amber-300">⏰</span>
          <span>{getStoreStatus().bannerText}</span>
        </div>
      ) : (
        <div className="bg-gradient-to-r from-[#4E2A84] via-[#F28B20] to-[#4E2A84] text-white py-1.5 px-4 text-center text-[10px] sm:text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-xs">
          <span className="text-orange-300">❤️</span>
          <span>MUITO AMOR ENVOLVIDO, E O PRAZER DE COMER BEM É GARANTIDO PRA VOCÊ!</span>
          <span className="text-orange-300">✨</span>
        </div>
      )}

      {/* Header com Navegação */}
      <header className="sticky top-0 z-50 bg-white border-b border-stone-100 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 md:px-8 xl:px-0 py-2.5 sm:py-3.5 flex justify-between items-center gap-2 xl:gap-4">
          <div className="flex items-center gap-2 lg:gap-3 cursor-pointer group flex-shrink-0" onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})}>
            <img loading="eager" fetchPriority="high" src="/logo.png" alt="Nickel Lanches" className="h-11 sm:h-14 lg:h-16 w-auto object-contain drop-shadow-md group-hover:scale-105 transition-transform" />
            <div className="hidden sm:flex flex-col justify-center -ml-1">
              <h1 className="text-lg sm:text-2xl lg:text-3xl tracking-tighter leading-none"><NickelText /></h1>
              <h2 className="text-xs sm:text-sm lg:text-base tracking-tighter leading-none -mt-0.5" style={{ fontFamily: '"Russo One", sans-serif', fontStyle: 'italic', color: '#FFFFFF', WebkitTextStroke: '1px black', textShadow: '1px 1px 0px #000' }}>LANCHES</h2>
            </div>
          </div>
          
          <nav className="hidden lg:flex items-center gap-2 xl:gap-4 flex-shrink-0">
            <button onClick={() => { navigateToView('store'); setShowLastOrdersState(false); window.scrollTo(0,0); }} className="text-xs xl:text-sm font-bold uppercase tracking-wider text-stone-700 hover:text-[#F28B20] transition-colors whitespace-nowrap px-2 py-1.5 rounded-lg hover:bg-stone-50">Cardápio</button>
            {!!activeOrder && (
              <button onClick={() => navigateToView('game')} className="text-xs xl:text-sm font-bold uppercase tracking-wider text-[#F28B20] hover:text-orange-600 transition-colors flex items-center gap-1.5 relative bg-orange-50 px-2.5 py-1.5 rounded-full border border-orange-200 whitespace-nowrap">
                <Clock size={15} />
                <span>Acompanhar Pedido</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              </button>
            )}
            <button onClick={() => { document.getElementById('quem-somos')?.scrollIntoView({ behavior: 'smooth' }); }} className="text-xs xl:text-sm font-bold uppercase tracking-wider text-stone-700 hover:text-[#F28B20] transition-colors whitespace-nowrap px-2 py-1.5 rounded-lg hover:bg-stone-50">Quem Somos</button>
            <button
              onClick={() => setActiveModal('cashback')}
              className={`text-xs xl:text-sm font-black uppercase tracking-wider transition-colors flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 rounded-full border cursor-pointer ${
                user && userProfile?.cashbackAvailable
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                  : 'bg-purple-50 text-[#4E2A84] border-purple-200 hover:bg-purple-100'
              }`}
            >
              <Percent size={14} />
              <span>{user && userProfile?.cashbackAvailable ? 'Cashback 10% Ativo' : 'Cashback 10%'}</span>
            </button>
            <button onClick={() => navigateToView('game')} className="text-xs xl:text-sm font-black uppercase tracking-wider text-[#4E2A84] hover:text-[#F28B20] transition-all flex items-center gap-1.5 group whitespace-nowrap px-2.5 py-1.5 rounded-lg hover:bg-purple-50">
              <img src="/game-icon.svg" alt="Game" className="w-6 h-6 object-contain drop-shadow-sm group-hover:scale-125 group-hover:rotate-12 transition-transform duration-200" />
              <span className="bg-gradient-to-r from-[#4E2A84] to-[#F28B20] bg-clip-text text-transparent group-hover:text-[#F28B20]">Minigame</span>
            </button>
            <button onClick={() => { navigateToView('store'); setShowLastOrdersState(true); window.scrollTo(0,0); }} className="bg-[#F28B20] text-white px-4 xl:px-5 py-2 rounded-full text-xs xl:text-sm font-bold uppercase tracking-wider hover:bg-orange-500 transition-colors shadow-sm whitespace-nowrap">Faça seu Pedido</button>
          </nav>

          <div className="flex items-center gap-2 md:gap-3 lg:hidden relative flex-shrink-0">
            <a 
              href="https://wa.me/5554999598389?text=Ol%C3%A1!%20Preciso%20de%20suporte%20com%20meu%20pedido%20na%20Nickel%20Lanches" 
              target="_blank" 
              rel="noopener noreferrer"
              className="w-10 h-10 bg-[#25D366]/10 text-[#25D366] rounded-full flex items-center justify-center border border-[#25D366]/30 active:scale-95 transition-transform" 
              title="WhatsApp - Apenas para Suporte: (54) 99959-8389"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/>
              </svg>
            </a>
            <button onClick={() => navigateToView('game')} className="w-10 h-10 bg-gradient-to-tr from-amber-100 via-purple-100 to-pink-100 rounded-full flex items-center justify-center hover:scale-105 transition-all shadow-xs border border-purple-200/80 active:scale-95" title="Jogue nosso jogo">
              <img src="/game-icon.svg" alt="Game" className="w-7 h-7 object-contain drop-shadow-sm" />
            </button>
            <button onClick={() => openCart()} className="w-10 h-10 bg-stone-100 rounded-full flex items-center justify-center text-stone-900 relative">
              <ShoppingBag size={20} />
              {cart.reduce((sum, item) => sum + item.quantity, 0) > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#4E2A84] rounded-full flex items-center justify-center text-[10px] text-white font-bold border-2 border-white">
                  {cart.reduce((sum, item) => sum + item.quantity, 0)}
                </span>
              )}
            </button>
            <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="w-10 h-10 bg-stone-100 rounded-full flex items-center justify-center text-stone-600 ml-1">
              <MoreVertical size={20} />
            </button>

            <AnimatePresence>
              {isMobileMenuOpen && (
                <motion.div 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="absolute top-12 right-0 w-60 bg-white border border-stone-200 rounded-2xl shadow-xl flex flex-col py-2 z-50 overflow-hidden"
                >
                  {!!activeOrder && (
                    <button onClick={() => { setIsMobileMenuOpen(false); navigateToView('game'); }} className="text-left px-4 py-3 font-bold text-sm text-[#F28B20] uppercase tracking-wide hover:bg-stone-50 transition-colors flex items-center gap-2">
                      <Clock size={16} /> Acompanhar Pedido
                    </button>
                  )}
                  <button onClick={() => { setIsMobileMenuOpen(false); navigateToView('profile'); }} className="text-left px-4 py-3 font-bold text-sm text-stone-700 uppercase tracking-wide hover:bg-stone-50 transition-colors flex items-center gap-2 border-t border-stone-100">
                    <User size={16} /> Minha Conta & Histórico
                  </button>
                  <button onClick={() => { setIsMobileMenuOpen(false); document.getElementById('quem-somos')?.scrollIntoView({ behavior: 'smooth' }); }} className="text-left px-4 py-3 font-bold text-sm text-stone-700 uppercase tracking-wide hover:bg-stone-50 transition-colors border-t border-stone-100">
                    Quem Somos
                  </button>
                  <button onClick={() => { setIsMobileMenuOpen(false); setActiveModal('cashback'); }} className="text-left px-4 py-3 font-black text-sm text-[#4E2A84] uppercase tracking-wide hover:bg-purple-50 transition-colors flex items-center gap-2 border-t border-stone-100">
                    <Percent size={16} className="text-[#F28B20]" /> {user && userProfile?.cashbackAvailable ? 'Cashback 10% (Ativo!)' : 'Cashback 10% Nickel'}
                  </button>
                  <button onClick={() => { setIsMobileMenuOpen(false); setActiveModal('payments'); }} className="text-left px-4 py-3 font-bold text-sm text-stone-700 uppercase tracking-wide hover:bg-stone-50 transition-colors flex items-center gap-2 border-t border-stone-100">
                    <CreditCard size={16} className="text-[#F28B20]" /> Formas de Pagamento
                  </button>
                  <button onClick={() => { setIsMobileMenuOpen(false); navigateToView('game'); }} className="text-left px-4 py-3 font-bold text-sm text-[#4E2A84] uppercase tracking-wide hover:bg-stone-50 transition-colors flex items-center gap-2.5 border-t border-stone-100">
                    <img src="/game-icon.svg" alt="Game" className="w-6 h-6 object-contain" /> Jogue nosso jogo
                  </button>
                  <a 
                    href="https://wa.me/5554999598389?text=Ol%C3%A1!%20Preciso%20de%20suporte%20com%20meu%20pedido%20na%20Nickel%20Lanches" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    onClick={() => setIsMobileMenuOpen(false)} 
                    className="text-left px-4 py-3 font-bold text-sm text-[#25D366] uppercase tracking-wide hover:bg-stone-50 transition-colors flex items-center gap-2.5 border-t border-stone-100"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/>
                    </svg>
                    <span>WhatsApp (Apenas Suporte)</span>
                  </a>
                  <button onClick={() => { setIsMobileMenuOpen(false); handleShareWhatsApp(); }} className="text-left px-4 py-3 font-bold text-sm text-[#25D366] uppercase tracking-wide hover:bg-stone-50 transition-colors flex items-center gap-2.5 border-t border-stone-100">
                    <Share2 size={16} /> Compartilhar no WhatsApp
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          
          {/* Desktop User/Cart icons */}
          <div className="hidden lg:flex items-center gap-2 xl:gap-3 flex-shrink-0">
            {/* WhatsApp Apenas para Suporte */}
            <a 
              href="https://wa.me/5554999598389?text=Ol%C3%A1!%20Preciso%20de%20suporte%20com%20meu%20pedido%20na%20Nickel%20Lanches" 
              target="_blank" 
              rel="noopener noreferrer"
              className="h-10 xl:h-11 px-3 bg-[#25D366]/10 hover:bg-[#25D366] text-[#25D366] hover:text-white rounded-full flex items-center gap-1.5 border border-[#25D366]/30 transition-all hover:scale-105 shadow-2xs cursor-pointer group"
              title="WhatsApp - Apenas para Suporte: (54) 99959-8389"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/>
              </svg>
              <span className="text-[11px] xl:text-xs font-black tracking-tight uppercase whitespace-nowrap">
                Suporte
              </span>
            </a>
            <button onClick={handleShareWhatsApp} className="w-10 h-10 xl:w-11 xl:h-11 bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366] hover:text-white rounded-full flex items-center justify-center border border-[#25D366]/30 transition-all hover:scale-105 shadow-2xs cursor-pointer" title="Compartilhar no WhatsApp">
              <Share2 size={18} />
            </button>
            <button onClick={() => navigateToView('game')} className="w-10 h-10 xl:w-11 xl:h-11 bg-gradient-to-tr from-amber-50 via-purple-50 to-pink-50 rounded-full flex items-center justify-center border border-purple-200 hover:bg-purple-100 transition-all hover:scale-105 shadow-2xs" title="Jogue nosso jogo">
              <img src="/game-icon.svg" alt="Game" className="w-6 h-6 object-contain drop-shadow-sm" />
            </button>
            <button onClick={() => navigateToView('profile')} className="w-10 h-10 xl:w-11 xl:h-11 bg-stone-50 rounded-full flex items-center justify-center text-[#F28B20] border border-stone-200 hover:bg-stone-100 transition-colors" title="Minha Conta">
              <User size={18} />
            </button>
            <button onClick={() => openCart()} className="w-10 h-10 xl:w-11 xl:h-11 bg-stone-50 rounded-full flex items-center justify-center text-stone-900 border border-stone-200 hover:bg-stone-100 transition-colors relative" title="Minha Sacola">
              <ShoppingBag size={18} />
              {cart.reduce((sum, item) => sum + item.quantity, 0) > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#4E2A84] rounded-full border-2 border-white flex items-center justify-center text-[10px] text-white font-bold">
                  {cart.reduce((sum, item) => sum + item.quantity, 0)}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 md:px-8 xl:px-0 mt-6 mb-8">
        <HeroVideo 
          onGoToStore={(showLastOrders) => { navigateToView('store'); setShowLastOrdersState(showLastOrders); window.scrollTo(0, 0); }} 
          onOpenProduct={(id) => { 
            const p = menuItems.find(item => item.id === id); 
            if (p) openProduct(p); 
          }}
        />
      </div>

      {/* Quem Somos Section */}
      <div id="quem-somos" className="bg-white scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 md:px-8 xl:px-0 py-8 md:py-16">
          <AppetiteVideo onGoToStore={(showLastOrders) => { navigateToView('store'); setShowLastOrdersState(showLastOrders); window.scrollTo(0, 0); }} />
        </div>
        <StorySection />
        
        <div className="max-w-7xl mx-auto px-4 md:px-8 xl:px-0 mt-16 pb-16">
          <FeedbacksSection user={user} orderHistory={orderHistory} />
        </div>
      </div>

      {/* Instagram Feed */}
      <InstagramFeed />

      {/* SEO Local Passo Fundo + Bairros Atendidos + FAQ */}
      <PassoFundoSeoSection
        onGoToStore={(category) => {
          if (category) setSelectedCategory(category);
          navigateToView('store');
          window.scrollTo(0, 0);
        }}
      />

      {/* Footer / Contato */}
      <div id="contato">
        <Footer
          onOpenModal={setActiveModal}
          onOpenAdmin={() => navigateToView('admin')}
          onNavigateCategory={(category) => {
            setSelectedCategory(category);
            navigateToView('store');
            window.scrollTo(0, 0);
          }}
        />
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen relative overflow-hidden text-stone-900 ${view === 'store' ? 'bg-white' : 'bg-[#FCF9F5]'}`}>
      <div style={{ display: view === 'about' || view === 'profile' || view === 'store' ? 'none' : 'block' }} className="fixed inset-0 pointer-events-none z-0">
        {/* Parallax Background */}
        <div className="absolute inset-0 game-bg opacity-20" style={{ backgroundAttachment: 'fixed', backgroundPosition: 'center' }}></div>
        <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(255, 255, 0, 0.1) 0%, transparent 70%)', backgroundAttachment: 'fixed' }}></div>
        <FloatingBackground />
      </div>
      
      <div className="relative z-10 w-full h-full">
            {view === 'store' && renderStore()}
      {view === 'profile' && (
        <ProfileView onClose={() => navigateToView('menu')} orderHistory={orderHistory} onPlayGame={() => navigateToView('game')}
          user={user} 
          userProfile={userProfile} 
          onLogin={handleGoogleLogin} 
          onLogout={signOut} 
        />
      )}


      {/* Cookie Banner + Pop-up Inicial de Cashback & 1ª Compra */}
      {(showCookies || (showCashbackPopup && view === 'menu')) && (
        <div className="fixed bottom-4 left-4 right-4 flex flex-col-reverse md:flex-row md:items-end md:justify-between gap-3 pointer-events-none z-[120]">
          <AnimatePresence>
            {showCookies && (
              <motion.div
                initial={{ opacity: 0, y: 100 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 100 }}
                className="pointer-events-auto w-full md:w-96 bg-white border-4 border-black rounded-2xl p-5 sm:p-6 shadow-[8px_8px_0px_#000]"
              >
                <h3 className="text-lg sm:text-xl font-display uppercase text-black comic-text-bold tracking-wide mb-2">🍪 Biscoitos? Digo, Cookies!</h3>
                <p className="text-xs sm:text-sm font-bold text-zinc-600 mb-4">Usamos cookies para melhorar sua experiência intergaláctica e salvar seus XP.</p>
                <button
                  onClick={handleAcceptCookies}
                  className="w-full py-2 bg-zinc-900 text-yellow-400 border-2 border-black font-display tracking-widest uppercase rounded-xl hover:bg-zinc-800 shadow-[2px_2px_0px_#000] hover:shadow-[4px_4px_0px_#000] transition-all hover:-translate-y-1 cursor-pointer"
                >
                  Aceitar Tudo
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {showCashbackPopup && view === 'menu' && (
              <motion.div
                initial={{ opacity: 0, y: 60, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 60, scale: 0.96 }}
                className="pointer-events-auto w-full md:w-80 md:ml-auto bg-gradient-to-br from-[#4E2A84] via-purple-900 to-stone-900 text-white border-2 border-[#F28B20] rounded-2xl p-3.5 shadow-[0_12px_30px_rgba(0,0,0,0.4)] relative"
              >
                <button
                  type="button"
                  onClick={handleDismissCashbackPopup}
                  aria-label="Fechar aviso de cashback"
                  className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X size={13} />
                </button>

                <div className="flex items-center gap-1.5 mb-1 pr-7">
                  <h3 className="text-sm font-black uppercase tracking-tight leading-tight text-white">
                    💰 Temos Cashback na Nickel!
                  </h3>
                  {user && userProfile?.cashbackAvailable && (
                    <span className="px-1.5 py-0.5 rounded-full bg-emerald-400 text-stone-950 text-[9px] font-black uppercase shrink-0">
                      10% Ativo
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-purple-100 font-medium leading-snug mb-2.5">
                  Entre com o <strong className="text-yellow-300">Google</strong>: pedidos de <strong className="text-white">R$ 100+</strong> (apenas lanches soltos, <strong className="text-amber-300">sem combos</strong>) liberam <strong className="text-yellow-300">10% de Cashback</strong> na próxima compra. <strong className="text-orange-200">1ª Compra (PRIMEIRA10)</strong> também exige Google.
                </p>

                <div className="flex items-center gap-1.5">
                  {!user ? (
                    <button
                      type="button"
                      onClick={() => { handleDismissCashbackPopup(); handleGoogleLogin(); }}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-black font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1 shadow-sm transition-colors cursor-pointer"
                    >
                      <LogIn size={13} /> Entrar Google
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { handleDismissCashbackPopup(); navigateToView('store'); }}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#F28B20] hover:bg-orange-500 text-white font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1 shadow-sm transition-colors cursor-pointer"
                    >
                      <ShoppingBag size={13} /> Pedir Agora
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => { handleDismissCashbackPopup(); setActiveModal('cashback'); }}
                    className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-[11px] uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    Regras
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Back Button (Floating) */}
      {(view !== 'menu' || isCartOpen || isCheckoutOpen || selectedProduct) && (
        <button 
          onClick={goBack}
          className="fixed bottom-4 right-4 md:bottom-8 md:right-8 bg-white text-stone-900 p-4 rounded-full shadow-xl border-2 border-stone-200 hover:bg-stone-100 hover:-translate-y-2 transition-all z-[90] flex items-center justify-center group"
          title="Voltar"
        >
          <ArrowLeft size={28} />
          <span className="absolute right-full mr-4 bg-stone-900 text-white font-bold px-3 py-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-lg pointer-events-none">
            Voltar
          </span>
        </button>
      )}

      {/* Cart Button (Floating) - Oculto no Painel ADM */}
      {view !== 'admin' && (
        <button 
          onClick={toggleCart}
          className="fixed bottom-4 left-4 md:bottom-8 md:left-8 bg-yellow-400 text-black p-4 rounded-full border-2 border-black shadow-[4px_4px_0px_#000] hover:shadow-[6px_6px_0px_#000] hover:-translate-y-2 transition-all z-[90] flex items-center justify-center group"
          title={isCartOpen ? "Fechar Sacola" : "Sua Sacola"}
        >
          <ShoppingCart size={32} />
          {cart.length > 0 && (
            <span className="absolute -top-2 -right-2 bg-red-500 border-2 border-black text-white text-xs font-bold w-6 h-6 flex items-center justify-center rounded-full shadow-[2px_2px_0px_#000]">
              {cart.reduce((acc, item) => acc + item.quantity, 0)}
            </span>
          )}
          <span className="absolute left-full ml-4 bg-white text-black font-bold font-display px-3 py-1 rounded-lg border-2 border-black opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shadow-[2px_2px_0px_#000] pointer-events-none">
            {isCartOpen ? "Fechar Sacola" : "Sua Sacola"}
          </span>
        </button>
      )}

      <div className="relative z-10">
        {view === 'menu' && renderMenu()}
        {view === 'game' && <DogGame order={activeOrder} onFinishOrder={handleFinishOrder} onClose={() => { navigateToView('menu'); window.scrollTo(0,0); }} onViewAbout={() => { navigateToView('about'); window.scrollTo(0,0); }} />}
        {view === 'about' && (
          <div className="min-h-screen bg-[#FCF9F5] pt-6 pb-12 px-4 md:px-8">
            <div className="max-w-7xl mx-auto flex items-center justify-between mb-6">
              <button 
                onClick={() => {
                  if (activeOrder) {
                    navigateToView('game');
                  } else {
                    navigateToView('menu');
                  }
                  window.scrollTo(0,0);
                }} 
                className="bg-stone-900 text-white px-5 py-2.5 rounded-full font-bold text-xs uppercase tracking-wider flex items-center gap-2 hover:bg-stone-800 transition-colors shadow-md cursor-pointer"
              >
                <ArrowLeft size={16} />
                <span>{activeOrder ? 'Voltar ao Acompanhamento / Jogo' : 'Voltar ao Cardápio'}</span>
              </button>
            </div>
            <StorySection />
          </div>
        )}
        {view === 'admin' && <AdminPanel onClose={() => navigateToView('menu')} />}
      </div>
      
      <AnimatePresence>
        {showFlyingDog && (
          <motion.div 
            initial={{ x: '-100vw', y: '50vh', rotate: -20 }}
            animate={{ x: '100vw', y: '20vh', rotate: 20 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 2, ease: "easeInOut" }}
            className="fixed inset-0 pointer-events-none z-[100] text-9xl drop-shadow-2xl flex items-center justify-center"
          >
            <img loading="lazy" decoding="async"  src="/cochirrinho16bit.png" alt="Cachorrinho" className="w-48 h-48 object-contain drop-shadow-2xl scale-x-[-1]" />
          </motion.div>
        )}
      </AnimatePresence>

      
      {/* Modals Popups */}
      <AnimatePresence>
        {view !== 'admin' && activeModal && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
            onClick={() => setActiveModal(null)}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
              onClick={e => e.stopPropagation()}
              className="bg-white rounded-3xl p-6 md:p-8 max-w-2xl w-full max-h-[80vh] overflow-y-auto relative text-left"
            >
              <button onClick={() => setActiveModal(null)} className="absolute top-4 right-4 w-8 h-8 bg-stone-100 rounded-full flex items-center justify-center hover:bg-stone-200">
                <Plus className="rotate-45" size={20} />
              </button>
              
              {activeModal === 'privacy' && (
                <>
                  <h2 className="text-2xl font-black uppercase text-[#4E2A84] mb-4">Política de Privacidade</h2>
                  <div className="space-y-4 text-stone-600 text-sm font-medium leading-relaxed">
                    <p>Sua privacidade é muito importante para nós. Esta política descreve como coletamos, usamos e protegemos as suas informações pessoais ao utilizar nosso aplicativo de delivery.</p>
                    <h3 className="text-lg font-bold text-stone-900 mt-6">1. Coleta de Dados</h3>
                    <p>Coletamos informações necessárias para processar seu pedido, como nome, endereço de entrega e dados de contato. Seus dados de pagamento são processados de forma segura e não armazenados em nossos servidores.</p>
                    <h3 className="text-lg font-bold text-stone-900 mt-4">2. Uso das Informações</h3>
                    <p>Utilizamos seus dados exclusivamente para garantir a entrega rápida do seu lanche, informar sobre o status do pedido e, caso você autorize, enviar promoções exclusivas da <NickelText /> Lanches.</p>
                    <p>Ao continuar usando nosso serviço, você concorda com nossa política.</p>
                  </div>
                </>
              )}

              {activeModal === 'cookies' && (
                <>
                  <h2 className="text-2xl font-black uppercase text-[#4E2A84] mb-4">Política de Cookies</h2>
                  <div className="space-y-4 text-stone-600 text-sm font-medium leading-relaxed">
                    <p>Utilizamos cookies para melhorar sua experiência em nossa plataforma, entender como você interage com nosso cardápio e oferecer recursos personalizados.</p>
                    <h3 className="text-lg font-bold text-stone-900 mt-6">1. O que são Cookies?</h3>
                    <p>Cookies são pequenos arquivos de texto salvos no seu dispositivo que ajudam o site a se lembrar de suas preferências, como os itens no seu carrinho.</p>
                    <h3 className="text-lg font-bold text-stone-900 mt-4">2. Gerenciamento</h3>
                    <p>Você pode desativar os cookies nas configurações do seu navegador, mas isso pode impedir o funcionamento correto de algumas funções, como salvar seus itens favoritos.</p>
                  </div>
                </>
              )}

              {activeModal === 'terms' && (
                <>
                  <h2 className="text-2xl font-black uppercase text-[#4E2A84] mb-4">Termos de Uso</h2>
                  <div className="space-y-4 text-stone-600 text-sm font-medium leading-relaxed">
                    <p>Estes Termos de Uso regulam a utilização do nosso serviço de delivery.</p>
                    <h3 className="text-lg font-bold text-stone-900 mt-6">1. Pedidos</h3>
                    <p>Ao realizar um pedido, você concorda com os preços e taxas de entrega informados no checkout. As imagens do cardápio são ilustrativas, mas garantimos a qualidade e o sabor.</p>
                    <h3 className="text-lg font-bold text-stone-900 mt-4">2. Cancelamentos</h3>
                    <p>Cancelamentos só podem ser realizados antes da confirmação pela cozinha. Uma vez em preparo, não poderemos estornar o valor integral.</p>
                  </div>
                </>
              )}

              {activeModal === 'payments' && (
                <>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-orange-100 text-[#F28B20] flex items-center justify-center shrink-0">
                      <CreditCard size={24} />
                    </div>
                    <div>
                      <h2 className="text-2xl font-black uppercase text-[#4E2A84] leading-tight">Formas de Pagamento</h2>
                      <p className="text-xs text-stone-500 font-bold uppercase tracking-wider">Nickel Lanches • Passo Fundo - RS</p>
                    </div>
                  </div>

                  <div className="space-y-4 text-stone-700 text-sm leading-relaxed">
                    <p className="font-medium text-stone-600">
                      Aqui na <strong>Nickel Lanches</strong> o pagamento é realizado com total comodidade e segurança <strong>exclusivamente pelo site</strong>:
                    </p>

                    {/* Pagamentos Online pelo Site */}
                    <div className="bg-orange-50/70 border border-orange-200/80 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center gap-2 text-stone-900 font-black text-xs uppercase tracking-wider">
                        <Sparkles size={14} className="text-[#F28B20]" />
                        <span>Formas de Pagamento no Site</span>
                        <span className="bg-emerald-100 text-emerald-800 text-[10px] px-2 py-0.5 rounded-full font-black uppercase">
                          100% Seguro
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                        <div className="bg-white p-3.5 rounded-xl border border-orange-100 space-y-1 shadow-2xs">
                          <span className="font-bold text-stone-900 flex items-center gap-1.5">
                            <QrCode size={15} className="text-emerald-600" /> PIX Imediato
                          </span>
                          <p className="text-stone-500 text-[11px]">
                            O site gera o QR Code e código <strong>PIX Copia e Cola</strong> com o valor exato. Cai na hora!
                          </p>
                        </div>

                        <div className="bg-white p-3.5 rounded-xl border border-orange-100 space-y-1 shadow-2xs">
                          <span className="font-bold text-stone-900 flex items-center gap-1.5">
                            <CreditCard size={15} className="text-purple-600" /> Cartão de Crédito
                          </span>
                          <p className="text-stone-500 text-[11px]">
                            Pagamento rápido e protegido pelo próprio site com confirmação instantânea.
                          </p>
                        </div>

                        <div className="bg-white p-3.5 rounded-xl border border-orange-100 space-y-1 shadow-2xs">
                          <span className="font-bold text-stone-900 flex items-center gap-1.5">
                            <CreditCard size={15} className="text-blue-600" /> Cartão de Débito
                          </span>
                          <p className="text-stone-500 text-[11px]">
                            Débito seguro online diretamente na finalização da sua compra.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-xs text-stone-500 flex items-center gap-2">
                      <ShieldCheck size={18} className="text-emerald-600 shrink-0" />
                      <span>Todos os pagamentos pelo site contam com criptografia avançada e garantia de autenticidade da Nickel Lanches.</span>
                    </div>
                  </div>

                  <div className="mt-6 flex justify-end">
                    <button
                      onClick={() => setActiveModal(null)}
                      className="px-6 py-2.5 bg-[#F28B20] text-white font-black text-xs uppercase tracking-wider rounded-xl hover:bg-orange-600 transition-colors cursor-pointer"
                    >
                      Fechar
                    </button>
                  </div>
                </>
              )}
              {activeModal === 'cashback' && (
                <>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-purple-100 text-[#4E2A84] flex items-center justify-center shrink-0">
                      <Percent size={24} />
                    </div>
                    <div>
                      <h2 className="text-2xl font-black uppercase text-[#4E2A84] leading-tight">Cashback 10% & 1ª Compra</h2>
                      <p className="text-xs text-stone-500 font-bold uppercase tracking-wider">Regras Oficiais • Nickel Lanches</p>
                    </div>
                  </div>

                  <div className="space-y-3 text-stone-700 text-sm leading-relaxed">
                    <div className={`p-4 rounded-2xl border-2 ${
                      user && userProfile?.cashbackAvailable
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                        : 'bg-purple-50 border-purple-200 text-stone-800'
                    }`}>
                      <p className="font-black uppercase text-xs tracking-wider mb-1">
                        {user
                          ? userProfile?.cashbackAvailable
                            ? '🎉 Seu Cashback de 10% está DISPONÍVEL!'
                            : `Conta conectada: ${user.displayName || user.email}`
                          : '🔐 Login com Google obrigatório'}
                      </p>
                      <p className="text-xs font-medium">
                        {user && userProfile?.cashbackAvailable
                          ? 'Você já pode selecionar na Sacola ou no Checkout se prefere 10% OFF geral (lanche + frete) ou Frete Grátis Cashback neste pedido.'
                          : user
                            ? 'Faça um pedido de R$ 100,00 ou mais logado com o Google para liberar 10% de Cashback na sua próxima compra.'
                            : 'Para acumular e usar seu Cashback de 10% ou o cupom PRIMEIRA10 (10% OFF na 1ª compra), entre com sua conta Google.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-1.5">
                        <div className="font-black text-[#4E2A84] uppercase flex items-center gap-1.5">
                          <Percent size={15} /> Opção 1: 10% OFF Geral
                        </div>
                        <p className="text-stone-600 font-medium">
                          Desconta <strong>10% do valor total</strong> — somando <strong>lanches + taxa de entrega</strong> juntos.
                        </p>
                      </div>
                      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-1.5">
                        <div className="font-black text-emerald-700 uppercase flex items-center gap-1.5">
                          <Truck size={15} /> Opção 2: Frete Grátis
                        </div>
                        <p className="text-stone-600 font-medium">
                          Zera o valor do frete na sua conta final — o frete sai apenas na comanda como <strong>FRETE GRÁTIS CASHBACK</strong>, sem custo para você.
                        </p>
                      </div>
                    </div>

                    <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 text-xs text-amber-950 space-y-1">
                      <p className="font-black text-amber-900 uppercase">⚠️ Regra Importante: Não se aplica a Combos</p>
                      <p className="font-medium">
                        O Cashback de 10% vale <strong>apenas para lanches soltos</strong>. Se houver qualquer <strong>combo</strong> no meio do pedido, o pedido <strong>não contabiliza nem aplica cashback</strong>.
                      </p>
                    </div>

                    <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 text-xs text-stone-700 space-y-1">
                      <p className="font-black text-orange-800 uppercase">🎁 Primeira Compra (Cupom PRIMEIRA10)</p>
                      <p className="font-medium">
                        Garante <strong>10% de desconto</strong> no seu 1º pedido na Nickel Lanches. Funciona exclusivamente para clientes logados com o Google que ainda não realizaram pedido anterior.
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap justify-end gap-2">
                    {!user ? (
                      <button
                        type="button"
                        onClick={() => { setActiveModal(null); handleGoogleLogin(); }}
                        className="px-5 py-2.5 bg-[#4E2A84] text-white font-black text-xs uppercase tracking-wider rounded-xl hover:bg-[#3d2069] transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <LogIn size={15} /> Entrar com Google
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { setActiveModal(null); navigateToView('store'); }}
                        className="px-5 py-2.5 bg-[#F28B20] text-white font-black text-xs uppercase tracking-wider rounded-xl hover:bg-orange-600 transition-colors cursor-pointer"
                      >
                        Ir para o Cardápio
                      </button>
                    )}
                    <button
                      onClick={() => setActiveModal(null)}
                      className="px-5 py-2.5 bg-stone-200 text-stone-800 font-black text-xs uppercase tracking-wider rounded-xl hover:bg-stone-300 transition-colors cursor-pointer"
                    >
                      Fechar
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

            
      {view !== 'admin' && (
        <>
          <CheckoutModal
            isOpen={isCheckoutOpen}
            onClose={goBack}
            cart={cart}
            total={totalCart}
            discountAmount={discountAmount}
            onConfirm={handleCheckout}
            user={user}
            userProfile={userProfile}
            onLogin={handleGoogleLogin}
            cashbackChoice={cashbackChoice}
            setCashbackChoice={handleSelectCashbackChoice}
          />

          <CartDrawer 
            isOpen={isCartOpen}
            onClose={closeCart}
            cart={cart}
            onRemoveItem={removeFromCart}
            discountCode={discountCode}
            setDiscountCode={setDiscountCode}
            onApplyDiscount={applyDiscount}
            onRemoveDiscount={removeDiscount}
            appliedDiscount={appliedDiscount}
            totalCartBase={totalCartBase}
            discountAmount={discountAmount}
            totalCart={totalCart}
            onCheckout={() => { setIsCartOpen(false); openCheckout(); }}
            user={user}
            userProfile={userProfile}
            hasPreviousOrders={orderHistory.length > 0}
            onLogin={handleGoogleLogin}
            cashbackChoice={cashbackChoice}
            setCashbackChoice={handleSelectCashbackChoice}
          />

          <ProductModal 
            product={selectedProduct}
            isOpen={selectedProduct !== null}
            onClose={goBack}
            onAddToCart={handleAddToCart}
          />

          {/* Apresentação Muito Breve de Abertura da Nickel Lanches */}
          <AnimatePresence>
            {showIntro && (
              <IntroPresentation
                onClose={handleCloseIntro}
                onGoToGame={() => {
                  handleCloseIntro();
                  navigateToView('game');
                }}
              />
            )}
          </AnimatePresence>
        </>
      )}
      </div>
    </div>
  );
}
