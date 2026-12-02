import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CalculationResult, Regime, Incoterm, ArticleResult } from '../types';
import { formatDecimal, formatRounded } from './calculations';

export const generatePDFReport = (
  result: CalculationResult,
  regime: Regime,
  incoterm: Incoterm
) => {
  const doc = new jsPDF() as any;
  const navyBlue: [number, number, number] = [30, 58, 138];
  const emeraldGreen: [number, number, number] = [5, 150, 105];
  const slateDark: [number, number, number] = [30, 41, 59];

  // Exact 3-decimal formatters for MAD calculation components; 2-decimal for EUR and KG
  const fmtExactMAD = (val: number) => `${formatDecimal(val, 3)} DH`;
  const fmtExactMADNum = (val: number) => formatDecimal(val, 3);
  const fmtExactNum = (val: number) => formatDecimal(val, 2);
  const fmtEUR = (val: number) => `${formatDecimal(val, 2)} €`;
  const fmtKG = (val: number) => `${formatDecimal(val, 2)} KG`;

  // Rounded formatters strictly for TOTAL GÉNÉRAL, VD Article, TOTAL GÉNÉRAL DÉCLARÉ (VD), and TOTAL GÉNÉRAL VALEUR EN DOUANE
  const fmtRoundedMAD = (val: number) => `${formatRounded(val)} DH`;
  const fmtRoundedNum = (val: number) => formatRounded(val);

  const has023 = !!result.regime023;
  const hasAT = !!result.regimeAT;
  const isMixed = has023 && hasAT;

  const isCFR = incoterm === Incoterm.CFR;
  const isDAT = incoterm === Incoterm.DAT;

  let atDUMName = 'DUM AT';
  if (regime === Regime.ONLY_311 || regime === Regime.MIXED_311) atDUMName = 'DUM 311 (AT)';
  if (regime === Regime.MIXED_312) atDUMName = 'DUM 312 EMBALLAGE';

  const r023 = result.regime023;
  const rAT = result.regimeAT;

  const totalVDRounded = isMixed
    ? Math.round(r023!.valeurDouaneTotal) + Math.round(rAT!.valeurDouaneTotal)
    : Math.round(result.totalValeurDouane);

  // Header Section
  doc.setFillColor(...navyBlue);
  doc.rect(0, 0, 210, 40, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('DOUANE MAROC CALCULATOR', 105, 14, { align: 'center' });

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Édité le ${new Date().toLocaleString('fr-FR')}`, 105, 22, { align: 'center' });

  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.3);
  doc.line(45, 26, 165, 26);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `INCOTERM: ${incoterm}  |  RÉGIME: ${regime}  |  TAUX: ${formatDecimal(result.tauxEurMad, 4)} DH  |  ASSURANCE: ${formatDecimal(result.assuranceTaux, 2)}%`,
    105,
    33,
    { align: 'center' }
  );

  let yPos = 50;

  // Section 1: Summary Table
  doc.setTextColor(...navyBlue);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('1. RÉSUMÉ GLOBAL ET RÉPARTITION PAR DUM', 15, yPos);
  yPos += 5;

  const headers: string[][] = [
    isMixed
      ? ['ÉLÉMENTS DE CALCUL', 'DUM 023', atDUMName, 'TOTAL GÉNÉRAL']
      : hasAT
        ? ['ÉLÉMENTS DE CALCUL', atDUMName, 'TOTAL GÉNÉRAL']
        : ['ÉLÉMENTS DE CALCUL', 'DUM 023', 'TOTAL GÉNÉRAL']
  ];

  const fretLabel = isCFR ? 'Fret (MAD) (Inclus CFR)' : 'Fret (MAD)';

  const makeSummaryRow = (
    label: string,
    val023: string,
    valAT: string,
    valTotal: string
  ) => {
    if (isMixed) return [label, val023, valAT, valTotal];
    if (hasAT) return [label, valAT, valTotal];
    return [label, val023, valTotal];
  };

  const rows: any[] = [
    makeSummaryRow(
      'Valeur Marchandise (EUR)',
      has023 ? fmtEUR(r023!.valeurEUR) : '',
      hasAT ? fmtEUR(rAT!.valeurEUR) : '',
      `${formatRounded(result.totalValeurEUR)} €`
    ),
    makeSummaryRow(
      'Contre-Valeur (MAD)',
      has023 ? fmtExactMAD(r023!.valeurMAD) : '',
      hasAT ? fmtExactMAD(rAT!.valeurMAD) : '',
      fmtRoundedMAD(result.totalValeurMAD)
    ),
    makeSummaryRow(
      isCFR ? 'Poids Net (KG)' : 'Poids Brut (KG)',
      has023 ? fmtKG(r023!.poidsBrut) : '',
      hasAT ? fmtKG(rAT!.poidsBrut) : '',
      `${formatRounded(result.totalPoidsBrut)} KG`
    )
  ];

  if (!isDAT) {
    rows.push(
      makeSummaryRow(
        fretLabel,
        has023 ? fmtExactMAD(r023!.fretMAD) : '',
        hasAT ? fmtExactMAD(rAT!.fretMAD) : '',
        fmtExactMAD(result.totalFretMAD)
      )
    );
  }

  rows.push(
    makeSummaryRow(
      `Assurance (${formatDecimal(result.assuranceTaux, 2)}%)`,
      has023 ? fmtExactMAD(r023!.assuranceMAD) : '',
      hasAT ? fmtExactMAD(rAT!.assuranceMAD) : '',
      fmtRoundedMAD(result.totalAssuranceMAD)
    )
  );

  const includeAcconageInPDF = !isDAT || result.totalRoyaltiesMAD > 0;
  if (includeAcconageInPDF) {
    rows.push(
      makeSummaryRow(
        'Acconage (MAD)',
        has023 ? fmtExactMAD(r023!.royaltiesMAD) : '',
        hasAT ? fmtExactMAD(rAT!.royaltiesMAD) : '',
        fmtRoundedMAD(result.totalRoyaltiesMAD)
      )
    );
  }

  const totalCell = {
    content: fmtRoundedMAD(totalVDRounded),
    styles: { fontStyle: 'bold', fillColor: [254, 243, 199], textColor: [146, 64, 14] }
  };
  const cell023 = has023
    ? {
        content: fmtRoundedMAD(r023!.valeurDouaneTotal),
        styles: { fontStyle: 'bold', fillColor: [239, 246, 255], textColor: navyBlue }
      }
    : null;
  const cellAT = hasAT
    ? {
        content: fmtRoundedMAD(rAT!.valeurDouaneTotal),
        styles: { fontStyle: 'bold', fillColor: [236, 253, 245], textColor: emeraldGreen }
      }
    : null;

  const totalRow: any[] = [
    { content: 'TOTAL GÉNÉRAL DÉCLARÉ (VD)', styles: { fontStyle: 'bold', fillColor: [241, 245, 249], textColor: slateDark } }
  ];
  if (cell023) totalRow.push(cell023);
  if (cellAT) totalRow.push(cellAT);
  totalRow.push(totalCell);

  rows.push(totalRow);

  autoTable(doc, {
    startY: yPos,
    head: headers,
    body: rows,
    theme: 'grid',
    headStyles: {
      fillColor: navyBlue,
      halign: 'center',
      fontSize: 8.5,
      cellPadding: 3.5
    },
    styles: {
      fontSize: 8.5,
      cellPadding: 3,
      halign: 'right',
      font: 'helvetica'
    },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold', textColor: [51, 65, 85], cellWidth: 58 }
    },
    didParseCell: (data: any) => {
      if (data.section === 'head') {
        if (isMixed) {
          if (data.column.index === 2) data.cell.styles.fillColor = emeraldGreen;
          if (data.column.index === 3) data.cell.styles.fillColor = slateDark;
        } else if (hasAT) {
          if (data.column.index === 1) data.cell.styles.fillColor = emeraldGreen;
          if (data.column.index === 2) data.cell.styles.fillColor = slateDark;
        } else {
          if (data.column.index === 2) data.cell.styles.fillColor = slateDark;
        }
      }
    }
  });

  // Detail breakdown helper (DUM 023 + DUM 312 Emballages / AT) — without CV (MAD) column
  let nextDetailY = doc.lastAutoTable.finalY + 9;
  const isFilledArticle = (a: ArticleResult) =>
    a.valeurEUR > 0 || a.poidsBrut > 0 || !/^Article #\d+$/i.test(a.designation.trim());

  const reconcileRoundedArticleVDs = (articles: ArticleResult[]): number[] => {
    if (articles.length === 0) return [];
    const targetTotal = Math.round(articles.reduce((s, a) => s + a.valeurDouaneArticle, 0));
    const rounded = articles.map(a => Math.round(a.valeurDouaneArticle));
    let diff = targetTotal - rounded.reduce((s, v) => s + v, 0);

    if (diff !== 0) {
      const indicesByResidual = articles
        .map((a, idx) => ({
          idx,
          residual: a.valeurDouaneArticle - rounded[idx]
        }))
        .sort((a, b) => (diff > 0 ? b.residual - a.residual : a.residual - b.residual));

      const step = diff > 0 ? 1 : -1;
      let cursor = 0;
      while (diff !== 0 && indicesByResidual.length > 0) {
        const targetIdx = indicesByResidual[cursor % indicesByResidual.length].idx;
        rounded[targetIdx] += step;
        diff -= step;
        cursor += 1;
      }
    }

    return rounded;
  };

  const renderArticleTable = (
    title: string,
    articles: ArticleResult[],
    color: [number, number, number]
  ) => {
    if (nextDetailY > 235) {
      doc.addPage();
      nextDetailY = 20;
    }

    doc.setTextColor(...color);
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.text(title, 15, nextDetailY);
    nextDetailY += 4;

    const showFretCol = !isDAT;
    const showAcconageCol = includeAcconageInPDF;
    const weightColHeader = isCFR ? 'Poids Net' : 'Poids Brut';

    const headCols = ['Art.', 'Désignation', weightColHeader, 'Valeur (€)'];
    if (showFretCol) headCols.push('Fret (MAD)');
    headCols.push('Assur. (MAD)');
    if (showAcconageCol) headCols.push('Acconage');
    headCols.push('VD Article');

    const reconciledVDs = reconcileRoundedArticleVDs(articles);

    const articleRows = articles.map((art, idx) => {
      const r: string[] = [
        `#${art.id}`,
        art.designation,
        fmtExactNum(art.poidsBrut),
        fmtExactNum(art.valeurEUR)
      ];
      if (showFretCol) r.push(fmtExactMADNum(art.fretProRataMAD));
      r.push(fmtExactMADNum(art.assuranceMAD));
      if (showAcconageCol) r.push(fmtExactMADNum(art.partRoyaltiesMAD));
      r.push(fmtRoundedNum(reconciledVDs[idx]));
      return r;
    });

    const sumWeight = articles.reduce((s, a) => s + a.poidsBrut, 0);
    const sumEUR = articles.reduce((s, a) => s + a.valeurEUR, 0);
    const sumFret = articles.reduce((s, a) => s + a.fretProRataMAD, 0);
    const sumAssur = articles.reduce((s, a) => s + a.assuranceMAD, 0);
    const sumAcc = articles.reduce((s, a) => s + a.partRoyaltiesMAD, 0);
    const sumVD = reconciledVDs.reduce((s, v) => s + v, 0);

    const footRow: string[] = [
      '',
      'TOTAL',
      fmtExactNum(sumWeight),
      fmtExactNum(sumEUR)
    ];
    if (showFretCol) footRow.push(fmtExactMADNum(sumFret));
    footRow.push(fmtExactMADNum(sumAssur));
    if (showAcconageCol) footRow.push(fmtExactMADNum(sumAcc));
    footRow.push(fmtRoundedMAD(sumVD));

    autoTable(doc, {
      startY: nextDetailY,
      margin: { left: 15, right: 15 },
      head: [headCols],
      body: articleRows,
      foot: [footRow],
      theme: 'striped',
      headStyles: { fillColor: color, halign: 'center', fontSize: 7.5, cellPadding: 2.5 },
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        halign: 'right',
        fontSize: 7.5,
        cellPadding: 2.7
      },
      styles: {
        fontSize: 7.5,
        halign: 'right',
        cellPadding: 2.3,
        font: 'helvetica',
        valign: 'middle'
      },
      columnStyles: {
        0: { halign: 'center', fontStyle: 'bold', cellWidth: 10 },
        1: { halign: 'left', cellWidth: 'auto' }
      },
      didParseCell: (data: any) => {
        if (data.section === 'foot' && data.column.index === 1) {
          data.cell.styles.halign = 'left';
        }
      }
    });

    nextDetailY = doc.lastAutoTable.finalY + 9;
  };

  const filled023 = has023 ? result.perArticle023.filter(isFilledArticle) : [];
  const filledAT = hasAT ? result.perArticleAT.filter(isFilledArticle) : [];

  let sectionNum = 2;
  if (filled023.length > 0) {
    renderArticleTable(`${sectionNum}. DÉTAIL DES ARTICLES — DUM 023`, filled023, navyBlue);
    sectionNum += 1;
  }

  if (filledAT.length > 0) {
    const titleAT =
      regime === Regime.MIXED_312
        ? `${sectionNum}. DÉTAIL DES EMBALLAGES — ${atDUMName}`
        : `${sectionNum}. DÉTAIL DES ARTICLES — ${atDUMName}`;
    renderArticleTable(titleAT, filledAT, emeraldGreen);
  }

  // Grand Total Summary Box at bottom
  yPos = nextDetailY + 1;
  if (yPos > 258) {
    doc.addPage();
    yPos = 20;
  }

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(...navyBlue);
  doc.setLineWidth(0.5);
  doc.roundedRect(15, yPos, 180, 20, 2, 2, 'FD');

  doc.setTextColor(...slateDark);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text('TOTAL GÉNÉRAL VALEUR EN DOUANE (TOUS RÉGIMES CONFONDUS)', 20, yPos + 8);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  const metaParts = [
    `Incoterm ${incoterm}`,
    `Régime ${regime}`,
    `Marchandise: ${fmtEUR(result.totalValeurEUR)}`,
    `Assurance: ${fmtExactMAD(result.totalAssuranceMAD)}`
  ];
  if (includeAcconageInPDF) metaParts.push(`Acconage: ${fmtExactMAD(result.totalRoyaltiesMAD)}`);
  doc.text(metaParts.join('  ·  '), 20, yPos + 15);

  doc.setTextColor(...navyBlue);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(fmtRoundedMAD(totalVDRounded), 190, yPos + 12.5, { align: 'right' });

  // Footer / Page numbers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(`Page ${i} / ${pageCount}`, 105, 285, { align: 'center' });
    doc.text('Designed & Developed by Abdellah', 105, 289, { align: 'center' });
  }

  doc.save(`Rapport_Douane_${incoterm}_${regime}_${new Date().toISOString().split('T')[0]}.pdf`);
};