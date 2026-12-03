import React, { useState } from 'react';
import { MapPin, Clock, ChevronDown, Bike, Utensils, ExternalLink, Sparkles } from 'lucide-react';

interface PassoFundoSeoSectionProps {
  onGoToStore: (category?: 'Todos' | 'Xis' | 'Cachorro Quente' | 'Combos' | 'Porções' | 'Bebidas') => void;
}

const PASSO_FUNDO_NEIGHBORHOODS = [
  'Petrópolis',
  'Centro',
  'Boqueirão',
  'São Cristóvão',
  'Vila Rodrigues',
  'Vera Cruz',
  'Lucas Araújo',
  'Vila Vergueiro',
  'Vila Luíza',
  'Fátima',
  'Nenê Graeff',
  'Planaltina',
  'Santa Maria',
  'São José',
  'Cidade Nova',
  'Roselândia',
  'Campus UPF',
  'Parque da Gare',
  'Cruzeiro',
  'Annes',
  'Integração',
  'Zachia'
];

const LOCAL_FAQS = [
  {
    q: 'Onde fica a Nickel Lanches em Passo Fundo - RS?',
    a: 'A Nickel Lanches fica localizada na Rua Uruguai, 919, Bairro Petrópolis, em Passo Fundo - RS (CEP 99050-030), atendendo delivery rápido em toda a cidade.'
  },
  {
    q: 'A Nickel Lanches faz delivery em quais bairros de Passo Fundo?',
    a: 'Entregamos em toda Passo Fundo - RS, incluindo Petrópolis, Centro, Boqueirão, São Cristóvão, Vila Rodrigues, Vera Cruz, Lucas Araújo, Vila Vergueiro, Vila Luíza, Fátima, Nenê Graeff, Planaltina, Santa Maria, São José, Cidade Nova, Roselândia e região da UPF.'
  },
  {
    q: 'Qual é o horário de funcionamento da Nickel Lanches em Passo Fundo?',
    a: 'Funcionamos de terça-feira a domingo, das 18h30 às 22h30 (fechado às segundas-feiras). Você pode pedir diretamente pelo nosso cardápio digital online.'
  },
  {
    q: 'Quais são os xis mais pedidos da Nickel Lanches?',
    a: 'Nossos lanches autorais mais pedidos em Passo Fundo são o Xis Olympus, Xis Magma, Xis Cemuche (2 carnes e cebola caramelizada), Xis Nickel Mix, Xis Bomba e Filé Prime, além dos nossos cachorros-quentes prensados e combos.'
  },
  {
    q: 'Como funciona o pagamento e o Cashback de 10% na Nickel Lanches?',
    a: 'O pagamento é 100% online pelo site via PIX, Cartão de Crédito ou Cartão de Débito. Clientes logados com o Google ganham 10% OFF na primeira compra (cupom PRIMEIRA10) e, em pedidos a partir de R$ 100 em lanches soltos (sem combos), desbloqueiam 10% de Cashback (10% OFF geral ou Frete Grátis) para a próxima compra.'
  }
];

