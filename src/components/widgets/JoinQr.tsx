/**
 * widgets/JoinQr.tsx — the plan's public pages as BOUND QR codes and links.
 *
 * @since 2026-11-26 (a QR view asked for its page by an entity the page has no link to and
 *        read „noch nicht veröffentlicht“ over a published page)
 *
 * GENERATED FROM THE PLAN — one component and one hook per public page, already tied to
 * its page. Place it; never name an entity or a slug, never call PublicPageQr or
 * usePublicPageLink yourself for a page listed here:
 *   <VortragBewertenQr recordId={<id of the vortraege record>} size="34vh" />   → #/public/vortrag-bewerten?…=<that record>
 * Every component takes the QR's own props (size, showLink, linkClassName …).
 */
import { PublicPageQr, usePublicPageLink, type PublicPageQrProps } from '@/components/widgets/PublicPageQr';

type QrProps = Omit<PublicPageQrProps, 'entity' | 'recordId' | 'page'>;
type ForRecord = QrProps & { recordId: string | null | undefined };

/** „vortrag-bewerten“ for ONE vortraege record — Teilnehmende scannen den QR-Code auf der letzten Folie und sehen oben den Titel des Vortrags. Auf einem Bildschirm mit großen Knöpfen vergeben sie ohne Anmeldun */
export function VortragBewertenQr({ recordId, ...qr }: ForRecord) {
  return <PublicPageQr entity="vortraege" recordId={recordId} page="vortrag-bewerten" {...qr} />;
}
export function useVortragBewertenLink(recordId: string | null | undefined) {
  return usePublicPageLink('vortraege', recordId, 'vortrag-bewerten');
}
