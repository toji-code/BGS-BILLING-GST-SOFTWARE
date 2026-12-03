import { create } from 'zustand';
import { PosterDesignState, WhatsAppSessionState } from '../types/marketing';

interface MarketingSharedState {
  whatsappStatus: WhatsAppSessionState | null;
  setWhatsAppStatus: (status: WhatsAppSessionState) => void;
  activePosterPngDataUrl: string | null;
  activePosterCaption: string;
  activePosterDesign: PosterDesignState | null;
  setActivePosterExport: (payload: {
    pngDataUrl: string;
    caption: string;
    design?: PosterDesignState | null;
  }) => void;
  newOrdersBadgeCount: number;
  setNewOrdersBadgeCount: (count: number) => void;
}

export const useMarketingSharedStore = create<MarketingSharedState>((set) => ({
  whatsappStatus: null,
  setWhatsAppStatus: (status) => set({ whatsappStatus: status }),
  activePosterPngDataUrl: null,
  activePosterCaption: '',
  activePosterDesign: null,
  setActivePosterExport: (payload) =>
    set({
      activePosterPngDataUrl: payload.pngDataUrl,
      activePosterCaption: payload.caption,
      activePosterDesign: payload.design ?? null,
    }),
  newOrdersBadgeCount: 0,
  setNewOrdersBadgeCount: (count) => set({ newOrdersBadgeCount: count }),
}));
