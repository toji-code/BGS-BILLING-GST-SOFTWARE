import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, Maximize2, MessageSquare, QrCode, X } from 'lucide-react';
import { generateQrDataUrl } from '../../utils/upi-qr';
import { useQrLightboxStore } from '../../store/qr-lightbox.store';
import { useWhatsAppShareStore } from '../../store/whatsapp-share.store';
import { Button } from '../ui/button';

export interface InteractiveQrCodeProps {
  /** Raw payload string (e.g. upi://pay?... or https://... or otpauth://...). Generates crisp QR automatically. */
  value?: string;
  /** Pre-rendered QR image data URL (e.g. WhatsApp Web session qrDataUrl). */
  src?: string;
  /** Modal title shown when enlarged */
  title: string;
  subtitle?: string;
  /** Caption/ID displayed beneath the 360px enlarged QR */
  captionText?: string;
  shareMessage?: string;
  fileName?: string;
  alt?: string;
  /** Inline pixel size (default 140) */
  size?: number;
  className?: string;
  imgClassName?: string;
}

export const InteractiveQrCode: React.FC<InteractiveQrCodeProps> = ({
  value,
  src,
  title,
  subtitle,
  captionText,
  shareMessage,
  fileName,
  alt,
  size = 140,
  className = '',
  imgClassName = '',
}) => {
  const openQrLightbox = useQrLightboxStore((s) => s.openQrLightbox);
  const [renderedSrc, setRenderedSrc] = useState<string>(src || '');

  useEffect(() => {
    if (src) {
      setRenderedSrc(src);
      return;
    }
    if (!value) {
      setRenderedSrc('');
      return;
    }
    let alive = true;
    void generateQrDataUrl(value, { width: Math.max(240, size * 2), margin: 1 }).then((url) => {
      if (alive) setRenderedSrc(url);
    });
    return () => {
      alive = false;
    };
  }, [value, src, size]);

  if (!renderedSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-secondary/20 text-muted-foreground ${className}`}
        style={{ width: size, height: size }}
      >
        <QrCode className="w-7 h-7 opacity-40" />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openQrLightbox({
          title,
          subtitle,
          value,
          src: renderedSrc,
          captionText: captionText ?? value,
          shareMessage,
          fileName,
        });
      }}
      title="Click to enlarge, share & download High-DPI QR"
      className={`group relative inline-flex items-center justify-center rounded-xl bg-white p-1.5 border border-border shadow-xs hover:ring-2 hover:ring-primary/60 transition-all cursor-pointer ${className}`}
    >
      <img
        src={renderedSrc}
        alt={alt || title}
        style={{ width: size, height: size }}
        className={`rounded-lg object-contain ${imgClassName}`}
      />
      <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded-md bg-slate-900/85 px-1.5 py-0.5 text-[9px] font-bold text-white opacity-85 group-hover:opacity-100 shadow-xs">
        <Maximize2 className="w-2.5 h-2.5" />
        Zoom
      </span>
    </button>
  );
};

export const GlobalQrLightboxModal: React.FC = () => {
  const { target, closeQrLightbox } = useQrLightboxStore();
  const openWhatsAppShare = useWhatsAppShareStore((s) => s.openWhatsAppShare);

  const [hiResDataUrl, setHiResDataUrl] = useState<string>('');
  const [copiedText, setCopiedText] = useState(false);
  const [copiedImg, setCopiedImg] = useState(false);

  useEffect(() => {
    if (!target) {
      setHiResDataUrl('');
      return;
    }
    setCopiedText(false);
    setCopiedImg(false);
    if (target.value) {
      let alive = true;
      void generateQrDataUrl(target.value, { width: 720, margin: 2 }).then((url) => {
        if (alive) setHiResDataUrl(url || target.src || '');
      });
      return () => {
        alive = false;
      };
    }
    setHiResDataUrl(target.src || '');
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeQrLightbox();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, closeQrLightbox]);

  if (!target) return null;

  const buildPrintableCardDataUrl = async (): Promise<string> => {
    const srcUrl = hiResDataUrl || target.src;
    if (!srcUrl) return '';
    const canvas = document.createElement('canvas');
    canvas.width = 760;
    canvas.height = 920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return srcUrl;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'center';
    ctx.font = '800 30px Inter, system-ui, sans-serif';
    ctx.fillText(String(target.title || 'QR Code').slice(0, 42), 380, 68);

    if (target.subtitle) {
      ctx.fillStyle = '#475569';
      ctx.font = '600 18px Inter, system-ui, sans-serif';
      ctx.fillText(String(target.subtitle).slice(0, 56), 380, 102);
    }

    const img = new Image();
    img.src = srcUrl;
    await new Promise((res) => {
      img.onload = res;
      img.onerror = res;
    });

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(100, 140, 560, 560, 24);
    ctx.stroke();
    ctx.drawImage(img, 120, 160, 520, 520);

    if (target.captionText) {
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 20px monospace';
      ctx.fillText(String(target.captionText).slice(0, 52), 380, 765);
    }

    ctx.fillStyle = '#64748B';
    ctx.font = '600 16px Inter, system-ui, sans-serif';
    ctx.fillText('Generated by BGS Billing Software', 380, 865);
    return canvas.toDataURL('image/png');
  };

  const handleDownloadPng = async () => {
    const pngUrl = await buildPrintableCardDataUrl();
    if (!pngUrl) return;
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = `${(target.fileName || target.title || 'qr-code')
      .replace(/[^a-z0-9]+/gi, '-')
      .toLowerCase()}.png`;
    a.click();
  };

  const handleCopyImage = async () => {
    const srcUrl = await buildPrintableCardDataUrl();
    if (!srcUrl) return;
    try {
      const resp = await fetch(srcUrl);
      const blob = await resp.blob();
      if (navigator.clipboard && typeof (window as any).ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new (window as any).ClipboardItem({ 'image/png': blob })]);
        setCopiedImg(true);
        setTimeout(() => setCopiedImg(false), 2000);
        return;
      }
    } catch {
      // Fallback to copying text caption
    }
    if (target.captionText || target.value) {
      await navigator.clipboard.writeText(target.captionText || target.value || '');
      setCopiedImg(true);
      setTimeout(() => setCopiedImg(false), 2000);
    }
  };

  const handleCopyCaption = async () => {
    const txt = target.captionText || target.value || '';
    if (!txt) return;
    await navigator.clipboard.writeText(txt);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 1800);
  };

  const handleShare = () => {
    const msg =
      target.shareMessage ||
      `${target.title}${target.subtitle ? `\n${target.subtitle}` : ''}${
        target.captionText ? `\n${target.captionText}` : ''
      }`;
    closeQrLightbox();
    openWhatsAppShare({
      documentType: 'REPORT',
      title: target.title,
      defaultMessage: msg,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={closeQrLightbox}
    >
      <div
        className="bg-card border border-border rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-foreground"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
          <div className="min-w-0">
            <h3 className="text-base font-extrabold tracking-tight truncate">{target.title}</h3>
            {target.subtitle && (
              <p className="text-xs text-muted-foreground mt-0.5 truncate">{target.subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={closeQrLightbox}
            className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-center">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm inline-flex items-center justify-center">
            {hiResDataUrl ? (
              <img
                src={hiResDataUrl}
                alt={target.title}
                className="w-[360px] max-w-full aspect-square object-contain"
              />
            ) : (
              <div className="w-[360px] max-w-full aspect-square flex items-center justify-center text-slate-400">
                <QrCode className="w-14 h-14 animate-pulse" />
              </div>
            )}
          </div>
        </div>

        {(target.captionText || target.value) && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-muted/60 border border-border">
            <span className="text-[11px] font-mono text-foreground truncate select-all">
              {target.captionText || target.value}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyCaption()}
              className="text-[11px] font-bold text-primary hover:underline shrink-0 inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedText ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              {copiedText ? 'Copied' : 'Copy'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 pt-1">
          <Button type="button" size="sm" variant="outline" onClick={() => void handleDownloadPng()}>
            <Download className="w-3.5 h-3.5 mr-1.5" />
            PNG
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => void handleCopyImage()}>
            {copiedImg ? <Check className="w-3.5 h-3.5 mr-1.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 mr-1.5" />}
            {copiedImg ? 'Copied' : 'Copy Img'}
          </Button>
          <Button
            type="button"
            size="sm"
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
            onClick={handleShare}
          >
            <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
            Share
          </Button>
        </div>
      </div>
    </div>
  );
};
