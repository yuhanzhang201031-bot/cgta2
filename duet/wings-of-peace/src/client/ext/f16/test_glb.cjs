// GPL v2. Run with the Khronos glTF Validator available to Node.
const validator = require('gltf-validator');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const assert = require('node:assert/strict');
async function validate(){
    const root=path.join(__dirname,'data');
    const data=JSON.parse(fs.readFileSync(path.join(root,'metrics.json'),'utf8'));
    const output={validator:validator.version(),checks:{}};
    const offline=fs.readFileSync(path.join(root,'offline.js'),'utf8');
    const files=fs.readdirSync(root).filter(f=>f.endsWith('.glb'));
    assert.equal(files.length,16);
    for(const file of files){
        const array=fs.readFileSync(path.join(root,file));
        const name=file.split('.')[0],meta=data[name];
        assert.equal(array.length,meta.bytes);
        assert.equal(crypto.createHash('sha256').update(array).digest('hex'),meta.sha256);
        assert(offline.includes("'"+name+"':'"+array.toString('base64')+"'"));
        const doc=JSON.parse(array.toString('utf8',20,20+array.readUInt32LE(12)));
        assert(!doc.animations&&!doc.skins&&!doc.extensionsUsed);
        assert(!doc.buffers.some(b=>b.uri)&&!doc.images.some(i=>i.uri));
        const tris=doc.meshes[0].primitives.reduce((s,p)=>s+doc.accessors[p.indices].count/3,0);
        assert.equal(meta.triangles,tris);
        if(name.endsWith('-far'))assert(tris<data[name.replace('-far','-near')].triangles);
        const {issues}=await validator.validateBytes(new Uint8Array(array),{uri:file});
        const {numErrors,numWarnings,numInfos,numHints,messages}=issues;
        output.checks[file]={numErrors,numWarnings,numInfos,numHints,details:messages.slice(0,2)};
        console.log(file,numErrors,numWarnings,numInfos,numHints);
        if(numErrors||numWarnings)console.error(messages.slice(0,2));
        if(numErrors)process.exitCode=1;
    }
    fs.mkdirSync(path.join(__dirname,'.work'),{recursive:true});
    fs.writeFileSync(path.join(__dirname,'.work','gltf.json'),JSON.stringify(output,null,2)+'\n');
}
validate().catch(e=>{console.error(e);process.exitCode=1});

