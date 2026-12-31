# Unarmed survey/supply ships (sh_lanternreef, sh_borealis, sh_ternlight...) have an
# empty weapon list; salvoSlots() read weapons[ws].kind and threw a TypeError every
# frame the secondary trigger was held. Every other caller already guards this.
PATCHES = [
 ('salvoSlots(){let e=Fp(this.weapons[this.ws])', 'salvoSlots(){if(!this.weapons[this.ws])return[];let e=Fp(this.weapons[this.ws])'),
]
