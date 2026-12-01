# Devisima Payment Integration - Paystack & Legal Requirements

## Paystack Integration Questions

These questions must be answered by Paystack support before enabling live automated seller payouts:

### 1. Marketplace Business Model Eligibility
- **Question**: Is Devisima's marketplace business model (where sellers sell digital products and Devisima takes a 15% commission) eligible for the proposed Paystack account setup?
- **Required Answer**: Confirmation that this business model is supported and which account type is required (Standard, Split Payments, or Marketplace)

### 2. Seller Payout Timing
- **Question**: Can seller payouts be delayed until weekly eligibility and fraud checks are complete? Does Paystack support holding funds and releasing them on a schedule controlled by the platform?
- **Required Answer**: Whether Paystack supports:
  - Delayed/weekly disbursements to sellers
  - Holding funds in escrow before release
  - Platform-controlled payout schedules
  - Any alternative mechanisms if delayed payouts are not supported

### 3. Processing Fee Allocation
- **Question**: Which supported Paystack arrangement allocates the processing fee to the seller (not Devisima)?
- **Required Answer**: Confirmation of the fee structure:
  - Who bears the Paystack processing fee (platform vs. seller)
  - Whether split payments can assign fees to the sub-account
  - Fee amount and whether it varies by transaction type

### 4. Full and Partial Refunds
- **Question**: How are full and partial refunds processed through Paystack? Does the original processing fee get returned?
- **Required Answer**:
  - Refund API capabilities (full vs. partial)
  - Processing fee treatment on refunds (is it returned to the platform/seller?)
  - Timeframe for refund completion
  - Any limitations on refunding after payout to seller

### 5. Seller Already Paid
- **Question**: What happens when a seller has already received their payout and a refund is later requested/approved?
- **Required Answer**:
  - Whether Paystack supports recovery from seller sub-accounts
  - Whether platform can offset against future earnings
  - Contractual requirements for seller recovery
  - Any manual recovery processes

### 6. Chargebacks and Negative Balances
- **Question**: How are chargebacks, negative balances, and failed transfers handled?
- **Required Answer**:
  - Chargeback notification process
  - Who bears the chargeback cost (platform vs. seller)
  - How negative seller balances are handled
  - Whether sub-accounts can go negative
  - Platform liability for chargebacks

### 7. Seller Verification Requirements
- **Question**: What seller verification and settlement requirements apply?
- **Required Answer**:
  - KYC requirements for sub-accounts
  - Business registration requirements (if any)
  - Bank account verification process
  - Settlement period requirements
  - Tax documentation requirements

### 8. Split Payments vs. Alternative
- **Question**: Should Devisima use Split Payments or an alternative arrangement (manual transfers after commission deduction)?
- **Required Answer**:
  - Pros/cons of Split Payments for this use case
  - Whether Split Payments supports delayed seller disbursements
  - Whether manual transfers provide more control
  - Recommended approach for weekly payouts with fraud checks

## Legal Review Requirements

The following documents must be reviewed by a qualified Nigerian lawyer:

### 1. Terms of Service
**Review Points**:
- Consumer rights under Nigerian law (Consumer Protection Act, FCCPC regulations)
- Limitation of liability clauses
- Dispute resolution mechanisms
- Governing law and jurisdiction
- Platform liability for seller products
- Payment processing and refund terms
- Seller obligations and warranties
- Intellectual property rights
- Data protection compliance (NDPR)

### 2. Privacy Policy
**Review Points**:
- NDPR (Nigeria Data Protection Regulation) compliance
- Data collection and processing purposes
- User rights under NDPR
- Data retention periods
- Third-party data sharing (especially with Paystack)
- Security measures
- Data breach notification requirements
- Cross-border data transfer (if applicable)

### 3. Cookie Policy
**Review Points**:
- Cookie types and purposes
- User consent mechanisms
- NDPR compliance for tracking technologies
- Third-party cookie usage

### 4. Refund Request Handling
**Review Points**:
- Compliance with mandatory consumer rights under Nigerian law
- Refund processing requirements and timeframes
- Information required to review a request
- Seller recovery rights
- Chargeback handling procedures
- Digital product complaints and consumer rights

### 5. Seller Agreement
**Review Points**:
- Seller warranties and representations
- Product quality obligations
- Intellectual property warranties
- Indemnification clauses
- Commission and fee disclosure
- Payout terms and conditions
- Refund handling obligations
- Tax obligations
- Termination rights
- Liability limitations

