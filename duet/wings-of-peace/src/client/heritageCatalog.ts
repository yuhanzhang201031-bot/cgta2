/** Local exhibition catalogue. Dates are museum chapters, not match tiers. */
export const heritage = {
  meteorf8:{
    chapter:'heritage50', en:'Gloster Meteor F.8', zh:'格洛斯特 · 流星 F.8', ja:'グロスター ミーティア F.8',
    finish:'grey', scale:13.2,
    source:'https://www.rafmuseum.org.uk/documents/Research/RAF-Historical-Society-Journals/Journal-37-Seminar-Flight%20Safety.pdf#page=83',
    note:['看机翼上的两座圆形短舱和高置平尾。','Look for twin wing pods and the raised tailplane.','翼の双発ナセルと高い水平尾翼に注目。']
  },
  mirage3c:{
    chapter:'heritage60', en:'Dassault Mirage IIIC', zh:'达索 · 幻影 IIIC', ja:'ダッソー ミラージュ IIIC',
    finish:'navygrey', scale:14.4,
    source:'https://timeline.dassault-aviation.com/fr/les-annees-magiques/',
    note:['切到俯视，看无平尾三角翼和收窄的机身。','Try Top to see the tailless delta and pinched waist.','上面から無尾翼デルタと機体のくびれを観察。']
  }
} as const;
export type HeritageId=keyof typeof heritage;
export const heritageIds=Object.keys(heritage) as HeritageId[];
export const heritageJet=(id:string):id is HeritageId=>Object.hasOwn(heritage,id);
export const heritageChapters=['heritage50','heritage60'] as const;
