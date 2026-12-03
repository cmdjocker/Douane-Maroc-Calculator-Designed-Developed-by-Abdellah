import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  Calculator,
  Plus,
  Trash2,
  FileDown,
  RotateCcw,
  Play,
  Info,
  Package,
  TrendingUp,
  Layers,
  Coins,
  RefreshCw
} from 'lucide-react';
import {
  Article,
  Incoterm,
  Regime,
  GlobalLogistics,
  CalculationResult
} from './types';
import {
  calculateCustoms,
  formatCurrency,
  formatDecimal,
  formatRounded,
  sanitizeNumericInput
} from './utils/calculations';
import { generatePDFReport } from './utils/pdfGenerator';
import { DesignationCombobox } from './components/DesignationCombobox';
import { IncotermCalculationDiagram } from './components/IncotermCalculationDiagram';
import { fetchLiveEurMadRate } from './utils/exchangeRate';

interface TabColorTheme {
  active: string;
  inactive: string;
  subActive: string;
  subInactive: string;
  okActive: string;
  okInactive: string;
}

interface IncotermMeta {
  code: Incoterm;
  label: string;
  formula: string;
  description: string;
  showFreight: boolean;
  showAcconage: boolean;
  showAssurance: boolean;
  defaultAssuranceTaux: number;
  defaultRoyaltiesMAD: number;
  defaultFretGlobalEUR: number;
  weightLabel: string;
  theme: TabColorTheme;
}

const INCOTERM_CONFIGS: Record<Incoterm, IncotermMeta> = {
  [Incoterm.FOB]: {
    code: Incoterm.FOB,
    label: 'Free On Board',
    formula: 'VD = (Valeur € × Taux) + Fret + Assurance (0,5% sur CV + Fret) + Acconage',
    description:
      'Le fret maritime, l’assurance et l’acconage sont intégrés à la Valeur en Douane.',
    showFreight: true,
    showAcconage: true,
    showAssurance: true,
    defaultAssuranceTaux: 0.5,
    defaultRoyaltiesMAD: 2300,
    defaultFretGlobalEUR: 0,
    weightLabel: 'Brut (KG)',
    theme: {
      active: 'bg-blue-700 text-white border-blue-700 shadow-sm',
      inactive: 'bg-blue-50/70 text-blue-950 border-blue-200/80 hover:bg-blue-100/70',
      subActive: 'text-blue-100',
      subInactive: 'text-blue-700/75',
      okActive: 'text-amber-200',
      okInactive: 'text-blue-700'
    }
  },
  [Incoterm.CFR]: {
    code: Incoterm.CFR,
    label: 'Cost and Freight',
    formula: 'VD = (Valeur € × Taux) + Assurance (0,5% sur CV) + Acconage · Fret déjà inclus dans CFR',
    description:
      'En mode CFR, le fret est déjà inclus dans la valeur marchandise (non ajouté à la VD), tout en restant saisi, réparti par article et affiché.',
    showFreight: true,
    showAcconage: true,
    showAssurance: true,
    defaultAssuranceTaux: 0.5,
    defaultRoyaltiesMAD: 2300,
    defaultFretGlobalEUR: 3500,
    weightLabel: 'Net (KG)',
    theme: {
      active: 'bg-amber-600 text-white border-amber-600 shadow-sm',
      inactive: 'bg-amber-50/70 text-amber-950 border-amber-200/80 hover:bg-amber-100/70',
      subActive: 'text-amber-100',
      subInactive: 'text-amber-800/75',
      okActive: 'text-white',
      okInactive: 'text-amber-700'
    }
  },
  [Incoterm.CIF]: {
    code: Incoterm.CIF,
    label: 'Cost, Insurance & Freight',
    formula: 'VD = (Valeur € × Taux) + Fret + Assurance (0,5% sur CV + Fret) + Acconage',
    description:
      'Calcul standard avec fret, assurance (0,5% par défaut) et acconage. Laissez le fret à 0 s’il est déjà inclus dans la facture.',
    showFreight: true,
    showAcconage: true,
    showAssurance: true,
    defaultAssuranceTaux: 0.5,
    defaultRoyaltiesMAD: 2300,
    defaultFretGlobalEUR: 0,
    weightLabel: 'Brut (KG)',
    theme: {
      active: 'bg-teal-700 text-white border-teal-700 shadow-sm',
      inactive: 'bg-teal-50/70 text-teal-950 border-teal-200/80 hover:bg-teal-100/70',
      subActive: 'text-teal-100',
      subInactive: 'text-teal-800/75',
      okActive: 'text-amber-200',
      okInactive: 'text-teal-700'
    }
  },
  [Incoterm.DAP]: {
    code: Incoterm.DAP,
    label: 'Delivered at Place',
    formula: 'VD = (Valeur € × Taux) + Fret (si applicable) + Assurance (0,5%) + Acconage',
    description:
      'Livré au lieu convenu. Laissez le fret à 0 s’il est déjà compris dans le prix facture.',
    showFreight: true,
    showAcconage: true,
    showAssurance: true,
    defaultAssuranceTaux: 0.5,
    defaultRoyaltiesMAD: 2300,
    defaultFretGlobalEUR: 0,
    weightLabel: 'Brut (KG)',
    theme: {
      active: 'bg-indigo-700 text-white border-indigo-700 shadow-sm',
      inactive: 'bg-indigo-50/70 text-indigo-950 border-indigo-200/80 hover:bg-indigo-100/70',
      subActive: 'text-indigo-100',
      subInactive: 'text-indigo-700/75',
      okActive: 'text-amber-200',
      okInactive: 'text-indigo-700'
    }
  },
  [Incoterm.EXW]: {
    code: Incoterm.EXW,
    label: 'Ex Works',
    formula: 'VD = (Valeur € × Taux) + Fret / Transport + Assurance (0,5% sur CV + Fret) + Acconage',
    description:
      'Départ usine : tous les frais de transport, assurance et acconage s’ajoutent à la VD.',
    showFreight: true,
    showAcconage: true,
    showAssurance: true,
    defaultAssuranceTaux: 0.5,
    defaultRoyaltiesMAD: 2300,
    defaultFretGlobalEUR: 0,
    weightLabel: 'Brut (KG)',
    theme: {
      active: 'bg-slate-700 text-white border-slate-700 shadow-sm',
      inactive: 'bg-slate-100/80 text-slate-900 border-slate-300/80 hover:bg-slate-200/70',
      subActive: 'text-slate-200',
      subInactive: 'text-slate-600',
      okActive: 'text-amber-300',
      okInactive: 'text-slate-700'
    }
  },
  [Incoterm.DAT]: {
    code: Incoterm.DAT,
    label: 'Delivered at Terminal',
    formula: 'VD = (Valeur € × Taux) + Assurance (Valeur € × Taux × 0,5%) + Acconage (optionnel)',
    description:
      'Rendu au terminal : calcul basé sur la contre-valeur et l’assurance (0,5%), sans fret, avec acconage optionnel (0 par défaut).',
    showFreight: false,
    showAcconage: true,
    showAssurance: true,
    defaultAssuranceTaux: 0.5,
    defaultRoyaltiesMAD: 0,
    defaultFretGlobalEUR: 0,
    weightLabel: 'Brut (KG)',
    theme: {
      active: 'bg-emerald-700 text-white border-emerald-700 shadow-sm',
      inactive: 'bg-emerald-50/70 text-emerald-950 border-emerald-200/80 hover:bg-emerald-100/70',
      subActive: 'text-emerald-100',
      subInactive: 'text-emerald-800/75',
      okActive: 'text-amber-200',
      okInactive: 'text-emerald-700'
    }
  }
};

