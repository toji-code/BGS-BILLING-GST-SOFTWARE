import React from 'react';
import { SalesTransaction, TXN_SUB_TYPE_POS } from '../../types/transaction';
import { UniversalPrintPreviewModal } from '../../components/print/UniversalPrintPreviewModal';
import { usePrintStore } from '../../store/print.store';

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
  const posDefaultPrintMode = usePrintStore((s) => s.config.posDefaultPrintMode || 'thermal');

  if (!isOpen || !transaction) return null;

  const resolvedForceMode =
    forceMode || (transaction.txn_sub_type === TXN_SUB_TYPE_POS ? posDefaultPrintMode : undefined);

  return (
    <UniversalPrintPreviewModal
      target={{
        kind: 'sale',
        transaction,
        forceMode: resolvedForceMode,
        previousPartyBalance,
      }}
      isOpen={isOpen}
      onClose={onClose}
    />
  );
};
