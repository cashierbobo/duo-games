/*
 * ai.js — 電腦對手共用的小工具
 *
 * 遊戲要支援電腦，在 Duo.addGame 裡加 vsComputer:true，
 * 輪到電腦時自己決定怎麼下（每個遊戲的策略寫在自己的檔案裡）。
 * 沒有 vsComputer 的遊戲（反應對決、拔河狂點），只要有一方是電腦就不能選。
 */
(function(Duo){
  Duo.LEVELS=['簡單','普通','困難'];

  Duo.isAI=p=>!!(Duo.state.ai&&Duo.state.ai[p]);   // 玩家 p 是電腦嗎
  Duo.anyAI=()=>Duo.isAI(0)||Duo.isAI(1);
  Duo.bothAI=()=>Duo.isAI(0)&&Duo.isAI(1);          // 電腦互打
  Duo.level=()=>{const v=Duo.state.level;return v===0||v===2?v:1};

  Duo.pick=a=>a[Math.floor(Math.random()*a.length)];  // 從陣列隨機挑一個

  // 電腦「想一下」再下，人才看得清楚；電腦互打時放慢一點方便觀看
  Duo.thinkTime=()=>(Duo.bothAI()?.75:.45)+Math.random()*.35;

  /*
   * 輪流下的遊戲用的排程器：
   *   const ai = Duo.aiTimer();
   *   ai.schedule(() => 下一步());   // 想一下之後執行
   *   ai.cancel();                    // 悔棋時取消還沒執行的那一步
   * 用 Duo.after 排程，所以暫停時電腦也會停，離開遊戲就不會執行。
   */
  Duo.aiTimer=function(){
    let tok=0;
    return{
      schedule(fn,sec){const t=++tok;Duo.after(sec==null?Duo.thinkTime():sec,()=>{if(t===tok)fn()})},
      cancel(){tok++}
    };
  };
})(window.Duo=window.Duo||{});
