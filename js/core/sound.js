/* sound.js — 用 Web Audio 產生簡單的電子音效，以及手機震動 */
(function(Duo){
  let ac=null;

  // f 頻率、d 長度（秒）、type 波形、v 音量、wait 延遲幾秒播
  function tone(f,d=.09,type='square',v=.05,wait=0){
    if(!Duo.state.sound)return;
    try{
      ac=ac||new(window.AudioContext||window.webkitAudioContext)();
      if(ac.state==='suspended')ac.resume();
      const t=ac.currentTime+wait,o=ac.createOscillator(),g=ac.createGain();
      o.type=type;
      o.frequency.setValueAtTime(f,t);
      g.gain.setValueAtTime(v,t);
      g.gain.exponentialRampToValueAtTime(.0001,t+d);
      o.connect(g);g.connect(ac.destination);
      o.start(t);o.stop(t+d+.03);
    }catch(e){}
  }

  Duo.tone=tone;
  Duo.sfx={
    tap:  ()=>tone(520,.04,'square',.025),
    beep: ()=>tone(440,.1),
    go:   ()=>tone(880,.18,'square',.06),
    point:()=>{tone(660,.08);tone(990,.14,'square',.05,.08)},
    bad:  ()=>tone(150,.28,'sawtooth',.05),
    hit:  ()=>tone(320,.05,'triangle',.09),
    win:  ()=>[523,659,784,1047].forEach((f,i)=>tone(f,.2,'square',.05,i*.12))
  };

  Duo.vib=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
})(window.Duo=window.Duo||{});
