import React from 'react';
import { PosterStudioView } from './PosterStudioView';

/**
 * Legacy compatibility export for route `'marketing'` -> delegates cleanly to PosterStudioView.
 */
export const MarketingView: React.FC = () => <PosterStudioView />;
