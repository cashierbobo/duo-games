/* 空氣曲棍球：用手指拖曳球拍，把冰球打進對方球門（兩人可同時操作） */
(function(Duo){
  const{PAUSE,finish,sfx,vib}=Duo;
  const rt=Duo.rt;

  Duo.addGame({
    id:'hockey',
    group:'fast',
    vsComputer:true,
    name:'空氣曲棍球',
    desc:'用手指拖曳球拍，把冰球打進對方球門。',
    tag:'先得 5 分・WASD / 方向鍵',
    icon:'<svg viewBox="0 0 56 56" aria-hidden="true"><ellipse cx="37" cy="40" rx="11" ry="6" fill="#1b1712"/><circle cx="20" cy="22" r="13" fill="#e5383b" stroke="#1b1712" stroke-width="3"/><circle cx="20" cy="22" r="6" fill="#ff8d8f" stroke="#1b1712" stroke-width="3"/></svg>',

    make(el,g){
      /*
       * 球場用自己的座標系（邏輯座標）：寬 FW、長 FL，
       * 紅方球門在 y=FL（下方），藍方球門在 y=0（上方）。
       * 畫到螢幕上時，直拿就直的畫，橫拿就轉 90 度（紅方在左）。
       */
      const FW=100,FL=170,GW=42,G1=(FW-GW)/2,G2=(FW+GW)/2;  // GW 球門寬，G1～G2 是球門開口
      const PR=4.4,MR=8.5;              // 冰球、球拍半徑
      const goal=5,MAXP=230,MAXM=380,KS=150;  // 冰球最高速、球拍最高速、鍵盤移動速度
      const P0=Duo.pcol(0),P1=Duo.pcol(1);   // 玩家選的顏色（canvas 用不了 CSS 變數）
      const RED=P0.base,BLUE=P1.base,INK='#1b1712',FONT='"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';

      el.innerHTML=`<canvas class="rink" aria-label="空氣曲棍球場"></canvas>${PAUSE}<div class="kbd hkhelp">紅方 WASD・藍方 方向鍵・也可以用滑鼠拖曳球拍</div>`;
      const cv=el.querySelector('canvas'),cx=cv.getContext('2d');

      // m[0] 紅方球拍、m[1] 藍方球拍；tx,ty 是手指想把它拉到的位置，pid 是控制它的手指
      const m=[{x:FW/2,y:FL*.85},{x:FW/2,y:FL*.15}].map(o=>({x:o.x,y:o.y,tx:o.x,ty:o.y,vx:0,vy:0,pid:null}));
      const pk={x:FW/2,y:FL/2,vx:0,vy:0},sc=[0,0],keys=new Set();
      let W=0,H=0,s=1,ox=0,oy=0,hz=false,dpr=1,flip=false;
      let freeze=1.8,msg=[0,1].map(i=>Duo.isAI(i)?'電腦':'拖曳你的球拍'),msgT=2.2,lastHit=-1,stillT=0;

      /* ---- 座標轉換 ---- */
      const toL=(sx,sy)=>hz?{x:(sy-oy)/s,y:FL-(sx-ox)/s}:{x:(sx-ox)/s,y:(sy-oy)/s};   // 螢幕 → 邏輯
      const toS=(x,y)=>hz?[ox+(FL-y)*s,oy+x*s]:[ox+x*s,oy+y*s];                       // 邏輯 → 螢幕
      // 球拍只能在自己的半場
      const lim=(i,o)=>{
        o.x=Math.max(MR,Math.min(FW-MR,o.x));
        o.y=i?Math.max(MR,Math.min(FL/2-MR,o.y)):Math.max(FL/2+MR,Math.min(FL-MR,o.y));
      };
      const logical=()=>hz?cx.setTransform(0,s*dpr,-s*dpr,0,(ox+FL*s)*dpr,oy*dpr):cx.setTransform(s*dpr,0,0,s*dpr,ox*dpr,oy*dpr);

      /* ---- 繪圖 ---- */
      function rr(x,y,w,h,r){cx.beginPath();cx.moveTo(x+r,y);cx.arcTo(x+w,y,x+w,y+h,r);cx.arcTo(x+w,y+h,x,y+h,r);cx.arcTo(x,y+h,x,y,r);cx.arcTo(x,y,x+w,y,r);cx.closePath()}
      function disc(x,y,r,c){cx.fillStyle=c;cx.beginPath();cx.arc(x,y,r,0,Math.PI*2);cx.fill()}
      function text(t,x,y,px,rot,col,al){
        const[a,b]=toS(x,y);
        cx.setTransform(dpr,0,0,dpr,a*dpr,b*dpr);cx.rotate(rot);
        cx.globalAlpha=al;cx.fillStyle=col;cx.font=`900 ${px}px ${FONT}`;
        cx.textAlign='center';cx.textBaseline='middle';cx.fillText(t,0,0);cx.globalAlpha=1;
      }
      function mallet(o,c,dk,lt){disc(o.x+1.2,o.y+1.8,MR,'rgba(0,0,0,.2)');disc(o.x,o.y,MR,dk);disc(o.x-.7,o.y-.7,MR-1.7,c);disc(o.x,o.y,MR*.5,dk);disc(o.x-.5,o.y-.6,MR*.38,lt)}

      function draw(){
        cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,cv.width,cv.height);
        logical();
        // 外框與球門
        rr(-4,-4,FW+8,FL+8,15);cx.fillStyle='#3d362d';cx.fill();
        cx.fillStyle=BLUE;cx.fillRect(G1,-4,GW,4);cx.fillStyle=RED;cx.fillRect(G1,FL,GW,4);
        // 冰面與線
        rr(0,0,FW,FL,11);cx.fillStyle='#eef4f7';cx.fill();
        cx.save();rr(0,0,FW,FL,11);cx.clip();
        cx.fillStyle=P1.soft;cx.fillRect(0,0,FW,FL/2);cx.fillStyle=P0.soft;cx.fillRect(0,FL/2,FW,FL/2);
        cx.lineWidth=1.2;cx.strokeStyle='rgba(27,23,18,.28)';
        cx.beginPath();cx.moveTo(0,FL/2);cx.lineTo(FW,FL/2);cx.stroke();
        cx.beginPath();cx.arc(FW/2,FL/2,14,0,Math.PI*2);cx.stroke();
        cx.lineWidth=1.6;cx.strokeStyle=BLUE;cx.beginPath();cx.arc(FW/2,0,22,0,Math.PI);cx.stroke();
        cx.strokeStyle=RED;cx.beginPath();cx.arc(FW/2,FL,22,Math.PI,Math.PI*2);cx.stroke();
        cx.restore();
        // 大大的淡色比分
        text(String(sc[0]),FW/2,FL*.75,46*s,0,RED,.22);
        text(String(sc[1]),FW/2,FL*.25,46*s,flip?Math.PI:0,BLUE,.22);
        // 球拍與冰球
        logical();
        mallet(m[0],RED,P0.dk,P0.lt);mallet(m[1],BLUE,P1.dk,P1.lt);
        disc(pk.x+.8,pk.y+1.2,PR,'rgba(0,0,0,.2)');disc(pk.x,pk.y,PR,INK);
        cx.strokeStyle='rgba(255,255,255,.4)';cx.lineWidth=.9;cx.beginPath();cx.arc(pk.x,pk.y,PR*.62,Math.PI*1.05,Math.PI*1.6);cx.stroke();
        // 提示文字（得分！之類）
        if(msgT>0){text(msg[0],FW/2,FL*.64,8*s,0,INK,1);text(msg[1],FW/2,FL*.36,8*s,flip?Math.PI:0,INK,1)}
      }

      // 視窗大小或方向改變時重算比例
      function size(){
        dpr=Math.min(2,devicePixelRatio||1);
        W=el.clientWidth;H=el.clientHeight;
        cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
        hz=W>H;flip=Duo.flipMQ.matches;
        const pad=16;
        if(hz){s=Math.min((W-pad*2)/FL,(H-pad*2)/FW);ox=(W-FL*s)/2;oy=(H-FW*s)/2}
        else{s=Math.min((W-pad*2)/FW,(H-pad*2)/FL);ox=(W-FW*s)/2;oy=(H-FL*s)/2}
        draw();
      }
      const ro=new ResizeObserver(size);ro.observe(el);

      /* ---- 觸控／滑鼠：每根手指控制它按下去那一半的球拍 ---- */
      const pos=e=>{const r=cv.getBoundingClientRect();return toL(e.clientX-r.left,e.clientY-r.top)};
      cv.addEventListener('pointerdown',e=>{
        e.preventDefault();
        const L=pos(e),i=L.y>FL/2?0:1;
        if(Duo.isAI(i))return;            // 電腦那一半的球拍人不能拉
        m[i].pid=e.pointerId;m[i].tx=L.x;m[i].ty=L.y;
        try{cv.setPointerCapture(e.pointerId)}catch(_){}
      });
      cv.addEventListener('pointermove',e=>{
        const i=m.findIndex(o=>o.pid===e.pointerId);
        if(i<0)return;
        const L=pos(e);m[i].tx=L.x;m[i].ty=L.y;
      });
      const up=e=>m.forEach(o=>{if(o.pid===e.pointerId)o.pid=null});
      cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);

      /* ---- 得分 ---- */
      function score(i){
        sc[i]++;sfx.point();vib(90);msgT=1.3;
        if(sc[i]>=goal){msg[i]='獲勝！';msg[1-i]='輸了…';freeze=99;pk.vx=pk.vy=0;msgT=99;finish(i,1.1);return}
        msg[i]='得分！';msg[1-i]='失分…';
        // 冰球放到失分那一方的半場，停一秒再開始
        const c=1-i;pk.x=FW/2;pk.y=c?FL*.42:FL*.58;pk.vx=pk.vy=0;freeze=1;
      }

      /* ---- 電腦 ---- */
      const AI=[Duo.isAI(0),Duo.isAI(1)],lv=Duo.level();
      const SPEED=[.45,.7,1][lv];     // 電腦球拍最高速度（跟人比的倍數）
      const LAG=[.3,.15,.05][lv];     // 反應時間（秒）：每隔這麼久才重新判斷一次
      const aiT=[0,0];
      const hold=[{t:0,guess:false,err:0},{t:0,guess:false,err:0}],wasComing=[false,false];

      // 冰球之後會在哪個 x 經過 y=ty（算進左右牆的反彈）
      function predictX(ty){
        if(Math.abs(pk.vy)<1)return pk.x;
        const t=(ty-pk.y)/pk.vy;
        if(t<0)return pk.x;
        const w=FW-2*PR;
        let x=pk.x+pk.vx*t-PR;
        x=((x%(2*w))+2*w)%(2*w);
        if(x>w)x=2*w-x;
        return x+PR;
      }

      // 決定電腦球拍 i 要往哪裡移動（設定 tx、ty）
      function think(i,dt){
        hold[i].t-=dt;
        aiT[i]-=dt;
        if(aiT[i]>0)return;
        aiT[i]=LAG*(.7+Math.random()*.6);
        const o=m[i],up=i===0?-1:1;                 // up：往對方球門的 y 方向
        const homeY=i===0?FL-16:16;                 // 防守位置
        const mine=i===0?pk.y>=FL/2:pk.y<FL/2;      // 球在自己半場
        const coming=(i===0?pk.vy:-pk.vy)>25;       // 球朝自己球門飛來
        const fast=Math.hypot(pk.vx,pk.vy)>120;
        if(mine&&!(coming&&fast)){   // 球快速飛來時守住位置，慢下來才出去搶
          // 進攻
          const behind=i===0?pk.y>o.y-1:pk.y<o.y+1;          // 球在球拍和自己球門之間
          const atWall=i===0?pk.y>FL-MR*2:pk.y<MR*2;          // 球貼著自己的底線，繞不到後面
          if(behind&&!atWall){
            // 先繞到球的後方，免得把球打進自己球門
            const side=o.x<pk.x?-1:1;
            o.tx=pk.x+side*(MR+PR+3);o.ty=pk.y-up*(MR+3);
          }else if(behind){
            o.tx=pk.x;o.ty=pk.y;                              // 貼底線：直接撞出來
          }else{
            // 從球的後方朝對方球門推，瞄準對方球拍沒擋住的那一邊
            const om=m[1-i],gx=(om.x<FW/2?G2-PR-2:G1+PR+2)+(Math.random()-.5)*6,gy=i===0?0:FL;
            const px=pk.x+pk.vx*.06,py=pk.y+pk.vy*.06;               // 球等一下會在的位置
            let dx=gx-px,dy=gy-py;
            const d=Math.hypot(dx,dy)||1;dx/=d;dy/=d;
            // 球拍→球的方向要跟「球→球門」差不多一致（對準了）才揮，不然先移到球的正後方
            const ux=px-o.x,uy=py-o.y,ud=Math.hypot(ux,uy)||1;
            const aligned=(ux*dx+uy*dy)/ud>.92&&ud<MR+PR+10;
            const k=aligned?22:-(MR+PR+2);
            o.tx=px+dx*k;o.ty=py+dy*k;
          }
        }else{
          // 防守：守在球門前，跟著球左右移動；球飛過來時預測它會從哪裡過來
          // 每一球只決定一次「有沒有看準、偏多少」，維持到下一球（不然一直重抽，誤差會互相抵消）
          // 難度越低，越常沒預測到、站的位置也越偏；電腦互打時再鬆一點，比賽才不會拖很久
          const h=hold[i],watch=Duo.bothAI();
          if(h.t<=0||(coming&&!wasComing[i])){
            h.t=.8;
            h.guess=Math.random()<[.3,.6,.75][lv]*(watch?.6:1);
            h.err=(Math.random()*2-1)*[16,10,8][lv]*(watch?1.4:1);
          }
          const x=(coming&&h.guess?predictX(homeY):FW/2+(pk.x-FW/2)*[.3,.5,.6][lv])+h.err;
          o.tx=Math.max(G1-6,Math.min(G2+6,x));o.ty=homeY;
        }
        wasComing[i]=coming;
      }

      /* ---- 物理（每格畫面跑 N 個小步驟，球才不會穿過球拍） ---- */
      const KM=[['KeyW','KeyA','KeyS','KeyD'],['ArrowUp','ArrowLeft','ArrowDown','ArrowRight']],codes=new Set(KM.flat());
      function frame(dt){
        if(dt<=0){draw();return}
        // 鍵盤：方向是「螢幕上的方向」，橫向時要換算成邏輯座標
        KM.forEach((k,i)=>{
          if(AI[i])return;
          let dx=keys.has(k[3])-keys.has(k[1]),dy=keys.has(k[2])-keys.has(k[0]);
          if(!dx&&!dy)return;
          const l=Math.hypot(dx,dy);dx/=l;dy/=l;
          m[i].tx=m[i].x+(hz?dy:dx)*KS*dt;
          m[i].ty=m[i].y+(hz?-dx:dy)*KS*dt;
        });
        [0,1].forEach(i=>{if(AI[i])think(i,dt)});
        const N=5,h=dt/N;
        // 球拍往目標移動，但有最高速度
        const mv=m.map((o,i)=>{
          const t={x:o.tx,y:o.ty};lim(i,t);
          let dx=t.x-o.x,dy=t.y-o.y;
          const d=Math.hypot(dx,dy),mx=MAXM*(AI[i]?SPEED:1)*dt;
          if(d>mx){dx*=mx/d;dy*=mx/d}
          o.vx=dx/dt;o.vy=dy/dt;
          return[dx/N,dy/N];
        });
        if(freeze>0)freeze-=dt;
        for(let k=0;k<N;k++){
          m.forEach((o,i)=>{o.x+=mv[i][0];o.y+=mv[i][1];lim(i,o)});
          if(freeze>0)continue;
          pk.x+=pk.vx*h;pk.y+=pk.vy*h;
          // 冰球撞球拍：推出來，並依相對速度反彈
          m.forEach(o=>{
            const dx=pk.x-o.x,dy=pk.y-o.y,d=Math.hypot(dx,dy),r=PR+MR;
            if(d<r){
              const nx=d?dx/d:0,ny=d?dy/d:1;
              pk.x=o.x+nx*r;pk.y=o.y+ny*r;
              const vn=(pk.vx-o.vx)*nx+(pk.vy-o.vy)*ny;
              if(vn<0){pk.vx-=1.85*vn*nx;pk.vy-=1.85*vn*ny;if(rt.clock-lastHit>.08){sfx.hit();lastHit=rt.clock}}
            }
          });
          const v=Math.hypot(pk.vx,pk.vy);
          if(v>MAXP){pk.vx*=MAXP/v;pk.vy*=MAXP/v}
          // 左右牆
          if(pk.x<PR){pk.x=PR;pk.vx=Math.abs(pk.vx)*.9}
          else if(pk.x>FW-PR){pk.x=FW-PR;pk.vx=-Math.abs(pk.vx)*.9}
          if(pk.x>G1&&pk.x<G2){
            // 在球門開口範圍：撞到門柱會反彈，進到門裡就限制左右
            for(const gy of[0,FL])for(const gx of[G1,G2]){
              const dx=pk.x-gx,dy=pk.y-gy,d=Math.hypot(dx,dy);
              if(d<PR&&d>0){
                const nx=dx/d,ny=dy/d;pk.x=gx+nx*PR;pk.y=gy+ny*PR;
                const vn=pk.vx*nx+pk.vy*ny;
                if(vn<0){pk.vx-=1.8*vn*nx;pk.vy-=1.8*vn*ny}
              }
            }
            if(pk.y<0||pk.y>FL)pk.x=Math.max(G1+PR,Math.min(G2-PR,pk.x));
          }else{
            // 上下牆
            if(pk.y<PR){pk.y=PR;pk.vy=Math.abs(pk.vy)*.9}
            else if(pk.y>FL-PR){pk.y=FL-PR;pk.vy=-Math.abs(pk.vy)*.9}
          }
          if(pk.y<-PR){score(0);break}     // 進藍方球門 → 紅方得分
          if(pk.y>FL+PR){score(1);break}   // 進紅方球門 → 藍方得分
        }
        // 摩擦力
        const f=Math.pow(.78,dt);pk.vx*=f;pk.vy*=f;
        // 冰球停著不動超過 5 秒（卡在角落之類）就回中線重新開球
        if(freeze<=0&&Math.hypot(pk.vx,pk.vy)<6)stillT+=dt;else stillT=0;
        if(stillT>5){stillT=0;pk.x=FW/2;pk.y=FL/2;pk.vx=pk.vy=0;freeze=.8;msg=['重新開球','重新開球'];msgT=1}
        if(msgT>0)msgT-=dt;
        draw();
      }

      return{
        frame,
        key(c){if(codes.has(c)){keys.add(c);return true}},
        keyup(c){keys.delete(c)},
        stop(){ro.disconnect()}
      };
    }
  });
})(window.Duo);
