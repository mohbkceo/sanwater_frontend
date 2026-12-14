import React from 'react';
import { fetchAttention } from '@/services/analytics/analytics';
import { useAnalyticsRange, useReport } from '@/components/dashboard/intelligence/useReport';
import { DateRange, ErrorState, InsightList, LoadingState } from '@/components/dashboard/intelligence/ui';
import { useIntelligenceCopy } from '@/lib/intelligenceCopy';
import { PageHeader } from '@/components/dashboard/AdminUI';
import { useTranslation } from '@/lib/i18n';
export default function AttentionCenter() {
  const tx = useIntelligenceCopy();
  const { t } = useTranslation();
  const { from, to, setRange } = useAnalyticsRange();
  const report = useReport(() => fetchAttention({ from, to }), `${from}:${to}`);
  return <section className="space-y-5"><PageHeader eyebrow={t('design.overview')} title={tx('Attention center')} description={t('design.prioritiesDescription')} /><DateRange from={from} to={to} setRange={setRange} />{report.loading && !report.data ? <LoadingState /> : report.error && !report.data ? <ErrorState retry={report.retry} /> : <InsightList insights={report.data?.insights} />}</section>;
}
