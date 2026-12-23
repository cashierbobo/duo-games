/*
 * state.js — 玩家名字、總比分、音效設定，以及存到瀏覽器（localStorage）
 *
 * 所有檔案都透過全域物件 window.Duo 共用功能。
 * 每個檔案用 (function(Duo){ ... })(window.Duo) 包起來，
 * 裡面的變數不會互相干擾，只有掛到 Duo 上的東西才會給別的檔案用。
 */
(function(Duo){
  const KEY='duo-games-v1';

  // 這個物件會一直是同一個（load 只改內容），其他檔案可以放心存它的參考
  // ai[p]：玩家 p 是不是電腦；level：電腦難度 0 簡單、1 普通、2 困難；colors：兩邊的顏色
  const state={names:['紅方','藍方'],tally:[0,0],sound:false,ai:[false,false],level:1,colors:['#e5383b','#1f6fe0']};

  Duo.state=state;

  Duo.save=function(){
    try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}
  };

  Duo.load=function(){
    try{
      const v=JSON.parse(localStorage.getItem(KEY)||'null');
      if(v&&Array.isArray(v.names))Object.assign(state,v);
    }catch(e){}
  };
})(window.Duo=window.Duo||{});
