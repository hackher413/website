import type { Metadata } from "next";

import { PageHeader } from "@/components/content";
import { Section } from "@/components/layout";
import { siteConfig } from "@/lib/site";
import { termsIntro, termsLastUpdated, termsSections } from "@/content/terms";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: termsIntro.lead,
};

export default function TermsPage() {
  return (
    <>
      <PageHeader title={termsIntro.title} lead={termsIntro.lead} />

      <Section spacing="lg" className="pt-4 sm:pt-8">
        <p className="text-sm text-muted-foreground">
          Last updated {termsLastUpdated}. By applying to or attending{" "}
          {siteConfig.name}, you agree to these terms.
        </p>

        <div className="mt-10 flex max-w-3xl flex-col gap-10">
          {termsSections.map((section) => (
            <section key={section.title} className="flex flex-col gap-3">
              <h2 className="text-xl font-semibold tracking-tight text-foreground">
                {section.title}
              </h2>
              {section.paragraphs.map((paragraph) => (
                <p
                  key={paragraph.slice(0, 48)}
                  className="text-base leading-relaxed text-muted-foreground text-pretty"
                >
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>
      </Section>
    </>
  );
}
