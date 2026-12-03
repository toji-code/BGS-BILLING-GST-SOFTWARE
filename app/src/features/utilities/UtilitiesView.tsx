import React from 'react';
import { UtilitiesImportView } from './UtilitiesImportView';

/**
 * Legacy compatibility entrypoint — defaults directly to the clean Import Hub
 * without any cluttered 14-item Overview grid or 15-pill switcher bar.
 */
export const UtilitiesView: React.FC = () => {
  return <UtilitiesImportView />;
};
