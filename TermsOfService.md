# Terms of Service — BGS Billing Software

**Effective Date:** December 2026  
**Application:** BGS Billing & GST Software (`com.bgs.billingsoftware`)  
**Repository:** [https://github.com/toji-code/BGS-BILLING-GST-SOFTWARE](https://github.com/toji-code/BGS-BILLING-GST-SOFTWARE)

---

## 1. Open Source License

BGS Billing Software is distributed under the **MIT License** (see [`LICENSE`](LICENSE)). By downloading, installing, or running the Software, you agree to the terms of the MIT License.

---

## 2. User Responsibility for Statutory & Tax Compliance

While BGS Billing Software provides tools for GST invoicing, HSN/SAC tax calculations, GSTR-1/2/3B/9 summaries, TDS/TCS reporting, E-Way Bill / E-Invoice JSON exports, and double-entry accounting ledgers:

- **You and your qualified Chartered Accountant / Tax Advisor** remain solely responsible for verifying tax rates, HSN classifications, ledger mappings, statutory deadlines, and official filings submitted to tax portals.
- Always verify generated JSON files, return summaries, and year-end closing balances prior to official submission.

---

## 3. Local Data & Backup Responsibility

Because BGS Billing Software operates offline on local SQLite databases stored on your hardware:

- **Maintaining Backups:** You are responsible for enabling regular local and/or encrypted Google Drive backups (`.bgsbak`) and securely retaining any custom backup passphrases. Lost passphrases cannot be recovered by the authors.
- **Account Security:** When configuring multi-user access (`Owner`, `Manager`, `Accountant`, `Counter Biller`), ensure strong Owner credentials and recovery email settings are safely maintained.

---

## 4. Third-Party Services

Optional integrations with Google APIs (Google Drive, Gmail), WhatsApp Web, or user-hosted Cloudflare Workers / GitHub Pages remain subject to those respective providers' terms of service and policies.

---

## 5. Disclaimer of Warranty & Limitation of Liability

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES, OR OTHER LIABILITY, INCLUDING BUSINESS INTERRUPTION, TAX PENALTIES, OR DATA LOSS, ARISING FROM THE USE OF THE SOFTWARE.
