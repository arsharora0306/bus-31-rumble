/** Seconds evaluated at 120 Hz. Active duration extends contact opportunities within existing recovery. */
export const strikes = {
  light: { active:3/120, startup:.075, recovery:.16, chain:.082, reach:1.37, depth:.48, damage:8, stun:.27, block:.115, force:1.15, stop:.067, lift:0 },
  heavy: { active:5/120, startup:.17, recovery:.31, chain:.31, reach:1.56, depth:.57, damage:17, stun:.38, block:.16, force:3.7, stop:.084, lift:4.6 },
  burst: { active:5/120, startup:.13, recovery:.29, chain:.29, reach:1.8, depth:1.15, damage:22, stun:.43, block:.23, force:5.2, stop:.079, lift:0 },
  wave: { active:7/120, startup:.21, recovery:.37, chain:.37, reach:3.25, depth:.78, damage:23, stun:.46, block:.23, force:6.1, stop:.085, lift:0 },
  launch: { active:5/120, startup:.16, recovery:.29, chain:.15, reach:1.63, depth:.61, damage:19, stun:.42, block:.19, force:1.7, stop:.086, lift:5.9 },
  sweep:{active:4/120, startup:.15,recovery:.29,chain:.29,reach:1.54,depth:.62,damage:14,stun:.32,block:.14,force:2.9,stop:.074,lift:0},
  spin:{active:6/120, startup:.11,recovery:.34,chain:.34,reach:1.94,depth:.7,damage:24,stun:.43,block:.18,force:5.25,stop:.092,lift:3.2},
  rage:{active:8/120, startup:.31,recovery:.41,chain:.41,reach:3.15,depth:1.2,damage:34,stun:.65,block:.25,force:8,stop:.1,lift:5},
} as const

export type Attack = keyof typeof strikes
export const frames=(seconds:number)=>Math.ceil(seconds*120-1e-8)
