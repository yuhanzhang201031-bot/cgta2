// D5 | Display colours in the same output space as the original additive paint.
// All controls are unitless artwork. No simulation reads them.
export const inks = {
  pearl: ['#fff2d6', '#88d7ff', '#566f88'],
  opal:  ['#a5f7ff', '#7286fa', '#526781'],
  lilac: ['#f5ccff', '#7774ff', '#695e80'],
  rose:  ['#fff0c7', '#ff6874', '#735963'],
  honey: ['#ffe69e', '#ff8137', '#816655'],
  ember: ['#ffd3a1', '#e93d25', '#664f47'],
  mint:  ['#ccffed', '#63b4e4', '#537977'],
  dusk:  ['#ffdbad', '#9472de', '#605876']
} as const;

// root-to-edge palette, painted span, width, smoke, ripple, optional accents
function wash(ink:keyof typeof inks,reach:number,width:number,smoke:number,swirl:number,
              cells=0,contrast=0,ignition=cells ? 1.25 : 1) {
  const heat={pearl:.30,opal:.13,lilac:.22,rose:.72,honey:.81,ember:.94,mint:.18,dusk:.55}[ink];
  return {ink,reach,width,smoke,swirl,heat,cells,contrast,boost:cells>0,ignition};
}

export const plumeLooks = {
  av8b:          wash('pearl', .63, .89, .52, .62),
  // QA001
  canberrab2:    wash('pearl', .54,1.07, .71, .82),
  f100d:         wash('honey',1.04,1.03, .61,1.08,3,.64),
  f105d:         wash('ember',1.12,1.06, .76,1.12,4,.55),
  f106a:         wash('dusk', 1.11, .94, .46, .87,5,.81),
  f80c:          wash('honey', .59, .94, .87,1.04),
  f84g:          wash('rose',  .53,1.02, .78,1.12),
  g91r3:         wash('pearl', .50, .91, .63, .72),
  hunterf6:      wash('mint',  .56, .96, .56, .86),
  j35f:          wash('lilac',1.03, .91, .34, .69,5,.79),
  md450:         wash('dusk',  .55,1.01, .77, .95),
  mig19s:        wash('rose',  .98, .88, .79,1.17,3,.61),
  mig9:          wash('ember', .58, .86,1.04,1.24),
  su7b:          wash('honey',1.17, .99, .84,1.14,4,.69),
  su9fishpot:    wash('dusk', 1.14, .92, .69,1.06,4,.71),
  yak15:         wash('ember', .61,1.04,1.12,1.29),
  // QA002
  a4e:           wash('pearl', .47, .95, .79, .94),
  alphajeta:     wash('mint',  .51, .90, .42, .62),
  amxa1a:        wash('opal',  .49, .92, .47, .71),
  f102a:         wash('pearl', .99,1.03, .54, .97,3,.58),
  f89d:          wash('ember', .93, .92, .95,1.14,2,.49),
  f94c:          wash('rose',  .94, .98, .82,1.11,3,.56),
  il28:          wash('honey', .57,1.03, .96,1.08),
  j29f:          wash('honey', .92, .97, .73, .94,3,.53),
  l39c:          wash('pearl', .48, .88, .45, .58),
  mig23ml:       wash('dusk', 1.15,1.03, .63,1.01,5,.78),
  mig25p:        wash('rose', 1.19,1.06, .89,1.18,4,.70),
  su15tm:        wash('honey',1.08, .91, .77,1.13,4,.63),
  superetendard: wash('lilac', .52, .98, .49, .75),
  t38a:          wash('opal',  .88, .86, .28, .55,4,.75),
  yak23:         wash('ember', .56,1.04,1.09,1.20),
  // QA003
  a32a:          wash('pearl', .98, .94, .55, .78,3,.64),
  a7e:           wash('mint',  .46,1.01, .58, .76),
  f11f1:         wash('lilac',1.02, .90, .42, .72,4,.68),
  f2h2:          wash('dusk',  .54, .94, .68, .98),
  f8e:           wash('honey',1.10,1.01, .59, .99,4,.67),
  f9f2:          wash('rose',  .57,1.00, .81,1.02),
  hawkt1:        wash('opal',  .48, .90, .32, .50),
  la15:          wash('honey', .55,1.01, .89,1.11),
  lightningf6:   wash('opal', 1.13, .84, .43, .64,5,.83),
  mb326:         wash('pearl', .46, .93, .52, .64),
  miragef1c:     wash('lilac',1.08, .97, .51, .88,5,.74),
  su17m4:        wash('rose', 1.12,1.01, .84,1.07,4,.72),
  tu16:          wash('dusk',  .58,1.05, .88,1.05),
  yak17:         wash('ember', .60, .98,1.03,1.26),
  yak38:         wash('ember', .76,1.05, .99,1.15),
  // QA004
  f3h2:          wash('dusk', 1.01,1.04, .58, .99,3,.59),
  f4d1:          wash('pearl',1.03, .93, .54, .80,4,.67),
  f84f:          wash('rose',  .56,1.05, .80,1.06),
  f9f8:          wash('pearl', .52, .96, .67, .86),
  gnatt1:        wash('mint',  .43, .86, .34, .57),
  jaguargr1:     wash('opal',  .97, .88, .39, .65,4,.72),
  l29:           wash('honey', .51, .94, .73, .91),
  la176:         wash('ember', .92,1.03, .92,1.22,2,.52),
  smb2:          wash('rose', 1.02, .96, .71,1.04,3,.67),
  strike88:      wash('dusk',  .49, .95, .69, .92),
  t33a:          wash('honey', .52, .98, .71, .89),
  tu128:         wash('honey',1.20,1.08, .86,1.18,4,.58,1.35),
  tu22b:         wash('dusk', 1.13, .97, .79,1.06,4,.65),
  yak30:         wash('opal',  .47, .89, .48, .67),
  ye152a:        wash('rose', 1.09, .88, .77,1.14,4,.73),
  // QA005
  ar234b2:       wash('ember', .58,1.05,1.11,1.19),
  bellx5:        wash('pearl', .48, .91, .56, .76),
  f107a:         wash('opal', 1.15,1.02, .42, .75,5,.81),
  f3d2:          wash('dusk',  .51,1.01, .74,1.02),
  fj1:           wash('honey', .55,1.03, .87,1.13),
  i350:          wash('rose',  .56, .95, .94,1.16),
  kikka:         wash('honey', .59,1.04,1.13,1.23),
  la168:         wash('ember', .54, .98, .96,1.18),
  mitsuf1:       wash('mint',  .96, .87, .34, .61,4,.71),
  mystere4a:     wash('pearl', .53, .98, .62, .85),
  p59a:          wash('rose',  .57,1.02, .91,1.17),
  su11c:         wash('dusk', 1.16, .98, .64,1.06,5,.75),
  swiftfr5:      wash('lilac', .95, .98, .52, .83,3,.66),
  yak19:         wash('ember', .91,1.02, .94,1.24,2,.48),
  yak25p47:      wash('honey', .57, .96, .90,1.16)
};
