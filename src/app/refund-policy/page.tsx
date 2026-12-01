import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "No Refunds Policy - Devisima",
  description: "Devisima's policy for refunds, returns, and digital product purchases.",
};

export default function RefundPolicyPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>

        <h1 className="mb-4 text-4xl font-bold tracking-tight text-foreground">Devisima No Refunds Policy</h1>
        <p className="mb-8 text-muted-foreground">Effective date: 2026-12-01 | Last updated: 2026-12-01</p>

        <div className="prose prose-sm max-w-none sm:prose-base">
          <section className="mb-8">
            <h2 className="mb-4 text-2xl font-semibold text-foreground">1. Introduction</h2>
            <p className="text-muted-foreground">
              This No Refunds Policy explains Devisima&apos;s refund rules for purchases made through our digital marketplace.
            </p>
            <p className="text-muted-foreground">
              Devisima provides access to digital products, including source code, website templates, software projects, applications, plugins, APIs, UI kits, and other downloadable resources.
            </p>
            <p className="text-muted-foreground">
              <strong>All purchases made on Devisima are considered final. We generally do not offer refunds, returns, or exchanges once a payment has been successfully completed.</strong>
            </p>
            <p className="text-muted-foreground">
              By completing a purchase on Devisima, you acknowledge and agree to this policy, subject to any consumer rights that cannot legally be excluded under applicable law.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-4 text-2xl font-semibold text-foreground">2. All Sales Are Final</h2>
            <p className="text-muted-foreground">Due to the digital nature of products sold on Devisima:</p>
            <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
              <li>All completed purchases are final.</li>
              <li>Buyers should carefully review product descriptions, previews, features, compatibility requirements, and licenses before purchasing.</li>
              <li>Downloaded digital products cannot be physically returned.</li>
              <li>Changing your mind after purchasing does not qualify for a refund.</li>
              <li>Buyers are responsible for ensuring that a product meets their needs before completing payment.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="mb-4 text-2xl font-semibold text-foreground">3. No Refunds for Change of Mind</h2>
            <p className="text-muted-foreground">Devisima does not offer refunds simply because:</p>
            <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
              <li>A buyer changes their mind after purchasing.</li>
              <li>A buyer no longer needs the product.</li>
              <li>A buyer finds another product they prefer.</li>
              <li>A buyer purchases the wrong product due to failing to review its description.</li>
              <li>A buyer lacks the technical knowledge or experience to use a product as described.</li>
              <li>A buyer does not like the product despite it matching its advertised description and features.</li>
            </ul>
          </section>

          <section className="mb-8">
            <h2 className="mb-4 text-2xl font-semibold text-foreground">4. Product Information and Buyer Responsibility</h2>
            <p className="text-muted-foreground">Before purchasing, buyers should carefully examine:</p>
            <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
              <li>Product descriptions and features.</li>
              <li>Screenshots, previews, and demonstrations.</li>
              <li>Supported software, frameworks, and versions.</li>
              <li>System requirements and compatibility.</li>
              <li>Included files and product contents.</li>
              <li>Applicable usage and licensing restrictions.</li>
            </ul>
            <p className="text-muted-foreground">Devisima encourages buyers to review all available information before making a purchase.</p>
          </section>

          <section className="mb-8">
            <h2 className="mb-4 text-2xl font-semibold text-foreground">5. Exceptional Circumstances and Legal Rights</h2>
            <p className="text-muted-foreground">
              Although Devisima maintains a no-refunds approach, certain circumstances may require investigation or a remedy under applicable law.
            </p>
            <p className="text-muted-foreground">Nothing in this policy removes any consumer rights that cannot legally be excluded.</p>
            <p className="text-muted-foreground">Where applicable law requires a refund or another remedy, Devisima will comply with those requirements.</p>
          </section>

          <section className="mb-8">
            <h2 className="mb-4 text-2xl font-semibold text-foreground">6. Duplicate or Unauthorized Payments</h2>
            <p className="text-muted-foreground">
              If you believe you have been charged multiple times for the same purchase or that a transaction was unauthorized, contact Devisima Support.
            </p>
            <p className="text-muted-foreground">
              These cases will be investigated and handled in accordance with applicable payment-provider procedures and legal requirements.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-4 text-2xl font-semibold text-foreground">7. Digital Product Access</h2>
            <p className="text-muted-foreground">
              After successful payment, buyers receive access to the purchased digital product according to the applicable listing and license terms.
            </p>
            <p className="text-muted-foreground">
              Devisima may restrict or revoke access where an order is reversed, fraudulent, or otherwise invalid, subject to applicable law.
            </p>
            <p className="text-muted-foreground">
              Purchasing a digital product does not automatically transfer ownership of its intellectual property. Buyers must comply with the product&apos;s applicable license.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-4 text-2xl font-semibold text-foreground">8. Seller Responsibilities</h2>
            <p className="text-muted-foreground">Sellers on Devisima are responsible for:</p>
            <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
              <li>Providing accurate product descriptions.</li>
              <li>Uploading the files and materials advertised.</li>
              <li>Ensuring they have the necessary rights to sell their products.</li>
              <li>Clearly stating product requirements and licensing conditions.</li>
              <li>Providing products that reasonably match their listings.</li>
            </ul>
            <p className="text-muted-foreground">
              Devisima may investigate reports of misleading listings, defective products, or seller misconduct and take appropriate action under its marketplace rules.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-4 text-2xl font-semibold text-foreground">9. Payment Disputes and Chargebacks</h2>
            <p className="text-muted-foreground">
              Buyers who experience an unauthorized or incorrectly processed payment should contact Devisima Support.
            </p>
            <p className="text-muted-foreground">
              Devisima may investigate disputed transactions and provide relevant transaction information to payment providers where permitted.
            </p>
            <p className="text-muted-foreground">
              Submitting a chargeback does not guarantee a particular outcome. Fraudulent or abusive payment disputes may result in account restrictions where appropriate and lawful.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-4 text-2xl font-semibold text-foreground">10. Fraud and Abuse</h2>
            <p className="text-muted-foreground">
              Devisima reserves the right to investigate suspected fraudulent purchases, payment manipulation, account abuse, or other suspicious activity.
            </p>
            <p className="text-muted-foreground">
              Appropriate action may be taken against accounts involved in confirmed abuse, subject to applicable law and available review procedures.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-4 text-2xl font-semibold text-foreground">11. Changes to This Policy</h2>
            <p className="text-muted-foreground">
              Devisima may update this policy when necessary to reflect changes in marketplace operations, services, or legal requirements.
            </p>
            <p className="text-muted-foreground">
              Updated versions will be published on this page with a revised effective date.
            </p>
          </section>

          <section className="mb-8">
            <h2 className="mb-4 text-2xl font-semibold text-foreground">12. Contact Us</h2>
            <p className="text-muted-foreground">
              For questions about this policy or payment-related issues, contact:
            </p>
            <p className="text-muted-foreground">
              <strong>Business Name:</strong> Devisima<br />
              <strong>Email:</strong> <a href="mailto:support@devisima.app" className="font-semibold text-primary hover:underline">support@devisima.app</a><br />
              <strong>Location:</strong> Lagos, Nigeria<br />
              <strong>Website:</strong> <a href="https://devisima.vercel.app/" className="font-semibold text-primary hover:underline">https://devisima.vercel.app/</a>
            </p>
          </section>

          <p className="text-muted-foreground">
            By completing a purchase on Devisima, you acknowledge that you have read and understood this No Refunds Policy, subject to your non-excludable legal rights.
          </p>
        </div>
      </div>
    </div>
  );
}
