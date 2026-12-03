import React, { useMemo } from 'react';
import { GitBranch } from 'lucide-react';
import { Article, CalculationResult, GlobalLogistics, Incoterm, Regime, RegimeDetail } from '../types';
import {
  calculateCustoms,
  formatCurrency,
  formatDecimal,
  formatRounded
} from '../utils/calculations';

interface IncotermCalculationDiagramProps {
  incoterm: Incoterm;
  regime: Regime | null;
  tauxEurMad: number;
  logistics: GlobalLogistics;
  articles023: Article[];
  articlesAT: Article[];
  result: CalculationResult | null;
}

interface IncotermSimpleRule {
  title: string;
  fretMode: 'added' | 'cfr_included' | 'none_dat';
  baseAssuranceFormula: string;
  totalFormulaText: string;
  cfrExtraNote?: string;
}

const SIMPLE_RULES: Record<Incoterm, IncotermSimpleRule> = {
  [Incoterm.FOB]: {
    title: 'FOB (Free On Board)',
    fretMode: 'added',
    baseAssuranceFormula: '(C.V + Fret) × 0,5%',
    totalFormulaText: 'C.V + Fret + Assurance + Acconage'
  },
  [Incoterm.CFR]: {
    title: 'CFR (Cost and Freight)',
    fretMode: 'cfr_included',
    baseAssuranceFormula: 'C.V × 0,5%',
    totalFormulaText: 'C.V + Assurance + Acconage',
    cfrExtraNote: 'Poids Net auto : Caisses P.V.C = Val.€ × 2 | Palettes P.V.C = (Val.€ ÷ 12) × 25'
  },
  [Incoterm.CIF]: {
    title: 'CIF (Cost, Insurance & Freight)',
    fretMode: 'added',
    baseAssuranceFormula: '(C.V + Fret) × 0,5%',
    totalFormulaText: 'C.V + Fret + Assurance + Acconage'
  },
  [Incoterm.DAP]: {
    title: 'DAP (Delivered at Place)',
    fretMode: 'added',
    baseAssuranceFormula: '(C.V + Fret) × 0,5%',
    totalFormulaText: 'C.V + Fret + Assurance + Acconage'
  },
  [Incoterm.EXW]: {
    title: 'EXW (Ex Works)',
    fretMode: 'added',
    baseAssuranceFormula: '(C.V + Fret) × 0,5%',
    totalFormulaText: 'C.V + Fret + Assurance + Acconage'
  },
  [Incoterm.DAT]: {
    title: 'DAT (Delivered at Terminal)',
    fretMode: 'none_dat',
    baseAssuranceFormula: 'C.V × 0,5%',
    totalFormulaText: 'C.V + Assurance (+ Acconage si saisi)'
  }
};

const StepConnector: React.FC<{ operator?: '+' | '=' | '↓'; muted?: boolean }> = ({
  operator = '+',
  muted = false
}) => (
  <div className="flex flex-col items-center py-0.5 select-none" aria-hidden="true">
    <svg width="28" height="28" viewBox="0 0 28 28" className="overflow-visible">
      <line
        x1="14"
        y1="0"
        x2="14"
        y2="24"
        stroke={muted ? '#d97706' : '#64748b'}
        strokeWidth="1.6"
        strokeDasharray={muted ? '3 3' : undefined}
      />
      <path
        d="M 10 21 L 14 27 L 18 21"
        fill="none"
        stroke={muted ? '#d97706' : '#64748b'}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {operator !== '↓' && (
        <>
          <circle
            cx="14"
            cy="12"
            r="8.5"
            fill="#ffffff"
            stroke={muted ? '#f59e0b' : '#475569'}
            strokeWidth="1.3"
          />
          <text
            x="14"
            y="16"
            textAnchor="middle"
            fontSize="12"
            fontWeight="700"
            fill={muted ? '#b45309' : '#0f172a'}
          >
            {operator}
          </text>
        </>
      )}
    </svg>
  </div>
);

interface DumFlowColumnProps {
  title: string;
  accent: 'blue' | 'emerald';
  rule: IncotermSimpleRule;
  incoterm: Incoterm;
  tauxEurMad: number;
  assuranceTaux: number;
  royaltiesMAD: number;
  globalWeight: number;
  detail?: RegimeDetail;
  articles: Article[];
  isPreviewOnly: boolean;
}

