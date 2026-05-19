import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Ghost publishing help — Starchart",
  description: "How to connect Ghost and send Starchart writings as Ghost drafts.",
};

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 border-4 border-border-black bg-background-primary p-6 shadow-[4px_4px_0px_0px_#0A0A0A]">
      <h2 className="mb-3 text-xl font-bold text-text-primary">{title}</h2>
      <div className="space-y-3 text-text-secondary leading-relaxed">{children}</div>
    </section>
  );
}

export default function GhostPublishingHelpPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/admin/settings" className="text-sm font-bold text-text-secondary hover:text-text-primary">
        ← Back to settings
      </Link>

      <header className="mt-6 mb-8">
        <p className="mb-2 text-sm font-bold uppercase tracking-wider text-text-secondary">Help</p>
        <h1 className="text-4xl font-black text-text-primary">Publishing Starchart writings to Ghost</h1>
        <p className="mt-4 text-lg text-text-secondary leading-relaxed">
          Starchart can send the current Writing draft to your own Ghost site as a draft. Use Starchart to assemble astrology components quickly; finish the essay in Ghost.
        </p>
      </header>

      <div className="space-y-6">
        <Section id="publishing-flow" title="How the publishing flow works">
          <p>
            Start a Writing in Starchart and use slash commands to assemble the astrology pieces: charts, tables, aspects, dignities, maps, and generated prose blocks.
          </p>
          <p>
            Then choose <strong className="text-text-primary">Publish to Ghost draft</strong> from the publish dropdown. Starchart renders the current draft — including astrology components — and sends it to Ghost. You do not need to publish the Starchart Writing first.
          </p>
          <p>
            Review, edit metadata, and publish from Ghost when you are ready. Starchart will not publish live Ghost posts directly.
          </p>
        </Section>

        <Section id="connect-your-ghost-site" title="Connect your Ghost site">
          <ol className="list-decimal space-y-2 pl-5">
            <li>In Ghost, open Settings → Integrations.</li>
            <li>Create a custom integration for Starchart.</li>
            <li>Copy the Admin API Key.</li>
            <li>In Starchart, open Settings → Publishing.</li>
            <li>Enter your Ghost Site URL and Admin API Key, then save.</li>
          </ol>
          <p>
            Each Starchart user connects their own Ghost instance. Your Admin API Key is stored encrypted and is never shown back in the browser.
          </p>
        </Section>

        <Section id="what-sync-does" title="What sync does">
          <p>
            The first send creates a Ghost draft. Later sends update that same Ghost draft/post when Starchart still has the Ghost post ID saved.
          </p>
          <p>
            Starchart sends regular prose as editable Ghost content. Astrology-specific widgets are inserted as their own separate Ghost HTML cards so they can be moved or removed without digging through one giant embed.
          </p>
        </Section>

        <Section id="what-sync-does-not-do" title="What sync does not do">
          <ul className="list-disc space-y-2 pl-5">
            <li>It does not publish live posts in Ghost.</li>
            <li>It does not pull Ghost edits back into Starchart.</li>
            <li>It does not guarantee interactive map behavior in Ghost emails or themes.</li>
          </ul>
          <p>
            For v1, the goal is a clean starting draft: editable prose, legible static astrology components, and minimal compatibility styling. Starchart should not override your Ghost theme or blog branding.
          </p>
        </Section>

        <Section id="troubleshooting" title="Troubleshooting">
          <ul className="list-disc space-y-2 pl-5">
            <li>If Publish to Ghost draft is missing, make sure you are editing a Writing, not a Report.</li>
            <li>If Starchart says Ghost is not connected, check Settings → Publishing.</li>
            <li>If Ghost rejects the request, regenerate the Admin API Key in Ghost and save it again in Starchart.</li>
            <li>If images or charts look broken, confirm the Starchart public URL is configured for the deployment.</li>
          </ul>
        </Section>
      </div>
    </div>
  );
}
