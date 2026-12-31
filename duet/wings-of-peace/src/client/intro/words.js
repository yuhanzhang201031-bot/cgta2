// Button and status words of the opening scene in the game's three languages.
const zh = { name:'和平之翼', pause:'暂停动画', resume:'继续动画', skip:'跳过动画', replay:'重播动画', start:'开始飞行', retry:'重新载入', progress:'载入进度',
  load:'正在载入飞行资源', boot:'正在载入飞行场景', s1:'正在进入空域', s2:'编队集结中', s3:'正在校准航向', done:'载入完成', fail:'载入失败，请重试' };
const en = { name:'Wings of Peace', pause:'Pause', resume:'Resume', skip:'Skip', replay:'Replay', start:'Start flying', retry:'Try again', progress:'Loading progress',
  load:'Loading flight data', boot:'Loading the scene', s1:'Entering the airspace', s2:'Forming up', s3:'Aligning heading', done:'Ready', fail:'Loading failed. Please try again.' };
const ja = { name:'平和の翼', pause:'一時停止', resume:'再開', skip:'スキップ', replay:'もう一度見る', start:'フライト開始', retry:'再読み込み', progress:'読み込みの進行状況',
  load:'フライトデータを読み込み中', boot:'シーンを読み込み中', s1:'空域に進入中', s2:'編隊を集結中', s3:'針路を調整中', done:'読み込み完了', fail:'読み込みに失敗しました。もう一度お試しください。' };
export const words = (lang) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