interface RegimeMeta {
  code: Regime;
  label: string;
  subtitle: string;
  theme: TabColorTheme;
}

const REGIME_CONFIGS: Record<Regime, RegimeMeta> = {
  [Regime.ONLY_023]: {
    code: Regime.ONLY_023,
    label: 'DUM 023',
    subtitle: 'Mise à la consommation unique',
    theme: {
      active: 'bg-sky-700 text-white border-sky-700 shadow-sm',
      inactive: 'bg-sky-50/70 text-sky-950 border-sky-200/80 hover:bg-sky-100/70',
      subActive: 'text-sky-100',
      subInactive: 'text-sky-800/75',
      okActive: 'text-amber-200',
      okInactive: 'text-sky-700'
    }
  },
  [Regime.ONLY_311]: {
    code: Regime.ONLY_311,
    label: 'DUM 311 (AT)',
    subtitle: 'Admission temporaire seule (sans 023)',
    theme: {
      active: 'bg-emerald-700 text-white border-emerald-700 shadow-sm',
      inactive: 'bg-emerald-50/70 text-emerald-950 border-emerald-200/80 hover:bg-emerald-100/70',
      subActive: 'text-emerald-100',
      subInactive: 'text-emerald-800/75',
      okActive: 'text-amber-200',
      okInactive: 'text-emerald-700'
    }
  },
  [Regime.MIXED_312]: {
    code: Regime.MIXED_312,
    label: '023 + 312 (AT)',
    subtitle: 'Consommation + AT Emballage',
    theme: {
      active: 'bg-violet-700 text-white border-violet-700 shadow-sm',
      inactive: 'bg-violet-50/70 text-violet-950 border-violet-200/80 hover:bg-violet-100/70',
      subActive: 'text-violet-100',
      subInactive: 'text-violet-800/75',
      okActive: 'text-amber-200',
      okInactive: 'text-violet-700'
    }
  },
  [Regime.MIXED_311]: {
    code: Regime.MIXED_311,
    label: '023 + 311 (AT)',
    subtitle: 'Consommation + Admission temporaire',
    theme: {
      active: 'bg-cyan-700 text-white border-cyan-700 shadow-sm',
      inactive: 'bg-cyan-50/70 text-cyan-950 border-cyan-200/80 hover:bg-cyan-100/70',
      subActive: 'text-cyan-100',
      subInactive: 'text-cyan-800/75',
      okActive: 'text-amber-200',
      okInactive: 'text-cyan-700'
    }
  }
};

const INCOTERM_ORDER: Incoterm[] = [
  Incoterm.FOB,
  Incoterm.CFR,
  Incoterm.CIF,
  Incoterm.DAP,
  Incoterm.EXW,
  Incoterm.DAT
];

const REGIME_ORDER: Regime[] = [
  Regime.MIXED_312,
  Regime.ONLY_023,
  Regime.ONLY_311,
  Regime.MIXED_311
];

const SAVED_PRODUCTS_STORAGE_KEY = 'douane_maroc_saved_designations_v2';
const LEGACY_SAVED_PRODUCTS_STORAGE_KEY = 'douane_maroc_saved_designations_v1';

const DEFAULT_PRODUCTS: string[] = [
  'ANCHOIS EN SAUMURE',
  'ANCHOIS FRAIS',
  'CREVETTES NON DECORTIQUEES FRAIS',
  'CREVETTES NON DECORTIQUEES CONGELES',
  'CAISSES EN P.V.C',
  'PALETTES EN P.V.C',
  'PALETTES EN BOIS',
  'FUTS EN PLATSIQUES',
  'SEAUX',
  'BANDEJAS',
  'SACS EN PLASTIQUES',
  'BOBINAS',
  'CARTONS',
  'CONSERVATEUR',
  'ACIDE CITRIQUE'
];

const createInitialArticle = (id: number): Article => ({
  id,
  designation: '',
  poidsBrut: 0,
  poidsNet: 0,
  valeurEUR: 0,
  fretEUR: 0
});

interface RegimeFormState {
  logistics: GlobalLogistics;
  articles023: Article[];
  articlesAT: Article[];
  rawInputs: Record<string, string>;
  result: CalculationResult | null;
}

const getAutoNetKgForCFR = (designation: string, valeurEUR: number): number | null => {
  const normalized = designation.trim().toUpperCase().replace(/\s+/g, ' ');
  if (!normalized) return null;

  if (
    normalized.includes('CAISSES EN P.V.C') ||
    normalized.includes('CAISSES EN PVC') ||
    normalized.includes('CAISSES EN PCV') ||
    normalized.includes('CAISSE EN P.V.C') ||
    normalized.includes('CAISSE EN PVC') ||
    normalized.includes('CAISSE EN PCV')
  ) {
    return Number(((valeurEUR || 0) * 2).toFixed(2));
  }

  if (
    normalized.includes('PALETTES EN P.V.C') ||
    normalized.includes('PALETTES EN PVC') ||
    normalized.includes('PALETTES EN PCV') ||
    normalized.includes('PALETTE EN P.V.C') ||
    normalized.includes('PALETTE EN PVC') ||
    normalized.includes('PALETTE EN PCV')
  ) {
    return Number((((valeurEUR || 0) / 12) * 25).toFixed(2));
  }

  return null;
};

const formatAutoInputValue = (val: number): string => {
  if (!val) return '';
  return Number.isInteger(val) ? val.toString() : val.toFixed(2).replace('.', ',');
};

const createInitialRegimeState = (
  incoterm: Incoterm,
  tauxEurMad: number = 0,
  regime?: Regime
): RegimeFormState => {
  const cfg = INCOTERM_CONFIGS[incoterm];
  const defaultFretEUR = cfg.defaultFretGlobalEUR;
  const defaultFretMAD = Number((defaultFretEUR * tauxEurMad).toFixed(3));
  const defaultArticlesAT =
    incoterm === Incoterm.CFR && regime === Regime.MIXED_312
      ? [
          { ...createInitialArticle(1), designation: 'CAISSES EN P.V.C' },
          { ...createInitialArticle(2), designation: 'PALETTES EN P.V.C' }
        ]
      : [createInitialArticle(1)];

  return {
    logistics: {
      fretGlobalEUR: defaultFretEUR,
      fretGlobalMAD: defaultFretMAD,
      assuranceTaux: cfg.defaultAssuranceTaux,
      royaltiesMAD: cfg.defaultRoyaltiesMAD,
      tauxEurMad
    },
    articles023: [createInitialArticle(1)],
    articlesAT: defaultArticlesAT,
    rawInputs: {
      'log-royaltiesMAD': cfg.defaultRoyaltiesMAD.toString(),
      'log-assuranceTaux': cfg.defaultAssuranceTaux.toString().replace('.', ','),
      'log-fretGlobalEUR': defaultFretEUR.toString(),
      'log-fretGlobalMAD': defaultFretMAD.toString().replace('.', ',')
    },
    result: null
  };
};

