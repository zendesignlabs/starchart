import { LegalPageShell } from "@/components/legal/LegalPageShell";

const SOURCE_URL = "https://github.com/zendesignlabs/starchart";

export default function LegalPage() {
  return (
    <LegalPageShell title="Legal & Attributions" updated="May 15, 2026">
      <h2>Open source license</h2>
      <p>
        Starchart is intended to be released under the GNU Affero General Public License v3.0 or later (AGPL-3.0-or-later). The AGPL requires that people who interact with the running software over a network can access the corresponding source code.
      </p>
      <p>
        Source code: <a href={SOURCE_URL}>{SOURCE_URL}</a>
      </p>
      <p>
        This software is provided without warranty. See the repository license for the full license terms.
      </p>

      <h2>Swiss Ephemeris</h2>
      <p>
        Astrological calculations are powered by Swiss Ephemeris through the <code>sweph</code> package. Swiss Ephemeris is dual-licensed by Astrodienst AG. Starchart&apos;s launch path uses the AGPL-compatible open-source license path.
      </p>

      <h2>GeoNames city data</h2>
      <p>
        City data provided by <a href="https://www.geonames.org/">GeoNames</a>, licensed under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
      </p>

      <h2>Maps</h2>
      <p>
        Interactive maps use MapLibre GL JS with map tiles/styles provided by MapTiler. Map and tile provider terms apply to the map data and hosted tile services.
      </p>

      <h2>Trademarks</h2>
      <p>
        The Starchart name and brand marks are not granted by the software license. <strong>TODO before public launch:</strong> finalize trademark and brand-use language if the repository is made public.
      </p>
    </LegalPageShell>
  );
}
