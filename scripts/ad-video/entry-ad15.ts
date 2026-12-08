// 15秒・縦型の広告動画の入口
import { start } from './player';
import { AD15_DURATION, AD15_STILLS, drawAd15 } from './yoyuuAd15';

start({ draw: drawAd15, duration: AD15_DURATION, stills: AD15_STILLS });
