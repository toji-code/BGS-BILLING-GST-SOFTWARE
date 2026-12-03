import React from 'react';
import { HeartPulse } from 'lucide-react';
import { UtilitiesPageShell, useUtilitiesFeedback } from './UtilitiesPageShell';
import { VerifyHealDataWorkspace } from './UtilitiesDiagnosticsWorkspace';

export const VerifyHealDataView: React.FC = () => {
  const { feedback, pushFeedback, clearFeedback } = useUtilitiesFeedback();

  return (
    <UtilitiesPageShell
      title="Verify & Heal My Data"
      subtitle="Run deep SQLite integrity audits across double-entry Trial Balance, warehouse stock parity, party receivables/payables, and GSTIN formatting."
      icon={<HeartPulse className="w-5 h-5" />}
      iconBgClass="bg-teal-500/15 text-teal-600 dark:text-teal-400"
      feedback={feedback}
      onClearFeedback={clearFeedback}
    >
      <VerifyHealDataWorkspace onFeedback={pushFeedback} />
    </UtilitiesPageShell>
  );
};