const createInitialIncotermRegimes = (
  incoterm: Incoterm,
  tauxEurMad: number = 0
): Record<Regime, RegimeFormState> => ({
  [Regime.ONLY_023]: createInitialRegimeState(incoterm, tauxEurMad, Regime.ONLY_023),
  [Regime.ONLY_311]: createInitialRegimeState(incoterm, tauxEurMad, Regime.ONLY_311),
  [Regime.MIXED_312]: createInitialRegimeState(incoterm, tauxEurMad, Regime.MIXED_312),
  [Regime.MIXED_311]: createInitialRegimeState(incoterm, tauxEurMad, Regime.MIXED_311)
});

interface ArticleTableCardProps {
  type: '023' | 'AT';
  title: string;
  list: Article[];
  config: IncotermMeta;
  totalGlobalPb: number;
  logistics: GlobalLogistics;
  rawInputs: Record<string, string>;
  autoFretById: Record<number, number>;
  savedProducts: string[];
  onRemoveSavedProduct: (product: string) => void;
  onUpdate: (type: '023' | 'AT', id: number, field: keyof Article, value: string) => void;
  onRemove: (type: '023' | 'AT', id: number) => void;
  onAdd: (type: '023' | 'AT') => void;
}

const ArticleTableCard: React.FC<ArticleTableCardProps> = ({
  type,
  title,
  list,
  config,
  totalGlobalPb,
  logistics,
  rawInputs,
  autoFretById,
  savedProducts,
  onRemoveSavedProduct,
  onUpdate,
  onRemove,
  onAdd
}) => {
  const isAT = type === 'AT';
  const isDAT = config.code === Incoterm.DAT;
  const [focusedFretId, setFocusedFretId] = useState<number | null>(null);

  return (
    <section className="bg-white border border-slate-200 rounded-xl">
      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 rounded-t-xl flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          {isAT ? (
            <TrendingUp className="w-4 h-4 text-emerald-700 shrink-0" />
          ) : (
            <Layers className="w-4 h-4 text-blue-900 shrink-0" />
          )}
          <h3 className="text-sm font-bold text-slate-900 truncate">{title}</h3>
          <span className="text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap">
            · {list.length} {list.length > 1 ? 'articles' : 'article'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onAdd(type)}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isAT
              ? 'bg-emerald-700 hover:bg-emerald-800'
              : 'bg-blue-900 hover:bg-blue-800'
          }`}
        >
          <Plus className="w-3.5 h-3.5" />
          Ajouter article
        </button>
      </div>

      <div className="divide-y divide-slate-100">
        {list.map((art, idx) => {
          const cvMAD = (art.valeurEUR || 0) * (logistics.tauxEurMad || 0);
          const assuranceArt = cvMAD * ((logistics.assuranceTaux || 0) / 100);
          const acconageArt =
            config.showAcconage && totalGlobalPb > 0
              ? (logistics.royaltiesMAD / totalGlobalPb) * (art.poidsBrut || 0)
              : 0;
          const vdDatPreview = cvMAD + assuranceArt + acconageArt;

          return (
            <div
              key={art.id}
              className="p-4 hover:bg-slate-50/60 transition-colors"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className={isDAT ? 'md:col-span-4' : config.showFreight ? 'md:col-span-3' : 'md:col-span-4'}>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    Désignation #{idx + 1}
                  </label>
                  <DesignationCombobox
                    value={art.designation || ''}
                    savedProducts={savedProducts}
                    onChange={val => onUpdate(type, art.id, 'designation', val)}
                    onRemoveSavedProduct={onRemoveSavedProduct}
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor={`valeur-${type}-${art.id}`}
                    className="block text-xs font-medium text-slate-500 mb-1"
                  >
                    Valeur (€)
                  </label>
                  <input
                    id={`valeur-${type}-${art.id}`}
                    type="text"
                    inputMode="decimal"
                    value={rawInputs[`${type}-${art.id}-valeurEUR`] ?? (art.valeurEUR ? art.valeurEUR.toString() : '')}
                    onChange={e => onUpdate(type, art.id, 'valeurEUR', e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Tab' && !e.shiftKey && config.code === Incoterm.CFR) {
                        const normalized = (art.designation || '')
                          .trim()
                          .toUpperCase()
                          .replace(/\s+/g, ' ');
                        const isCaisses =
                          normalized.includes('CAISSES EN P.V.C') ||
                          normalized.includes('CAISSES EN PVC') ||
                          normalized.includes('CAISSES EN PCV') ||
                          normalized.includes('CAISSE EN P.V.C') ||
                          normalized.includes('CAISSE EN PVC') ||
                          normalized.includes('CAISSE EN PCV');
                        if (isCaisses) {
                          const isPaletteItem = (item: Article) => {
                            const n = (item.designation || '')
                              .trim()
                              .toUpperCase()
                              .replace(/\s+/g, ' ');
                            return (
                              n.includes('PALETTES EN P.V.C') ||
                              n.includes('PALETTES EN PVC') ||
                              n.includes('PALETTES EN PCV') ||
                              n.includes('PALETTE EN P.V.C') ||
                              n.includes('PALETTE EN PVC') ||
                              n.includes('PALETTE EN PCV')
                            );
                          };
                          const targetPalette =
                            list.slice(idx + 1).find(isPaletteItem) || list.find(isPaletteItem);
                          if (targetPalette) {
                            const targetInput = document.getElementById(
                              `valeur-${type}-${targetPalette.id}`
                            ) as HTMLInputElement | null;
                            if (targetInput) {
                              e.preventDefault();
                              targetInput.focus();
                              targetInput.select();
                            }
                          }
                        }
                      }
                    }}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-slate-900 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/10"
                    placeholder="0,00"
                  />
                </div>

                {config.showFreight && (() => {
                  const fretKey = `${type}-${art.id}-fretEUR`;
                  const rawManual = rawInputs[fretKey] ?? '';
                  const isManualFret = rawManual.trim() !== '' && (art.fretEUR || 0) > 0;
                  const autoFret = autoFretById[art.id] ?? 0;
                  const isFretFocused = focusedFretId === art.id;
                  const fretInputValue =
                    isManualFret || isFretFocused
                      ? rawManual
                      : autoFret > 0
                        ? autoFret.toFixed(2).replace('.', ',')
                        : '';

                  return (
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-slate-500 mb-1">
                        Fret (€)
                        {isManualFret ? (
                          <span className="ml-1 text-[10px] text-amber-700 font-semibold">· Manuel</span>
                        ) : autoFret > 0 ? (
                          <span className="ml-1 text-[10px] text-blue-700 font-semibold">· Auto</span>
                        ) : null}
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={fretInputValue}
                        onFocus={() => setFocusedFretId(art.id)}
                        onBlur={() => setFocusedFretId(null)}
                        onChange={e => onUpdate(type, art.id, 'fretEUR', e.target.value)}
                        className={`w-full border rounded-lg px-3 py-2 text-sm font-mono tabular-nums outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/10 ${
                          !isManualFret && autoFret > 0
                            ? 'bg-blue-50/40 border-blue-200 text-blue-950 font-medium'
                            : 'bg-white border-slate-200 text-slate-900'
                        }`}
                        placeholder={autoFret > 0 ? autoFret.toFixed(2).replace('.', ',') : 'Auto'}
                      />
                    </div>
                  );
                })()}

                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    {config.weightLabel}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={rawInputs[`${type}-${art.id}-poidsBrut`] ?? (art.poidsBrut ? art.poidsBrut.toString() : '')}
                    onChange={e => onUpdate(type, art.id, 'poidsBrut', e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-slate-900 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/10"
                    placeholder="0"
                  />
                </div>

                {isDAT && (logistics.royaltiesMAD || 0) <= 0 ? (
                  <div className="md:col-span-3">
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      Assurance {formatDecimal(logistics.assuranceTaux, 2)}% · VD Estimée
                    </label>
                    <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-slate-700 flex items-center justify-between gap-2">
                      <span>{formatDecimal(assuranceArt, 3)} DH</span>
                      <span className="font-semibold text-blue-900">{formatRounded(vdDatPreview)} DH</span>
                    </div>
                  </div>
                ) : (
                  <div className={config.showFreight ? 'md:col-span-2' : 'md:col-span-3'}>
                    <label className="block text-xs font-medium text-emerald-700 mb-1">
                      Acconage (DH)
                    </label>
                    <div className="bg-emerald-50/60 border border-emerald-200 rounded-lg px-3 py-2 text-sm font-mono tabular-nums font-medium text-emerald-800 truncate">
                      {formatDecimal(acconageArt, 3)} DH
                    </div>
                  </div>
                )}

                <div className="md:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onRemove(type, art.id)}
                    disabled={list.length <= 1}
                    className="p-2 text-slate-400 hover:text-rose-600 disabled:opacity-30 disabled:pointer-events-none rounded-lg transition-colors cursor-pointer"
                    title="Supprimer l'article"
                    aria-label="Supprimer l'article"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

const App: React.FC = () => {
  const [activeIncoterm, setActiveIncoterm] = useState<Incoterm | null>(null);
  const [activeRegimeByIncoterm, setActiveRegimeByIncoterm] = useState<
    Record<Incoterm, Regime | null>
  >({
    [Incoterm.FOB]: null,
    [Incoterm.CFR]: null,
    [Incoterm.CIF]: null,
    [Incoterm.DAP]: null,
    [Incoterm.EXW]: null,
    [Incoterm.DAT]: null
  });

  // Taux de change Global EUR / MAD : vide par défaut et saisi obligatoirement par l'utilisateur
  const [globalTauxInput, setGlobalTauxInput] = useState<string>('');
  const [isFetchingRate, setIsFetchingRate] = useState(false);
  const [rateMeta, setRateMeta] = useState<{ dateLabel: string; source: string } | null>(null);
  const [rateError, setRateError] = useState<string | null>(null);
  const [tauxValidationError, setTauxValidationError] = useState<string | null>(null);

  const globalTauxEurMad = useMemo(
    () => sanitizeNumericInput(globalTauxInput),
    [globalTauxInput]
  );

  const [tabStates, setTabStates] = useState<Record<Incoterm, Record<Regime, RegimeFormState>>>(() => ({
    [Incoterm.FOB]: createInitialIncotermRegimes(Incoterm.FOB, 0),
    [Incoterm.CFR]: createInitialIncotermRegimes(Incoterm.CFR, 0),
    [Incoterm.CIF]: createInitialIncotermRegimes(Incoterm.CIF, 0),
    [Incoterm.DAP]: createInitialIncotermRegimes(Incoterm.DAP, 0),
    [Incoterm.EXW]: createInitialIncotermRegimes(Incoterm.EXW, 0),
    [Incoterm.DAT]: createInitialIncotermRegimes(Incoterm.DAT, 0)
  }));

  const [savedProducts, setSavedProducts] = useState<string[]>(() => {
    try {
      const rawV2 = localStorage.getItem(SAVED_PRODUCTS_STORAGE_KEY);
      if (rawV2) {
        const parsed = JSON.parse(rawV2);
        if (Array.isArray(parsed)) {
          return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
        }
      }

      const merged: string[] = [...DEFAULT_PRODUCTS];
      const rawV1 = localStorage.getItem(LEGACY_SAVED_PRODUCTS_STORAGE_KEY);
      if (rawV1) {
        const parsedV1 = JSON.parse(rawV1);
        if (Array.isArray(parsedV1)) {
          for (const item of parsedV1) {
            if (typeof item === 'string' && item.trim().length > 0) {
              const trimmed = item.trim();
              if (!merged.some(p => p.toLowerCase() === trimmed.toLowerCase())) {
                merged.unshift(trimmed);
              }
            }
          }
        }
      }
      return merged;
    } catch {
      return [...DEFAULT_PRODUCTS];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_PRODUCTS_STORAGE_KEY, JSON.stringify(savedProducts));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedProducts]);

  const activeRegime = activeIncoterm ? activeRegimeByIncoterm[activeIncoterm] : null;
  const currentTab =
    activeIncoterm && activeRegime ? tabStates[activeIncoterm][activeRegime] : null;
  const config = activeIncoterm ? INCOTERM_CONFIGS[activeIncoterm] : null;
  const regimeConfig = activeRegime ? REGIME_CONFIGS[activeRegime] : null;

  const logistics = currentTab?.logistics ?? {
    fretGlobalEUR: 0,
    fretGlobalMAD: 0,
    assuranceTaux: 0.5,
    royaltiesMAD: 2300,
    tauxEurMad: globalTauxEurMad
  };
  const articles023 = currentTab?.articles023 ?? [];
  const articlesAT = currentTab?.articlesAT ?? [];
  const rawInputs = currentTab?.rawInputs ?? {};
  const result = currentTab?.result ?? null;

  const has023 = activeRegime !== null && activeRegime !== Regime.ONLY_311;
  const hasAT = activeRegime !== null && activeRegime !== Regime.ONLY_023;
  const isCFR = activeIncoterm === Incoterm.CFR;
  const isDAT = activeIncoterm === Incoterm.DAT;
  const isCIF = activeIncoterm === Incoterm.CIF;

  const totalGlobalPb = useMemo(() => {
    const pb023 = has023 ? articles023.reduce((sum, a) => sum + (a.poidsBrut || 0), 0) : 0;
    const pbAT = hasAT ? articlesAT.reduce((sum, a) => sum + (a.poidsBrut || 0), 0) : 0;
    return pb023 + pbAT;
  }, [articles023, articlesAT, has023, hasAT]);

  const { autoFretById023, autoFretByIdAT } = useMemo(() => {
    const map023: Record<number, number> = {};
    const mapAT: Record<number, number> = {};
    if (!config?.showFreight || !activeRegime) {
      return { autoFretById023: map023, autoFretByIdAT: mapAT };
    }

    const effectiveFretGlobalEUR =
      (logistics.fretGlobalEUR || 0) > 0
        ? logistics.fretGlobalEUR
        : globalTauxEurMad > 0 && (logistics.fretGlobalMAD || 0) > 0
          ? logistics.fretGlobalMAD / globalTauxEurMad
          : 0;

    const list023 = has023 ? articles023 : [];
    const listAT = hasAT ? articlesAT : [];
    const allActive = [...list023, ...listAT];

    const manualSumEUR = allActive.reduce(
      (sum, a) => sum + (a.fretEUR && a.fretEUR > 0 ? a.fretEUR : 0),
      0
    );
    const remainingFretEUR = Math.max(0, effectiveFretGlobalEUR - manualSumEUR);
    const totalPbAuto = allActive
      .filter(a => !(a.fretEUR && a.fretEUR > 0))
      .reduce((sum, a) => sum + (a.poidsBrut || 0), 0);

    for (const a of list023) {
      if (!(a.fretEUR && a.fretEUR > 0) && totalPbAuto > 0 && (a.poidsBrut || 0) > 0) {
        map023[a.id] = remainingFretEUR * ((a.poidsBrut || 0) / totalPbAuto);
      } else {
        map023[a.id] = 0;
      }
    }

    for (const a of listAT) {
      if (!(a.fretEUR && a.fretEUR > 0) && totalPbAuto > 0 && (a.poidsBrut || 0) > 0) {
        mapAT[a.id] = remainingFretEUR * ((a.poidsBrut || 0) / totalPbAuto);
      } else {
        mapAT[a.id] = 0;
      }
    }

    return { autoFretById023: map023, autoFretByIdAT: mapAT };
  }, [
    activeRegime,
    articles023,
    articlesAT,
    config?.showFreight,
    globalTauxEurMad,
    has023,
    hasAT,
    logistics.fretGlobalEUR,
    logistics.fretGlobalMAD
  ]);

  const persistUsedDesignations = useCallback((items: Article[]) => {
    const newNames = items
      .map(item => (item.designation || '').trim())
      .filter(name => name.length > 0);
    if (newNames.length === 0) return;

    setSavedProducts(prev => {
      const merged = [...prev];
      for (const name of newNames) {
        const existingIdx = merged.findIndex(p => p.toLowerCase() === name.toLowerCase());
        if (existingIdx !== -1) {
          merged.splice(existingIdx, 1);
        }
        merged.unshift(name);
      }
      return merged;
    });
  }, []);

  const handleRemoveSavedProduct = useCallback((product: string) => {
    setSavedProducts(prev => prev.filter(p => p.toLowerCase() !== product.toLowerCase()));
  }, []);

  const updateRegimeState = useCallback(
    (incoterm: Incoterm, regime: Regime, updater: (prev: RegimeFormState) => RegimeFormState) => {
      setTabStates(prev => {
        const nextRegimeState = updater(prev[incoterm][regime]);
        nextRegimeState.logistics = {
          ...nextRegimeState.logistics,
          tauxEurMad: globalTauxEurMad
        };
        if (nextRegimeState.result !== null && globalTauxEurMad > 0) {
          nextRegimeState.result = calculateCustoms(
            nextRegimeState.articles023,
            regime,
            incoterm,
            nextRegimeState.logistics,
            nextRegimeState.articlesAT
          );
        }
        return {
          ...prev,
          [incoterm]: {
            ...prev[incoterm],
            [regime]: nextRegimeState
          }
        };
      });
    },
    [globalTauxEurMad]
  );

  const handleGlobalTauxChange = useCallback((rawValue: string) => {
    setGlobalTauxInput(rawValue);
    setRateError(null);
    const nextTaux = sanitizeNumericInput(rawValue);
    if (nextTaux > 0) {
      setTauxValidationError(null);
    }

    setTabStates(prev => {
      const next = { ...prev };
      for (const inc of INCOTERM_ORDER) {
        const nextRegimes = { ...prev[inc] };
        for (const reg of REGIME_ORDER) {
          const tab = prev[inc][reg];
          const madVal = Number(((tab.logistics.fretGlobalEUR || 0) * nextTaux).toFixed(3));
          const updatedLogistics: GlobalLogistics = {
            ...tab.logistics,
            tauxEurMad: nextTaux,
            fretGlobalMAD: madVal
          };
          const updatedRawInputs = {
            ...tab.rawInputs,
            'log-fretGlobalMAD': madVal.toString().replace('.', ',')
          };
          const updatedResult =
            tab.result !== null && nextTaux > 0
              ? calculateCustoms(tab.articles023, reg, inc, updatedLogistics, tab.articlesAT)
              : tab.result;

          nextRegimes[reg] = {
            ...tab,
            logistics: updatedLogistics,
            rawInputs: updatedRawInputs,
            result: updatedResult
          };
        }
        next[inc] = nextRegimes;
      }
      return next;
    });
  }, []);

  const handleFetchDailyRate = useCallback(async () => {
    setIsFetchingRate(true);
    setRateError(null);
    try {
      const live = await fetchLiveEurMadRate();
      const formatted = live.rate.toFixed(4).replace('.', ',');
      handleGlobalTauxChange(formatted);
      setRateMeta({ dateLabel: live.dateLabel, source: live.source });
    } catch {
      setRateError('Connexion impossible pour récupérer le taux du jour.');
    } finally {
      setIsFetchingRate(false);
    }
  }, [handleGlobalTauxChange]);

  const handleCalculate = useCallback(() => {
    if (globalTauxEurMad <= 0) {
      setTauxValidationError('Veuillez obligatoirement saisir le Taux de change (EUR / MAD) avant de calculer.');
      document.getElementById('global-taux-eur-mad')?.focus();
      return;
    }
    if (!activeIncoterm || !activeRegime || !currentTab) return;

    setTauxValidationError(null);
    const activeArticles = [
      ...(has023 ? currentTab.articles023 : []),
      ...(hasAT ? currentTab.articlesAT : [])
    ];
    persistUsedDesignations(activeArticles);

    setTabStates(prev => {
      const tab = prev[activeIncoterm][activeRegime];
      const syncedLogistics = { ...tab.logistics, tauxEurMad: globalTauxEurMad };
      const calculated = calculateCustoms(
        tab.articles023,
        activeRegime,
        activeIncoterm,
        syncedLogistics,
        tab.articlesAT
      );
      return {
        ...prev,
        [activeIncoterm]: {
          ...prev[activeIncoterm],
          [activeRegime]: { ...tab, logistics: syncedLogistics, result: calculated }
        }
      };
    });
  }, [activeIncoterm, activeRegime, currentTab, globalTauxEurMad, has023, hasAT, persistUsedDesignations]);

  const handleReset = useCallback(() => {
    if (!activeIncoterm || !activeRegime) return;
    setTabStates(prev => ({
      ...prev,
      [activeIncoterm]: {
        ...prev[activeIncoterm],
        [activeRegime]: createInitialRegimeState(activeIncoterm, globalTauxEurMad, activeRegime)
      }
    }));
  }, [activeIncoterm, activeRegime, globalTauxEurMad]);

  const setActiveRegime = (nextRegime: Regime) => {
    if (!activeIncoterm) return;
    setActiveRegimeByIncoterm(prev => ({ ...prev, [activeIncoterm]: nextRegime }));
  };

  const addArticle = (type: '023' | 'AT') => {
    if (!activeIncoterm || !activeRegime) return;
    updateRegimeState(activeIncoterm, activeRegime, prev => {
      const list = type === '023' ? prev.articles023 : prev.articlesAT;
      const nextId = list.length > 0 ? Math.max(...list.map(a => a.id)) + 1 : 1;
      const updatedList = [...list, createInitialArticle(nextId)];
      return type === '023'
        ? { ...prev, articles023: updatedList }
        : { ...prev, articlesAT: updatedList };
    });
  };

  const removeArticle = (type: '023' | 'AT', id: number) => {
    if (!activeIncoterm || !activeRegime) return;
    updateRegimeState(activeIncoterm, activeRegime, prev => {
      const list = type === '023' ? prev.articles023 : prev.articlesAT;
      if (list.length <= 1) return prev;
      const updatedList = list.filter(a => a.id !== id);
      return type === '023'
        ? { ...prev, articles023: updatedList }
        : { ...prev, articlesAT: updatedList };
    });
  };

  const updateArticle = (
    type: '023' | 'AT',
    id: number,
    field: keyof Article,
    value: string
  ) => {
    if (!activeIncoterm || !activeRegime) return;
    const inputKey = `${type}-${id}-${field}`;
    updateRegimeState(activeIncoterm, activeRegime, prev => {
      const list = type === '023' ? prev.articles023 : prev.articlesAT;
      const nextRawInputs = { ...prev.rawInputs, [inputKey]: value };
      const updatedList = list.map(a => {
        if (a.id !== id) return a;

        const nextArticle: Article =
          field === 'designation'
            ? { ...a, designation: value }
            : { ...a, [field]: sanitizeNumericInput(value) };

        if (
          activeIncoterm === Incoterm.CFR &&
          (field === 'designation' || field === 'valeurEUR')
        ) {
          const autoNetKg = getAutoNetKgForCFR(
            nextArticle.designation || '',
            nextArticle.valeurEUR || 0
          );
          if (autoNetKg !== null) {
            nextArticle.poidsBrut = autoNetKg;
            nextRawInputs[`${type}-${id}-poidsBrut`] = formatAutoInputValue(autoNetKg);
          }
        }

        return nextArticle;
      });

      return type === '023'
        ? { ...prev, rawInputs: nextRawInputs, articles023: updatedList }
        : { ...prev, rawInputs: nextRawInputs, articlesAT: updatedList };
    });
  };

  const updateLogistics = (field: keyof GlobalLogistics, rawValue: string) => {
    if (!activeIncoterm || !activeRegime) return;
    const inputKey = `log-${field}`;
    const val = sanitizeNumericInput(rawValue);

    updateRegimeState(activeIncoterm, activeRegime, prev => {
      const nextInputs = { ...prev.rawInputs, [inputKey]: rawValue };
      const nextLogistics = { ...prev.logistics, tauxEurMad: globalTauxEurMad, [field]: val };

      if (field === 'fretGlobalEUR') {
        const madVal = Number((val * globalTauxEurMad).toFixed(3));
        nextLogistics.fretGlobalMAD = madVal;
        nextInputs['log-fretGlobalMAD'] = madVal.toString().replace('.', ',');
      } else if (field === 'fretGlobalMAD') {
        const eurVal =
          globalTauxEurMad > 0
            ? Number((val / globalTauxEurMad).toFixed(2))
            : 0;
        nextLogistics.fretGlobalEUR = eurVal;
        nextInputs['log-fretGlobalEUR'] = eurVal.toString().replace('.', ',');
      }

      return {
        ...prev,
        rawInputs: nextInputs,
        logistics: nextLogistics
      };
    });
  };

  const atLabelShort = activeRegime === Regime.MIXED_312 ? 'DUM 312 (AT)' : 'DUM 311 (AT)';
  const isTauxValid = globalTauxEurMad > 0;
  const isReadyToCalculate = Boolean(activeIncoterm && activeRegime);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: clean single-row bar */}
      <header className="bg-[#1e3a8a] text-white border-b border-blue-950/30 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
            <Calculator className="w-5 h-5 text-amber-400 shrink-0" />
            <span className="text-base font-bold tracking-tight">
              Douane Maroc Calculator
            </span>
          </div>

          <nav
            aria-label="Incoterms"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-blue-100"
          >
            {INCOTERM_ORDER.map(inc => (
              <button
                key={inc}
                type="button"
                onClick={() => setActiveIncoterm(inc)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeIncoterm === inc
                    ? 'border-amber-400 text-white font-semibold'
                    : 'border-transparent text-blue-200 hover:text-white'
                }`}
              >
                {inc}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                result &&
                activeRegime &&
                activeIncoterm &&
                generatePDFReport(result, activeRegime, activeIncoterm)
              }
              disabled={!result || !activeRegime || !activeIncoterm}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-40 disabled:pointer-events-none transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              Exporter PDF
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-6 py-8 flex-1 space-y-6">
        {/* Global Exchange Rate Bar (mandatory user input, shared across all Incoterms & Régimes) */}
        <section
          aria-label="Taux de change global"
          className={`bg-white border rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            tauxValidationError ? 'border-rose-400 ring-2 ring-rose-500/15' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 shrink-0">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <label
                htmlFor="global-taux-eur-mad"
                className="flex items-center gap-2 text-sm font-bold text-slate-900"
              >
                <span>Taux de change Global (EUR / MAD)</span>
                <span className="text-[11px] font-semibold text-rose-600">* Obligatoire</span>
              </label>
              <p className="text-xs text-slate-500">
                Saisissez le taux de change applicable à tous les onglets Incoterms · conservé lors du changement d’onglet.
                {rateMeta && (
                  <span className="ml-1.5 text-emerald-700 font-medium">
                    · Taux du {rateMeta.dateLabel} ({rateMeta.source})
                  </span>
                )}
              </p>
              {tauxValidationError && (
                <p className="text-xs font-medium text-rose-600 mt-1">{tauxValidationError}</p>
              )}
              {rateError && (
                <p className="text-xs text-rose-600 mt-0.5">{rateError}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="relative w-44">
              <input
                id="global-taux-eur-mad"
                type="text"
                inputMode="decimal"
                value={globalTauxInput}
                onChange={e => handleGlobalTauxChange(e.target.value)}
                className={`w-full rounded-lg pl-3.5 pr-12 py-2.5 text-base font-mono tabular-nums font-bold text-slate-900 outline-none border focus:border-blue-700 focus:ring-2 focus:ring-blue-700/10 ${
                  tauxValidationError
                    ? 'bg-rose-50/40 border-rose-400'
                    : isTauxValid
                      ? 'bg-amber-50/40 border-amber-300'
                      : 'bg-white border-amber-400'
                }`}
                placeholder="Ex: 10,85"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono font-semibold text-slate-500 pointer-events-none">
                MAD
              </span>
            </div>

            <button
              type="button"
              onClick={handleFetchDailyRate}
              disabled={isFetchingRate}
              className="px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetchingRate ? 'animate-spin' : ''}`} />
              {isFetchingRate ? 'Chargement...' : 'Taux du jour'}
            </button>
          </div>
        </section>

        {/* Level 1: Incoterm Tabs + Level 2: Régime Douanier Sub-Tabs under selected Incoterm */}
        <section aria-label="Sélection de l'Incoterm et du Régime" className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              {config && regimeConfig ? (
                <>
                  <h1 className="text-lg font-bold text-slate-900">
                    {config.code} ({config.label}) · {regimeConfig.label}
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {config.description}
                  </p>
                </>
              ) : config ? (
                <>
                  <h1 className="text-lg font-bold text-slate-900">
                    {config.code} ({config.label}) · <span className="text-amber-700">Sélectionnez un Régime Douanier</span>
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {config.description}
                  </p>
                </>
              ) : (
                <>
                  <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <span>Sélection de l’Incoterm</span>
                    <span className="text-xs font-semibold text-rose-600">* Obligatoire</span>
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Veuillez choisir un Incoterm ci-dessous, puis sélectionner le Régime Douanier.
                  </p>
                </>
              )}
            </div>
            {config && (
              <div className="text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                {config.formula}
              </div>
            )}
          </div>

          {/* Incoterm Tab Bar (none selected by default) */}
          <div
            role="tablist"
            aria-label="Onglets Incoterms"
            className="grid grid-cols-3 sm:grid-cols-6 gap-2.5"
          >
            {INCOTERM_ORDER.map(inc => {
              const item = INCOTERM_CONFIGS[inc];
              const isSelected = activeIncoterm === inc;
              const anyResultInIncoterm = REGIME_ORDER.some(
                reg => tabStates[inc][reg].result !== null
              );
              return (
                <button
                  key={inc}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  onClick={() => setActiveIncoterm(inc)}
                  className={`px-3.5 py-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                    isSelected ? item.theme.active : item.theme.inactive
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-sm font-bold tracking-tight whitespace-nowrap">
                      {item.code}
                    </span>
                    {anyResultInIncoterm && (
                      <span
                        className={`text-[11px] font-mono font-semibold ${
                          isSelected ? item.theme.okActive : item.theme.okInactive
                        }`}
                      >
                        OK
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-xs truncate mt-0.5 ${
                      isSelected ? item.theme.subActive : item.theme.subInactive
                    }`}
                  >
                    {item.label}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Régime Douanier Sub-Tabs under active Incoterm (023 + 312 first, none selected by default) */}
          {activeIncoterm && (
            <div className="pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700 flex items-center gap-2">
                  <span>Régime Douanier — {activeIncoterm}</span>
                  {!activeRegime && (
                    <span className="text-[11px] font-semibold text-rose-600">* Obligatoire</span>
                  )}
                </span>
                <span className="text-xs text-slate-400">
                  {regimeConfig ? regimeConfig.subtitle : 'Choisissez le régime douanier'}
                </span>
              </div>
              <div
                role="tablist"
                aria-label={`Régimes douaniers pour ${activeIncoterm}`}
                className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
              >
                {REGIME_ORDER.map(reg => {
                  const regMeta = REGIME_CONFIGS[reg];
                  const isSelected = activeRegime === reg;
                  const hasRegResult = tabStates[activeIncoterm][reg].result !== null;
                  return (
                    <button
                      key={reg}
                      role="tab"
                      type="button"
                      aria-selected={isSelected}
                      onClick={() => setActiveRegime(reg)}
                      className={`px-3.5 py-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                        isSelected ? regMeta.theme.active : regMeta.theme.inactive
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold whitespace-nowrap">
                          {regMeta.label}
                        </span>
                        {hasRegResult && (
                          <span
                            className={`text-[10px] font-mono font-semibold ${
                              isSelected ? regMeta.theme.okActive : regMeta.theme.okInactive
                            }`}
                          >
                            OK
                          </span>
                        )}
                      </div>
                      <div
                        className={`text-[11px] truncate mt-0.5 ${
                          isSelected ? regMeta.theme.subActive : regMeta.theme.subInactive
                        }`}
                      >
                        {regMeta.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Guided gate until Incoterm & Régime are selected */}
        {!isReadyToCalculate || !config || !regimeConfig || !activeIncoterm || !activeRegime ? (
          <section className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              Paramétrage obligatoire avant le calcul
            </h2>
            <p className="text-xs text-slate-500 max-w-xl mx-auto">
              Pour démarrer le calcul de la Valeur en Douane, veuillez compléter les étapes obligatoires ci-dessous :
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-xs">
              <span
                className={`px-3.5 py-2 rounded-lg border font-medium ${
                  isTauxValid
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                1. Taux de change (EUR / MAD) : {isTauxValid ? `${formatDecimal(globalTauxEurMad, 4)} DH` : 'À saisir'}
              </span>
              <span
                className={`px-3.5 py-2 rounded-lg border font-medium ${
                  activeIncoterm
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                2. Incoterm : {activeIncoterm ? activeIncoterm : 'À sélectionner'}
              </span>
              <span
                className={`px-3.5 py-2 rounded-lg border font-medium ${
                  activeRegime
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                3. Régime Douanier : {regimeConfig ? regimeConfig.label : 'À sélectionner'}
              </span>
            </div>
          </section>
        ) : (
          /* Active Incoterm + Régime Calculation Form & Result Panel */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-8 space-y-6">
              {/* Form Parameters: Assurance remains hidden while active; Acconage is editable across all Incoterms */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">
                    Paramètres de calcul — {activeIncoterm} · {regimeConfig.label}
                  </h2>
                  <span className="text-xs text-slate-500">
                    {config.showFreight ? 'Fret & Acconage applicables' : 'Acconage optionnel'}
                  </span>
                </div>

                <div
                  className={`p-5 grid grid-cols-1 gap-4 ${
                    config.showFreight ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                  }`}
                >
                  {config.showFreight && (
                    <>
                      <div>
                        <label
                          htmlFor={`fretEur-${activeIncoterm}-${activeRegime}`}
                          className="block text-xs font-medium text-slate-600 mb-1.5"
                        >
                          Fret Global (€)
                        </label>
                        <input
                          id={`fretEur-${activeIncoterm}-${activeRegime}`}
                          type="text"
                          inputMode="decimal"
                          value={rawInputs['log-fretGlobalEUR'] ?? ''}
                          onChange={e => updateLogistics('fretGlobalEUR', e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/10"
                          placeholder="0"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`fretMad-${activeIncoterm}-${activeRegime}`}
                          className="block text-xs font-medium text-slate-600 mb-1.5"
                        >
                          Fret Global (MAD)
                        </label>
                        <input
                          id={`fretMad-${activeIncoterm}-${activeRegime}`}
                          type="text"
                          inputMode="decimal"
                          value={rawInputs['log-fretGlobalMAD'] ?? ''}
                          onChange={e => updateLogistics('fretGlobalMAD', e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/10"
                          placeholder="0"
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label
                      htmlFor={`acconage-${activeIncoterm}-${activeRegime}`}
                      className="block text-xs font-medium text-slate-600 mb-1.5"
                    >
                      Acconage Global (MAD)
                      <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                        (optionnel)
                      </span>
                    </label>
                    <input
                      id={`acconage-${activeIncoterm}-${activeRegime}`}
                      type="text"
                      inputMode="decimal"
                      value={rawInputs['log-royaltiesMAD'] ?? ''}
                      onChange={e => updateLogistics('royaltiesMAD', e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-sm font-mono tabular-nums text-slate-900 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/10"
                      placeholder="0"
                    />
                  </div>
                </div>

                {isCFR && (
                  <div className="px-5 py-3 bg-amber-50 border-t border-amber-200/80 text-xs text-amber-900 flex items-center gap-2">
                    <Info className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      Mode CFR : le fret est déjà inclus dans la valeur marchandise (non ajouté à la VD), tout en restant réparti par article et affiché dans le récapitulatif.
                    </span>
                  </div>
                )}

                {isCIF && (
                  <div className="px-5 py-3 bg-blue-50 border-t border-blue-200/80 text-xs text-blue-900 flex items-center gap-2">
                    <Info className="w-4 h-4 text-blue-700 shrink-0" />
                    <span>
                      Mode CIF : le fret et l’assurance (0,5% par défaut) restent actifs dans le calcul. Laissez le fret à 0 s’il est déjà inclus dans la facture CIF.
                    </span>
                  </div>
                )}

                {isDAT && (
                  <div className="px-5 py-3 bg-emerald-50 border-t border-emerald-200/80 text-xs text-emerald-900 flex items-center gap-2">
                    <Package className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      Mode DAT : calcul direct (Valeur € × Taux) + Assurance ({formatDecimal(logistics.assuranceTaux, 2)}%) + Acconage si saisi. Aucun fret appliqué.
                    </span>
                  </div>
                )}
              </section>

              {/* Articles Tables based on active Régime */}
              {has023 && (
                <ArticleTableCard
                  type="023"
                  title={hasAT ? 'Inventaire DUM 023 (Consommation)' : 'Inventaire Articles (DUM 023)'}
                  list={articles023}
                  config={config}
                  totalGlobalPb={totalGlobalPb}
                  logistics={logistics}
                  rawInputs={rawInputs}
                  autoFretById={autoFretById023}
                  savedProducts={savedProducts}
                  onRemoveSavedProduct={handleRemoveSavedProduct}
                  onUpdate={updateArticle}
                  onRemove={removeArticle}
                  onAdd={addArticle}
                />
              )}

              {hasAT && (
                <ArticleTableCard
                  type="AT"
                  title={
                    activeRegime === Regime.ONLY_311
                      ? 'Inventaire Articles — DUM 311 (AT seule)'
                      : `Inventaire ${atLabelShort}`
                  }
                  list={articlesAT}
                  config={config}
                  totalGlobalPb={totalGlobalPb}
                  logistics={logistics}
                  rawInputs={rawInputs}
                  autoFretById={autoFretByIdAT}
                  savedProducts={savedProducts}
                  onRemoveSavedProduct={handleRemoveSavedProduct}
                  onUpdate={updateArticle}
                  onRemove={removeArticle}
                  onAdd={addArticle}
                />
              )}

              {/* Primary Actions */}
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleCalculate}
                  className="flex-1 py-3.5 px-6 rounded-xl font-bold text-white bg-[#1e3a8a] hover:bg-blue-800 transition-colors flex items-center justify-center gap-2.5 text-sm cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  Calculer la Valeur en Douane ({activeIncoterm} · {regimeConfig.label})
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-5 py-3.5 rounded-xl font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors flex items-center justify-center gap-2 text-sm cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Réinitialiser
                </button>
              </div>
            </div>

            {/* Sticky Calculation Summary Sidebar */}
            <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
              <div className="bg-[#1e3a8a] text-white rounded-xl p-6 border border-blue-950/20">
                <div className="flex items-center justify-between text-xs text-blue-200 mb-1">
                  <span>Total Valeur en Douane</span>
                  <span className="font-mono">{activeIncoterm} · {activeRegime}</span>
                </div>
                <div className="text-3xl font-bold font-mono tabular-nums text-amber-400 mt-1 mb-5">
                  {result
                    ? `${formatRounded(
                        has023 && hasAT && result.regime023 && result.regimeAT
                          ? Math.round(result.regime023.valeurDouaneTotal) +
                            Math.round(result.regimeAT.valeurDouaneTotal)
                          : result.totalValeurDouane
                      )} DH`
                    : '--- DH'}
                </div>

                <div className="space-y-2.5 pt-4 border-t border-white/15 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-blue-200">Taux EUR / MAD (Global)</span>
                    <span className="font-mono tabular-nums font-semibold text-amber-300">
                      {isTauxValid ? `${formatDecimal(globalTauxEurMad, 4)} DH` : 'Non saisi'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-blue-200">Contre-Valeur (MAD)</span>
                    <span className="font-mono tabular-nums font-semibold">
                      {result ? formatCurrency(result.totalValeurMAD) : '0,00 DH'}
                    </span>
                  </div>

                  {!isDAT && (
                    <div className="flex justify-between items-center">
                      <span className="text-blue-200">
                        {isCFR ? 'Fret Total (Inclus CFR)' : 'Fret Total (MAD)'}
                      </span>
                      <span className="font-mono tabular-nums font-semibold">
                        {result ? formatCurrency(result.totalFretMAD) : '0,00 DH'}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between items-center">
                    <span className="text-blue-200">
                      Assurance ({formatDecimal(logistics.assuranceTaux, 2)}%)
                    </span>
                    <span className="font-mono tabular-nums font-semibold">
                      {result ? formatCurrency(result.totalAssuranceMAD) : '0,00 DH'}
                    </span>
                  </div>

                  {(!isDAT || logistics.royaltiesMAD > 0 || (result?.totalRoyaltiesMAD ?? 0) > 0) && (
                    <div className="flex justify-between items-center">
                      <span className="text-blue-200">Acconage (MAD)</span>
                      <span className="font-mono tabular-nums font-semibold">
                        {result ? formatCurrency(result.totalRoyaltiesMAD) : '0,00 DH'}
                      </span>
                    </div>
                  )}

                  <div className="pt-2.5 border-t border-white/15 space-y-2">
                    {has023 && (
                      <div className="flex justify-between items-center">
                        <span className="text-blue-100 font-medium">DUM 023</span>
                        <span className="font-mono tabular-nums font-bold">
                          {result?.regime023 ? `${formatRounded(result.regime023.valeurDouaneTotal)} DH` : '0 DH'}
                        </span>
                      </div>
                    )}

                    {hasAT && (
                      <div className="flex justify-between items-center">
                        <span className="text-emerald-200 font-medium">{atLabelShort}</span>
                        <span className="font-mono tabular-nums font-bold text-emerald-300">
                          {result?.regimeAT ? `${formatRounded(result.regimeAT.valeurDouaneTotal)} DH` : '0 DH'}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between items-center text-blue-200 pt-1">
                      <span>{isCFR ? 'Poids Net Global' : 'Poids Brut Global'}</span>
                      <span className="font-mono tabular-nums font-semibold">
                        {formatDecimal(totalGlobalPb, 2)} KG
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => result && generatePDFReport(result, activeRegime, activeIncoterm)}
                disabled={!result}
                className="w-full py-3.5 px-5 rounded-xl font-bold text-sm flex items-center justify-center gap-2.5 bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                Rapport PDF Professionnel
              </button>

              <div className="bg-white border border-slate-200 rounded-xl p-4 text-xs text-slate-600 leading-relaxed space-y-1.5">
                <div className="font-semibold text-slate-900">
                  {activeIncoterm} · {regimeConfig.label}
                </div>
                <p>{config.description}</p>
                <p className="text-slate-500">
                  Produits mémorisés : {savedProducts.length} (enregistrés automatiquement à chaque calcul).
                </p>
              </div>
            </aside>
          </div>
        )}

        {activeIncoterm && config && (
          <IncotermCalculationDiagram
            incoterm={activeIncoterm}
            regime={activeRegime}
            tauxEurMad={globalTauxEurMad}
            logistics={
              currentTab
                ? logistics
                : {
                    fretGlobalEUR: config.defaultFretGlobalEUR,
                    fretGlobalMAD: Number((config.defaultFretGlobalEUR * globalTauxEurMad).toFixed(3)),
                    assuranceTaux: config.defaultAssuranceTaux,
                    royaltiesMAD: config.defaultRoyaltiesMAD,
                    tauxEurMad: globalTauxEurMad
                  }
            }
            articles023={articles023}
            articlesAT={articlesAT}
            result={result}
          />
        )}
      </main>

      <footer className="max-w-7xl w-full mx-auto px-6 py-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <span>© 2026 Abdellah — All Rights Reserved</span>
        <span>Designed &amp; Developed by Abdellah</span>
      </footer>
    </div>
  );
};

export default App;