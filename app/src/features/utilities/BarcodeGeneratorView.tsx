import React from 'react';
import { Barcode } from 'lucide-react';
import { UtilitiesPageShell, useUtilitiesFeedback } from './UtilitiesPageShell';
import { BarcodeLabelStudioWorkspace } from './UtilitiesOperationsWorkspace';

export const BarcodeGeneratorView: React.FC = () => {
  const { feedback, pushFeedback, clearFeedback } = useUtilitiesFeedback();

  return (
    <UtilitiesPageShell
      title="Barcode Generator & Label Studio"
      subtitle="Design thermal & A4 sticker sheets with Code-128 barcodes, SKU/price tags, MRP, batch & expiry info, and instant sheet printing."
      icon={<Barcode className="w-5 h-5" />}
      iconBgClass="bg-amber-500/15 text-amber-600 dark:text-amber-400"
      feedback={feedback}
      onClearFeedback={clearFeedback}
    >
      <BarcodeLabelStudioWorkspace onFeedback={pushFeedback} />
    </UtilitiesPageShell>
  );
};
