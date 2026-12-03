import React from 'react';
import { TableProperties } from 'lucide-react';
import { UtilitiesPageShell, useUtilitiesFeedback } from './UtilitiesPageShell';
import { BulkUpdateItemsWorkspace } from './UtilitiesOperationsWorkspace';

export const BulkItemUpdateView: React.FC = () => {
  const { feedback, pushFeedback, clearFeedback } = useUtilitiesFeedback();

  return (
    <UtilitiesPageShell
      title="Update Items in Bulk"
      subtitle="High-speed spreadsheet matrix for editing item prices, MRP, GST %, HSN/SAC codes, discount rules, stock thresholds, and warehouse locations."
      icon={<TableProperties className="w-5 h-5" />}
      iconBgClass="bg-sky-500/15 text-sky-600 dark:text-sky-400"
      feedback={feedback}
      onClearFeedback={clearFeedback}
    >
      <BulkUpdateItemsWorkspace onFeedback={pushFeedback} />
    </UtilitiesPageShell>
  );
};
