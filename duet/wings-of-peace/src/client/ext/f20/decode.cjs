// Optional importer. CLI argument is the stock Three 0.186.1 gltf Draco decoder path.
const fs = require('node:fs');
const moduleFactory = require(require('node:path').resolve(process.argv[2]));
moduleFactory({}).then(d=>{
  const source=fs.readFileSync(0);
  const decoder=new d.Decoder(), geom=new d.Mesh(), input=new d.DecoderBuffer();
  input.Init(new Int8Array(source), source.length);
  if(!decoder.DecodeBufferToMesh(input,geom).ok()) throw Error('Draco decode failed');
  const pos=decoder.GetAttributeByUniqueId(geom,Number(process.argv[3]));
  const coords=new d.DracoFloat32Array(), tri=new d.DracoInt32Array();
  decoder.GetAttributeFloatForAllPoints(geom,pos,coords);
  const a=Array.from({length:geom.num_points()},(_,i)=>[0,1,2].map(k=>coords.GetValue(i*3+k)));
  const faces=Array.from({length:geom.num_faces()},(_,i)=>{
    decoder.GetFaceFromMesh(geom,i,tri);
    return [0,1,2].map(k=>tri.GetValue(k));
  });
  process.stdout.write(JSON.stringify([a,faces]));
});
