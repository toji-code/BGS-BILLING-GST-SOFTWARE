import React, { useState, useRef, useEffect } from 'react';
import {
  MessageSquare,
  Globe,
  Share2,
  Download,
  Copy,
  ExternalLink,
  Sparkles,
  ShoppingBag,
  TrendingUp,
  Eye,
  CheckCircle2,
  Smartphone,
  Check,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { useCompanyStore } from '../../store/company.store';

interface PosterTemplate {
  id: string;
  category: 'Greetings' | 'Suvichar' | 'Offers' | 'Festivals';
  title: string;
  slogan: string;
  bgColor: string;
  accentColor: string;
}

const TEMPLATES: PosterTemplate[] = [
  {
    id: '1',
    category: 'Offers',
    title: 'Festive Mega Discount 20% OFF!',
    slogan: 'Premium quality products at unbeatable wholesale rates. Visit today!',
    bgColor: '#7C2D12',
    accentColor: '#F59E0B',
  },
  {
    id: '2',
    category: 'Suvichar',
    title: 'Focus On Quality, Success Will Follow',
    slogan: 'Your trusted partner in growth and sustainable business excellence.',
    bgColor: '#1E1B4B',
    accentColor: '#38BDF8',
  },
  {
    id: '3',
    category: 'Greetings',
    title: 'Wishing You A Prosperous & Joyful Week',
    slogan: 'May this week bring abundant growth and financial blessings to your family.',
    bgColor: '#064E3B',
    accentColor: '#34D399',
  },
  {
    id: '4',
    category: 'Festivals',
    title: 'Happy Diwali & New Year Celebrations',
    slogan: 'Warm wishes of prosperity, health, and endless joy to our valued customers!',
    bgColor: '#4C1D95',
    accentColor: '#F43F5E',
  },
];

export const MarketingView: React.FC = () => {
  const { activeCompany } = useCompanyStore();
  const [activeTab, setActiveTab] = useState<'posters' | 'store'>('posters');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedTemplate, setSelectedTemplate] = useState<PosterTemplate>(TEMPLATES[0]);

  // Poster Editor State
  const [businessName, setBusinessName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [customText, setCustomText] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Online Store Mock Orders
  const [storeOrders, setStoreOrders] = useState([
    { id: 'ORD-9801', date: '2026-11-27', customer: 'Rahul Sharma', mobile: '9845012345', amount: 3450.0, items: 3, status: 'Received' },
    { id: 'ORD-9799', date: '2026-11-26', customer: 'Pooja Verma', mobile: '9980112233', amount: 1200.0, items: 1, status: 'Dispatched' },
    { id: 'ORD-9784', date: '2026-11-25', customer: 'Amit Patel', mobile: '9741223344', amount: 8900.0, items: 6, status: 'Delivered' },
  ]);

  useEffect(() => {
    if (activeCompany) {
      setBusinessName(activeCompany.name || 'My Enterprise');
      setContactPhone(activeCompany.phone || '9876543210');
    }
  }, [activeCompany]);

  useEffect(() => {
    setCustomText(selectedTemplate.slogan);
  }, [selectedTemplate]);

  // Draw Canvas Poster
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Dimensions
    const width = 600;
    const height = 600;
    canvas.width = width;
    canvas.height = height;

    // Background Gradient
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, selectedTemplate.bgColor);
    gradient.addColorStop(1, '#0F172A');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Decorative Borders
    ctx.strokeStyle = selectedTemplate.accentColor;
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, width - 40, height - 40);

    // Accent Header Pill
    ctx.fillStyle = selectedTemplate.accentColor;
    ctx.beginPath();
    ctx.roundRect(width / 2 - 120, 50, 240, 36, 18);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(selectedTemplate.category.toUpperCase(), width / 2, 73);

    // Main Title
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(selectedTemplate.title, width / 2, 170);

    // Custom Slogan / Body text
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    const lines = [customText.substring(0, 50), customText.substring(50, 100)];
    ctx.fillText(lines[0], width / 2, 240);
    if (lines[1]) ctx.fillText(lines[1], width / 2, 268);

    // Decorative Divider Line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(80, 340);
    ctx.lineTo(width - 80, 340);
    ctx.stroke();

    // Footer: Company Name & Contact
    ctx.fillStyle = selectedTemplate.accentColor;
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(businessName, width / 2, 420);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '16px sans-serif';
    ctx.fillText(`📞 Contact: +91 ${contactPhone}`, width / 2, 460);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '12px sans-serif';
    ctx.fillText('Powered by Vyapar Desktop Billing Software', width / 2, 530);
  }, [selectedTemplate, businessName, contactPhone, customText]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${selectedTemplate.category}-poster-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(
      `*${selectedTemplate.title}*\n\n${customText}\n\n*${businessName}*\n📞 Contact: +91 ${contactPhone}`
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  const storeUrl = `https://store.vyaparapp.in/${(businessName || 'mybusiness').toLowerCase().replace(/\s+/g, '-')}`;

  const copyStoreUrl = () => {
    navigator.clipboard.writeText(storeUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const filteredTemplates = selectedCategory === 'All'
    ? TEMPLATES
    : TEMPLATES.filter((t) => t.category === selectedCategory);

  return (
    <div className="flex flex-col h-full bg-background text-foreground select-none p-4 overflow-y-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-primary" />
            <h1 className="text-xl font-bold text-foreground">Grow Your Business Suite</h1>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Automated WhatsApp promotional posters, festival greetings, and Online Store e-commerce catalog.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex items-center bg-secondary/80 p-1 rounded-lg border border-border">
          <button
            onClick={() => setActiveTab('posters')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'posters'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            WhatsApp Marketing
          </button>
          <button
            onClick={() => setActiveTab('store')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'store'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            My Online Store
          </button>
        </div>
      </div>

      {/* --- TAB 1: WHATSAPP MARKETING --- */}
      {activeTab === 'posters' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4">
          {/* Left Column: Template Selection & Form Customizer */}
          <div className="lg:col-span-5 space-y-4">
            {/* Category Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {['All', 'Offers', 'Suvichar', 'Greetings', 'Festivals'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                    selectedCategory === cat
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Template Thumbnails */}
            <div className="grid grid-cols-2 gap-3">
              {filteredTemplates.map((t) => (
                <div
                  key={t.id}
                  onClick={() => setSelectedTemplate(t)}
                  className={`p-3 rounded-lg border cursor-pointer transition-all ${
                    selectedTemplate.id === t.id
                      ? 'border-primary ring-2 ring-primary/20 bg-primary/5'
                      : 'border-border bg-card hover:border-border/80'
                  }`}
                >
                  <div
                    className="h-16 rounded-md mb-2 flex items-center justify-center p-2 text-center text-xs font-bold text-white shadow-inner"
                    style={{ backgroundColor: t.bgColor }}
                  >
                    {t.title}
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-foreground truncate">{t.category}</span>
                    <Badge variant="outline" className="text-[10px]">Use</Badge>
                  </div>
                </div>
              ))}
            </div>

            {/* Customization Card */}
            <Card className="border border-border bg-card">
              <CardHeader className="py-3 px-4 border-b border-border">
                <CardTitle className="text-xs font-bold text-foreground">
                  Customize Marketing Poster
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                    Business Display Name
                  </label>
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-border rounded-md bg-background text-foreground"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                    Contact Phone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-border rounded-md bg-background text-foreground"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                    Promotional Text / Slogan
                  </label>
                  <textarea
                    rows={2}
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-border rounded-md bg-background text-foreground"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleDownload}
                    className="flex-1 text-xs"
                  >
                    <Download className="w-3.5 h-3.5 mr-1.5" />
                    Download PNG
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleShareWhatsApp}
                    className="flex-1 text-xs text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/10"
                  >
                    <Share2 className="w-3.5 h-3.5 mr-1.5" />
                    Share on WhatsApp
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Live Poster Canvas Preview */}
          <div className="lg:col-span-7 flex flex-col items-center justify-center p-4 bg-secondary/30 rounded-xl border border-border">
            <span className="text-xs font-semibold text-muted-foreground mb-3 flex items-center gap-1.5">
              <Eye className="w-4 h-4" /> Live High-Resolution Graphic Preview
            </span>
            <div className="shadow-2xl rounded-xl overflow-hidden border border-border max-w-md w-full bg-slate-900">
              <canvas ref={canvasRef} className="w-full h-auto aspect-square block" />
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 2: MY ONLINE STORE --- */}
      {activeTab === 'store' && (
        <div className="space-y-6 pt-4">
          {/* Hero Store Setup Banner */}
          <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white rounded-xl p-6 shadow-md flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <span className="bg-white/20 text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full">
                E-Commerce Catalog Sync
              </span>
              <h2 className="text-xl font-bold mt-2">India Karega Business Online!</h2>
              <p className="text-xs text-blue-100 mt-1 max-w-xl">
                Your products are automatically synchronized to your mobile-friendly online storefront. Customers can browse, place orders, and pay online.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={copyStoreUrl}
                className="bg-white text-blue-700 hover:bg-blue-50 border-none text-xs font-bold"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 mr-1.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 mr-1.5" />}
                {copiedLink ? 'Copied Store URL' : 'Copy Store Link'}
              </Button>
            </div>
          </div>

          {/* Store Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="border border-border bg-card">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Catalog Items</span>
                  <div className="text-2xl font-black mt-1 text-foreground">48</div>
                  <span className="text-[11px] text-emerald-600 font-semibold">● Synced with Inventory</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <ShoppingBag className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-border bg-card">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Store Page Views</span>
                  <div className="text-2xl font-black mt-1 text-foreground">342</div>
                  <span className="text-[11px] text-muted-foreground">This Month</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
                  <Eye className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-border bg-card">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Web Orders Received</span>
                  <div className="text-2xl font-black mt-1 text-foreground">14</div>
                  <span className="text-[11px] text-emerald-600 font-semibold">+3 New Today</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-border bg-card">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Online Revenue</span>
                  <div className="text-2xl font-black mt-1 text-foreground">₹24,550</div>
                  <span className="text-[11px] text-muted-foreground">Via UPI / Razorpay</span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center">
                  <Smartphone className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Web Orders Table */}
          <Card className="border border-border bg-card">
            <CardHeader className="py-3 px-4 border-b border-border flex flex-row items-center justify-between">
              <CardTitle className="text-xs font-bold text-foreground">
                Incoming Online Store Orders
              </CardTitle>
              <Badge variant="outline" className="text-[10px]">Live Web Webhook</Badge>
            </CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-xs text-left">
                <thead className="bg-secondary/40 text-muted-foreground border-b border-border">
                  <tr>
                    <th className="py-2.5 px-3">Order ID</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Phone</th>
                    <th className="py-2.5 px-3 text-center">Items</th>
                    <th className="py-2.5 px-3 text-right">Order Total</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {storeOrders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-muted/50">
                      <td className="py-2.5 px-3 font-semibold text-primary">{ord.id}</td>
                      <td className="py-2.5 px-3">{ord.date}</td>
                      <td className="py-2.5 px-3 font-medium">{ord.customer}</td>
                      <td className="py-2.5 px-3 text-muted-foreground">{ord.mobile}</td>
                      <td className="py-2.5 px-3 text-center">{ord.items}</td>
                      <td className="py-2.5 px-3 text-right font-bold">₹{ord.amount.toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-center">
                        <Badge
                          variant={ord.status === 'Delivered' ? 'default' : 'outline'}
                          className="text-[10px]"
                        >
                          {ord.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs text-primary border-primary/30 hover:bg-primary/10"
                        >
                          Convert to Sale
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
