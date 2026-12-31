/* Development fixtures only. No real art, image bytes, authors, licence evidence, or private data. */
(function(g){
 const demo=[
  {id:'fixture-city-pair',category:'city',title:'测试数据：岚白公共亭',english:'Fixture Pavilion',code:'TEST-C01',kind:'测试 A/B 双槽',status:'仅开发测试',tags:'测试 城市 pavilion public fixture',credit:'测试字段：虚构归属文本。无真实作者或许可证主张。',note:'虚构条目，只有A/B描述槽，没有真实图片或原始归档。',images:[{label:'A · 测试槽位',file:null},{label:'B · 测试槽位',file:null}],docs:[],urls:[]},
  {id:'fixture-city-single',category:'city',title:'测试数据：青灰街铺',english:'Fixture Storefront',code:'TEST-C02',kind:'测试单槽缺B',status:'仅开发测试',tags:'测试 城市 shop storefront fixture',credit:'测试字段：无真实署名或许可。',note:'单A描述槽，无匹配B，A也没有图片；测试禁用B与缺图文字。',images:[{label:'A · 测试槽位',file:null}],docs:[],urls:[]},
  {id:'fixture-nature-empty',category:'nature',title:'测试数据：晨叶林',english:'Fixture Woodland',code:'TEST-N01',kind:'测试完全无图片',status:'仅开发测试',tags:'测试 自然 tree woods fixture',credit:'测试字段：无真实版权资料。',note:'无任何图片槽位，用于检验缺素材时保留文字信息。',images:[],docs:[],urls:[]},
  {id:'fixture-nature-single',category:'nature',title:'测试数据：浅绿苔地',english:'Fixture Moss',code:'TEST-N02',kind:'测试无原图A',status:'仅开发测试',tags:'测试 自然 moss ground fixture',credit:'测试资料，不代表第三方授权。',note:'没有真实素材或地理，只测试分类、复制、缺图说明。',images:[{label:'A · 测试描述',file:null}],docs:[],urls:[]},
  {id:'fixture-vehicle-pair',category:'vehicle',title:'测试数据：白色普通车厢',english:'Fixture Carriage',code:'TEST-V01',kind:'测试两描述槽',status:'仅开发测试',tags:'测试 民用外观 carriage vehicle fixture',credit:'测试字段：没有真实作者、许可或来源。',note:'纯文本虚构样例，不是模型、交通或功能模拟。',images:[{label:'A · 测试描述',file:null},{label:'B · 测试描述',file:null}],docs:[],urls:[]}
 ];
 if(typeof module==='object'&&module.exports)module.exports=demo;else g.AtlasFixture=demo;
})(globalThis);
