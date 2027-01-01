import * as T from 'three';

// Use the displayed airframe ID, not the borrowed handling slot or the paint nationality.
// Su-33 is the carrier Su-27K. Later Russian variants (e.g. MiG-31BM) stay separate.
export const sovietCabins = new Set([
  'mig15','mig17','mig19','mig21','mig23','mig25','mig27','su7','su9','su15','su17','su24','tu128','yak38','mig15bis','mig15uti','mig17f','mig29','su25','su27','su27ub','su33','tu22m','t4','yak15','yak17','yak19','yak23','yak30','yak25p47','mig9','la15','la168','la176','i350','ye152a','su11c','il28','tu16','tu22b',
]);
export const inscription='ГОСУДАРСТВЕННАЯ СОБСТВЕННОСТЬ';
let enamel:T.CanvasTexture|undefined;
function texture(){
  if(enamel)return enamel;
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=108;
  const c=canvas.getContext('2d')!;
  const grad=c.createLinearGradient(0,0,0,108);
  grad.addColorStop(0,'#596265');grad.addColorStop(.15,'#293030');grad.addColorStop(1,'#14191a');
  c.fillStyle=grad;c.fillRect(0,0,1024,108);
  c.strokeStyle='#c9c6ad';c.lineWidth=4;c.strokeRect(6,6,1012,96);
  c.fillStyle='#fff3d3';c.textAlign='center';c.textBaseline='middle';
  c.font='700 51px "Arial", "DejaVu Sans", sans-serif';c.fillText(inscription,512,56,914);
  for(const x of [30,994]){
    c.fillStyle='#9d9e91';c.beginPath();c.arc(x,54,11,0,Math.PI*2);c.fill();
    c.strokeStyle='#242b2c';c.beginPath();c.moveTo(x-6,60);c.lineTo(x+6,48);c.stroke();
  }
  enamel=new T.CanvasTexture(canvas);enamel.name='soviet-property-plate';enamel.colorSpace=T.SRGBColorSpace;enamel.anisotropy=4;
  return enamel;
}
export function ownershipPlate(width:number){
  const plate=new T.Mesh(new T.PlaneGeometry(width,width*108/1024),new T.MeshBasicMaterial({map:texture(),toneMapped:false}));
  plate.name='soviet-property-plate';plate.userData.inscription=inscription;
  return plate;
}
