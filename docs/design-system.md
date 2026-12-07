# Design system — Deal Collega #40

Alle waarden staan als CSS-variabelen in `frontend/src/styles/tokens.css`, inclusief een donkere variant
(`prefers-color-scheme: dark`). Componenten gebruiken alleen deze tokens; geen losse hexwaarden.

## Fundament

| Onderdeel | Tokens | Richtlijn |
| --- | --- | --- |
| Merkkleur | `--deal-primary` (paars), `--deal-secondary` (teal) | Paars voor primaire acties en selectie, teal voor accenten en focus |
| Vlakken | `--primary-fill`, `--on-primary-fill`, `--rail-bg` | Gebruik voor knoppen en navigatie; zijn per thema gekalibreerd |
| Neutraal | `--color-ink`, `--color-muted`, `--color-subtle`, `--color-faint`, `--color-line*`, `--color-surface*` | Tekst minimaal `--color-subtle` op wit |
| Status | `--status-{success,warning,danger,info,neutral}` + `-soft` / `-border` | Altijd samen met tekst en/of icoon |
| Typografie | `--text-2xs` (11) t/m `--text-3xl` (32) | Lopende tekst 14px, nooit kleiner dan 11px |
| Ruimte | `--space-1` … `--space-12` | 4px-raster |
| Radius | `--radius-xs` 4 · `sm` 6 · `md` 10 · `lg` 14 · `pill` | Inputs/knoppen `sm`, kaarten `md`/`lg` |
| Diepte | `--shadow-xs`, `--shadow-panel`, `--shadow-pop`, `--shadow-drawer` | Liever randen dan zware schaduwen |
| Beweging | `--duration-fast` 150ms, `--duration-base` 200ms, `--ease-out` | Respecteert `prefers-reduced-motion` |

## Componenten

| Component | Waar | Gebruik |
| --- | --- | --- |
| `Badge`, `StatusPill`, `ContractBadge`, `DemoBadge` | `src/components/ui/Badge.tsx` | Status = kleur + icoon + tekst |
| `ToastRegion` + `useToasts` | `src/components/ui/` | Feedback na toevoegen, wijzigen, import, export, upload |
| `useEscapeKey` | `src/components/ui/useEscapeKey.ts` | Modals en panelen sluiten met Esc |
| `partnerDisplay` | `src/components/partners/partnerDisplay.ts` | Initialen, datums (nl-NL), contractstatus (≤ 90 dagen = waarschuwing) |
| Knoppen | `.button-primary`, `.button-secondary`, `.button-ghost`, `.compact-button`, `.icon-command` | Eén primaire knop per context |
| Formulieren | `.form-field`, `.form-group`, `.form-columns`, `.checkbox-field` | Label boven veld, verplicht met `*` |

## Do's & don'ts

- **Wel:** lange namen afkappen met ellipsis + `title`; ontbrekende waarden tonen als *Niet ingevuld*.
- **Wel:** demo- en mockstatus zichtbaar houden (topbar, databronnen, badges, assistent).
- **Niet:** kleur als enige informatiedrager; tekst kleiner dan 11px; nieuwe kleuren buiten de tokens.
- **Niet:** externe fonts of scripts laden; geen echte persoonsgegevens in voorbeelden.
