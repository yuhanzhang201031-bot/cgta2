'use strict';
// Island-only evergreen crowns. Clustered on the slopes, excluding buildings and quays.
function grove(){
 const crown=new T.IcosahedronGeometry(1,1),bud=new T.IcosahedronGeometry(1,0);
 const leaf=new T.MeshLambertMaterial({vertexColors:true,flatShading:false});
 for(const g of [crown,bud]){
  const p=g.attributes.position,rgb=[];
  for(let i=0;i<p.count;i++){
   let x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=1+.11*Math.sin(17*x+5*y+13*z)+.083*Math.cos(13*x-23*z);
   p.setXYZ(i,x*r,y*r,z*r);let light=.738+.25*y+mix(-.15,.17);rgb.push(light,light,light*.92);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals();const n=g.attributes.normal;for(let j=0;j<p.count;j++){let v=new V().fromBufferAttribute(n,j).lerp(new V().fromBufferAttribute(p,j).normalize(),.76).normalize();n.setXYZ(j,v.x,v.y,v.z)}
 }
 leaf.onBeforeCompile=s=>{
 s.vertexShader='varying vec3 localTree;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalTree=(instanceMatrix*vec4(position,1.)).xyz;');
 s.fragmentShader='varying vec3 localTree;\n'+noiseGL+'\n'+s.fragmentShader.replace('#include <color_fragment>',`
 #include <color_fragment>
 float p=val(localTree.xy*5.+localTree.z*.31)+.66*val(localTree.yz*9.+localTree.x);
 diffuseColor.rgb*=mix(vec3(.51,.59,.39),vec3(1.73,1.58,1.49),smoothstep(.38,1.42,p));
 `);
};
let count=0;
 function plant(x,z,y,h,w,slim,urban){
  if(z!==63.52)y=renderHeight(x,z);groundCover(x,z,h,w);let tint=pick([0x45562d,0x465b30,0x606c39,0x3f522e,0x476140,0x74753a,0x304c37,0x49573a]),angle=rand()*tau;
  const mid=slim?.595:.70;
  if(urban){
   batch(post,solid,x,y+h*.275-.39,z,.061*h,h*.59+1,.061*h,0x62513b,0,0,0,2);
   for(let i=0;i<(slim?1:y===3.38?12:4);i++){
    const a=i*2.399+angle,rad=slim?0:w*(y===3.38?.651:.45);
    batch(crown,leaf,x+rad*Math.cos(a),y+h*(mid+mix(-.07,.068)),z+rad*Math.sin(a),w*.716,h*(slim?.548:.234),w*.77,tint,a,0,0,2);
   }
  }
  batch(bud,leaf,x,y+h*(urban?.52:.35),z,w*1.09,h*.54,w,tint,angle,0,0,3,urban?2:0,false);count++;
 }
 for(let k=0;k<460;k++){
  const u=mix(-2660,2200),v=mix(-3840,-184);
  for(let j=0;j<35;j++){
   let x=u+mix(-139,139),z=v+mix(-99,99),y=H(x,z);
   if(y<12||y>435||Math.abs(x)<300&&z>-220)continue;
   let h=mix(4,14);plant(x,z,y,h,h*mix(.34,.81),false,false);
  }
 }
 for(let i=0;i<2400;i++){
  let x=mix(-1230,1050),z=mix(-429,151),y=H(x,z);
  if(y<11||Math.abs(x)<195&&z>-205||y<26&&x>233)continue;
  let h=mix(3,10);plant(x,z,y,h,h*mix(.33,.7),false,Math.abs(x)<546&&z>-193);
 }
 for(let i=0;i<947;i++){
  let x=mix(-253,253),z=mix(-245,-24),y=H(x,z);
  if(y<6||boxes.some(b=>Math.abs(b.x-x)<b.w/2+3.8&&Math.abs(b.z-z)<b.d/2+4.8))continue;
  let slim=rand()<.33,h=mix(4,11);plant(x,z,y,h,slim?h*.128:Math.min(2.93,h*.513),slim,true);
 }
 for(let x=-168;x<175;x+=23){
  let xx=x;
  if(street.some(s=>Math.abs((s[0]+s[1])*.5-xx)<2.55))xx+=5.35;
  plant(xx,63.52,3.38,mix(5,7.4),mix(1.46,2.2),false,true);
 }
 report.trees=count;
}