const DumFlowColumn: React.FC<DumFlowColumnProps> = ({
  title,
  accent,
  rule,
  incoterm,
  tauxEurMad,
  assuranceTaux,
  royaltiesMAD,
  globalWeight,
  detail,
  articles,
  isPreviewOnly
}) => {
  const isCFR = incoterm === Incoterm.CFR;
  const isDAT = incoterm === Incoterm.DAT;
  const isBlue = accent === 'blue';

  const filledArticles = articles.filter(
    a => (a.valeurEUR || 0) > 0 || (a.poidsBrut || 0) > 0 || (a.designation || '').trim().length > 0
  );

  const valEUR = detail?.valeurEUR ?? 0;
  const cvMAD = detail?.valeurMAD ?? 0;
  const fretMAD = detail?.fretMAD ?? 0;
  const assurMAD = detail?.assuranceMAD ?? 0;
  const accMAD = detail?.royaltiesMAD ?? 0;
  const dumWeight = detail?.poidsBrut ?? 0;
  const vdTotal = detail?.valeurDouaneTotal ?? 0;

  const baseAssurance = rule.fretMode === 'added' ? cvMAD + fretMAD : cvMAD;
  const hasUserValues = !isPreviewOnly && (valEUR > 0 || dumWeight > 0);
  const weightName = isCFR ? 'Poids Net' : 'Poids Brut';

  const headerClasses = isBlue
    ? 'bg-[#1e3a8a] text-white border-[#1e3a8a]'
    : 'bg-emerald-700 text-white border-emerald-700';

  const totalClasses = isBlue
    ? 'bg-blue-50/70 border-blue-300 text-blue-950'
    : 'bg-emerald-50/70 border-emerald-300 text-emerald-950';

  return (
    <div className="flex flex-col items-stretch">
      {/* Column Title Banner */}
      <div className={`px-4 py-2.5 rounded-t-xl border flex items-center justify-between ${headerClasses}`}>
        <span className="text-xs font-bold tracking-wide">{title}</span>
        <span className="text-[11px] font-mono tabular-nums opacity-90">
          {hasUserValues ? `${formatDecimal(valEUR, 2)} € · ${formatDecimal(dumWeight, 2)} KG` : weightName}
        </span>
      </div>

      {/* Drawn Step-by-Step Body */}
      <div className="border-x border-b border-slate-200 rounded-b-xl bg-white p-4 flex flex-col items-stretch">
        {/* Step 1: Valeur Total Euro * Taux = C.V */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-900">
            <span>1. Contre-Valeur (C.V)</span>
            <span className="font-mono tabular-nums text-blue-900">
              {tauxEurMad > 0 && hasUserValues ? formatCurrency(cvMAD) : 'C.V (MAD)'}
            </span>
          </div>
          <div className="text-[11px] text-slate-600 mt-1 font-mono tabular-nums">
            {hasUserValues && tauxEurMad > 0
              ? `${formatDecimal(valEUR, 2)} € × ${formatDecimal(tauxEurMad, 4)} = ${formatCurrency(cvMAD)}`
              : hasUserValues
                ? `${formatDecimal(valEUR, 2)} € × Taux de change (à saisir)`
                : `Valeur Total € Facture × Taux de change${tauxEurMad > 0 ? ` (${formatDecimal(tauxEurMad, 4)})` : ''}`}
          </div>
        </div>

        {/* Step 2: Fret (according to Incoterm) */}
        {rule.fretMode === 'added' && (
          <>
            <StepConnector operator="+" />
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-900">
                <span>2. Fret (MAD)</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {tauxEurMad > 0 && hasUserValues ? formatCurrency(fretMAD) : 'Fret (MAD)'}
                </span>
              </div>
              <div className="text-[11px] text-slate-600 mt-1 font-mono tabular-nums">
                {hasUserValues && fretMAD > 0
                  ? `Fret imputé (Manuel ou Prorata Poids Brut) = ${formatCurrency(fretMAD)}`
                  : 'Fret Global (€) × Taux (ou manuel par article)'}
              </div>
            </div>
          </>
        )}

        {rule.fretMode === 'cfr_included' && (
          <>
            <StepConnector operator="↓" muted />
            <div className="rounded-lg border border-dashed border-amber-400 bg-amber-50/60 px-3.5 py-2">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-900">
                <span>Fret (Inclus dans CFR — non ajouté)</span>
                <span className="font-mono tabular-nums text-amber-800">
                  {tauxEurMad > 0 && hasUserValues ? formatCurrency(fretMAD) : 'Affiché DUM/PDF'}
                </span>
              </div>
              <div className="text-[11px] text-amber-800 mt-0.5 font-mono tabular-nums">
                Déjà compris dans la valeur facture · exclu de C.V &amp; VD
              </div>
            </div>
          </>
        )}

        {/* Step 3: Assurance */}
        <StepConnector operator="+" />
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-900">
            <span>
              {rule.fretMode === 'added' ? '3.' : '2.'} Assurance ({formatDecimal(assuranceTaux, 2)}%)
            </span>
            <span className="font-mono tabular-nums text-slate-900">
              {tauxEurMad > 0 && hasUserValues ? formatCurrency(assurMAD) : 'Assurance (MAD)'}
            </span>
          </div>
          <div className="text-[11px] text-slate-600 mt-1 font-mono tabular-nums">
            {hasUserValues && tauxEurMad > 0
              ? `${formatCurrency(baseAssurance)} × ${formatDecimal(assuranceTaux, 2)}% = ${formatCurrency(assurMAD)}`
              : rule.baseAssuranceFormula}
          </div>
        </div>

        {/* Step 4: Acconage */}
        <StepConnector operator="+" />
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-900">
            <span>
              {rule.fretMode === 'added' ? '4.' : '3.'} Acconage {isDAT ? '(Optionnel)' : ''}
            </span>
            <span className="font-mono tabular-nums text-emerald-800">
              {hasUserValues ? formatCurrency(accMAD) : `${formatRounded(royaltiesMAD)} DH`}
            </span>
          </div>
          <div className="text-[11px] text-slate-600 mt-1 font-mono tabular-nums">
            {hasUserValues && globalWeight > 0
              ? `${formatRounded(royaltiesMAD)} DH × (${formatDecimal(dumWeight, 2)} ÷ ${formatDecimal(globalWeight, 2)} KG) = ${formatCurrency(accMAD)}`
              : `Acconage saisi (${formatRounded(royaltiesMAD)} DH) au prorata ${weightName}`}
          </div>
        </div>

        {/* Step 5: Total DUM */}
        <StepConnector operator="=" />
        <div className={`rounded-lg border px-3.5 py-3 ${totalClasses}`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold">TOTAL {title}</span>
            <span className="text-base font-bold font-mono tabular-nums">
              {hasUserValues && tauxEurMad > 0 ? `${formatRounded(vdTotal)} DH` : '--- DH'}
            </span>
          </div>
          <div className="text-[11px] font-mono tabular-nums opacity-85 mt-1">
            {rule.totalFormulaText}
            {hasUserValues && tauxEurMad > 0 ? ` = ${formatCurrency(vdTotal)} → ${formatRounded(vdTotal)} DH` : ''}
          </div>
        </div>

        {/* Entered articles breakdown for this DUM */}
        {filledArticles.length > 0 && !isPreviewOnly && (
          <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500">
              Détail saisi ({filledArticles.length} {filledArticles.length > 1 ? 'articles' : 'article'})
            </div>
            {filledArticles.map((art, i) => (
              <div
                key={art.id}
                className="flex items-center justify-between gap-2 text-[11px] text-slate-600 font-mono tabular-nums"
              >
                <span className="font-sans truncate text-slate-700">
                  #{i + 1} {art.designation?.trim() || `Article #${art.id}`}
                </span>
                <span className="shrink-0">
                  {formatDecimal(art.valeurEUR || 0, 2)} € · {formatDecimal(art.poidsBrut || 0, 2)} KG
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const IncotermCalculationDiagram: React.FC<IncotermCalculationDiagramProps> = ({
  incoterm,
  regime,
  tauxEurMad,
  logistics,
  articles023,
  articlesAT,
  result
}) => {
  const rule = SIMPLE_RULES[incoterm];
  const activeRegimeForCalc = regime ?? Regime.MIXED_312;

  const liveCalc = useMemo(() => {
    if (result) return result;
    return calculateCustoms(
      articles023,
      activeRegimeForCalc,
      incoterm,
      { ...logistics, tauxEurMad },
      articlesAT
    );
  }, [activeRegimeForCalc, articles023, articlesAT, incoterm, logistics, result, tauxEurMad]);

  const show023 = regime === null || regime !== Regime.ONLY_311;
  const showAT = regime === null || regime !== Regime.ONLY_023;
  const isMixed = show023 && showAT;
  const isPreviewOnly = regime === null;

  const atTitle =
    regime === Regime.ONLY_311 || regime === Regime.MIXED_311
      ? 'DUM 311 (AT)'
      : 'DUM 312 (AT Emballage)';

  const globalWeight = liveCalc.totalPoidsBrut;
  const hasAnyInput =
    !isPreviewOnly &&
    (liveCalc.totalValeurEUR > 0 || liveCalc.totalPoidsBrut > 0) &&
    tauxEurMad > 0;

  const totalVD023Rounded = liveCalc.regime023
    ? Math.round(liveCalc.regime023.valeurDouaneTotal)
    : 0;
  const totalVDATRounded = liveCalc.regimeAT
    ? Math.round(liveCalc.regimeAT.valeurDouaneTotal)
    : 0;
  const grandTotalVDRounded = isMixed
    ? totalVD023Rounded + totalVDATRounded
    : Math.round(liveCalc.totalValeurDouane);

  return (
    <section
      aria-label={`Schéma de calcul ${incoterm}`}
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <GitBranch className="w-4 h-4 text-blue-900 shrink-0" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Schéma de calcul simple — {rule.title}
              {regime ? ` · Régime ${regime}` : ' · Aperçu 023 + 312 (AT)'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Formule claire étape par étape avec mise à jour automatique selon vos saisies (023, 311, 312).
            </p>
          </div>
        </div>
        <div className="text-xs font-mono tabular-nums font-semibold text-blue-900 whitespace-nowrap shrink-0">
          TOTAL = {rule.totalFormulaText}
        </div>
      </div>

      <div className="p-5 bg-slate-50/40 space-y-2">
        {/* Drawn Flow Columns (023 and/or 312/311) */}
        <div
          className={`grid gap-5 ${
            isMixed ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1 max-w-2xl mx-auto'
          }`}
        >
          {show023 && (
            <DumFlowColumn
              title="DUM 023 (Consommation)"
              accent="blue"
              rule={rule}
              incoterm={incoterm}
              tauxEurMad={tauxEurMad}
              assuranceTaux={logistics.assuranceTaux}
              royaltiesMAD={logistics.royaltiesMAD}
              globalWeight={globalWeight}
              detail={liveCalc.regime023}
              articles={articles023}
              isPreviewOnly={isPreviewOnly}
            />
          )}

          {showAT && (
            <DumFlowColumn
              title={atTitle}
              accent="emerald"
              rule={rule}
              incoterm={incoterm}
              tauxEurMad={tauxEurMad}
              assuranceTaux={logistics.assuranceTaux}
              royaltiesMAD={logistics.royaltiesMAD}
              globalWeight={globalWeight}
              detail={liveCalc.regimeAT}
              articles={articlesAT}
              isPreviewOnly={isPreviewOnly}
            />
          )}
        </div>

        {/* Drawn SVG Merging Bracket into Final TOTAL GÉNÉRAL when both 023 and 312/311 are active */}
        {isMixed && (
          <div className="pt-1">
            <div className="hidden lg:block" aria-hidden="true">
              <svg viewBox="0 0 800 54" className="w-full h-12 select-none">
                <path
                  d="M 200 2 L 200 24 L 600 24 L 600 2"
                  fill="none"
                  stroke="#475569"
                  strokeWidth="1.8"
                />
                <line x1="400" y1="24" x2="400" y2="48" stroke="#1e3a8a" strokeWidth="2" />
                <path
                  d="M 395 43 L 400 51 L 405 43"
                  fill="none"
                  stroke="#1e3a8a"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="400" cy="24" r="10" fill="#1e3a8a" />
                <text x="400" y="28.5" textAnchor="middle" fontSize="14" fontWeight="700" fill="#ffffff">
                  +
                </text>
              </svg>
            </div>

            <div className="lg:hidden flex justify-center py-1" aria-hidden="true">
              <StepConnector operator="=" />
            </div>

            <div className="rounded-xl bg-[#1e3a8a] text-white px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-blue-200">
                  TOTAL GÉNÉRAL VALEUR EN DOUANE (DUM 023 + {atTitle})
                </div>
                <div className="text-xs font-mono tabular-nums text-blue-100 mt-1">
                  {hasAnyInput
                    ? `DUM 023 (${formatRounded(totalVD023Rounded)} DH) + ${atTitle} (${formatRounded(totalVDATRounded)} DH) = ${formatRounded(grandTotalVDRounded)} DH`
                    : `TOTAL DUM 023 + TOTAL ${atTitle} (arrondis à l'entier)`}
                </div>
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-amber-400 shrink-0">
                {hasAnyInput ? `${formatRounded(grandTotalVDRounded)} DH` : '--- DH'}
              </div>
            </div>
          </div>
        )}

        {/* Quick note for CFR auto net weights if applicable */}
        {rule.cfrExtraNote && (
          <div className="pt-2 text-xs font-mono text-amber-800 text-center">
            {rule.cfrExtraNote}
          </div>
        )}
      </div>
    </section>
  );
};
