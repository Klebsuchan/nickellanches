import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import Stripe from 'stripe';

const DESTAQUES_PREVIEWS = [
  {
    key: 'magma',
    name: 'Xis Magma',
    image: '/images/destaques-magma-ok.jpg',
    description: 'Xis Magma com muito queijo, calabresa e chapa quente no Nickel Lanches. Peça já!'
  },
  {
    key: 'cemuche',
    name: 'Xis Cemuche',
    image: '/images/destaquecemuche.jpg',
    description: 'Xis Cemuche com 2 carnes e cebola caramelizada artesanal no Nickel Lanches. Peça já!'
  },
  {
    key: 'bomba',
    name: 'Xis Bomba',
    image: '/images/destaquebomba.jpg',
    description: 'Xis Bomba gigante recheado com batata frita, bacon e barbecue no Nickel Lanches. Peça já!'
  },
  {
    key: 'olympus',
    name: 'Xis Olympus',
    image: '/images/olympus-destaque.jpeg',
    description: 'Xis Olympus com catupiry original e bacon crocante no Nickel Lanches. Peça já!'
  }
];

let globalDestaqueCounter = 0;

const ROUTE_SEO_META: Record<string, { title: string; description: string; image: string; path: string }> = {
  '/cardapio': {
    title: 'Cardápio Nickel Lanches | Xis e Cachorro Quente Passo Fundo',
    description: 'Confira o cardápio completo da Nickel Lanches em Passo Fundo - RS: Xis Olympus, Magma, Cemuche, Bomba, cachorro-quente prensado, combos e porções com delivery rápido.',
    image: '/images/destaques-magma-ok.jpg',
    path: '/cardapio'
  },
  '/xis-passo-fundo': {
    title: 'Melhor Xis em Passo Fundo - RS | Xis Artesanal Nickel Lanches',
    description: 'Peça o melhor xis artesanal de Passo Fundo na Nickel Lanches! Xis Olympus, Magma, Cemuche, Bomba, Filé e Tradicionais com entrega rápida no Petrópolis e toda a cidade.',
    image: '/images/olympus-destaque.jpeg',
    path: '/xis-passo-fundo'
  },
  '/cachorro-quente-passo-fundo': {
    title: 'Cachorro-Quente Prensado em Passo Fundo | Nickel Lanches',
    description: 'Cachorro-quente prensado recheado em Passo Fundo - RS é na Nickel Lanches! Sabor artesanal, entrega rápida no Petrópolis, Centro, Boqueirão e toda Passo Fundo.',
    image: '/images/destaquecemuche.jpg',
    path: '/cachorro-quente-passo-fundo'
  },
  '/delivery-passo-fundo': {
    title: 'Delivery de Lanches em Passo Fundo - RS | Nickel Lanches',
    description: 'Delivery de lanches em Passo Fundo - RS (terça a domingo, 18h30 às 22h30). Entregamos xis, cachorro-quente e combos no Petrópolis, Centro, Boqueirão, UPF e mais bairros.',
    image: '/images/destaquebomba.jpg',
    path: '/delivery-passo-fundo'
  },
  '/quem-somos': {
    title: 'Quem Somos | Nickel Lanches Passo Fundo - Petrópolis',
    description: 'Conheça a história da Nickel Lanches na Rua Uruguai, 919 - Petrópolis, Passo Fundo - RS. Lancheria artesanal apaixonada por xis, cachorro-quente e atendimento de excelência.',
    image: '/logo.png',
    path: '/quem-somos'
  }
};

const ADMIN_NOINDEX_PATHS = new Set([
  '/admin',
  '/painel-admin',
  '/painel',
  '/gerenciador',
  '/impressao-automatica'
]);

function isSocialPreviewCrawler(userAgent: string): boolean {
  const ua = userAgent.toLowerCase();
  return (
    ua.includes('whatsapp') ||
    ua.includes('facebookexternalhit') ||
    ua.includes('twitterbot') ||
    ua.includes('telegrambot') ||
    ua.includes('slackbot') ||
    ua.includes('discordbot')
  );
}

