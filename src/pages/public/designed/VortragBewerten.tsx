// Generated from the plan — the page „vortrag-bewerten“: its workings are the hook, its look the block list.
import { DesignedPage, type BlockDrawers } from '@/components/public/DesignedPage';
import { DesignedEntry } from '@/components/public/DesignedEntry';
import { PAGE_BLOCKS } from '@/config/designs';
import { useVortragBewertenPage } from '@/lib/journey/pages/VortragBewerten';

// the drawers of the block types this page has — nothing else is loaded with it
const DRAW = { entry: DesignedEntry } as unknown as BlockDrawers;

export default function VortragBewerten() {
  return <DesignedPage slug="vortrag-bewerten" blocks={PAGE_BLOCKS['vortrag-bewerten']} page={useVortragBewertenPage()} draw={DRAW} />;
}
