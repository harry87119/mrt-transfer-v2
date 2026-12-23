// 背景：淡淡的捷運路線圖＋沿線行駛的小列車（純裝飾，非即時位置）
// 站序、轉乘站依 TDX StationOfRoute；版面為自行繪製的示意圖，不是官方路線圖。
(function(){
  "use strict";
  // 每個點 [x, y, n]：有 n 代表這裡是車站，且和前一個車站之間還有 n 站（平均分布）；沒有 n 只是轉彎。
  // main:false 的支線只畫線，不跑車。
  var ROUTES=[
    {id:"A",c:"#9a86b8",p:[[50,90,0],[46,86],[36,86],[28,78,0],[22,72],[14,72,0],[-10,72],[-26,56],[-54,56],[-64,66],[-64,92,18]]},
    {id:"LB",c:"#79b4c2",p:[[0,148,0],[0,154],[-8,162],[-48,162,10]]},
    {id:"Y",c:"#d3c57a",p:[[70,138,0],[56,138],[48,130],[40,130,3],[28,130],[14,116,4],[14,84,1],[14,72,1]]},
    {id:"BR",c:"#b0916a",p:[[100,132,0],[92,132],[78,118],[78,102,7],[78,90,0],[78,80,0],[78,62],[82,58],[112,58],[118,64],[118,82,12]]},
    {id:"R",c:"#c9737a",p:[[107,102,0],[78,102,3],[64,102,1],[50,102,0],[50,90,1],[50,80,0],[50,70,1],[50,34],[42,26,8],[20,4],[20,-8,5]]},
    {id:"R",main:false,c:"#c9737a",p:[[42,26,0],[49,19,0]]},
    {id:"G",c:"#6fa58b",p:[[70,158,0],[70,144,1],[70,138,0],[70,128],[56,114,4],[50,108],[50,102,0],[45,102],[40,97],[40,90,1],[40,83],[43,80],[50,80,1],[64,80,0],[78,80,0],[100,80,2]]},
    {id:"G",main:false,c:"#6fa58b",p:[[70,144,0],[66,148],[61,148,0]]},
    {id:"O",c:"#d2ab66",p:[[40,139,0],[40,130,0],[56,114,2],[64,106],[64,102,0],[64,90,0],[64,80,0],[64,73],[61,70],[50,70,2],[43,70,0],[36,70],[28,78,2],[22,84],[14,84,1],[-4,84],[-14,94,3]]},
    {id:"O",main:false,c:"#d2ab66",p:[[43,70,0],[22,49],[22,44,4]]},
    {id:"BL",c:"#6f97c2",p:[[0,148,0],[0,130],[14,116,5],[40,90,3],[50,90,0],[64,90,1],[78,90,0],[110,90],[118,82,7]]}
  ];
  var BOX={x0:-68,x1:122,y0:-12,y1:166}, FOCUS={x:48,y:88};
  var RUN=2.6, DWELL=1.1, FPS=24;   // 每站行駛秒數、停站秒數、畫面更新率
  var BG="#0e1013";

  // 把折線的轉彎（非車站）磨圓，並算出每個車站在線上的距離
  function build(r){
    var P=r.p,pts=[],at=[];
    function add(x,y){pts.push([x,y])}
    P.forEach(function(q,i){
      if(q.length===3||i===0||i===P.length-1){add(q[0],q[1]);at.push([pts.length-1,q[2]||0]);return}
      var a=P[i-1],b=P[i+1],la=Math.hypot(a[0]-q[0],a[1]-q[1]),lb=Math.hypot(b[0]-q[0],b[1]-q[1]),k=Math.min(3,la/2,lb/2);
      var s=[q[0]+(a[0]-q[0])*k/la,q[1]+(a[1]-q[1])*k/la],e=[q[0]+(b[0]-q[0])*k/lb,q[1]+(b[1]-q[1])*k/lb];
      for(var j=0;j<=6;j++){var t=j/6,u=1-t;add(u*u*s[0]+2*u*t*q[0]+t*t*e[0],u*u*s[1]+2*u*t*q[1]+t*t*e[1])}
    });
    var len=[0];
    for(var i=1;i<pts.length;i++)len.push(len[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    var st=[];
    at.forEach(function(v,i){
      var d=len[v[0]];
      if(i){var from=len[at[i-1][0]];for(var j=1;j<=v[1];j++)st.push(from+(d-from)*j/(v[1]+1))}
      st.push(d);
    });
    return {id:r.id,c:r.c,main:r.main!==false,pts:pts,len:len,st:st,total:len[len.length-1]};
  }
  function pos(L,d){
    d=Math.max(0,Math.min(L.total,d));
    var i=1;while(i<L.len.length-1&&L.len[i]<d)i++;
    var a=L.pts[i-1],b=L.pts[i],w=L.len[i]-L.len[i-1]||1,t=(d-L.len[i-1])/w;
    return {x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,a:Math.atan2(b[1]-a[1],b[0]-a[0])};
  }
  var LINES=ROUTES.map(build);
  window.MAP_BG_STATIONS=LINES.map(function(L){return [L.id,L.st.length]});

  // 轉乘站：兩條以上路線共用同一點
  var seen={},hubs=[];
  LINES.forEach(function(L){L.st.forEach(function(d){
    var p=pos(L,d),k=p.x.toFixed(1)+","+p.y.toFixed(1);
    if(!seen[k])seen[k]={x:p.x,y:p.y,ids:{}};
    seen[k].ids[L.id]=1;
  })});
  Object.keys(seen).forEach(function(k){if(Object.keys(seen[k].ids).length>1)hubs.push(seen[k])});

  var trains=[];
  LINES.forEach(function(L,li){
    if(!L.main)return;
    var cycle=2*(L.st.length-1)*(RUN+DWELL),n=Math.max(2,Math.round(L.total/38));
    for(var i=0;i<n;i++)trains.push({L:L,cycle:cycle,off:cycle*(i+(li%3)/3)/n});
  });

  var box=document.createElement("div"),map=document.createElement("canvas"),run=document.createElement("canvas");
  box.className="mapbg";box.setAttribute("aria-hidden","true");
  box.appendChild(map);box.appendChild(run);
  document.body.insertBefore(box,document.body.firstChild);
  var mc=map.getContext("2d"),rc=run.getContext("2d");
  if(!mc||!rc)return;
  var W=0,H=0,S=1,OX=0,OY=0,dpr=1;

  function clampOffset(size,lo,hi,focus){  // 盡量把 focus 放中間，但不讓地圖邊緣外露太多
    var o=size/2-focus*S;
    if((hi-lo)*S>=size)o=Math.min(-lo*S,Math.max(size-hi*S,o));
    return o;
  }
  function layout(){
    W=box.clientWidth;H=box.clientHeight;dpr=Math.min(2,window.devicePixelRatio||1);
    [map,run].forEach(function(c){c.width=Math.round(W*dpr);c.height=Math.round(H*dpr)});
    S=Math.max(H/(BOX.y1-BOX.y0),W/(BOX.x1-BOX.x0));
    OX=clampOffset(W,BOX.x0,BOX.x1,FOCUS.x);OY=clampOffset(H,BOX.y0,BOX.y1,FOCUS.y);
    drawMap();
  }
  function use(c){c.setTransform(dpr*S,0,0,dpr*S,dpr*OX,dpr*OY)}
  function drawMap(){
    mc.setTransform(1,0,0,1,0,0);mc.clearRect(0,0,map.width,map.height);use(mc);
    mc.lineJoin=mc.lineCap="round";mc.lineWidth=1.1;
    LINES.forEach(function(L){
      mc.strokeStyle=L.c;mc.beginPath();
      L.pts.forEach(function(p,i){if(i)mc.lineTo(p[0],p[1]);else mc.moveTo(p[0],p[1])});
      mc.stroke();
    });
    mc.fillStyle=BG;
    LINES.forEach(function(L){L.st.forEach(function(d){var p=pos(L,d);mc.beginPath();mc.arc(p.x,p.y,.34,0,7);mc.fill()})});
    mc.strokeStyle="#e4e6e9";mc.lineWidth=.42;
    hubs.forEach(function(h){mc.beginPath();mc.arc(h.x,h.y,1.15,0,7);mc.fill();mc.stroke()});
  }
  function car(x,y,a,head){
    rc.save();rc.translate(x,y);rc.rotate(a);
    var w=2.1,h=1.5,r=.5,l=-w/2,t=-h/2;
    rc.beginPath();rc.moveTo(l+r,t);
    rc.arcTo(l+w,t,l+w,t+h,head?.75:r);rc.arcTo(l+w,t+h,l,t+h,head?.75:r);rc.arcTo(l,t+h,l,t,r);rc.arcTo(l,t,l+w,t,r);
    rc.closePath();rc.fill();rc.restore();
  }
  function drawTrains(sec){
    rc.setTransform(1,0,0,1,0,0);rc.clearRect(0,0,run.width,run.height);use(rc);
    trains.forEach(function(T){
      var L=T.L,n=L.st.length-1,step=RUN+DWELL,t=(sec+T.off)%T.cycle,k=Math.floor(t/step),f=t-k*step,back=k>=n,i=back?2*n-k:k,j=back?i-1:i+1;
      var moving=Math.max(0,(f-DWELL)/RUN),e=moving*moving*(3-2*moving),d=L.st[i]+(L.st[j]-L.st[i])*e,dir=back?-1:1;
      if(f<DWELL){                                    // 停站：車站漾開一圈
        var q=pos(L,L.st[i]),g=f/DWELL;
        rc.globalAlpha=.5*(1-g);rc.strokeStyle=L.c;rc.lineWidth=.35;rc.beginPath();rc.arc(q.x,q.y,1+2.4*g,0,7);rc.stroke();
      }
      rc.globalAlpha=1;rc.fillStyle=L.c;
      for(var m=0;m<3;m++){
        var p=pos(L,d-dir*(m-1)*2.4),a=p.a+(back?Math.PI:0);
        car(p.x-Math.sin(a)*.5,p.y+Math.cos(a)*.5,a,m===0); // 靠右行駛，對向列車才不會疊在一起
      }
    });
  }

  var still=window.matchMedia("(prefers-reduced-motion:reduce)"),raf=0,last=0,clock=0;
  function tick(t){
    raf=requestAnimationFrame(tick);
    if(t-last<1000/FPS-2)return;
    clock+=Math.min(.1,(t-last)/1000);last=t;drawTrains(clock);
  }
  function sync(){
    cancelAnimationFrame(raf);raf=0;
    if(still.matches||document.hidden){drawTrains(clock);return}
    last=performance.now();raf=requestAnimationFrame(tick);
  }
  layout();sync();
  if(still.addEventListener)still.addEventListener("change",sync);
  document.addEventListener("visibilitychange",sync);
  window.addEventListener("resize",function(){if(box.clientWidth!==W||box.clientHeight!==H){layout();drawTrains(clock)}});
})();