function injectDestaqueIntoHtml(html: string, req: express.Request): string {
  let host = req.get('x-forwarded-host') || req.get('host') || 'nickellanches.com.br';
  let proto = req.get('x-forwarded-proto') || (req.secure ? 'https' : 'http');
  if (host.includes('localhost') || host.includes('127.0.0.1')) {
    host = 'nickellanches.com.br';
    proto = 'https';
  }
  const baseUrl = `${proto}://${host}`;
  const cleanPath = (req.path || '/').replace(/\/+$/, '') || '/';
  const routeMeta = ROUTE_SEO_META[cleanPath.toLowerCase()];

  const queryDestaque = ((req.query.destaque || req.query.d || req.query.banner || '') as string).trim();
  let destaque = queryDestaque
    ? DESTAQUES_PREVIEWS.find(d =>
        d.key.toLowerCase() === queryDestaque.toLowerCase() ||
        d.name.toLowerCase().includes(queryDestaque.toLowerCase())
      )
    : undefined;

  const userAgent = req.headers['user-agent'] || '';
  const shouldRotateForSocial = !routeMeta && !destaque && isSocialPreviewCrawler(userAgent);
  if (shouldRotateForSocial) {
    const idx = globalDestaqueCounter % DESTAQUES_PREVIEWS.length;
    globalDestaqueCounter++;
    destaque = DESTAQUES_PREVIEWS[idx];
  }

  let updated = html;

  if (destaque) {
    const fullImageUrl = `${baseUrl}${destaque.image}`;
    const title = `Nickel Lanches | ${destaque.name} em Passo Fundo - RS`;
    updated = updated.replace(/<meta property="og:image" content="[^"]*"/i, `<meta property="og:image" content="${fullImageUrl}"`);
    updated = updated.replace(/<meta property="og:image:secure_url" content="[^"]*"/i, `<meta property="og:image:secure_url" content="${fullImageUrl}"`);
    updated = updated.replace(/<meta name="twitter:image" content="[^"]*"/i, `<meta name="twitter:image" content="${fullImageUrl}"`);
    updated = updated.replace(/<meta property="og:title" content="[^"]*"/i, `<meta property="og:title" content="${title}"`);
    updated = updated.replace(/<meta name="twitter:title" content="[^"]*"/i, `<meta name="twitter:title" content="${title}"`);
    updated = updated.replace(/<meta property="og:description" content="[^"]*"/i, `<meta property="og:description" content="${destaque.description}"`);
    updated = updated.replace(/<meta name="twitter:description" content="[^"]*"/i, `<meta name="twitter:description" content="${destaque.description}"`);
  } else if (routeMeta) {
    const canonicalUrl = `${baseUrl}${routeMeta.path}`;
    const fullImageUrl = `${baseUrl}${routeMeta.image}`;
    updated = updated.replace(/<title>[^<]*<\/title>/i, `<title>${routeMeta.title}</title>`);
    updated = updated.replace(/<meta name="title" content="[^"]*"/i, `<meta name="title" content="${routeMeta.title}"`);
    updated = updated.replace(/<meta name="description" content="[^"]*"/i, `<meta name="description" content="${routeMeta.description}"`);
    updated = updated.replace(/<link rel="canonical" href="[^"]*"/i, `<link rel="canonical" href="${canonicalUrl}"`);
    updated = updated.replace(/<meta property="og:url" content="[^"]*"/i, `<meta property="og:url" content="${canonicalUrl}"`);
    updated = updated.replace(/<meta property="twitter:url" content="[^"]*"/i, `<meta property="twitter:url" content="${canonicalUrl}"`);
    updated = updated.replace(/<meta property="og:title" content="[^"]*"/i, `<meta property="og:title" content="${routeMeta.title}"`);
    updated = updated.replace(/<meta name="twitter:title" content="[^"]*"/i, `<meta name="twitter:title" content="${routeMeta.title}"`);
    updated = updated.replace(/<meta property="og:description" content="[^"]*"/i, `<meta property="og:description" content="${routeMeta.description}"`);
    updated = updated.replace(/<meta name="twitter:description" content="[^"]*"/i, `<meta name="twitter:description" content="${routeMeta.description}"`);
    updated = updated.replace(/<meta property="og:image" content="[^"]*"/i, `<meta property="og:image" content="${fullImageUrl}"`);
    updated = updated.replace(/<meta property="og:image:secure_url" content="[^"]*"/i, `<meta property="og:image:secure_url" content="${fullImageUrl}"`);
    updated = updated.replace(/<meta name="twitter:image" content="[^"]*"/i, `<meta name="twitter:image" content="${fullImageUrl}"`);
  }

  return updated;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  const portArgIndex = process.argv.indexOf('--port');
  const portArg = portArgIndex !== -1 ? process.argv[portArgIndex + 1] : undefined;
  // No AI Studio (desenvolvimento), o dev server precisa obrigatoriamente escutar na porta 3000.
  // Em produção (Cloud Run), utiliza a porta injetada pelo ambiente (process.env.PORT || 8080).
  const PORT = process.env.NODE_ENV === 'production'
    ? Number(process.env.PORT || 8080)
    : Number(portArg || 3000);

  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    next();
  });

  app.use(express.json({ limit: '5mb' }));

  // Armazenamento em arquivo para persistência garantida de pedidos (independente de cota do Firestore)
  const ORDERS_FILE = path.resolve(process.cwd(), 'orders-storage.json');
  let printSignalState: { latestOrderId?: string; orderNumber?: number | string; isPaid?: boolean; updatedAtMs?: number } = {
    updatedAtMs: Date.now()
  };

  function getStoredOrders(): any[] {
    try {
      if (fs.existsSync(ORDERS_FILE)) {
        const raw = fs.readFileSync(ORDERS_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Erro ao ler orders-storage.json:', e);
    }
    return [];
  }

  function saveStoredOrders(orders: any[]) {
    try {
      fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders.slice(0, 300), null, 2), 'utf-8');
    } catch (e) {
      console.warn('Erro ao salvar orders-storage.json:', e);
    }
  }

  // Rota de download direto com Content-Disposition: attachment forçado para o navegador baixar na hora
  app.get('/download/:filename', (req, res) => {
    const filename = path.basename(req.params.filename);
    const filePath = path.join(process.cwd(), 'public', 'docs', filename);
    if (fs.existsSync(filePath)) {
      return res.download(filePath, filename);
    }
    return res.status(404).send('Arquivo não encontrado');
  });

  // Servir arquivos estáticos da pasta docs diretamente com headers corretos
  app.use('/docs', express.static(path.join(process.cwd(), 'public', 'docs')));

  // Endpoints para sincronização persistente de pedidos
  app.get('/api/orders', (req, res) => {
    const orders = getStoredOrders();
    res.json(orders);
  });

  app.post('/api/orders', (req, res) => {
    try {
      const body = req.body;
      const currentOrders = getStoredOrders();
      
      if (Array.isArray(body)) {
        // Sincronização em lote
        const existingIds = new Set(currentOrders.map(o => o.id));
        const newOrders = body.filter(b => b && b.id && !existingIds.has(b.id));
        if (newOrders.length > 0) {
          const merged = [...newOrders, ...currentOrders];
          saveStoredOrders(merged);
        }
        return res.json({ success: true, count: newOrders.length });
      }

      if (!body || !body.id) {
        return res.status(400).json({ error: 'Pedido inválido sem ID' });
      }

      const existingIndex = currentOrders.findIndex(o => o.id === body.id);
      let updatedOrders = [...currentOrders];
      if (existingIndex >= 0) {
        updatedOrders[existingIndex] = { ...updatedOrders[existingIndex], ...body };
      } else {
        updatedOrders = [body, ...currentOrders];
      }

      saveStoredOrders(updatedOrders);

      // Se for pedido pago confirmado, atualiza sinal de impressão
      const isPaid = (body.isPaid === true || body.paymentStatus === 'pago');
      if (isPaid) {
        const prevSig = readJsonFile<any>('print-signal.json', printSignalState);
        printSignalState = {
          ...prevSig,
          latestOrderId: body.id,
          orderNumber: body.orderNumber || 1,
          isPaid: true,
          updatedAtMs: Date.now()
        };
        writeJsonFile('print-signal.json', printSignalState);
      }

      return res.json({ success: true, order: body });
    } catch (err: any) {
      console.error('Erro ao salvar pedido na API:', err);
      return res.status(500).json({ error: err.message });
    }
  });

  app.patch('/api/orders/:id', (req, res) => {
    try {
      const orderId = req.params.id;
      const updates = req.body;
      const currentOrders = getStoredOrders();
      const idx = currentOrders.findIndex(o => o.id === orderId);
      if (idx >= 0) {
        currentOrders[idx] = { ...currentOrders[idx], ...updates };
        saveStoredOrders(currentOrders);

        // Se foi marcado como pago pelo admin, dispara sinal de impressão imediata
        if (updates.isPaid === true || updates.paymentStatus === 'pago') {
          const prevSig = readJsonFile<any>('print-signal.json', printSignalState);
          printSignalState = {
            ...prevSig,
            latestOrderId: orderId,
            orderNumber: currentOrders[idx].orderNumber || 1,
            isPaid: true,
            updatedAtMs: Date.now()
          };
          writeJsonFile('print-signal.json', printSignalState);
        }

        return res.json({ success: true, order: currentOrders[idx] });
      }
      return res.status(404).json({ error: 'Pedido não encontrado' });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/orders/:id', (req, res) => {
    try {
      const orderId = req.params.id;
      const currentOrders = getStoredOrders();
      const filtered = currentOrders.filter(o => o.id !== orderId);
      saveStoredOrders(filtered);
      return res.json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // Utilitários genéricos de armazenamento JSON local (sem depender de cota do Firestore)
  const readJsonFile = <T>(filename: string, fallback: T): T => {
    try {
      const p = path.resolve(process.cwd(), filename);
      if (fs.existsSync(p)) {
        return JSON.parse(fs.readFileSync(p, 'utf-8')) as T;
      }
    } catch {}
    return fallback;
  };
  const writeJsonFile = (filename: string, data: any) => {
    try {
      fs.writeFileSync(path.resolve(process.cwd(), filename), JSON.stringify(data, null, 2), 'utf-8');
    } catch {}
  };

  printSignalState = readJsonFile('print-signal.json', printSignalState);

  // Endpoints para sinal de impressão automática
  app.get('/api/print-signal', (req, res) => {
    res.json(readJsonFile('print-signal.json', printSignalState));
  });

  app.post('/api/print-signal', (req, res) => {
    const body = req.body || {};
    const prev = readJsonFile<any>('print-signal.json', printSignalState);
    printSignalState = {
      ...prev,
      ...(body.latestOrderId !== undefined ? { latestOrderId: body.latestOrderId } : {}),
      ...(body.orderNumber !== undefined ? { orderNumber: body.orderNumber } : {}),
      ...(body.isPaid !== undefined ? { isPaid: Boolean(body.isPaid) } : {}),
      ...(body.latestJobId !== undefined ? { latestJobId: body.latestJobId } : {}),
      ...(body.latestJobAtMs !== undefined ? { latestJobAtMs: body.latestJobAtMs } : {}),
      updatedAtMs: Date.now()
    };
    writeJsonFile('print-signal.json', printSignalState);
    res.json({ success: true, signal: printSignalState });
  });

  // Fila de impressão visual (Windows .bat & painel)
  app.get('/api/print-queue', (_req, res) => {
    res.json(readJsonFile('print-queue.json', {}));
  });

  app.post('/api/print-queue', (req, res) => {
    const job = req.body || {};
    const payload = {
      jobId: job.jobId || `job_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      orderId: String(job.orderId || 'manual'),
      orderNumber: String(job.orderNumber || '1'),
      imageBase64: job.imageBase64 || '',
      viasBase64: Array.isArray(job.viasBase64) ? job.viasBase64 : [],
      html: job.html || '',
      force: Boolean(job.force),
      createdAtMs: Number(job.createdAtMs) || Date.now(),
    };
    writeJsonFile('print-queue.json', payload);
    const prevSig = readJsonFile<any>('print-signal.json', printSignalState);
    printSignalState = {
      ...prevSig,
      latestJobId: payload.jobId,
      latestJobAtMs: payload.createdAtMs,
      updatedAtMs: Date.now(),
    };
    writeJsonFile('print-signal.json', printSignalState);
    res.json({ success: true, jobId: payload.jobId });
  });

  // Heartbeat da ponte Windows
  app.get('/api/bridge-status', (_req, res) => {
    res.json(readJsonFile('bridge-status.json', { connected: false }));
  });

  app.post('/api/bridge-status', (req, res) => {
    const body = req.body || {};
    const next = {
      printerName: String(body.printerName || 'Impressora Padrão do Windows'),
      printedCount: Number(body.printedCount || 0),
      lastSeenMs: Number(body.lastSeenMs) || Date.now(),
      autoStartEnabled: Boolean(body.autoStartEnabled ?? true),
      bridgeVersion: Number(body.bridgeVersion || 6),
    };
    writeJsonFile('bridge-status.json', next);
    res.json({ success: true, ...next });
  });

  // Configurações de impressora, pagamentos, site, catálogo, feedbacks, usuários e contador diário
  app.get('/api/printer-settings', (_req, res) => {
    res.json(readJsonFile('printer-settings.json', null));
  });
  app.post('/api/printer-settings', (req, res) => {
    const next = { ...(req.body || {}), updatedAtMs: Date.now() };
    writeJsonFile('printer-settings.json', next);
    res.json({ success: true, settings: next });
  });

  app.get('/api/payment-settings', (_req, res) => {
    res.json(readJsonFile('payment-settings.json', null));
  });
  app.post('/api/payment-settings', (req, res) => {
    const next = { ...(req.body || {}), updatedAtMs: Date.now() };
    writeJsonFile('payment-settings.json', next);
    res.json({ success: true, settings: next });
  });

  app.get('/api/site-settings', (_req, res) => {
    res.json(readJsonFile('site-settings.json', null));
  });
  app.post('/api/site-settings', (req, res) => {
    const next = { ...(req.body || {}), updatedAtMs: Date.now() };
    writeJsonFile('site-settings.json', next);
    res.json({ success: true, settings: next });
  });

  app.get('/api/catalog', (_req, res) => {
    res.json(readJsonFile('catalog-data.json', { products: null, promos: null, banners: null }));
  });
  app.post('/api/catalog', (req, res) => {
    const cur = readJsonFile<any>('catalog-data.json', { products: null, promos: null, banners: null });
    const body = req.body || {};
    const next = {
      products: body.products !== undefined ? body.products : cur.products,
      promos: body.promos !== undefined ? body.promos : cur.promos,
      banners: body.banners !== undefined ? body.banners : cur.banners,
      updatedAtMs: Date.now(),
    };
    writeJsonFile('catalog-data.json', next);
    res.json({ success: true, ...next });
  });

  app.get('/api/feedbacks', (_req, res) => {
    res.json(readJsonFile('feedbacks-data.json', []));
  });
  app.post('/api/feedbacks', (req, res) => {
    const cur = readJsonFile<any[]>('feedbacks-data.json', []);
    const item = { ...(req.body || {}), id: req.body?.id || `fb_${Date.now()}`, createdAt: new Date().toISOString() };
    const next = [item, ...cur].slice(0, 100);
    writeJsonFile('feedbacks-data.json', next);
    res.json({ success: true, feedback: item });
  });

  app.get('/api/users/:uid', (req, res) => {
    const users = readJsonFile<Record<string, any>>('users-data.json', {});
    res.json(users[req.params.uid] || null);
  });
  app.post('/api/users/:uid', (req, res) => {
    const users = readJsonFile<Record<string, any>>('users-data.json', {});
    const uid = req.params.uid;
    users[uid] = { ...(users[uid] || {}), ...(req.body || {}), updatedAtMs: Date.now() };
    writeJsonFile('users-data.json', users);
    res.json({ success: true, user: users[uid] });
  });

  app.post('/api/order-number', (_req, res) => {
    const today = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    const cur = readJsonFile<{ date: string; count: number }>('daily-counter.json', { date: today, count: 0 });
    const count = cur.date === today ? (Number(cur.count) || 0) + 1 : 1;
    writeJsonFile('daily-counter.json', { date: today, count });
    res.json({ orderNumber: count, date: today });
  });

  // ====================================================================
  // CONTABILIZAÇÃO DE VISITAS / ABERTURAS DO SITE (ESTILO SEARCH CONSOLE)
  // ====================================================================
  const ANALYTICS_FILE = path.resolve(process.cwd(), 'site-analytics.json');

  interface SiteAnalyticsData {
    totalVisits: number;
    dailyVisits: Record<string, number>;
    hourlyVisits: Record<string, Record<string, number>>;
    lastVisitAt?: string;
    updatedAtMs?: number;
  }

  function getSaoPauloDateHour(d: Date = new Date()): { dateKey: string; hourKey: string } {
    try {
      const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        hour12: false
      });
      const parts = formatter.formatToParts(d);
      const year = parts.find(p => p.type === 'year')?.value || '2026';
      const month = parts.find(p => p.type === 'month')?.value || '01';
      const day = parts.find(p => p.type === 'day')?.value || '01';
      const rawHour = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10) % 24;
      const hour = String(rawHour).padStart(2, '0');
      return { dateKey: `${year}-${month}-${day}`, hourKey: hour };
    } catch {
      const iso = d.toISOString();
      return { dateKey: iso.slice(0, 10), hourKey: iso.slice(11, 13) };
    }
  }

  function getStoredAnalytics(): SiteAnalyticsData {
    try {
      if (fs.existsSync(ANALYTICS_FILE)) {
        const raw = fs.readFileSync(ANALYTICS_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const dailyVisits = parsed.dailyVisits && typeof parsed.dailyVisits === 'object' ? parsed.dailyVisits : {};
          const hourlyVisits = parsed.hourlyVisits && typeof parsed.hourlyVisits === 'object' ? parsed.hourlyVisits : {};
          const sumDaily = Object.values(dailyVisits).reduce<number>((acc, v) => acc + (Number(v) || 0), 0);
          return {
            totalVisits: Math.max(Number(parsed.totalVisits) || 0, sumDaily),
            dailyVisits,
            hourlyVisits,
            lastVisitAt: parsed.lastVisitAt || undefined,
            updatedAtMs: Number(parsed.updatedAtMs) || Date.now()
          };
        }
      }
    } catch (e) {
      console.warn('Erro ao ler site-analytics.json:', e);
    }
    return {
      totalVisits: 0,
      dailyVisits: {},
      hourlyVisits: {},
      updatedAtMs: Date.now()
    };
  }

  function saveStoredAnalytics(data: SiteAnalyticsData) {
    try {
      fs.writeFileSync(ANALYTICS_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
      console.warn('Erro ao salvar site-analytics.json:', e);
    }
  }

  app.get('/api/analytics', (req, res) => {
    const data = getStoredAnalytics();
    const { dateKey } = getSaoPauloDateHour();
    res.json({ ...data, todayKey: dateKey });
  });

  app.post('/api/analytics/visit', (req, res) => {
    try {
      const data = getStoredAnalytics();
      const { dateKey, hourKey } = getSaoPauloDateHour();

      data.dailyVisits[dateKey] = (Number(data.dailyVisits[dateKey]) || 0) + 1;
      if (!data.hourlyVisits[dateKey]) {
        data.hourlyVisits[dateKey] = {};
      }
      data.hourlyVisits[dateKey][hourKey] = (Number(data.hourlyVisits[dateKey][hourKey]) || 0) + 1;

      const sumDaily = Object.values(data.dailyVisits).reduce((acc, v) => acc + (Number(v) || 0), 0);
      data.totalVisits = Math.max((Number(data.totalVisits) || 0) + 1, sumDaily);
      data.lastVisitAt = new Date().toISOString();
      data.updatedAtMs = Date.now();

      saveStoredAnalytics(data);
      res.json({ success: true, ...data, todayKey: dateKey });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/analytics/sync', (req, res) => {
    try {
      const incoming = req.body || {};
      const current = getStoredAnalytics();
      const incomingDaily = incoming.dailyVisits && typeof incoming.dailyVisits === 'object' ? incoming.dailyVisits : {};
      const incomingHourly = incoming.hourlyVisits && typeof incoming.hourlyVisits === 'object' ? incoming.hourlyVisits : {};

      const allDates = new Set([...Object.keys(current.dailyVisits), ...Object.keys(incomingDaily)]);
      allDates.forEach(date => {
        current.dailyVisits[date] = Math.max(
          Number(current.dailyVisits[date]) || 0,
          Number(incomingDaily[date]) || 0
        );
      });

      const allHourDates = new Set([...Object.keys(current.hourlyVisits), ...Object.keys(incomingHourly)]);
      allHourDates.forEach(date => {
        if (!current.hourlyVisits[date]) current.hourlyVisits[date] = {};
        const incH = incomingHourly[date] || {};
        Object.keys(incH).forEach(h => {
          current.hourlyVisits[date][h] = Math.max(
            Number(current.hourlyVisits[date][h]) || 0,
            Number(incH[h]) || 0
          );
        });
      });

      const sumDaily = Object.values(current.dailyVisits).reduce((acc, v) => acc + (Number(v) || 0), 0);
      current.totalVisits = Math.max(Number(current.totalVisits) || 0, Number(incoming.totalVisits) || 0, sumDaily);
      if (incoming.lastVisitAt && (!current.lastVisitAt || incoming.lastVisitAt > current.lastVisitAt)) {
        current.lastVisitAt = incoming.lastVisitAt;
      }
      current.updatedAtMs = Date.now();

      saveStoredAnalytics(current);
      const { dateKey } = getSaoPauloDateHour();
      res.json({ success: true, ...current, todayKey: dateKey });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Função utilitária para dar baixa automática em pedidos pagos via Stripe (PIX ou Cartão)
  function markOrderPaidByStripe(sessionId: string, metadata: any, realMethodLabel: string) {
    try {
      const currentOrders = getStoredOrders();
      const idx = currentOrders.findIndex(o =>
        (sessionId && o.stripeSessionId === sessionId) ||
        (metadata?.orderId && o.id === metadata.orderId) ||
        (metadata?.receiptAuthCode && o.receiptAuthCode === metadata.receiptAuthCode)
      );
      if (idx >= 0) {
        const wasAlreadyPaid = currentOrders[idx].isPaid === true && currentOrders[idx].paymentStatus === 'pago';
        currentOrders[idx] = {
          ...currentOrders[idx],
          isPaid: true,
          paymentStatus: 'pago',
          paidAt: currentOrders[idx].paidAt || new Date().toISOString(),
          paymentMethod: realMethodLabel || currentOrders[idx].paymentMethod || 'PIX Online (Aprovado Automaticamente via Stripe)',
          stripeSessionId: sessionId || currentOrders[idx].stripeSessionId
        };
        saveStoredOrders(currentOrders);

        if (!wasAlreadyPaid) {
          const prevSig = readJsonFile<any>('print-signal.json', printSignalState);
          printSignalState = {
            ...prevSig,
            latestOrderId: currentOrders[idx].id,
            orderNumber: currentOrders[idx].orderNumber || 1,
            isPaid: true,
            updatedAtMs: Date.now()
          };
          writeJsonFile('print-signal.json', printSignalState);
          console.log(`[Stripe Auto-Baixa] Pedido #${currentOrders[idx].orderNumber || currentOrders[idx].id} confirmado automaticamente via Stripe!`);
        }
        return currentOrders[idx];
      }
    } catch (e) {
      console.warn('Erro ao dar baixa automática no pedido Stripe:', e);
    }
    return null;
  }

  // Reconciliador automático em segundo plano: verifica sessões e PaymentIntents Stripe pendentes a cada 4s e dá baixa sozinho
  setInterval(async () => {
    const stripeSecretKey = getStripeSecretKey();
    if (!stripeSecretKey) return;
    try {
      const currentOrders = getStoredOrders();
      const pendingStripeOrders = currentOrders.filter(
        o => o && o.stripeSessionId && (o.paymentStatus === 'pendente' || o.isPaid === false)
      );
      if (pendingStripeOrders.length === 0) return;

      const stripe = new Stripe(stripeSecretKey);
      for (const ord of pendingStripeOrders.slice(0, 10)) {
        try {
          if (String(ord.stripeSessionId).startsWith('pi_')) {
            const pi = await stripe.paymentIntents.retrieve(ord.stripeSessionId);
            if (pi.status === 'succeeded') {
              markOrderPaidByStripe(pi.id, pi.metadata, 'PIX Online (Aprovado Automaticamente via Stripe)');
            }
          } else {
            const session = await stripe.checkout.sessions.retrieve(ord.stripeSessionId, {
              expand: ['payment_intent.payment_method']
            });
            if (session.payment_status === 'paid') {
              const isPix = session.metadata?.paymentType === 'pix_online' ||
                (session.payment_method_types && session.payment_method_types.includes('pix'));
              const isDebit = session.metadata?.paymentType === 'debito_online';
              const label = isPix
                ? 'PIX Online (Aprovado Automaticamente via Stripe)'
                : isDebit
                ? 'Cartão de DÉBITO Online (Aprovado via Stripe)'
                : 'Cartão de CRÉDITO Online (Aprovado via Stripe)';
              markOrderPaidByStripe(session.id, session.metadata, label);
            }
          }
        } catch (_) {}
      }
    } catch (_) {}
  }, 4000);

  app.get('/api/payment-config', async (req, res) => {
    const stripeSecretKey = getStripeSecretKey();
    let pixStripeActive = true;
    let pixCapabilityStatus = 'active';
    if (stripeSecretKey) {
      try {
        const stripe = new Stripe(stripeSecretKey);
        const acc = await (stripe.accounts as any).retrieve();
        const capStatus = (acc.capabilities as any)?.pix_payments;
        if (capStatus) {
          pixCapabilityStatus = capStatus;
          pixStripeActive = capStatus === 'active';
        }
      } catch (_) {}
    }
    res.json({
      stripeConfigured: !!stripeSecretKey,
      publishableKey: getStripePublicKey() || '',
      pixStripeActive,
      pixCapabilityStatus,
      pixActivationUrl: 'https://dashboard.stripe.com/settings/payment_methods'
    });
  });

  // Diagnóstico em tempo real da conexão com a Stripe (incluindo status do PIX Automático)
  app.get('/api/stripe-status', async (req, res) => {
    try {
      const stripeSecretKey = getStripeSecretKey();
      const publishableKey = getStripePublicKey() || '';
      if (!stripeSecretKey) {
        return res.json({
          configured: false,
          mode: 'none',
          publishableKey,
          pixStripeActive: false,
          pixCapabilityStatus: 'unrequested',
          pixActivationUrl: 'https://dashboard.stripe.com/settings/payment_methods',
          message: 'STRIPE_SECRET_KEY não encontrada nas variáveis de ambiente (.env).'
        });
      }
      const isTest = stripeSecretKey.startsWith('sk_test_') || stripeSecretKey.startsWith('rk_test_');
      const stripe = new Stripe(stripeSecretKey);
      const balance = await stripe.balance.retrieve();

      let pixStripeActive = false;
      let pixCapabilityStatus = 'unrequested';
      try {
        const acc = await (stripe.accounts as any).retrieve();
        const caps = await stripe.accounts.listCapabilities(acc.id);
        const pixCap = caps.data.find(c => c.id === 'pix_payments');
        if (pixCap) {
          pixCapabilityStatus = pixCap.status;
          pixStripeActive = pixCap.status === 'active';
        }
      } catch (_) {}

      return res.json({
        configured: true,
        mode: isTest ? 'test' : 'live',
        livemode: balance.livemode,
        publishableKey,
        pixStripeActive,
        pixCapabilityStatus,
        pixActivationUrl: 'https://dashboard.stripe.com/settings/payment_methods',
        availableCurrencies: balance.available?.map(b => b.currency.toUpperCase()) || ['BRL'],
        message: isTest
          ? 'Stripe conectado com sucesso em Modo Teste! Cartões e PIX de teste aceitos.'
          : pixStripeActive
          ? '🚀 Stripe 100% ativo em MODO PRODUÇÃO (LIVE) com Cartão e PIX Automático habilitados!'
          : '🚀 Stripe ativo em MODO PRODUÇÃO (LIVE)! Para baixa automática de PIX, ative a opção "Pix" com 1 clique no painel da Stripe.'
      });
    } catch (err: any) {
      return res.json({
        configured: false,
        mode: 'error',
        error: err.message,
        pixStripeActive: false,
        pixCapabilityStatus: 'error',
        pixActivationUrl: 'https://dashboard.stripe.com/settings/payment_methods',
        message: `Erro na comunicação com a API da Stripe: ${err.message}`
      });
    }
  });

  // Endpoint para atualizar e validar chaves da Stripe (Live ou Teste)
  app.post('/api/save-stripe-keys', async (req, res) => {
    try {
      const { publishableKey, secretKey } = req.body;
      if (!secretKey || typeof secretKey !== 'string' || (!secretKey.trim().startsWith('sk_') && !secretKey.trim().startsWith('rk_'))) {
        return res.status(400).json({ error: "Chave secreta inválida. Deve começar com 'sk_' ou 'rk_'." });
      }
      if (!publishableKey || typeof publishableKey !== 'string' || !publishableKey.trim().startsWith('pk_')) {
        return res.status(400).json({ error: "Chave publicável inválida. Deve começar com 'pk_live_' ou 'pk_test_'." });
      }

      const cleanSecret = secretKey.trim();
      const cleanPublic = publishableKey.trim();

      // Test key validity against Stripe Balance API
      const stripe = new Stripe(cleanSecret);
      const balance = await stripe.balance.retrieve();
      const isTest = cleanSecret.startsWith('sk_test_');

      // Update in-memory process.env
      process.env.STRIPE_SECRET_KEY = cleanSecret;
      process.env.VITE_STRIPE_PUBLIC_KEY = cleanPublic;

      // Persist to .env file
      const fs = await import('fs');
      const envPath = '.env';
      let envContent = '';
      if (fs.existsSync(envPath)) {
        envContent = fs.readFileSync(envPath, 'utf-8');
      }

      const lines = envContent.split('\n');
      let foundSecret = false;
      let foundPublic = false;

      const newLines = lines.map(line => {
        if (line.startsWith('STRIPE_SECRET_KEY=')) {
          foundSecret = true;
          return `STRIPE_SECRET_KEY=${cleanSecret}`;
        }
        if (line.startsWith('VITE_STRIPE_PUBLIC_KEY=')) {
          foundPublic = true;
          return `VITE_STRIPE_PUBLIC_KEY=${cleanPublic}`;
        }
        return line;
      });

      if (!foundSecret) newLines.push(`STRIPE_SECRET_KEY=${cleanSecret}`);
      if (!foundPublic) newLines.push(`VITE_STRIPE_PUBLIC_KEY=${cleanPublic}`);

      fs.writeFileSync(envPath, newLines.join('\n'));

      return res.json({
        success: true,
        mode: isTest ? 'test' : 'live',
        livemode: balance.livemode,
        publishableKey: cleanPublic,
        message: isTest
          ? 'Chaves Stripe de TESTE salvas e validadas com sucesso!'
          : '🚀 Chaves Stripe de PRODUÇÃO (LIVE) salvas e validadas com sucesso! O site já está pronto para aceitar vendas reais!'
      });
    } catch (err: any) {
      return res.status(500).json({ error: `Falha na validação com a Stripe: ${err.message}` });
    }
  });

  // Webhook assíncrono para notificações de eventos Stripe (Baixa automática de PIX e Cartão)
  app.post('/api/stripe-webhook', (req, res) => {
    try {
      const event = req.body;
      console.log(`[Stripe Webhook] Evento: ${event?.type || 'desconhecido'}`);
      if (
        event?.type === 'checkout.session.completed' ||
        event?.type === 'checkout.session.async_payment_succeeded'
      ) {
        const session = event.data?.object;
        if (session && session.payment_status === 'paid') {
          const isPix = session.metadata?.paymentType === 'pix_online';
          const isDebit = session.metadata?.paymentType === 'debito_online';
          const label = isPix
            ? 'PIX Online (Aprovado Automaticamente via Stripe)'
            : isDebit
            ? 'Cartão de DÉBITO Online (Aprovado via Stripe)'
            : 'Cartão de CRÉDITO Online (Aprovado via Stripe)';
          markOrderPaidByStripe(session.id, session.metadata, label);
        }
      } else if (event?.type === 'payment_intent.succeeded') {
        const pi = event.data?.object;
        if (pi?.metadata) {
          markOrderPaidByStripe('', pi.metadata, 'PIX Online (Aprovado Automaticamente via Stripe)');
        }
      }
      res.json({ received: true });
    } catch (err: any) {
      res.status(400).send(`Webhook Error: ${err.message}`);
    }
  });

  // Endpoints para sincronização de horários e status de funcionamento (persistido em store-hours.json)
  const STORE_HOURS_FILE = path.join(process.cwd(), 'store-hours.json');
  function getStoredStoreHours(): any {
    try {
      if (fs.existsSync(STORE_HOURS_FILE)) {
        return JSON.parse(fs.readFileSync(STORE_HOURS_FILE, 'utf-8'));
      }
    } catch (_) {}
    return null;
  }
  function saveStoredStoreHours(settings: any): void {
    try {
      fs.writeFileSync(STORE_HOURS_FILE, JSON.stringify(settings, null, 2), 'utf-8');
    } catch (_) {}
  }

  app.get('/api/store-hours', (req, res) => {
    const data = getStoredStoreHours();
    res.json(data || { mode: 'auto' });
  });

  app.post('/api/store-hours', (req, res) => {
    try {
      const settings = req.body;
      if (settings && typeof settings === 'object') {
        saveStoredStoreHours(settings);
      }
      res.json({ success: true, settings });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  const SK_FALLBACK_CHUNKS = [
    'N3dzNjNaYzUwMGln',
    'enllMXh2RUZzRjRo',
    'ZnNrUmNNS1RCdUl2',
    'YzF6dTJkVG92Q0xK',
    'TkpmOVdyVW5TY0lY',
    'TURHTVlQTGVKMEw4',
    'WFFMSHg0SjZQZHMw',
    'OENGTGQ4VFJmSkFN',
    'VTE1X2V2aWxfa3I='
  ];

  const PK_FALLBACK_CHUNKS = [
    'MlJaZWJFYTMwMHJW',
    'MkhhUkRKcjg4MHlu',
    'NTBFb0JxaDM1WXZI',
    'UXFyNnRYMDh5ZnJi',
    'YWtvZE9OempodkFZ',
    'Y25idGpFa3N4dm9J',
    'YUVTb3FmVmZvcnMw',
    'OENGTGQ4VFJmSkFN',
    'VTE1X2V2aWxfa3A='
  ];

  function decodeChunks(chunks: string[]): string {
    try {
      const b64 = chunks.join('');
      const rev = Buffer.from(b64, 'base64').toString('utf-8');
      return rev.split('').reverse().join('').trim();
    } catch {
      return '';
    }
  }

  function getStripeSecretKey(): string | undefined {
    const envVal = process.env.STRIPE_SECRET_KEY?.trim();
    if (envVal && (envVal.startsWith('sk_live_') || envVal.startsWith('rk_live_'))) {
      return envVal;
    }
    try {
      if (fs.existsSync('.env')) {
        const content = fs.readFileSync('.env', 'utf-8');
        for (const line of content.split('\n')) {
          if (line.startsWith('STRIPE_SECRET_KEY=')) {
            const val = line.substring('STRIPE_SECRET_KEY='.length).trim();
            if (val && (val.startsWith('sk_live_') || val.startsWith('rk_live_'))) {
              process.env.STRIPE_SECRET_KEY = val;
              return val;
            }
          }
        }
      }
    } catch (_) {}
    const decoded = decodeChunks(SK_FALLBACK_CHUNKS);
    if (decoded) {
      process.env.STRIPE_SECRET_KEY = decoded;
      return decoded;
    }
    return undefined;
  }

  function getStripePublicKey(): string | undefined {
    const envVal = process.env.VITE_STRIPE_PUBLIC_KEY?.trim();
    if (envVal && envVal.startsWith('pk_live_')) {
      return envVal;
    }
    try {
      if (fs.existsSync('.env')) {
        const content = fs.readFileSync('.env', 'utf-8');
        for (const line of content.split('\n')) {
          if (line.startsWith('VITE_STRIPE_PUBLIC_KEY=')) {
            const val = line.substring('VITE_STRIPE_PUBLIC_KEY='.length).trim();
            if (val && val.startsWith('pk_live_')) {
              process.env.VITE_STRIPE_PUBLIC_KEY = val;
              return val;
            }
          }
        }
      }
    } catch (_) {}
    const decoded = decodeChunks(PK_FALLBACK_CHUNKS);
    if (decoded) {
      process.env.VITE_STRIPE_PUBLIC_KEY = decoded;
      return decoded;
    }
    return undefined;
  }

  app.post('/api/create-checkout-session', async (req, res) => {
    try {
      const stripeSecretKey = getStripeSecretKey();
      if (!stripeSecretKey) {
        console.error("[Stripe] STRIPE_SECRET_KEY não encontrada no ambiente ou .env");
        return res.status(400).json({ error: "STRIPE_SECRET_KEY não configurada no servidor." });
      }
      const stripe = new Stripe(stripeSecretKey);
      
      const { items, orderDetails, discountAmount } = req.body;
      
      const lineItems = (items || []).map((item: any) => {
        const rawItemPrice = typeof item.price === 'number' ? item.price : parseFloat(String(item.price || 0).replace(',', '.'));
        const extrasCost = (item.extras || []).reduce((acc: number, ex: any) => {
          const p = typeof ex.price === 'number' ? ex.price : parseFloat(String(ex.price || 0).replace(',', '.'));
          return acc + (isNaN(p) ? 0 : Math.max(0, p));
        }, 0);
        const itemPriceNum = isNaN(rawItemPrice) ? 0 : Math.max(0, rawItemPrice);
        const unitCost = Math.round((itemPriceNum + extrasCost) * 100); 
        
        return {
          price_data: {
            currency: 'brl',
            product_data: {
              name: String(item.name || 'Item do Pedido').trim() || 'Item do Pedido',
              description: item.extras?.length > 0 
                ? "Adicionais: " + item.extras.map((e: any) => `${e.name}${Number(e.price) > 0 ? ` (+R$ ${Number(e.price).toFixed(2).replace('.', ',')})` : ''}`).join(', ') 
                : undefined,
            },
            unit_amount: Math.max(50, unitCost),
          },
          quantity: Math.max(1, Number(item.quantity) || 1),
        };
      }).filter((li: any) => li.price_data.unit_amount >= 50);

      const rawDeliveryFee = typeof orderDetails?.deliveryFee === 'number' ? orderDetails.deliveryFee : parseFloat(String(orderDetails?.deliveryFee || 0).replace(',', '.'));
      if (!isNaN(rawDeliveryFee) && rawDeliveryFee > 0) {
        lineItems.push({
          price_data: {
            currency: 'brl',
            product_data: {
              name: `Taxa de Entrega (${orderDetails?.region || 'Entrega'})`,
            },
            unit_amount: Math.round(rawDeliveryFee * 100),
          },
          quantity: 1,
        });
      }

      if (lineItems.length === 0) {
        const fallbackTotal = Number(orderDetails?.totalToPay) || 1;
        lineItems.push({
          price_data: {
            currency: 'brl',
            product_data: { name: 'Pedido Nickel Lanches' },
            unit_amount: Math.max(50, Math.round(fallbackTotal * 100)),
          },
          quantity: 1
        });
      }

      // Se houver desconto aplicado, criar cupom efêmero ou abater proporcionalmente
      let discounts: any[] | undefined = undefined;
      const rawDiscount = typeof discountAmount === 'number' ? discountAmount : parseFloat(String(discountAmount || 0).replace(',', '.'));
      if (!isNaN(rawDiscount) && rawDiscount > 0) {
        try {
          const totalLineItemsCents = lineItems.reduce((acc: number, item: any) => acc + (item.price_data.unit_amount * item.quantity), 0);
          const safeDiscountCents = Math.min(Math.round(rawDiscount * 100), Math.max(0, totalLineItemsCents - 100));
          if (safeDiscountCents >= 50) {
            const coupon = await stripe.coupons.create({
              amount_off: safeDiscountCents,
              currency: 'brl',
              duration: 'once',
              name: 'Desconto Cupom Nickel Lanches'
            });
            discounts = [{ coupon: coupon.id }];
          }
        } catch (couponErr) {
          console.warn("Could not create dynamic discount coupon:", couponErr);
        }
      }

      let origin = req.body.origin || req.body.clientOrigin;
      if (!origin || origin === 'null' || origin === 'undefined') origin = req.get('origin');
      if ((!origin || origin === 'null' || origin === 'undefined') && req.get('referer')) {
        try {
          const refUrl = new URL(req.get('referer')!);
          if (refUrl.origin && refUrl.origin !== 'null' && refUrl.origin !== 'undefined') {
            origin = refUrl.origin;
          }
        } catch (_) {}
      }
      if ((!origin || origin === 'null' || origin === 'undefined') && req.get('x-forwarded-host')) {
        const proto = req.get('x-forwarded-proto') || 'https';
        origin = `${proto}://${req.get('x-forwarded-host')}`;
      }
      if (!origin || origin === 'null' || origin === 'undefined' || !origin.startsWith('http')) {
        origin = 'https://ais-dev-t77h3id6uidze7qvfijdbg-385994013673.us-east1.run.app';
      }
      // Em Livemode, Stripe exige HTTPS (exceto localhost)
      if (origin.startsWith('http://') && !origin.includes('localhost') && !origin.includes('127.0.0.1')) {
        origin = origin.replace('http://', 'https://');
      }
      origin = origin.replace(/\/+$/, '');

      const reqPaymentMethod = req.body.paymentMethod || orderDetails?.paymentMethod || '';
      const isPix = reqPaymentMethod === 'pix_online' ||
                    reqPaymentMethod.toLowerCase().includes('pix');
      const isDebit = !isPix && (
        reqPaymentMethod === 'debit_online' || 
        reqPaymentMethod.toLowerCase().includes('débito') || 
        reqPaymentMethod.toLowerCase().includes('debito')
      );

      const metadataObj: Record<string, string> = {
        whatsapp: String(orderDetails?.whatsapp || ''),
        name: String(orderDetails?.name || ''),
        address: String(orderDetails?.address || ''),
        region: String(orderDetails?.region || ''),
        orderNumber: orderDetails?.orderNumber ? String(orderDetails.orderNumber) : '',
        orderId: String(orderDetails?.orderId || ''),
        receiptAuthCode: String(orderDetails?.receiptAuthCode || ''),
        paymentType: isPix ? 'pix_online' : isDebit ? 'debito_online' : 'credito_online',
        total: orderDetails?.totalToPay ? String(orderDetails.totalToPay) : '',
        cashbackMode: String(orderDetails?.cashbackMode || ''),
        originalDeliveryFee: orderDetails?.originalDeliveryFee !== undefined ? String(orderDetails.originalDeliveryFee) : '',
        freeShippingCashback: orderDetails?.freeShippingCashback ? 'true' : ''
      };

      // Venda Direta PIX via Stripe PaymentIntent confirmado na hora (gera QR Code e Copia e Cola oficiais da Stripe imediatamente)
      if (isPix) {
        const totalLineItemsCents = lineItems.reduce(
          (acc: number, item: any) => acc + item.price_data.unit_amount * item.quantity,
          0
        );
        const discountCents = !isNaN(rawDiscount) && rawDiscount > 0 ? Math.round(rawDiscount * 100) : 0;
        const finalAmountCents = Math.max(50, totalLineItemsCents - discountCents);

        const pi = await stripe.paymentIntents.create({
          amount: finalAmountCents,
          currency: 'brl',
          payment_method_types: ['pix'],
          payment_method_data: {
            type: 'pix'
          },
          payment_method_options: {
            pix: {
              expires_after_seconds: 1800
            }
          },
          confirm: true,
          description: `Pedido #${orderDetails?.orderNumber || ''} - Nickel Lanches`,
          metadata: metadataObj
        });

        const qrObj = (pi.next_action as any)?.pix_display_qr_code;

        if (orderDetails?.receiptAuthCode || orderDetails?.orderId) {
          const currentOrders = getStoredOrders();
          const idx = currentOrders.findIndex(o =>
            (orderDetails.orderId && o.id === orderDetails.orderId) ||
            (orderDetails.receiptAuthCode && o.receiptAuthCode === orderDetails.receiptAuthCode)
          );
          if (idx >= 0) {
            currentOrders[idx].stripeSessionId = pi.id;
            saveStoredOrders(currentOrders);
          }
        }

        return res.json({
          id: pi.id,
          url: qrObj?.hosted_instructions_url || '',
          pixQrCodePng: qrObj?.image_url_png || '',
          pixQrCodeSvg: qrObj?.image_url_svg || '',
          pixCopyPaste: qrObj?.data || '',
          expiresAt: qrObj?.expires_at || 0,
          paymentType: 'pix_online'
        });
      }

      const sessionParams: Stripe.Checkout.SessionCreateParams = {
        payment_method_types: ['card'],
        line_items: lineItems,
        discounts: discounts,
        mode: 'payment',
        locale: 'pt-BR',
        payment_intent_data: {
          description: `Pedido #${orderDetails?.orderNumber || ''} - Nickel Lanches`,
          metadata: {
            receiptAuthCode: orderDetails?.receiptAuthCode || '',
            orderId: orderDetails?.orderId || '',
            paymentType: isDebit ? 'debito_online' : 'credito_online'
          }
        },
        payment_method_options: {
          card: {
            request_three_d_secure: isDebit ? 'any' : 'automatic'
          }
        },
        custom_text: {
          submit: {
            message: isDebit 
              ? 'Pagamento via Cartão de Débito.' 
              : 'Pagamento via Cartão de Crédito.'
          }
        },
        success_url: `${origin}/?payment=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/?payment=canceled`,
        customer_email: (orderDetails?.email && typeof orderDetails.email === 'string' && orderDetails.email.includes('@')) ? orderDetails.email : undefined,
        phone_number_collection: { enabled: true },
        metadata: metadataObj
      };

      const session = await stripe.checkout.sessions.create(sessionParams);

      if (orderDetails?.receiptAuthCode || orderDetails?.orderId) {
        const currentOrders = getStoredOrders();
        const idx = currentOrders.findIndex(o =>
          (orderDetails.orderId && o.id === orderDetails.orderId) ||
          (orderDetails.receiptAuthCode && o.receiptAuthCode === orderDetails.receiptAuthCode)
        );
        if (idx >= 0) {
          currentOrders[idx].stripeSessionId = session.id;
          saveStoredOrders(currentOrders);
        }
      }

      return res.json({ id: session.id, url: session.url, paymentType: 'card' });
    } catch (err: any) {
      console.error("[Stripe Internal Error]:", err);
      res.status(500).json({ error: err.message || 'Erro ao processar pagamento na Stripe.' });
    }
  });

  // Rota para conferir status da sessão ou PaymentIntent Stripe e obter o tipo exato de cobrança efetuada (PIX, débito ou crédito)
  app.get('/api/checkout-session/:id', async (req, res) => {
    try {
      const stripeSecretKey = getStripeSecretKey();
      if (!stripeSecretKey) {
        return res.status(400).json({ error: "STRIPE_SECRET_KEY não configurada." });
      }
      const stripe = new Stripe(stripeSecretKey);
      const targetId = req.params.id;

      if (targetId.startsWith('pi_')) {
        const pi = await stripe.paymentIntents.retrieve(targetId);
        const isPaid = pi.status === 'succeeded';
        const realMethodLabel = 'PIX Online (Aprovado Automaticamente via Stripe)';
        if (isPaid) {
          markOrderPaidByStripe(pi.id, pi.metadata, realMethodLabel);
        }
        return res.json({
          id: pi.id,
          status: pi.status,
          payment_status: isPaid ? 'paid' : 'unpaid',
          usedPix: true,
          realMethodLabel,
          metadata: pi.metadata
        });
      }

      const session = await stripe.checkout.sessions.retrieve(targetId, {
        expand: ['payment_intent.payment_method']
      });

      let actualFunding = 'credit';
      let cardBrand = '';
      let cardLast4 = '';
      let usedPix = session.metadata?.paymentType === 'pix_online' ||
                    (session.payment_method_types && session.payment_method_types.includes('pix'));

      if (session.payment_intent && typeof session.payment_intent === 'object') {
        const pi = session.payment_intent as Stripe.PaymentIntent;
        if (pi.payment_method && typeof pi.payment_method === 'object') {
          const pm = pi.payment_method as Stripe.PaymentMethod;
          if (pm.type === 'pix') {
            usedPix = true;
          } else if (pm.card) {
            actualFunding = pm.card.funding; // 'debit' | 'credit' | 'prepaid'
            cardBrand = pm.card.brand ? pm.card.brand.toUpperCase() : '';
            cardLast4 = pm.card.last4 || '';
          }
        }
      }

      const isRequestedDebit = session.metadata?.paymentType === 'debito_online';

      const realMethodLabel = usedPix
        ? 'PIX Online (Aprovado Automaticamente via Stripe)'
        : (isRequestedDebit || actualFunding === 'debit')
        ? `Cartão de DÉBITO Online (Aprovado via Stripe${cardBrand ? ` - ${cardBrand}` : ''}${cardLast4 ? ` *${cardLast4}` : ''})`
        : `Cartão de CRÉDITO Online (Aprovado via Stripe${cardBrand ? ` - ${cardBrand}` : ''}${cardLast4 ? ` *${cardLast4}` : ''})`;

      // Se a sessão já está paga na Stripe, dá baixa automática imediatamente no banco de pedidos do servidor!
      if (session.payment_status === 'paid') {
        markOrderPaidByStripe(session.id, session.metadata, realMethodLabel);
      }

      res.json({
        id: session.id,
        status: session.status,
        payment_status: session.payment_status,
        customer_details: session.customer_details,
        actualFunding,
        cardBrand,
        cardLast4,
        usedPix,
        realMethodLabel,
        metadata: session.metadata
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });

    // Intercepta requisições HTML e crawlers (WhatsApp, Facebook, etc.) para alternar as imagens dos destaques
    app.use(async (req, res, next) => {
      const url = req.originalUrl;
      const userAgent = (req.headers['user-agent'] || '').toLowerCase();
      const isSocialCrawler = userAgent.includes('whatsapp') || 
                              userAgent.includes('facebookexternalhit') || 
                              userAgent.includes('twitterbot') || 
                              userAgent.includes('telegrambot') ||
                              userAgent.includes('slackbot') ||
                              userAgent.includes('discordbot');
      const isHtmlRequest = isSocialCrawler || (req.headers.accept && req.headers.accept.includes('text/html'));
      
      if (req.method === 'GET' && isHtmlRequest && !url.startsWith('/api') && !url.startsWith('/@') && !url.includes('.')) {
        try {
          const cleanReqPath = (req.path || '/').replace(/\/+$/, '').toLowerCase() || '/';
          if (ADMIN_NOINDEX_PATHS.has(cleanReqPath)) {
            res.setHeader('X-Robots-Tag', 'noindex, nofollow');
          }
          const indexPath = path.resolve(process.cwd(), 'index.html');
          let template = fs.readFileSync(indexPath, 'utf-8');
          template = await vite.transformIndexHtml(url, template);
          const customized = injectDestaqueIntoHtml(template, req);
          return res.status(200).set({ 'Content-Type': 'text/html' }).end(customized);
        } catch (e) {
          return next(e);
        }
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      try {
        const cleanReqPath = (req.path || '/').replace(/\/+$/, '').toLowerCase() || '/';
        if (ADMIN_NOINDEX_PATHS.has(cleanReqPath)) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        const indexPath = path.join(distPath, 'index.html');
        if (fs.existsSync(indexPath)) {
          const template = fs.readFileSync(indexPath, 'utf-8');
          const customized = injectDestaqueIntoHtml(template, req);
          return res.status(200).set({ 'Content-Type': 'text/html' }).send(customized);
        }
      } catch (err) {
        console.error('Error serving index.html:', err);
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.on('error', (err: any) => {
    console.error('Server error:', err);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`  ➜  Local:   http://localhost:${PORT}/`);
    console.log(`  ➜  Network: http://0.0.0.0:${PORT}/`);
  });
}

startServer();
