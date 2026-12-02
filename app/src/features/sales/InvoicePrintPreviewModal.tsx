import React from 'react';
import { SalesTransaction } from '../../types/transaction';
import { UniversalPrintPreviewModal } from '../../components/print/UniversalPrintPreviewModal';

interface InvoicePrintPreviewModalProps {
  transaction: SalesTransaction | null;
  isOpen: boolean;
  onClose: () => void;
  forceMode?: 'regular' | 'thermal';
  previousPartyBalance?: number;
}

export const InvoicePrintPreviewModal: React.FC<InvoicePrintPreviewModalProps> = ({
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
        kind: 'sale',
        transaction,
        forceMode,
        previousPartyBalance,
      }}
      isOpen={isOpen}
      onClose={onClose}
    />
  );
};