### 6. Payment Settlement Terms
**Review Points**:
- Legal validity of holding seller funds before payout
- Escrow arrangement compliance
- Commission deduction legality
- Recovery rights for refunds/chargebacks
- Tax withholding requirements (if any)
- Withholding tax on payments to non-resident sellers

### 7. Consumer Rights Compliance
**Specific Nigerian Laws to Consider**:
- Consumer Protection Council Act
- Federal Competition and Consumer Protection Act (FCCPA)
- Nigeria Data Protection Regulation (NDPR)
- Cybercrimes Act (for electronic transactions)
- CBN regulations on electronic payments
- Tax laws (CITA, VAT Act)

### 8. Payment Provider Agreement
**Review Points**:
- Paystack terms of service compliance
- Fee structure transparency
- Dispute resolution with Paystack
- Liability allocation for payment failures
- Data processing agreement with Paystack
- Regulatory compliance requirements

## Additional Considerations

### Tax Compliance
- VAT collection and remittance obligations
- Withholding tax on seller payouts
- Seller tax reporting requirements
- Digital services tax (if applicable)

### Regulatory Compliance
- CBN guidelines for payment service providers
- FCCPC registration requirements
- NDPR registration with NDPB
- Business registration requirements

### Insurance
- Professional liability insurance
- Cyber insurance
- Fraud insurance for payment transactions

## Questions for Legal Counsel

1. Does our current Terms of Service adequately protect Devisima from liability for defective seller products?
2. Are our refund restrictions compliant with mandatory consumer rights under Nigerian law?
3. Can we legally hold seller funds before weekly payouts, or does this require a specific escrow arrangement?
4. What are our obligations when a seller is sued for copyright infringement related to products sold on Devisima?
5. Are our data protection practices fully compliant with NDPR?
6. What disclosures are required for commission rates and payment processing fees?
7. Can we legally recover overpaid amounts from sellers for refunds/chargebacks?
8. What are our obligations for reporting seller income to tax authorities?
9. Do we need specific licenses or registrations to operate this marketplace in Nigeria?
10. Are our limitation of liability clauses enforceable under Nigerian law?

## Implementation Notes

### Current Implementation Status
- ✅ 15% platform commission (1500 bps) set as default
- ✅ Server-side payment initialization with authoritative prices
- ✅ Server-side Paystack transaction verification
- ✅ Secure webhook signature verification
- ✅ Idempotent payment processing
- ✅ Database transactions for financial updates
- ✅ Download access only after payment verification
- ✅ Seller earnings ledger with commission tracking
- ✅ Weekly payout workflow with eligibility checks
- ✅ Refund request workflow with evidence collection
- ✅ Admin refund review system with audit trail
- ✅ Download revocation after successful refunds
- ✅ Refund reconciliation for seller earnings
- ✅ Fraud detection mechanisms (payment risk, payout risk)
- ✅ Admin financial dashboard with real data

### Limitations Requiring Paystack Confirmation
- ⚠️ Weekly seller payout timing (delayed disbursements)
- ⚠️ Processing fee allocation to sellers
- ⚠️ Seller recovery after payout for refunds
- ⚠️ Chargeback handling and negative balances
- ⚠️ Escrow arrangement for holding funds

### Legal Review Priority
1. Refund handling - Must respect mandatory consumer rights
2. Seller Agreement - Liability and indemnification clauses
3. Terms of Service - Platform liability for seller products
4. Privacy Policy - NDPR compliance
5. Payment Settlement - Legal validity of holding seller funds

## Next Steps

1. Contact Paystack support with the questions above
2. Engage Nigerian legal counsel for document review
3. Update policies based on legal recommendations
4. Adjust payout workflow based on Paystack capabilities
5. Implement any additional compliance measures required
6. Document the final confirmed integration approach

## TwelveAI Business test-mode checkout

TwelveAI is an additional checkout option; Paystack remains the default and its existing keys, routes, and payout configuration are unchanged. TwelveAI initialization is hard-restricted to `TWELVEAI_MODE=test` and a `tw_test_` secret key. Do not configure a live TwelveAI key or enable live payments as part of this integration.

### Server environment

Set these values in local development or an isolated staging environment:

