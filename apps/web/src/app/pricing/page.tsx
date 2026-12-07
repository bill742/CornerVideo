import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { Check, Minus } from "lucide-react";

import { Button } from "@/components/ui/button";

import {
  type PremiumPriceDetails,
  formatPrice,
  getPremiumPriceDetails,
} from "@/lib/billing";
import { BRAND, FREE_WATCHLIST_LIMIT, PREMIUM_TRIAL_DAYS } from "@/types";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://cornervideo.app";

export const metadata: Metadata = {
  alternates: { canonical: "/pricing" },
  description: `${BRAND.name} is free for up to ${FREE_WATCHLIST_LIMIT} titles. Premium adds an unlimited shelf and new release alerts.`,
  title: "Pricing",
};

type Cell = boolean | string;

// Only what is actually gated today, matching PERKS in
// components/membership/premium-plan.tsx and hasPremium() in
// packages/shared. Change them together.
const FEATURES: { free: Cell; name: string; premium: Cell }[] = [
  { free: true, name: "Browse and search movies and TV", premium: true },
  {
    free: `Up to ${FREE_WATCHLIST_LIMIT} titles`,
    name: "My Shelf",
    premium: "Unlimited",
  },
  { free: true, name: "TV episode tracking", premium: true },
  {
    free: false,
    name: "New release alerts in the iOS and Android apps",
    premium: true,
  },
];

/**
 * What a year costs against twelve monthly payments, or null when the two
 * can't be compared or the annual plan isn't cheaper. Shown as an amount
 * rather than a rounded percentage or "2 months free", so it never overstates.
 */
function annualSaving(prices: PremiumPriceDetails): string | null {
  const { annual, monthly } = prices;
  if (!annual || !monthly || annual.currency !== monthly.currency) return null;
  const saving = monthly.amount * 12 - annual.amount;
  return saving > 0 ? formatPrice(saving, annual.currency) : null;
}

/** Schema.org offers for the plans that have a price. */
function jsonLd(prices: PremiumPriceDetails) {
  const paid = [
    ["Premium, monthly", prices.monthly],
    ["Premium, yearly", prices.annual],
  ] as const;
  const offers = paid.flatMap(([name, price]) =>
    price
      ? [
          {
            "@type": "Offer",
            name,
            price: (price.amount / 100).toFixed(2),
            priceCurrency: price.currency,
          },
        ]
      : []
  );
  if (offers.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    applicationCategory: "EntertainmentApplication",
    name: BRAND.name,
    offers: [
      {
        "@type": "Offer",
        name: "Free",
        price: "0",
        priceCurrency: offers[0].priceCurrency,
      },
      ...offers,
    ],
    operatingSystem: "Web",
    url: new URL("/", siteUrl).href,
  };
}

function FeatureCell({ value }: { value: Cell }) {
  if (typeof value === "string") return <>{value}</>;
  return value ? (
    <>
      <Check aria-hidden className="text-new-release inline size-5" />
      <span className="sr-only">Included</span>
    </>
  ) : (
    <>
      <Minus aria-hidden className="text-muted-foreground inline size-5" />
      <span className="sr-only">Not included</span>
    </>
  );
}

/**
 * Free vs Premium, with prices read from Stripe. Plain copy throughout: the
 * brand guide keeps payments free of video-store jokes. The iOS app must
 * never link here (App Review steering rules).
 *
 * Rendered per request: the price IDs and Stripe key are Worker secrets that
 * a build doesn't have, so a prerendered page would ship without prices.
 */
