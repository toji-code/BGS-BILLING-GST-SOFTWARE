import React from 'react';
import { PurchaseTransaction } from '../../types/purchase';
import { UniversalPrintPreviewModal } from '../../components/print/UniversalPrintPreviewModal';

interface PurchasePrintPreviewModalProps {
  transaction: PurchaseTransaction | null;
  isOpen: boolean;
  onClose: () => void;
  forceMode?: 'regular' | 'thermal';
  previousPartyBalance?: number;
}

export const PurchasePrintPreviewModal: React.FC<PurchasePrintPreviewModalProps> = ({
  transaction,
  isOpen,
  onClose,
  forceMode,
  previousPartyBalance,
}) => {
  if (!isOpen || !transaction) return null;

  return (
    <UniversalPrintPreviewModal
      target={{
        kind: 'purchase',
        transaction,
        forceMode,
        previousPartyBalance,
      }}
      isOpen={isOpen}
      onClose={onClose}
    />
  );
};