```env
TWELVEAI_SECRET_KEY=tw_test_...
TWELVEAI_PUBLIC_KEY=tw_pub_test_...
TWELVEAI_MODE=test
TWELVEAI_WEBHOOK_SECRET=...
```

`TWELVEAI_SECRET_KEY` and `TWELVEAI_WEBHOOK_SECRET` are server-only. `TWELVEAI_PUBLIC_KEY` is listed for the provider's test key pair but is not needed by Devisima's hosted-checkout API. Do not rename any of these to `NEXT_PUBLIC_*`. Apply database migrations with `npm run db:deploy`.

The checkout sends the authenticated buyer email and server-calculated order total (converted from NGN to kobo), a unique payment reference, the same-origin `/checkout/callback` URL, and internal order metadata to TwelveAI. TwelveAI checkout is shown only when a test secret key and test mode are configured. The callback and `/api/payments/verify` endpoint confirm payment with TwelveAI; the signed webhook endpoint `/api/payments/twelveai/webhook` also verifies the transaction with TwelveAI before fulfillment. Both feed the existing atomic order, purchase, download-access, sales, and earnings flow. Duplicate events/repeated confirmation do not create duplicate purchase or seller ledger rows. The 15% commission and 85% seller allocation remain in Devisima's fulfillment ledger; no split or payout is sent by test-mode payment initialization.

### Purchase and security test steps

1. Use a disposable database and a non-production app origin. Configure the test-only environment values above, run `npm run db:deploy`, then start the app with `npm run dev`.
2. In TwelveAI's test dashboard, configure the webhook URL as `https://<reachable-test-origin>/api/payments/twelveai/webhook` and obtain its webhook signing secret for `TWELVEAI_WEBHOOK_SECRET`. A local app needs a temporary HTTPS tunnel for provider-delivered webhooks.
3. Sign in as a buyer, add a published digital product, open checkout, select **TwelveAI (Test)**, and accept the product terms.
4. Complete checkout with test card `4084 0840 8408 4081`, any CVV, a future expiry, and OTP `123456`. Confirm the order is paid, exactly one purchase/download entitlement exists, the product sales count changes once, and seller earnings show the existing 15% commission / 85% allocation. Download the file as the buyer, then confirm a different account cannot download it.
5. Test a declined/failed attempt using the failure scenario provided by the TwelveAI test dashboard. Confirm the order does not grant a purchase or download, the payment is marked failed after server verification, and the cart remains available. Close/cancel a separate hosted checkout and confirm its redirect alone never grants access; verify the status again from Devisima.
6. Re-run server verification for a successful reference through the pending payment page's **Check payment again** action. Confirm repeated verification leaves one purchase, one seller sale ledger row per order item, and one sales increment.
7. For webhook signature and duplicate-delivery checks, use an already-successful test reference. This PowerShell snippet signs the exact JSON body with the configured webhook secret and posts the same event twice:

   ```powershell
   $env:TWELVEAI_TEST_BODY = '{"event":"charge.success","data":{"reference":"TW-REPLACE-WITH-TEST-REFERENCE"}}'
   $env:TWELVEAI_TEST_TIMESTAMP = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds().ToString()
   $env:TWELVEAI_TEST_EVENT_ID = [guid]::NewGuid().ToString()
   $signature = node -e "const c=require('node:crypto');process.stdout.write(c.createHmac('sha512',process.env.TWELVEAI_WEBHOOK_SECRET).update(process.env.TWELVEAI_TEST_BODY).digest('hex'))"
   $headers = @{
     'x-twelveai-signature' = $signature
     'x-twelveai-timestamp' = $env:TWELVEAI_TEST_TIMESTAMP
     'x-twelveai-event-id' = $env:TWELVEAI_TEST_EVENT_ID
   }
   1..2 | ForEach-Object {
     Invoke-RestMethod -Uri 'http://localhost:3000/api/payments/twelveai/webhook' -Method Post -ContentType 'application/json' -Headers $headers -Body $env:TWELVEAI_TEST_BODY
   }
   ```

   Both calls should be acknowledged; verify the purchase, seller earning, and sales count remain single. To test signature rejection, repeat with an incorrect `x-twelveai-signature` and expect HTTP 401. To test stale-event rejection, change the timestamp to a value more than five minutes old and expect HTTP 401.

8. Run `npx prisma validate`, `npx tsc --noEmit`, and ESLint on the changed TypeScript files. Do not use real card details or live keys during these checks.