export default async function PricingPage() {
  await connection();
  const prices = await getPremiumPriceDetails();
  const saving = annualSaving(prices);
  const structuredData = jsonLd(prices);
  const canBuy = Boolean(prices.monthly || prices.annual);

  return (
    <div className="mx-auto max-w-4xl space-y-14 py-10">
      {structuredData ? (
        <script
          // Built from Stripe amounts, not user input; escaping "<" still
          // keeps a stray "</script>" from closing the tag early.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
          }}
          type="application/ld+json"
        />
      ) : null}

      <header className="space-y-3">
        <h1 className="font-display text-4xl font-semibold tracking-wide md:text-5xl">
          Pricing
        </h1>
        <p className="text-muted-foreground max-w-2xl text-lg">
          {BRAND.name} is free for your first {FREE_WATCHLIST_LIMIT} titles.
          Premium removes the limit.
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <section
          aria-labelledby="free-heading"
          className="bg-card flex flex-col gap-4 rounded-md border p-6"
        >
          <h2
            className="font-display text-2xl font-semibold tracking-wide"
            id="free-heading"
          >
            Free
          </h2>
          <p className="text-3xl font-semibold">$0</p>
          <p className="text-muted-foreground">
            Up to {FREE_WATCHLIST_LIMIT} titles on My Shelf, with episode
            tracking for every show. No card needed.
          </p>
          <Button asChild className="mt-auto self-start" variant="outline">
            <Link href="/signup">Start your shelf — free</Link>
          </Button>
        </section>

        <section
          aria-labelledby="premium-heading"
          className="bg-card border-primary flex flex-col gap-4 rounded-md border-2 p-6"
        >
          <h2
            className="font-display text-2xl font-semibold tracking-wide"
            id="premium-heading"
          >
            Premium
          </h2>
          {canBuy ? (
            <>
              <ul className="space-y-1">
                {prices.monthly ? (
                  <li className="text-3xl font-semibold">
                    {prices.monthly.label}
                    <span className="text-muted-foreground text-base font-normal">
                      {" "}
                      a month
                    </span>
                  </li>
                ) : null}
                {prices.annual ? (
                  <li className="text-lg font-semibold">
                    or {prices.annual.label}
                    <span className="text-muted-foreground font-normal">
                      {" "}
                      a year
                    </span>
                  </li>
                ) : null}
              </ul>
              {saving ? (
                <p className="text-new-release text-sm font-medium">
                  Paying yearly saves {saving} compared with paying monthly.
                </p>
              ) : null}
            </>
          ) : (
            <p>Premium isn’t available to buy right now.</p>
          )}
          <p className="text-muted-foreground">
            An unlimited shelf, plus new release alerts in the iOS and Android
            apps when they launch.
          </p>
          {canBuy ? (
            <>
              <Button asChild className="mt-auto self-start">
                <Link href="/membership">Get Premium</Link>
              </Button>
              <p className="text-muted-foreground text-sm">
                New members start with a {PREMIUM_TRIAL_DAYS}-day free trial.
                Cancel before it ends and you won’t be charged.
              </p>
            </>
          ) : null}
        </section>
      </div>

      <section aria-labelledby="compare-heading" className="space-y-4">
        <h2
          className="font-display text-2xl font-semibold tracking-wide"
          id="compare-heading"
        >
          Compare plans
        </h2>
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="p-3 font-semibold" scope="col">
                  Feature
                </th>
                <th className="p-3 font-semibold" scope="col">
                  Free
                </th>
                <th className="p-3 font-semibold" scope="col">
                  Premium
                </th>
              </tr>
            </thead>
            <tbody>
              {FEATURES.map((feature) => (
                <tr className="border-t" key={feature.name}>
                  <th className="p-3 font-normal" scope="row">
                    {feature.name}
                  </th>
                  <td className="p-3">
                    <FeatureCell value={feature.free} />
                  </td>
                  <td className="p-3">
                    <FeatureCell value={feature.premium} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="questions-heading" className="space-y-6">
        <h2
          className="font-display text-2xl font-semibold tracking-wide"
          id="questions-heading"
        >
          Questions
        </h2>
        <div className="space-y-2">
          <h3 className="font-semibold">Can I cancel any time?</h3>
          <p className="text-muted-foreground">
            Yes. Go to Membership and choose Manage billing. Premium stays on
            until the end of the period you’ve paid for, and you won’t be
            charged again.
          </p>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">
            What happens to my shelf if Premium ends?
          </h3>
          <p className="text-muted-foreground">
            Nothing is deleted. Every title stays on your shelf, and you can
            still change statuses, track episodes and remove titles. You can add
            new titles once you’re under {FREE_WATCHLIST_LIMIT}.
          </p>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">What currency are prices in?</h3>
          <p className="text-muted-foreground">
            US dollars. If your card is in another currency, your bank converts
            the charge and may add a fee.
          </p>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">Does Premium work in the apps?</h3>
          <p className="text-muted-foreground">
            Yes. Premium belongs to your account, so it works wherever you sign
            in to {BRAND.name}.
          </p>
        </div>
      </section>

      <p className="text-muted-foreground text-sm">
        Payments are handled securely by Stripe. See the{" "}
        <Link
          className="font-medium underline underline-offset-4"
          href="/terms"
        >
          Terms of Service
        </Link>{" "}
        for billing details.
      </p>
    </div>
  );
}
