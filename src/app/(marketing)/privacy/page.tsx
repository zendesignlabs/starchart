import { LegalPageShell } from "@/components/legal/LegalPageShell";

export default function PrivacyPage() {
  return (
    <LegalPageShell title="Privacy Policy" updated="May 15, 2026">
      <p>
        Starchart is practice software for astrologers. Practitioners use it to store client birth data,
        write reports, publish share links, and optionally send writing drafts to their own Ghost sites.
        Clients do not create Starchart accounts.
      </p>

      <h2>Roles</h2>
      <p>
        The practitioner is the data controller for their client records. Starchart acts as a processor for
        the information the practitioner enters and publishes through the app.
      </p>

      <h2>Data we process</h2>
      <ul>
        <li>Practitioner account and profile details, including name, email, practice name, website, and settings.</li>
        <li>Client records entered by practitioners: name, birth date and time, birth timezone, birth city/place, latitude, and longitude.</li>
        <li>Astrological calculation outputs derived from birth data, including chart data and astrocartography line data.</li>
        <li>Report, writing, and Library content created by the practitioner, including private report context notes.</li>
        <li>Published share-link settings, including optional report password hashes and revocation state.</li>
        <li>Optional Ghost publishing configuration, stored encrypted, for practitioner-initiated draft sync.</li>
        <li>Operational records such as invite tokens, activity logs, imports, exports, and waitlist submissions.</li>
      </ul>

      <h2>Where data is stored</h2>
      <p>
        Application data is stored in Neon Postgres. File uploads, rendered chart/map images, and generated assets may be stored in Cloudflare R2. The ephemeris service runs on DigitalOcean and receives birth data only as needed to calculate charts, maps, and related astrological outputs.
      </p>
      <p>
        <strong>TODO before paid launch:</strong> confirm and publish the active Neon, Cloudflare R2, Vercel, and DigitalOcean regions and data processing agreements.
      </p>

      <h2>Published share links</h2>
      <p>
        Published report URLs are public unless the practitioner adds a password. A share URL may include the client name, birth details, chart/map images, and report prose chosen by the practitioner. Private report context notes are not published. Practitioners can revoke a share URL by unpublishing the report.
      </p>

      <h2>Retention, export, and deletion</h2>
      <p>
        Practitioners can export their data and delete client records from the app. Account deletion removes the practitioner&apos;s Starchart data, including people, reports, writings, Library entries, and profile data.
      </p>
      <p>
        <strong>TODO before paid launch:</strong> define backup retention windows, deleted-file retention for R2 assets, and any support process for practitioner or client data requests.
      </p>

      <h2>Third-party services</h2>
      <p>
        Starchart uses infrastructure and service providers to run the app, including Vercel, Neon, Cloudflare R2, DigitalOcean, MapTiler, and optional Ghost integrations configured by practitioners.
      </p>

      <h2>Contact</h2>
      <p>
        Privacy requests should be sent to Zen Design Labs. <strong>TODO before paid launch:</strong> publish the official privacy contact email here.
      </p>
    </LegalPageShell>
  );
}
