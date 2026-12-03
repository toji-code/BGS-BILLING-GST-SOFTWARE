# 1-Click Static Online Store (`storefront-web`)

`storefront-web/index.html` is a zero-backend, single-file mobile catalog storefront that integrates with **BGS Billing Software**.

## How It Works
1. **Desktop Publish (`Online Store` → `Publish to Google Drive`):**
   - Uploads your live visible `kb_items` and store rules (`online_store_config`) to Google Drive (`BGS_Online_Store/store_catalog.json`) with public read access.
   - Generates a shareable compressed link (`?d=...`) that contains your live catalog right in the URL (zero backend, zero CORS delays) as well as Google Drive File ID links (`?id=<fileId>`).
2. **Customer Checkout (`🛍️ NEW ONLINE ORDER`):**
   - Customers browse categories, search products, add items to cart, choose **COD** or **UPI**, and tap **Send Order on WhatsApp**.
   - Your connected WhatsApp Business session inside the Billing App listens automatically for `🛍️ NEW ONLINE ORDER`, imports the order into **Customer Orders & Invoice Conversion**, and lets you convert it into a **GST Sale Invoice** (updating `store_stock` + double-entry General Ledger) in 1 click.

## Free Static Hosting (Optional Custom Domain)
You can deploy `storefront-web/` completely free on **Cloudflare Pages** or **GitHub Pages**:

### Option A: Cloudflare Pages (Recommended)
1. Push your repo or drag-and-drop the `storefront-web/` folder into **Cloudflare Dashboard → Workers & Pages → Create → Pages → Upload assets**.
2. Copy your deployed URL (e.g. `https://my-store.pages.dev`).
3. Paste it into **Marketing & Store → Online Store → Hosted Static Store URL** and save!

### Option B: Local Preview Inside BGS Billing Software
Click **Preview Storefront Now** in **Marketing & Store → Online Store** to launch the storefront immediately in your browser backed by local `./catalog.json`.
