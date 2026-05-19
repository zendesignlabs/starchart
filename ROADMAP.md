# Roadmap

Starchart is a writing lab for astrologers — charts, maps, interpretations, and prose in one focused editor. This roadmap is the public face of what's shipping, what's next, and what we're not building.

*Last updated: 2026-05-18.*

## Next

- **Beta cohort.** First round of practitioner invites.

## Soon

- **CSS surface consolidation.** Editor canvas, public share view, and Ghost embeds share three nearly-identical prose CSS sources today. Extract a single shared base to reduce drift.
- **Shared planet/sign symbol map.** Same story — the symbol map exists in several places and drifts. One source.
- **Worldmap UI polish.** The flat-projection ACG map renders with too many lines and projection artifacts at high latitudes. The slash command is parked until a rendering spike lands.

## Later this year

- **Iconography consistency pass.** Across editor blocks, exports, and Ghost cards.
- **Mobile authoring.** The editor is desktop-first today; opening the door to mobile-friendly writing flows.

## Considering

- **Additional publishing surfaces** — surfaces that don't require credential takeover or unofficial APIs.
- **Public roadmap automation** — eventually generate the shipped-work record from PR titles instead of hand-maintaining it.

## Won't build

- **Team / multi-practitioner workspaces.** Starchart is for solo astrology practice. Not on the roadmap.
- **Programmatic Substack publishing.** Substack has no public write API; the only path is account-cookie takeover, which violates ToS and risks practitioners' paid newsletters. Revisit if Substack ships an OAuth/partner write API.
- **Generic CMS / blogging features.** Ghost handles general blogging; we focus on the writing surface and astrology-specific blocks.

---

*"Soon" / "Later" / "Considering" describe direction, not promises. Ordering reflects priority, not dates. "Won't build" is just as load-bearing — it protects what's in.*

*Canonical deployment: https://starchart.now · Source: https://github.com/zendesignlabs/starchart*
