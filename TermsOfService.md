# Terms of Service — BGS-BILLING-GST-SOFTWARE

**Last Updated:** December 2026  
**Effective Date:** December 2026  
**Application Name:** `BGS-BILLING-GST-SOFTWARE` (`com.bgs.billingsoftware`)  
**Official Portal:** [https://toji-code.github.io/](https://toji-code.github.io/)  
**Source Repository:** [https://github.com/toji-code/free-gst-billing-pos-drive-backup-multi-device-sync](https://github.com/toji-code/free-gst-billing-pos-drive-backup-multi-device-sync)  
**Developer Contact:** `toji.code.dev@gmail.com`

---

## 1. Acceptance of Terms & 100% Free MIT License Grant

By downloading, installing, accessing, or using **BGS-BILLING-GST-SOFTWARE** (the "Software"), you agree to be bound by these Terms of Service and our [Privacy Policy](https://toji-code.github.io/privacy.html).

BGS-BILLING-GST-SOFTWARE is **100% free and open-source software** licensed under the [**MIT License**](LICENSE). You are granted a worldwide, royalty-free, perpetual license to install, use, copy, modify, and distribute the Software for both **personal and commercial business purposes**, with zero subscription fees or per-device charges, subject to keeping copyright and license notices intact.

---

## 2. Offline-First Architecture & User Data Ownership

You retain **100% ownership and exclusive custody** of all business databases (`*.sqlite`), invoices, party records, inventory logs, financial statements, and `.bgsbak` backup archives created with the Software. Because no centralized accounting cloud server stores your ledgers, the developer cannot view, edit, recover, or restore your local files.

---

## 3. Statutory Tax, GST & Accounting Compliance Responsibility

BGS-BILLING-GST-SOFTWARE provides software tools designed to assist businesses with GST invoicing, HSN/SAC tax classification, **GSTR-1 / GSTR-2 / GSTR-3B / GSTR-9** summaries, **TDS / TCS** registers, E-Way Bill and NIC E-Invoice JSON generation, double-entry journal postings, and statutory audit logs. However:

1. **Verification Obligation:** **You and your qualified Chartered Accountant, tax practitioner, or auditor** are solely responsible for verifying tax rates, HSN/SAC codes, Place of Supply rules, reverse-charge flags, invoice numbering continuity, ledger mappings, and closing balances before relying on or uploading data to the GST Portal or any tax authority.
2. **No Legal or Tax Advice:** The Software is a bookkeeping utility and does not constitute certified legal, tax, financial, or statutory auditing advice.

---

## 4. Backup Stewardship, Passphrases & Credential Security

1. **Automated Backups Recommended:** Hardware failure, OS corruption, or accidental deletion can permanently damage unbacked local SQLite files. You are responsible for enabling regular automated local backups and/or encrypted Google Drive backups (`.bgsbak`) and periodically verifying restores.
2. **Encryption Passphrases & Keys:** Custom backup passphrases, Owner passwords/PINs, and TOTP 2FA recovery keys are never transmitted to the developer. Lost passphrases or wiped vaults cannot be recovered by the authors.
3. **Multi-User Permissions:** When enabling `Owner`, `Manager`, `Accountant`, and `Counter Biller` user roles, you are responsible for safeguarding administrative credentials.

---

## 5. Google OAuth 2.0 & Third-Party Service Usage

Optional integrations inside the Software connect directly to third-party providers configured or authorized by you:

- **Google APIs (`drive.file`, `gmail.send`):** Your use of Google Drive backup/sync and Gmail invoice dispatch is governed by Google's Terms of Service and our Google API Limited Use commitments in our [Privacy Policy](https://toji-code.github.io/privacy.html). You agree to send emails only to legitimate customers, vendors, or team members in compliance with applicable anti-spam laws.
- **WhatsApp Web Automation & Broadcasts:** You are solely responsible for ensuring that messages, invoices, and promotional broadcasts sent through your paired WhatsApp session comply with WhatsApp's Business/Messaging Policies and customer consent laws.
- **D2C Online Storefront & Relays:** If you deploy static storefront catalogs to GitHub Pages or configure Cloudflare Worker order relays, you are responsible for the accuracy of your published product listings, pricing, fulfillment, and terms of sale with your customers.

---

## 6. Permitted & Prohibited Conduct

You agree not to use the Software or its email/WhatsApp dispatch capabilities to distribute unsolicited bulk spam, malware, fraudulent invoices, or unlawful content, and not to misrepresent modified forks as official verified releases from `toji-code`.

---

## 7. Disclaimer of Warranties

TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, BGS-BILLING-GST-SOFTWARE IS PROVIDED **"AS IS"** AND **"AS AVAILABLE"**, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, REGULATORY COMPLIANCE GUARANTEE, NON-INFRINGEMENT, OR UNINTERRUPTED ERROR-FREE OPERATION.

---

## 8. Limitation of Liability

TO THE FULLEST EXTENT PERMITTED BY LAW, IN NO EVENT SHALL THE AUTHORS, MAINTAINERS (`toji-code`), OR COPYRIGHT HOLDERS BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING BUT NOT LIMITED TO LOSS OF PROFITS, DATA LOSS, TAX PENALTIES, LATE FILING INTEREST, OR BUSINESS INTERRUPTION ARISING OUT OF OR IN CONNECTION WITH THE USE OR INABILITY TO USE THE SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.

---

## 9. Governing Law & Modifications

These Terms of Service shall be governed by and construed in accordance with the laws of **India**, without regard to conflict-of-law principles. We may revise these Terms from time to time by publishing updated versions at [**https://toji-code.github.io/terms.html**](https://toji-code.github.io/terms.html) and in this repository.

---

## 10. Contact

For licensing questions, legal notices, or support inquiries:

- **Developer Email:** `toji.code.dev@gmail.com`
- **Portal Terms URL:** [https://toji-code.github.io/terms.html](https://toji-code.github.io/terms.html)
- **GitHub Repository:** [https://github.com/toji-code/free-gst-billing-pos-drive-backup-multi-device-sync](https://github.com/toji-code/free-gst-billing-pos-drive-backup-multi-device-sync)
