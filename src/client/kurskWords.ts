import {getLang} from './i18n';
export const kurskWords=()=>({
 'zh-CN':{title:'库尔斯克 · 1943 坦克战',brief:'苏德两军坦克对打，八辆二战坦克任选。不用联网。',line:'本地对局 · 占点',hint:'先选军队。T-34 和三号要绕到侧面打虎式和豹式，正面很难击穿。',army:'军队',armies:['苏军','德军'],deploy:'下一步：选坦克'},
 en:{title:'Kursk · 1943 tank battle',brief:'Red Army against Wehrmacht armour with eight period tanks. No connection needed.',line:'Local match · Capture',hint:'Pick your army. A T-34 or Panzer III has to work round to the side of a Tiger or Panther; the front rarely gives way.',army:'Army',armies:['Red Army','Wehrmacht'],deploy:'Next: choose a tank'},
 ja:{title:'クルスク・1943 戦車戦',brief:'ソ連軍とドイツ軍の戦車戦。当時の戦車8両から選べます。通信不要。',line:'ローカル対戦・拠点占領',hint:'まず軍を選びます。T-34や三号戦車では、ティーガーやパンターの正面はほとんど抜けません。側面へ回りましょう。',army:'軍',armies:['ソ連軍','ドイツ軍'],deploy:'次へ：戦車を選ぶ'}
})[getLang()];
