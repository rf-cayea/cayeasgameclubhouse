import {CARD_RARITIES,type CardStars} from '@/lib/collectibles';
const files={1:'common',2:'uncommon',3:'rare',4:'ultra-rare'} as const;
export function BoosterPackArtwork({stars}:{stars:CardStars}){return <div className="ccol-pack-art ccol-painted-pack" data-stars={stars}><img src={`/booster-art/${files[stars]}.avif`} alt={`${CARD_RARITIES[stars]} Harvest & Hearth booster, three collectible cards`} width="512" height="768" loading="lazy"/></div>;}