export default function PassoFundoSeoSection({ onGoToStore }: PassoFundoSeoSectionProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <section
      id="delivery-passo-fundo"
      aria-labelledby="seo-passo-fundo-heading"
      className="bg-[#FCF9F5] border-t border-stone-200 py-14 md:py-20 px-4 md:px-8"
    >
      <div className="max-w-7xl mx-auto space-y-10">
        {/* Cabeçalho Local Passo Fundo */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-100 text-[#4E2A84] text-xs font-black uppercase tracking-wider">
              <MapPin size={14} className="text-[#F28B20]" />
              <span>Delivery em Passo Fundo - RS</span>
            </div>
            <h2
              id="seo-passo-fundo-heading"
              className="text-2xl sm:text-3xl md:text-4xl font-black uppercase tracking-tight text-stone-900 leading-tight"
            >
              O Melhor Xis Artesanal e Cachorro-Quente Prensado de{' '}
              <span className="text-[#F28B20]">Passo Fundo</span>
            </h2>
            <p className="text-sm sm:text-base text-stone-600 font-medium leading-relaxed">
              Procurando onde pedir <strong>xis em Passo Fundo</strong> ou <strong>cachorro-quente prensado</strong> quentinho na hora?
              A <strong>Nickel Lanches</strong> prepara na chapa, direto da <strong>Rua Uruguai, 919 (Bairro Petrópolis)</strong>, os lanches
              autorais mais famosos da cidade — como <strong>Xis Olympus</strong>, <strong>Xis Magma</strong>, <strong>Xis Cemuche</strong>,{' '}
              <strong>Xis Nickel Mix</strong>, <strong>Xis Bomba</strong> e <strong>Filé Prime</strong> — com tele-entrega ágil para todos os bairros.
            </p>

            {/* Links internos semânticos para Google descobrir categorias locais */}
            <nav aria-label="Atalhos do Cardápio Passo Fundo" className="flex flex-wrap gap-2 pt-1">
              <a
                href="/xis-passo-fundo"
                onClick={(e) => {
                  e.preventDefault();
                  window.history.pushState({ view: 'store' }, '', '/xis-passo-fundo');
                  onGoToStore('Xis');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border-2 border-stone-200 hover:border-[#F28B20] text-stone-800 hover:text-[#4E2A84] text-xs font-black uppercase tracking-wide transition-colors shadow-2xs"
              >
                <Utensils size={13} className="text-[#F28B20]" /> Ver Xis em Passo Fundo
              </a>
              <a
                href="/cachorro-quente-passo-fundo"
                onClick={(e) => {
                  e.preventDefault();
                  window.history.pushState({ view: 'store' }, '', '/cachorro-quente-passo-fundo');
                  onGoToStore('Cachorro Quente');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border-2 border-stone-200 hover:border-[#F28B20] text-stone-800 hover:text-[#4E2A84] text-xs font-black uppercase tracking-wide transition-colors shadow-2xs"
              >
                <Sparkles size={13} className="text-[#F28B20]" /> Cachorro-Quente Prensado
              </a>
              <a
                href="/cardapio"
                onClick={(e) => {
                  e.preventDefault();
                  window.history.pushState({ view: 'store' }, '', '/cardapio');
                  onGoToStore('Todos');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4E2A84] hover:bg-[#3d2069] text-white text-xs font-black uppercase tracking-wide transition-colors shadow-sm"
              >
                <Bike size={14} /> Abrir Cardápio Completo
              </a>
            </nav>
          </div>

          {/* Card de Localização NAP Consistente */}
          <div className="lg:col-span-5 bg-white rounded-3xl p-6 border-2 border-stone-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <div>
                <h3 className="text-base font-black uppercase text-[#4E2A84]">
                  Nickel Lanches • Petrópolis
                </h3>
                <p className="text-xs font-bold text-stone-500">Passo Fundo - Rio Grande do Sul</p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black uppercase">
                ★ 4.9 em PF
              </span>
            </div>

            <div className="space-y-3 text-sm text-stone-700 font-medium">
              <div className="flex items-start gap-2.5">
                <MapPin size={18} className="text-[#F28B20] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-stone-900 block">Rua Uruguai, 919 - Bairro Petrópolis</strong>
                  <span className="text-xs text-stone-500">Passo Fundo - RS, CEP 99050-030</span>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock size={18} className="text-[#4E2A84] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-stone-900 block">Terça a Domingo • 18h30 às 22h30</strong>
                  <span className="text-xs text-stone-500">Fechado às segundas-feiras</span>
                </div>
              </div>
            </div>

            <a
              href="https://www.google.com/maps/search/?api=1&query=Rua+Uruguai+919+Petropolis+Passo+Fundo+RS"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
            >
              <MapPin size={14} className="text-[#F28B20]" />
              <span>Ver no Google Maps</span>
              <ExternalLink size={13} />
            </a>
          </div>
        </div>

        {/* Bairros Atendidos em Passo Fundo */}
        <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <h3 className="text-sm sm:text-base font-black uppercase tracking-wide text-stone-900 flex items-center gap-2">
              <Bike size={18} className="text-[#F28B20]" />
              <span>Bairros com Delivery Rápido em Passo Fundo - RS</span>
            </h3>
            <span className="text-xs font-bold text-stone-500">
              Taxa especial no Bairro Petrópolis • Entrega em toda a cidade
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {PASSO_FUNDO_NEIGHBORHOODS.map((bairro) => (
              <button
                key={bairro}
                type="button"
                onClick={() => onGoToStore('Todos')}
                className="px-3 py-1.5 rounded-lg bg-stone-50 hover:bg-orange-50 border border-stone-200 hover:border-[#F28B20] text-stone-700 hover:text-[#4E2A84] text-xs font-bold transition-colors cursor-pointer"
              >
                {bairro}
              </button>
            ))}
          </div>
        </div>

        {/* FAQ Visível (Sincronizado com Schema.org FAQPage) */}
        <div className="space-y-3">
          <h3 className="text-lg sm:text-xl font-black uppercase tracking-tight text-stone-900">
            Perguntas Frequentes — Delivery em Passo Fundo
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {LOCAL_FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 cursor-pointer hover:bg-stone-50 transition-colors"
                  >
                    <span className="font-bold text-sm text-stone-900 leading-snug">{item.q}</span>
                    <ChevronDown
                      size={18}
                      className={`shrink-0 text-[#4E2A84] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 text-xs sm:text-sm text-stone-600 font-medium leading-relaxed border-t border-stone-100 pt-2.5">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
