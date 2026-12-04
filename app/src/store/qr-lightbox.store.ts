import { create } from 'zustand';

export interface QrLightboxTarget {
  title: string;
  subtitle?: string;
  value?: string; // Raw QR payload string (rendered high-DPI on open)
  src?: string; // Pre-rendered QR data URL fallback
  captionText?: string;
  shareMessage?: string;
  fileName?: string;
}

interface QrLightboxState {
  target: QrLightboxTarget | null;
  openQrLightbox: (target: QrLightboxTarget) => void;
  closeQrLightbox: () => void;
}

export const useQrLightboxStore = create<QrLightboxState>((set) => ({
  target: null,
  openQrLightbox: (target) => set({ target }),
  closeQrLightbox: () => set({ target: null }),
}));
