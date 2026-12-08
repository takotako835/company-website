// HPに置く、サービスと会社の説明の動画の入口
import { start } from './player';
import { HP_CUTS, HP_STILLS, drawHp } from './hpExplain';

start({ draw: drawHp, duration: HP_CUTS[HP_CUTS.length - 1]!, stills: HP_STILLS });
