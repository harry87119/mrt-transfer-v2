
/* 轉乘站立體圖：一份車站資料＋一個很小的 3D 繪圖器（逐點比深度，近的蓋住遠的）。
   網頁和出圖用同一份程式，不需要別的函式庫。座標：平面圖像素（x 往東、y 往南），z 往上。 */
(function(root,make){typeof module=='object'?module.exports=make():root.Station3D=make()})(this,function(){
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),K0=[0,0,0],W1=[255,255,255];
const hyp=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]),RAD=Math.PI/180;

/* 透視鏡頭。畫面跟 axis（那條線的月台）平行，鏡頭不往下傾、只平移鏡片，所以：
   那條月台永遠水平；手指左右滑＝鏡頭沿著 axis 平移 u，每一點只會左右動，上下完全不動。
   k：手指滑 1，鏡頭多繞 k，永遠朝著同一個圓心（在基準面後面 dist/k 的地方），所以是鏡頭繞著車站走，不是車站在轉；高低只跟深度有關，樓層一樣不會動。
   dist＝鏡頭離基準面多遠、shift＝鏡片往旁邊移多少（兩個都是平面圖像素）、eye＝鏡頭比最上層高多少、gap＝樓層間隔（畫面像素） */
/* turn：手指滑 1，鏡頭方向轉幾度，繞著 ref 那個轉角轉（mid＝正中間的位置；bow：越往兩端轉得越多，端點就正對那條月台） */
/* ext：原本的滑動範圍；滑到外面（看列車頭尾）那段照同一個方向再慢慢繞，不要變成平移；cap＝左右各最多再繞幾度（月台快要變成正對鏡頭的一小塊就停） */
function far(o,u){if(!o.ext)return 0;const h=(x,m)=>{const r=(o.turn2==null?.12:o.turn2)*(30*Math.log1p(Math.exp(Math.min(20,(x-40)/30)))+Math.max(0,x-640));return m>.5?m*Math.tanh(r/m):0},c=o.cap||[20,20];return(o.arc[2]<0?-1:1)*(h(u-o.ext[1],c[1])-h(o.ext[0]-u,c[0]))}
/* orb：水平繞一整圈。u＝從下車開門的方向轉了幾度，可以一直轉下去；ref 是圓心，固定在畫面的 orb.c */
function aim(o,u){if(o.orb){const t=(o.orb.t0-u)*RAD,c=Math.cos(t),i=Math.sin(t);return[[c,-i],[i,c]]}if(o.arc){const f=u-o.mid,t=(o.arc[0]-o.arc[1]*f-o.arc[2]*Math.tanh(f/o.arc[3])-far(o,u))*RAD,c=Math.cos(t),i=Math.sin(t);return[[c,-i],[i,c]]}if(!o.turn)return[o.axis,o.back];const f=u-(o.mid==null?o.u0||0:o.mid),t=(o.turn*f+(o.bow||0)*f*f*f*1e-7)*RAD,c=Math.cos(t),i=Math.sin(t),[x,y]=o.axis,[p,q]=o.back;return[[x*c+p*i,y*c+q*i],[p*c-x*i,q*c-y*i]]}
/* pin：中間那段只繞著 ref 轉（圓心停在畫面中間），滑過 pin 之後才沿著月台走；pw＝兩段接起來多柔 */
function pan(o,u){if(o.orb)return-orbC(o,u);if(o.pin==null)return u;const f=u-o.mid,w=o.pw||30,g=x=>x>8*w?x:w*Math.log1p(Math.exp(x/w)),L=o.pin[0],R=o.pin[1],c=o.creep||0;return c*f+(o.q||1)*(g(f-R)-g(-f-L))+(o.bias||0)}   // bias：圓心在畫面上往左讓多少（平面圖像素）
/* 圖矮的時候拉近：zoom＝[從哪, 到哪, 每一格放大幾倍, 每一格往下挪多少]，照滑動位置查表，中間接成平滑的曲線。整張圖一起放大，斜度和比例不變 */
function zoomAt(o,u){const Z=o.zoom;if(!Z)return[1,0];if(o.orb)return[loop(Z[0],u),loop(Z[1],u)];const n=Z[2].length-1,x=Math.max(0,Math.min(n,(u-Z[0])/(Z[1]-Z[0])*n)),k=Math.min(n-1,x|0),t=x-k;
  return[Z[2],Z[3]].map(a=>{const p=a[k],q=a[k+1],m=k?(q-a[k-1])/2:0,l=k<n-1?(a[k+2]-p)/2:0,d=q-p;return p+t*(m+t*(3*d-2*m-l+t*(m+l-2*d)))})}
const refAt=(o,u)=>{const q=o.orb;if(!q)return o.ref;const c=Math.cos((u+q.p)*RAD);return[q.at[0]+q.d[0]*c,q.at[1]+q.d[1]*c]};
/* 一圈的表：每一格的值首尾相接 */
function loop(T,u){const n=T.length,x=((u/360%1)+1)%1*n,k=x|0,t=x-k,a=T[(k+n-1)%n],p=T[k%n],q=T[(k+1)%n],b=T[(k+2)%n],m=(q-a)/2,l=(b-p)/2,d=q-p;return p+t*(m+t*(3*d-2*m-l+t*(m+l-2*d)))}
const orbC=(o,u)=>{const q=o.orb;return q.C?loop(q.C,u)/(o.s||1)/zoomAt(o,u)[0]:0};
function view(o){
  const s=o.s||1,U0=o.u||0,u=pan(o,U0),[A,B]=aim(o,U0),D=o.dist,hi=o.eye+o.gap*o.top,vw=o.vw||0,sh=o.orb?orbC(o,U0):o.shift+(o.k||0)*(U0-(o.mid==null?o.u0||0:o.mid)),y0=o.y0||0,[rx,ry]=refAt(o,U0),[zz,zy]=zoomAt(o,U0);
  const V=p=>{const e=p[0]-rx,n=ry-p[1],a=e*A[0]+n*A[1],w=D/(D+e*B[0]+n*B[1]);return[((a-u-sh)*w+sh)*s*zz+vw/2+(o.off||0),((hi-p[2])*w+y0)*zz+zy,w]};
  V.near=(x,y,p)=>{const e=p[0]-rx,n=ry-p[1],a=e*A[0]+n*A[1],b=e*B[0]+n*B[1],qa=pan(o,o.u0||0)+o.shift-a,qb=-D-b,L=Math.hypot(qa,qb);   // 平面上這個方向有多朝著鏡頭（用起始位置算，滑動時不變）
    return((x*A[0]-y*A[1])*qa+(x*B[0]-y*B[1])*qb)/L};
  V.sees=(p,n)=>{const e=p[0]-rx,m=ry-p[1];return(u+sh-e*A[0]-m*A[1])*(n[0]*A[0]-n[1]*A[1])+(-D-e*B[0]-m*B[1])*(n[0]*B[0]-n[1]*B[1])+(hi-p[2])*n[2]>0};   // 這一面有沒有朝著鏡頭
  V.A=A;V.B=B;V.sh=sh;V.u=u;V.s=s;V.gap=o.gap;V.o=o;V.zoom=[zz,zy];return V}

const fz=(S,f)=>f in S.floors?S.floors[f]:S.mids[f];   // mids：樓梯轉折的平台，不算一層樓
const DIM=.36;   // 這次轉乘用不到的月台：同一個顏色，暗下來。模型寫 dimLight（例 .5）時，白天改成往白色淡掉
const OFF=globalThis.OFF0||[.17,.27];   // 同一條線沒有要搭的方向：月台的灰（底色往文字色混多少，白天、晚上）
/* 某一種轉乘的樣子：只留走得到的樓層；hot＝不同手扶梯通往不同月台時，走得到的手扶梯用線色；hot.plates＝走得到的手扶梯中間的平台、天橋，一起用線色；dim＝這次用不到的線，月台改淡；off＝同一條線沒有要搭的那個方向，月台灰色 */
function scene(st,n){const v=st.views[n],f=k=>st[k].filter(x=>v.show[k].includes(x.id)),o={...st,plates:f('plates'),banks:f('banks'),lifts:f('lifts'),camera:v.camera,ride:v.ride};
  if(v.dim)o.plates=o.plates.map(p=>v.dim.includes(p.id)?{...p,dim:1}:p);if(v.off)o.plates=o.plates.map(p=>v.off.includes(p.id)?{...p,dim:1,off:1}:p);if(v.hot)o.banks=o.banks.map(b=>v.hot.ids.includes(b.id)?{...b,hot:v.hot.line}:b);if(v.hot&&v.hot.plates)o.plates=o.plates.map(p=>v.hot.plates.includes(p.id)?{...p,hot:v.hot.line}:p);
  if(v.path)for(const k of['banks','plates','walks'])if(o[k])o[k]=o[k].map(x=>v.path[x.id]?{...x,hot:v.path[x.id]}:x);   // path＝最近的那條路：每一段手扶梯、樓梯、中間平台用哪條線的顏色
  const on=new Set(o.plates.map(p=>p.floor));o.floors=Object.fromEntries(Object.entries(st.floors).filter(([k])=>on.has(k)));
  for(const k of['gates','boxes','desks'])if(st[k])o[k]=st[k].filter(q=>on.has(q.floor)&&(!q.on||v.show.plates.includes(q.on)));   // on＝這一排只跟著哪一塊地板出現
  return o}

/* 開口跨過接縫時：只留在這一半月台裡的那塊，直接接進外框，變成接縫邊上的缺口 */
function notch(p,hs){const e=Math.sign(p.poly.reduce((a,q)=>a+q[0]-p.seam,0)),on=q=>Math.abs(q[0]-p.seam)<.01,n=p.poly.length,k=p.poly.findIndex((q,j)=>on(q)&&on(p.poly[(j+1)%n])),a=p.poly[k],b=p.poly[(k+1)%n],d=Math.sign(b[1]-a[1]);
  const cut=hs.map(h=>{const o=[];h.forEach((a,j)=>{const b=h[(j+1)%h.length],x=(a[0]-p.seam)*e,y=(b[0]-p.seam)*e;if(x>0)o.push(a);if(x*y<0)o.push([p.seam,a[1]+(b[1]-a[1])*x/(x-y)])});
    let i=o.findIndex((q,j)=>on(q)&&!on(o[(j+1)%o.length]));let r=[...o.slice(i),...o.slice(0,i)];if((r[r.length-1][1]-r[0][1])*d<0)r=[r[0],...r.slice(1)].reverse();return r}).sort((x,y)=>(x[0][1]-y[0][1])*d);
  return[...p.poly.slice(0,k+1),...cut.flat(),...p.poly.slice(k+1)]}

/* 模型：把車站資料變成一片一片的平面 */
/* 永遠正面朝鏡頭的牌子：c 是中心，o 是牌子上的點 [往右, 往上, 往前] */
function spin(V,c,o){const k=V.s||1,[a,b]=V.A,[d,e]=V.B;return o.map(p=>[c[0]+a*p[0]/k-d*p[2],c[1]-b*p[0]/k+e*p[2],c[2]+p[1]])}
function build(S,V,P,ride){
  const R=S.real,mm=R?v=>v/S.mPerPx*V.s:0,F=[],N=[],L2=[],ids=[],z=f=>fz(S,f)*V.gap,m={chip:rgb(P.chip),fg:rgb(P.fg)},day=P.day;
  const id=n=>{let i=ids.indexOf(n);return i<0?ids.push(n)-1:i};
  const face=(i,col,...c)=>F.push({i,col,c}),line=(i,col,w,...p)=>{for(let j=1;j<p.length;j++)N.push({i,col,w,p:p[j-1],q:p[j]})};
  const g=t=>mix(m.chip,m.fg,t),lit=(nx,ny)=>.5+.5*(nx*Math.cos(1)-ny*Math.sin(1));
  const hall=day?mix(m.chip,W1,.25):mix(m.chip,W1,.05),hallS=mix(m.chip,K0,day?.12:.35),hallL=g(.2);
  const geo=(a,b)=>{const L=hyp(a,b),u=[(b[0]-a[0])/L,(b[1]-a[1])/L];return{L,u,h:[-u[1],u[0]]}};
  // 每座手扶梯同一個斜度（S.slope 度）；兩端照平面圖，多出來的長度平分成上下兩段平的。t0～t1 是斜的那段
  const ramp2=(b,L)=>{const n=S.slope?Math.min(L,(fz(S,b.up)-fz(S,b.lo))/Math.tan(S.slope*Math.PI/180)):L;return[(L-n)/2,(L+n)/2]};
  const LW=S.laneW||7.8,cnt=l=>LW*(l.replace(/\|/g,'').length+.4*(l.split('|').length-1));
  // 樓層板，上層的板子在每座樓梯頂端開口
  for(const p of S.plates){const i=id(p.id),t=z(p.floor),th=R?mm(p.kind=='hall'?R.slab:R.plat):p.kind=='hall'?4:5,top=p.hot?mix(rgb(P.line[p.hot]),W1,.3):p.kind=='hall'?hall:p.off?mix(m.chip,m.fg,P.day?OFF[0]:OFF[1]):p.dim?(P.day&&S.dimLight?mix(rgb(P.line[p.line]),W1,S.dimLight):mix(rgb(P.line[p.line]),K0,DIM)):rgb(P.line[p.line]),sd=p.hot?mix(rgb(P.line[p.hot]),K0,.2):p.kind=='hall'?hallS:mix(top,K0,.26);
    const holes=S.banks.filter(b=>b.up==p.floor&&(b.on?b.on==p.id||Array.isArray(b.on)&&b.on.includes(p.id):p.kind=='hall')).map(b=>{const{L,u,h}=geo(b.a,b.b),w=cnt(b.lanes)/2+1,q=fz(S,b.up)-fz(S,b.lo)>1?.36:.5,[t0,t1]=ramp2(b,L),E=[b.a[0]+u[0]*t1,b.a[1]+u[1]*t1],e=[E[0]-u[0]*(t1-t0)*q,E[1]-u[1]*(t1-t0)*q];
      return[[e,1],[E,1],[E,-1],[e,-1]].map(([k,n])=>[k[0]+h[0]*w*n,k[1]+h[1]*w*n])});
    const seam=(a,b)=>p.seam!=null&&Math.abs(a[0]-p.seam)<.01&&Math.abs(b[0]-p.seam)<.01;   // 一個月台分成兩半畫（兩側是不同條線）：中間那條接縫不畫側面
    let ring=p.poly;if(p.seam!=null){const e=Math.sign(p.poly.reduce((a,q)=>a+q[0]-p.seam,0)),all=holes.splice(0),in_=h=>h.every(q=>(q[0]-p.seam)*e>0);holes.push(...all.filter(in_));ring=notch(p,all.filter(h=>!in_(h)&&h.some(q=>(q[0]-p.seam)*e>0)))}   // 整個開口都在這一半裡的，照一般的洞開
    face(i,top,ring.map(q=>[...q,t]),...holes.map(h=>h.map(q=>[...q,t])));
    for(const r of[ring,...holes])r.forEach((q,j)=>{const n=r[(j+1)%r.length];if(seam(q,n))return;face(i,sd,[[...q,t],[...n,t],[...n,t-th],[...q,t-th]]);p.kind=='hall'&&line(i,p.hot?mix(top,W1,.15):hallL,.8,[...q,t],[...n,t])})}
  // 樓梯和手扶梯
  const sk=S.stepK,c0={sT:g(sk?day?.02:.56:day?.07:.42),sR:g(sk?day?.4:.2:day?.2:.32),sS:g(day?.32:.22),eT:g(day?.27:.3),eS:g(day?.42:.3),eG:g(day?.2:.56),oT:g(day?.03:.6),oR:g(day?.5:.14),rail:g(.68),eU:g(day?.36:.26),div:g(day?.5:.55)};
  const BR=day?[22,23,25]:[4,4,5];   // 手扶梯的黑扶手，白天晚上都黑
  // 亮起來的手扶梯：深淺都從那條線的顏色調
  const cH=n=>{const q=rgb(P.line[n]);return{sT:mix(q,W1,.5),sR:mix(q,K0,.38),sS:mix(q,K0,.2),oT:mix(q,W1,.6),oR:mix(q,K0,.4),eT:mix(q,W1,day?.06:.02),eS:mix(q,K0,.3),eG:mix(q,W1,.2),rail:mix(q,K0,.58),eU:mix(q,K0,.22),div:mix(q,K0,.42)}};
  for(const b of S.banks){const c=b.hot?cH(b.hot):c0,i=id(b.id),{L,u,h}=geo(b.a,b.b),z0=z(b.lo),z1=z(b.up);let x=-cnt(b.lanes)/2,lane=-1;const f=4,RH=R?mm(R.rail):S.railH||4,T=R?mm(R.body):S.bodyT||4,[t0,t1]=ramp2(b,L),A=[[-f,z0+1],[t0,z0+1],[t1,z1+(S.slope?.6:0)],[L+f,z1+(S.slope?.6:0)]];
    for(const k of b.lanes){lane++;if(k=='|'){x+=.4*LW;continue}
      const mid=x+LW/2,w=LW/2-(k=='s'?.2:.5);x+=LW;const Q=(t,n,zz)=>[b.a[0]+u[0]*t+h[0]*(mid+n*w),b.a[1]+u[1]*t+h[1]*(mid+n*w),zz];
      if(b.open){if(lane)continue;const W=cnt(b.lanes)/2,O=(t,n,zz)=>[b.a[0]+u[0]*t+h[0]*n*W,b.a[1]+u[1]*t+h[1]*n*W,zz],n=Math.max(4,Math.round((z1-z0)/(z1-z0>30?6:3.4))),r=(z1-z0)/n,d=L/n,hh=r+4;   // 純樓梯：整座一塊，只有踏階，沒有扶手和兩端的平台
        for(let j=0;j<n;j++){const a=z0+r*(j+1);face(i,c.oT,[O(d*j,-1,a),O(d*j+d,-1,a),O(d*j+d,1,a),O(d*j,1,a)]);face(i,c.oR,[O(d*j,-1,a),O(d*j,1,a),O(d*j,1,a-r),O(d*j,-1,a-r)])}
        for(const e of[-1,1]){const s=[O(0,e,z0)];for(let j=0;j<n;j++)s.push(O(d*j,e,z0+r*(j+1)),O(d*j+d,e,z0+r*(j+1)));s.push(O(L,e,z1-hh),O(d,e,z0));face(i,c.sS,s)}
        face(i,c.sS,[O(L,-1,z1),O(L,1,z1),O(L,1,z1-hh),O(L,-1,z1-hh)]);face(i,c.sS,[O(d,-1,z0),O(L,-1,z1-hh),O(L,1,z1-hh),O(d,1,z0)]);continue}
      if(k=='s'){const n=Math.max(7,Math.round((z1-z0)/6)),r=(z1-z0)/n,d=(t1-t0)/n;
        for(let j=0;j<n;j++){const a=z0+r*(j+1);face(i,c.sT,[Q(t0+d*j,-1,a),Q(t0+d*j+d,-1,a),Q(t0+d*j+d,1,a),Q(t0+d*j,1,a)]);face(i,c.sR,[Q(t0+d*j,-1,a),Q(t0+d*j,1,a),Q(t0+d*j,1,a-r),Q(t0+d*j,-1,a-r)])}
        for(const e of[-1,1]){const s=[Q(t0,e,z0)];for(let j=0;j<n;j++)s.push(Q(t0+d*j,e,z0+r*(j+1)),Q(t0+d*j+d,e,z0+r*(j+1)));s.push(Q(t1,e,z1-6-r),Q(t0+d,e,z0));face(i,c.sS,s)}
        face(i,c.sS,[Q(t1,-1,z1),Q(t1,1,z1),Q(t1,1,z1-6-r),Q(t1,-1,z1-6-r)]);
        face(i,c.sS,[Q(t0+d,-1,z0),Q(t1,-1,z1-6-r),Q(t1,1,z1-6-r),Q(t0+d,1,z0)])}
      else{for(let j=0;j<3;j++)face(i,c.eT,[Q(A[j][0],-1,A[j][1]),Q(A[j+1][0],-1,A[j+1][1]),Q(A[j+1][0],1,A[j+1][1]),Q(A[j][0],1,A[j][1])]);
        face(i,c.eS,[Q(t1,-1,z1),Q(t1,1,z1),Q(t1,1,z1-T),Q(t1,-1,z1-T)]);
        face(i,c.eU,[Q(t0+2,-1,z0),Q(t1,-1,z1-T),Q(t1,1,z1-T),Q(t0+2,1,z0)]);
        for(const e of[-1,1])face(i,c.eS,[Q(-f,e,z0+1),Q(t0,e,z0+1),Q(t1,e,z1),Q(t1,e,z1-T),Q(t0+2,e,z0),Q(-f,e,z0)])}
      // 手扶梯每一道兩側都有黑扶手，樓梯沒有
      if(k=='s')continue;
      const at=(n,q,zz)=>[b.a[0]+u[0]*q+h[0]*(mid+n*LW/2),b.a[1]+u[1]*q+h[1]*(mid+n*LW/2),zz];
      for(const n of[-1,1]){if(n>0&&b.lanes[lane+1]=='e')continue;const nn=n<0&&b.lanes[lane-1]=='e'?-1:n*.94;
        face(i,c.eG,[...A.map(q=>at(nn,q[0],q[1]-1)),...A.slice().reverse().map(q=>at(nn,q[0],q[1]+RH))]);line(i,BR,1.7,...A.map(q=>at(nn,q[0],q[1]+RH)))}}}
  // 平面手扶梯：放在樓板上的平帶子，兩側和中間有扶手
  for(const b of S.walks||[]){const c=b.hot?cH(b.hot):c0,i=id(b.id),{L,u,h}=geo(b.a,b.b),t=z(b.floor)+1,RH=R?mm(R.rail):4,W=cnt(b.lanes)/2,Q=(d,n,zz)=>[b.a[0]+u[0]*d+h[0]*n,b.a[1]+u[1]*d+h[1]*n,zz],n=b.lanes.length;
    face(i,c.eT,[Q(0,-W,t),Q(L,-W,t),Q(L,W,t),Q(0,W,t)]);
    for(let j=0;j<=n;j++){const e=-W+2*W*j/n;face(i,c.eG,[Q(0,e,t),Q(L,e,t),Q(L,e,t+RH),Q(0,e,t+RH)]);line(i,BR,2.2,Q(0,e,t+RH*.4),Q(2,e,t+RH),Q(L-2,e,t+RH),Q(L,e,t+RH*.4))}}
  // 閘門：一排實心的矮櫃子，人從櫃子中間走過去。at＝這排的一端，dir＝排開的方向
  for(const q of S.gates||[]){const i=id(q.id),t=z(q.floor),[ux,uy]=q.dir,hx=-uy,hy=ux,W=q.w||2.6,D=q.d||10,H=q.h||8;
    for(let j=0;j<q.n;j++){const c=[q.at[0]+ux*q.gap*j,q.at[1]+uy*q.gap*j],k=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[c[0]+ux*a*W/2+hx*b*D/2,c[1]+uy*a*W/2+hy*b*D/2]);
      k.forEach((p,a)=>{const n=k[(a+1)%4];face(i,a%2?c0.sS:c0.rail,[[...p,t],[...n,t],[...n,t+H],[...p,t+H]])});face(i,c0.rail,k.map(p=>[...p,t+H]))}}
  // 閘門之間的服務盒：實心、深灰，照官方圖的外形往上長
  const bx=day?[94,97,102]:[168,173,181];
  for(const q of S.boxes||[]){const i=id(q.id),t=z(q.floor),H=q.h;let ar=0;q.poly.forEach((p,j)=>{const n=q.poly[(j+1)%q.poly.length];ar+=p[0]*n[1]-n[0]*p[1]});
    q.poly.forEach((p,j)=>{const n=q.poly[(j+1)%q.poly.length],l=hyp(p,n)||1,e=ar>0?1:-1,nx=(n[1]-p[1])/l*e,ny=-(n[0]-p[0])/l*e;face(i,mix(bx,K0,.38-.3*lit(nx,ny)),[[...p,t],[...n,t],[...n,t+H],[...p,t+H]])});face(i,mix(bx,W1,day?.14:.1),q.poly.map(p=>[...p,t+H]))}
  // 服務台（詢問處）：照官方圖的外形往上長的實心檯子，上面立一塊圓牌，正面朝鏡頭中間的角度
  const dk=day?[62,65,70]:[214,217,222],dg=[34,36,41];
  for(const q of S.desks||[]){const i=id(q.id),t=z(q.floor),H=q.h,b0=day?[150,154,160]:[150,154,161];let ar=0;q.poly.forEach((p,j)=>{const n=q.poly[(j+1)%q.poly.length];ar+=p[0]*n[1]-n[0]*p[1]});
    q.poly.forEach((p,j)=>{const n=q.poly[(j+1)%q.poly.length],l=hyp(p,n)||1,e=ar>0?1:-1,nx=(n[1]-p[1])/l*e,ny=-(n[0]-p[0])/l*e;face(i,mix(b0,K0,.36-.3*lit(nx,ny)),[[...p,t],[...n,t],[...n,t+H],[...p,t+H]])});face(i,mix(b0,W1,day?.45:.3),q.poly.map(p=>[...p,t+H]));
    // 立體的球：由外往裡一圈一圈疊，越靠左上越亮；i 一直正面朝鏡頭
    const r=(q.r||6)*.7,c=[...q.at,t+H+r+.4],sg=(col,x,y,k,o)=>{const p=[];for(let j=0;j<28;j++)p.push([(x+k*Math.cos(j*360/28*RAD))*r,(y+k*Math.sin(j*360/28*RAD))*r,o*r]);F.push({i,b:o?.0002+o*.004:0,col,bb:c,o:p,c:[spin(V,c,p)]})},NB=14;
    for(let j=0;j<=NB;j++){const v=j/NB,k=Math.sqrt(1-v*v*.985);sg(mix(mix(b0,K0,.32),mix(b0,W1,.42),Math.min(1,v*1.25)),-.36*v,.4*v,k*(1-.12*v),j*.004)}
    const bar=p=>{const o=p.map(k=>[k[0]*r,k[1]*r,.07*r]);F.push({i,b:.0009,col:dg,bb:c,o,c:[spin(V,c,o)]})};
    sg(dg,0,.55,.215,.07);bar([[-.18,.22],[.18,.22],[.18,-.7],[-.18,-.7]])}
  // 斜坡道：一段一段實心的斜面，lo 是最低那層，p 是四個角（前兩個一端、後兩個另一端），h 是兩端離 lo 多高；兩側有矮扶手
  for(const q of S.ramps||[]){const i=id(q.id),t=z(q.lo),RH=(R?mm(R.rail):4)*(q.rail||1);for(const k of q.segs){const[a,b,c,d]=k.p,[h0,h1]=k.h,T=[[...a,t+h0],[...b,t+h0],[...c,t+h1],[...d,t+h1]],kb=k.base||[0,0],B=T.map((p,j)=>[p[0],p[1],t+kb[j>1?1:0]]);
      face(i,mix(hall,m.fg,day?.05:.16),T);T.forEach((p,j)=>{const n=(j+1)%4;if(p[2]-B[j][2]+T[n][2]-B[n][2]>.6)face(i,g(day?.24:.2),[B[j],B[n],T[n],p])});if(k.base)face(i,g(day?.36:.26),B);
      for(const j of k.rail||[1,3]){const p=T[j],n=T[(j+1)%4],up=v=>[v[0],v[1],v[2]+RH];face(i,c0.eG,[p,n,up(n),up(p)]);line(i,c0.rail,1.3,up(p),up(n))}}}
  // 電梯
  const fl=order(S).reverse();
  const sds=[(S.camera||{}).side,...((S.camera||{}).side2||[])].map(q=>({N:0,E:1,S:2}[q]??3)),sd=sds[0];   // 電梯的箭頭畫在朝著鏡頭的那一面
  for(const l of S.lifts){const i=id(l.id),r=R?R.lift/2/S.mPerPx:S.liftHalf||3.4,h=R?mm(R.liftH):13,al=Object.keys(S.floors).sort((a,b)=>S.floors[a]-S.floors[b]),fs=al.slice(al.indexOf(l.lo),al.indexOf(l.up)+1).filter(f=>f==l.lo||f==l.up||fl.includes(f)&&!(l.skip||[]).includes(f));
    for(const f of fs){const a=z(f),b=a+h,q=[[-r,-r],[r,-r],[r,r],[-r,r]].map(k=>[l.at[0]+k[0],l.at[1]+k[1]]);
      q.forEach((p,j)=>{const n=q[(j+1)%4];face(i,sds.includes(j)?g(.62):g(.46),[[...p,a],[...n,a],[...n,b],[...p,b]])});face(i,g(.34),q.map(p=>[...p,b]));
      for(const sd of sds)for(const d of[1,-1]){const e=(sd%3?1:-1)*(r+.1),k=(y,zz)=>sd%2?[l.at[0]+e,l.at[1]+y*r,a+h/2+d*zz*h/13]:[l.at[0]+y*r,l.at[1]+e,a+h/2+d*zz*h/13];F.push({i,b:.0004,col:m.chip,c:[[k(-.68,.9),k(.68,.9),k(0,5)]]})}}}
  // 列車：每節一樣，邊角都圓；號碼 1 在行進方向最前面
  const cars=[];
  for(const T of S.trains){if(ride&&T.to!=ride.from&&T.to!=ride.to)continue;
    const from=!ride||T.to==ride.from,hit=ride&&from?ride.cars:[],[A,B]=T.edge,{L,u}=geo(A,B),TL=(T.len||S.trainLen)/S.mPerPx,NC=T.n||6,nr=V.near(...T.out,A.map((q,j)=>(q+B[j])/2)),e=Math.max(0,Math.min(1,(nr+.15)/.3)),H=R?mm(R.carH):20,hi=S.camera&&S.camera.hi&&S.camera.hi[T.to],drop=hi!=null?hi*H:R?1.6+(H-1.6)*e*e*(3-2*e):2+19*e*e*(3-2*e);
    const z0=z(T.floor)-drop,w=R?R.carW/S.mPerPx:8,cl=TL/NC,gp=1.6/V.s,r=R?H*.3:6,SEG=6,d0=nr>0?2+w:2,d1=nr>0?2:2+w,G=(s,d,a)=>[A[0]+u[0]*(L/2-TL/2+(T.off||0)+s)+T.out[0]*d,A[1]+u[1]*(L/2-TL/2+(T.off||0)+s)+T.out[1]*d,z0+a];
    for(let k=0;k<NC;k++){const n=NC-k,on=hit.includes(n),i=id(`${T.to} ${n} 車`),col=on?rgb(P.line[T.line]):hit.length?m.chip:g(day?.1:.24),a=k*cl+gp,b=k*cl+cl-gp,i_=i,rx=6.5/V.s,rd=w/2;
      // 真的圓角方塊：三個方向的邊和角都是圓的，顏色跟著曲面慢慢變
      {
        const gl=day?.5:.24,lut=ramp(col),m0=(a+b)/2,m1=(d0+d1)/2,hx=(b-a)/2-rx,hd=w/2-rd,hz=H/2-r,sg=v=>v<0?-1:1,q=90/SEG*RAD,hw=d1<d0?1:-1,
          at=(i,j)=>{const e=i.e,f=j.e,c=Math.cos(e),n=[c*Math.cos(f),c*Math.sin(f),Math.sin(e)];return{n,o:on&&[u[0]*n[0]/rx+T.out[0]*hw*n[1]/rd,u[1]*n[0]/rx+T.out[1]*hw*n[1]/rd,n[2]/r],b:n[2]>0?gl*n[2]-.2*n[0]*n[0]:.16*n[2]-.2*n[0]*n[0],p:G(m0+j.x*hx+rx*n[0],m1+hw*(j.y*hd+rd*n[1]),H/2+i.s*hz+r*n[2])}},
          rows=[],col_=[];for(let i=0;i<=SEG;i++)rows.push({e:i*q-90*RAD,s:-1});for(let i=0;i<=SEG;i++)rows.push({e:i*q,s:1});
        for(const[k0,x,y]of[[0,1,1],[1,-1,1],[2,-1,-1],[3,1,-1]])for(let i=0;i<=SEG;i++)col_.push({e:k0*90*RAD+i*q,x,y});
        const g=rows.map(i=>col_.map(j=>at(i,j))),N3=col_.length;
        for(let i=0;i+1<rows.length;i++)for(let j=0;j<N3;j++){const A0=g[i][j],B0=g[i][(j+1)%N3],C0=g[i+1][(j+1)%N3],D0=g[i+1][j],n=[0,1,2].map(k=>A0.n[k]+B0.n[k]+C0.n[k]+D0.n[k]),l=Math.hypot(...n)||1,x=n[0]/l,y=n[1]/l,zz=n[2]/l;
          const nv=[u[0]*x/rx+T.out[0]*hw*y/rd,u[1]*x/rx+T.out[1]*hw*y/rd,zz/r];
          F.push({i:i_,col,lut,nv,sh:[A0,B0,C0,D0].map(p=>p.b),vn:on&&[A0.o,B0.o,C0.o,D0.o],c:[[A0.p,B0.p,C0.p,D0.p]]})}}
      const G3=G;cars.push({i,n,on,fz:H/2-drop,fd:(d0+d1)/2,span:on?[].concat(...[a,b].map(s=>[d0,d1].map(d=>[0,H].map(h=>G(s,d,h))))).flat():0,put:(t,o)=>{const D=o?d1:d0,c=a+(b-a)*t,m=on?rgb('#131416'):rgb(P.muted),h=R?Math.min(13,H*.8):12.2,k=((T.out[0]*u[1]-T.out[1]*u[0])*(d0>d1?1:-1)*(o?-1:1)>0?-1.2:1.2)/V.s;return{i,b:.0008,col:m,c:P.digits[n].map(r=>r.map(p=>G3(c+k*p[0]*h,D,H/2+p[1]*h)))}},ride:from,to:T.to,at:t=>V(G(a+(b-a)*t,d0,H/2)),len:Math.abs(V(G(b,d0,0))[0]-V(G(a,d0,0))[0]),nr})}}
  {const h=V.o.nohide;V.o.nohide=1;L2.push(...signs(S,V,P,ride,id));V.o.nohide=h}
  // 號碼的位置每節固定（跟著車走），挑整段滑動裡最容易露出來的地方
  for(const c of cars){const t=(S.camera&&S.camera.numAt||{})[c.to+c.n];if(t){F.push(c.put(t));if(S.camera.both)F.push(c.put(t,1))}}
  return{F,N,L2,ids,cars}}

/* 明暗表：0–40 變暗、40–99 變亮 */
const ramp=col=>Uint32Array.from({length:100},(_,i)=>pack(i<40?mix(col,K0,(40-i)/100):mix(col,W1,(i-40)/100)));
const pack=c=>(255<<24|Math.round(c[2])<<16|Math.round(c[1])<<8|Math.round(c[0]))>>>0;   // 直接就是畫布要的格式
/* 方向字會跟著滑動重算，其他東西蓋好一次就不用再蓋 */
/* 每一條「往…」現在站在哪：[左右, 上下, 斜度, 深度]。o.cut＝左邊樓層字那欄的寬，字一被它切到就整條收起來。字的形狀不變，滑動時只換這四個數 */
/* 月台不分固定車廂的（台鐵）：方向字自己帶月台邊和要寫的字 */
const who=(S,g)=>g.edge?g:S.trains.find(t=>t.to==g.to),say=g=>g.text||'往'+g.to,txt=g=>g.two?[say(g),g.two]:[say(g)];
// 只留坐的那班和要轉的那班；算滑動範圍時（nohide）照舊全部算，範圍才不會變
/* camera.front：「往…」只長在最前面那節車（1 車）的前方，沿著軌道伸出去，鏡頭靠近那一端才淡進來。沒開就是舊的放法（月台旁邊） */
const nose=(S,T,o)=>{const[A,B]=T.edge,l=hyp(A,B),e=[(B[0]-A[0])/l,(B[1]-A[1])/l],TL=(T.len||S.trainLen)/S.mPerPx,f=l/2+TL/2+(T.off||0),d=2+(S.real?S.real.carW/S.mPerPx:8)/2;return{e,p:k=>[A[0]+e[0]*(f+k)+T.out[0]*d,A[1]+e[1]*(f+k)+T.out[1]*d],cl:TL/(T.n||6)}};
const front=(S,V,ride)=>[ride.from,ride.to].map(n=>S.trains.find(t=>t.to==n)).filter(Boolean).map((T,i)=>{const N=nose(S,T),a=V.o.at&&V.o.at[i]||{};return{to:T.to,text:T.nogo?T.text:'往'+(T.text||T.to),front:1,at:N.p((S.camera.fdx||{})[T.to]||0),end:a.e?1:0,dz:a.dz||0,dy:a.dy||0}}).concat(S.camera.signs.filter(g=>g.edge&&(g.to==ride.to||g.hot==ride.to)));
const SIGNS=false; // 車頭前面的方向字：樣式還沒決定，先不顯示
const lit=(S,V,ride)=>!SIGNS?[]:S.camera&&S.camera.front&&ride&&!V.o.nohide?front(S,V,ride):(S.camera&&S.camera.signs||[]).filter(g=>V.o.nohide||!ride||g.to==ride.from||g.to==ride.to||g.hot==ride.to);
/* 每條「往…」站在哪：貼著自己那段月台的方向。V.o.at＝滑動範圍等分成幾格，每一格沿著月台挪多少（place 算的），中間連續變 */
function spot(S,V,g,ride,off,sz){const t=who(S,g),zz=S.floors[t.floor]*V.gap+(g.dz||0),ex=t.edge[1][0]-t.edge[0][0],ey=t.edge[1][1]-t.edge[0][1],L=hyp(...t.edge),X=g.at[0]+ex/L*off,Y=g.at[1]+ey/L*off,q=V([X,Y,zz]),k=V([X+ex,Y+ey,zz]);if(g.front){const m=tilt9(q,k),j=g.end?-7:7;return[q[0]+j,q[1]+m*j+sz*.36+(g.dy||0),m,q[2]]}
  return[q[0],q[1]+(ride&&g.up&&g.to==ride.from?g.up:g.dy!=null?g.dy:g.far?-3.5:8*q[2]+sz*.88),tilt9(q,k),q[2]]}
/* 月台快要正對鏡頭時，字最多斜到約 30 度，不然會拉成一條線 */
const tilt9=(q,k)=>{const d=k[0]-q[0],m=(k[1]-q[1])/(Math.abs(d)<1e-3?1e-3:d),A=.45;return Math.abs(m)<=A?m:Math.sign(m)*(A+.15*Math.tanh((Math.abs(m)-A)/.15))}
function spots(S,V,P,ride){const A=V.o.at;return lit(S,V,ride).map((g,i)=>{const a=A&&!V.o.nohide&&A[i];let f=0,h9=0;if(a){const n=a.length-1,x=Math.max(0,Math.min(n,(V.o.u-V.o.min)/(V.o.max-V.o.min||1)*n)),k=Math.min(n-1,x|0);f=a[k]+(a[k+1]-a[k])*(x-k);if(a.h)h9=a.h[k]+(a.h[k+1]-a.h[k])*(x-k)}const sz=size(V,g,i,ride),r=spot(S,V,g,ride,f,sz);r[1]+=h9;if(a&&a.a){const n=a.a.length-1,x=Math.max(0,Math.min(n,(V.o.u-V.o.min)/(V.o.max-V.o.min||1)*n)),k=Math.min(n-1,x|0);r[4]=a.a[k]+(a.a[k+1]-a.a[k])*(x-k)}if(!a&&V.o.cut&&!V.o.nohide){const lw=g.end&&P&&P.glyphs?[...say(g)].reduce((s,c)=>s+P.glyphs.Bold[c][0]*sz,g.plain?0:22)-8:0;if(r[0]-lw<V.o.cut)r[0]=-9999}return r})}
const size=(V,g,i,ride)=>{const a=V.o.at&&!V.o.nohide&&V.o.at[i];return a&&a.sz||g.sz||(!ride||g.to==ride.from||g.to==ride.to||g.hot==ride.to?15:13)};
/* 滑動範圍裡，每條「往…」該沿著月台挪到哪：整條在畫面裡、不壓到手扶梯和電梯、不跟另一條疊在一起，而且盡量不亂動。第一眼和滑到兩端最要緊 */
/* 只在滑動的某一段才出現的字：since 以後、till 以前（同一座月台，寬的地方寫全、窄的地方寫短） */
const out9=(g,u)=>g.since!=null&&u<g.since||g.till!=null&&u>g.till;
function place(S,o,P,ride){if(S.stay)return null;const FM=[],N=16,us=[...Array(N+1)].map((_,i)=>o.min+(o.max-o.min)*i/N),kx=(o.start-o.min)/(o.max-o.min||1)*N,ks=Math.round(kx),Vs=us.map(u=>view({...o,at:null,nohide:0,u})),done=[],fl=order(S);
  const obs=Vs.map(V=>{const R=[],add=(w,ps)=>R.push({w,ps,x0:Math.min(...ps.map(p=>p[0])),x1:Math.max(...ps.map(p=>p[0])),y0:Math.min(...ps.map(p=>p[1])),y1:Math.max(...ps.map(p=>p[1]))}),z=f=>S.floors[f]*V.gap;
    for(const b of S.banks){const L=hyp(b.a,b.b),n=[-(b.b[1]-b.a[1])/L,(b.b[0]-b.a[0])/L],w=(S.laneW||7.8)*(b.lanes.replace(/\|/g,'').length+.4*(b.lanes.split('|').length-1))*.5+1,c=(p,s,f)=>V([p[0]+n[0]*w*s,p[1]+n[1]*w*s,z(f)]),r=[c(b.a,-1,b.lo),c(b.b,-1,b.up),c(b.b,1,b.up),c(b.a,1,b.lo)],t=r.map(p=>[p[0],p[1]-7]);add(2,r);add(2,t);for(let i=0;i<4;i++)add(.6,[r[i],r[(i+1)%4],t[(i+1)%4],t[i]])}
    for(const l of S.lifts||[])for(const f of fl.slice(fl.indexOf(l.lo),fl.indexOf(l.up)+1).concat(fl.slice(fl.indexOf(l.up),fl.indexOf(l.lo)+1))){const p=V([...l.at,z(f)]);add(.7,[[p[0]-6,p[1]+3],[p[0]+6,p[1]+3],[p[0]+6,p[1]-13],[p[0]-6,p[1]-13]])}
    for(const p of S.plates){const r=p.poly.map(a=>V([...a,z(p.floor)]));add(1,r)}
    for(const T of S.trains){if(ride&&T.to!=ride.from&&T.to!=ride.to)continue;const[A,B]=T.edge,l=hyp(A,B),e=[(B[0]-A[0])/l,(B[1]-A[1])/l],TL=(T.len||S.trainLen)/S.mPerPx,s0=l/2-TL/2+(T.off||0),w=2+(S.real?S.real.carW/S.mPerPx:8),q=(k,d)=>V([A[0]+e[0]*k+T.out[0]*d,A[1]+e[1]*k+T.out[1]*d,z(T.floor)]),H=(S.real?S.real.carH/S.mPerPx*(S.zPx||1):16);for(let j=0;j<6;j++){const c=[q(s0+TL*j/6,2),q(s0+TL*(j+1)/6,2),q(s0+TL*(j+1)/6,w),q(s0+TL*j/6,w)],y=c.map(p=>[p[0],p[1]-12]);add(.6,[c[0],c[1],y[1],y[0]]);add(.6,[c[3],c[2],y[2],y[3]])}}return R});
  /* 離月台多遠：用來看這條字讀起來是不是那座月台的 */
  const seg=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));return hyp(x-a[0]-t*dx,y-a[1]-t*dy)},gap=(x,y,r)=>{let d=1e9;for(let i=0;i<r.length;i++)d=Math.min(d,seg(x,y,r[i],r[(i+1)%r.length]));return d},
    PL=S.plates.filter(p=>p.kind=='platform'&&(!p.dim||(S.camera.signs||[]).some(g=>g.two))),n2=o.start2==null?-9:(o.start2-o.min)/(o.max-o.min||1)*N,PV=Vs.map(V=>PL.map(p=>p.poly.map(a=>V([...a,S.floors[p.floor]*V.gap])))),mine=t=>{const m=[(t.edge[0][0]+t.edge[1][0])/2,(t.edge[0][1]+t.edge[1][1])/2];let k=-1,b=1e9;PL.forEach((p,i)=>{if(p.floor!=t.floor)return;const d=gap(m[0],m[1],p.poly);if(d<b){b=d;k=i}});return k};
  const rm=build(S,view({...o,at:null,u:o.u0??o.start}),P,ride),mask=V=>{const l=rm.L2;rm.L2=[];const R=raster(rm,V,[0,0,o.vw,700],1);rm.L2=l;return R},CI=new Set(rm.cars.map(c=>c.i)),
    /* 這條字有幾成看不清楚：被前面的東西蓋住、壓在車上、超出畫面或壓到左邊的樓層字 */
    veil=(R,l,yl,W,sz,sl,d,two)=>{let n=0,h=0,c=0,e=0;for(let a=1;a<W;a+=3)for(const b of two?[.05,.3,.55,.8,-1.25,-1,-.75,-.5]:[.05,.3,.55,.8]){const x=l+a,y=yl+sl*a-b*sz;n++;if(x<o.cut-2||x>o.vw-1){e++;continue}const q=(y|0)*R.W+(x|0);if(y<0||y>=R.H||R.I[q]<0)continue;if(R.Z[q]>d+.001)h++;else if(CI.has(R.I[q]))c++}return[h/n,c/n,e/n]},MK=Vs.map(mask),VS=view({...o,at:null,nohide:0,u:o.start}),MS=mask(VS),nk=n=>n==Math.floor(kx)||n==Math.ceil(kx),   // 第一眼夾在兩格中間：那兩格直接拿第一眼來看
   
    inn=(r,x,y)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if(a[1]>y!=b[1]>y&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
  /* 長在車前方的字：位置固定，只決定朝哪邊、哪一段看得到（字完整、沒被擋、最前面那節車也在畫面裡），兩頭慢慢淡 */
  const fade=g=>{const T=who(S,g),N=nose(S,T),c=rm.cars.filter(c=>c.to==T.to&&c.n==1)[0],F=64,sz=15,W=[...say(g)].reduce((a,c)=>a+P.glyphs.Bold[c][0]*sz,22);let best;
    for(const e of[0,1])for(const dy of (S.camera.fdys||{})[g.to]||S.camera.fdy||[0,-4,4,-8,8]){const h={...g,end:e,dz:c.fz,dy},bad=[],why=[];let mess=0;for(let n=0;n<=F;n++){const u=o.min+(o.max-o.min)*n/F,V=view({...o,at:null,nohide:0,u}),z=S.floors[T.floor]*V.gap+c.fz,a=V([...N.p(-N.cl),z])[0],b=V([...N.p(0),z])[0],p=spot(S,V,h,ride,0,sz),l=e?p[0]-W:p[0],v=veil(FM[n]=FM[n]||mask(V),l,p[1]+p[2]*(l-p[0]),W,sz,p[2],p[3]),see=Math.min(o.vw,Math.max(a,b))-Math.max(o.cut,Math.min(a,b));
        const w=(b<a)!=!!e?'反':Math.abs(b-a)<12?'窄':v[2]>.015?'切':see<Math.abs(b-a)*.55?'車':v[0]+v[1]>.1?'擋':'';why[n]=w||'#';bad[n]=w?1:0;if(!w){const M=FM[n];let c=0,t=0;for(let i=1;i<W;i+=3)for(const q of[.05,.3,.55,.8]){const x=l+i|0,y=p[1]+p[2]*(l-p[0])+p[2]*i-q*sz|0;t++;if(y>=0&&y<M.H&&M.I[y*M.W+x]>=0)c++}mess+=c/t+(S.camera.fdy?v[0]*20:0)}}
      const k=bad.filter(b=>!b).length-mess*.7-Math.abs(dy)*.12;if(o.dbg)console.log('   ',e,dy,why.join(''),k.toFixed(1));if(!best||k>best.k)best={k,e,dy,bad,why,dz:c.fz}}
    const r=Array(2).fill(0),B=best.bad;r.sz=sz;r.e=best.e;r.dz=best.dz;r.dy=best.dy;r.W=W;r.why=best.why.join('');r.bads=B.join('');
    const D=B.map((_,n)=>{let d=99;B.forEach((b,j)=>{if(b)d=Math.min(d,Math.abs(j-n))});return d}),q=x=>x*x*(3-2*x),mx=Math.max(...D),ra=Math.max(1,Math.min(6,mx));r.a=D.map(d=>+q(Math.min(1,d/ra)).toFixed(2));{const f=(o.start-o.min)/(o.max-o.min||1)*F,j=[Math.floor(f),Math.ceil(f)],y=j.every(k=>!B[k])?1:0;for(const k of j)r.a[k]=y}return r};   // 第一眼停著看：不是完整就是沒有，不留半淡的字
  return lit(S,{o},ride).map(g=>{if(g.front)return fade(g);let best;for(const sz of g.two?[13,12]:[15,14,13,12]){const t=who(S,g),hot=!ride||g.to==ride.from||g.to==ride.to||g.hot==ride.to,W=Math.max(...txt(g).map(t=>[...t].reduce((a,c)=>a+P.glyphs[hot?'Bold':'Medium'][c][0]*sz,g.plain?0:22))),L=hyp(...t.edge),e=[(t.edge[1][0]-t.edge[0][0])/L,(t.edge[1][1]-t.edge[0][1])/L],s0=(g.at[0]-t.edge[0][0])*e[0]+(g.at[1]-t.edge[0][1])*e[1],C=[0];
    for(let k=6;k<L+320;k+=6){if(s0+k<Math.max(s0,L+230))C.push(k);if(s0-k>Math.min(s0,-230))C.push(-k)}C.sort((a,b)=>a-b);const Q=C.flatMap(c=>[0,...(g.fixh?[]:g.two?[-28,-21,-14,-10,-5,5,10,14,21,28,35]:[-28,-14,-7,14,28,42])].map(h=>[c,h]));
    const own=mine(t),box=[],HD=Vs.map(()=>[]),cost=Vs.map((V,n)=>{const m=n==ks||nk(n)||!n||n==N||Math.abs(n-n2)<1?10:Math.abs(n-kx)<1.3?6:1;return Q.map(([off,dh],ci)=>{const[x,y0,sl,dp]=spot(S,V,g,ride,off,sz),y=y0+dh,l=g.end?x-W:x,yl=y+sl*(l-x);(box[n]=box[n]||[])[ci]=[l,yl,W,sz,sl];if(out9(g,us[n])){box[n][ci]=[-9999,yl,W,sz,sl];HD[n][ci]=true;return Math.abs(off)*.02+Math.abs(dh)*.1}
      const pa=V([...t.edge[0],S.floors[t.floor]*V.gap])[0],pb=V([...t.edge[1],S.floors[t.floor]*V.gap])[0];const see=Math.min(o.vw,Math.max(pa,pb))-Math.max(o.cut,Math.min(pa,pb));if(n!=ks&&!nk(n)&&see<(pa>-60&&pa<o.vw+60&&pb>-60&&pb<o.vw+60?6:24)){HD[n][ci]=true;return Math.abs(off)*.02+Math.abs(dh)*.1}   // 那座月台已經滑出畫面：字跟著出去，不硬擠到別座月台旁邊
      let c=Math.abs(off)*.02+Math.abs(dh)*.25+Math.max(0,Math.min(pa,pb)-l-W+10,l-Math.max(pa,pb)-10)*.3+(Math.max(0,o.cut+5-l)+Math.max(0,l+W-(o.vw-5)))*3;if(c>W*3+40){HD[n][ci]=true;return c*m}
      if(own>=0){const R=PV[n],cx=[.1,.5,.9].map(q=>l+W*q),cy=cx.map(x=>yl+sl*(x-l)-sz*.35),D=R.map(r=>Math.min(...cx.map((x,i)=>gap(x,cy[i],r)))),d1=Math.min(...D.filter((_,i)=>i!=own));if(d1<D[own]-3)c+=g.two?Math.min(10,(D[own]-d1)*.3):Math.min(60,(D[own]-d1)*1.5)}
      const ymin=Math.min(yl,yl+sl*W)-sz,ymax=Math.max(yl,yl+sl*W)+2+(g.two?sz*1.3:0);
      for(const b of obs[n]){if(b.x1<l-4||b.x0>l+W+4||b.y1<ymin||b.y0>ymax)continue;for(let a=-4;a<=W+4;a+=4)for(const h of g.two?[0,.45,.9,-1.3,-.85,-.4]:[0,.45,.9])if(inn(b.ps,l+a,yl+sl*a-h*sz))c+=b.w*2.4}
      {let v;if(nk(n)){const[X,Y0,s2,d2]=spot(S,VS,g,ride,off,sz),l2=g.end?X-W:X;v=veil(MS,l2,Y0+dh+s2*(l2-X),W,sz,s2,d2,g.two)}else v=veil(MK[n],l,yl,W,sz,sl,dp,g.two);c+=v[0]*W*2.2+v[1]*W*1.2+((HD[n][ci]=v[0]+v[1]>.1||v[2]>(g.two?.015:.06))?70:0)}
      for(const d of done){const q=d[n];if(l<q[0]+q[2]+6&&l+W+6>q[0]&&ymin<Math.max(q[1],q[1]+q[4]*q[2])+3&&ymax>Math.min(q[1],q[1]+q[4]*q[2])-q[3]-3)c+=60}
      return c*m})});
    let D=cost[0].slice();const back=[];for(let n=1;n<=N;n++){const E=[],B=[];for(let i=0;i<Q.length;i++){let b=1e9,bj=0;for(let j=0;j<Q.length;j++){const d=Math.abs(Q[i][0]-Q[j][0])+Math.abs(Q[i][1]-Q[j][1])*1.5;const hh=HD[n][i]&&HD[n-1][j];if(d>150&&!hh)continue;const v=D[j]+(hh?Math.min(6,d*.12):d*.12+(d>48?(d-48)*2:0));if(v<b){b=v;bj=j}}E[i]=b+cost[n][i];B[i]=bj}D=E;back.push(B)}
    let i=D.indexOf(Math.min(...D));const id=[i];for(let n=N-1;n>=0;n--)id.unshift(i=back[n][i]);const T=Math.max(cost[0][id[0]],cost[ks][id[ks]],cost[N][id[N]])+cost.reduce((a,c,n)=>a+(n&&n!=ks&&n<N&&c[id[n]]>70?14:0),0),r=id.map(c=>Q[c][0]);r.h=id.map(c=>Q[c][1]);r.sz=sz;r.bad=[cost[0][id[0]],cost[ks][id[ks]],cost[N][id[N]]].map(Math.round);if(!best||T<best.T*.75)best={T,r,b:id.map((c,n)=>box[n][c])};if(T<90)break}
    done.push(best.b);best.r.W=best.b[0][2];return best.r}).map((r,i,all)=>{   // 整段滑動切細一點看：看不清楚的那段整條淡掉，不露一半
    const g=lit(S,{o},ride)[i],F=64,bad=[];if(g.front)return r;for(let n=0;n<=F;n++){const u=o.min+(o.max-o.min)*n/F,V=view({...o,at:all.map(q=>Object.assign([...q],{h:q.h,sz:q.sz})),nohide:0,u}),p=spots(S,V,P,ride)[i],l=g.end?p[0]-r.W:p[0],v=veil(FM[n]=FM[n]||mask(V),l,p[1]+p[2]*(l-p[0]),r.W,r.sz,p[2],p[3],g.two);bad[n]=v[0]+v[1]>.1||v[2]>(g.two?.015:.06)||out9(g,u)}
    r.bads=bad.map(b=>+b).join('');for(let n=0,k=-9;n<=F;n++)if(bad[n]){if(n-k>1&&n-k<7&&k>=0)for(let j=k;j<n;j++)bad[j]=true;k=n}
    const w=(a,f)=>a.map((_,n)=>f(a.slice(Math.max(0,n-1),n+2))),m=w(bad,s=>s.some(b=>b)?0:1);r.a=w(m,s=>+(s.reduce((x,y)=>x+y,0)/s.length).toFixed(2));{const f=kx/N*F,q=[Math.floor(f),Math.ceil(f)];if(!q.some(j=>r.bads[j]=='1'))for(const j of q)r.a[j]=1}if(r.a.every(x=>x==1))delete r.a;return r})}
const al1=(c,a,P)=>a[4]==null||a[4]>.99?c:mix(c,P.day?[241,241,239]:[19,20,22],1-a[4]);
function signs(S,V,P,ride,id){const L2=[],at=spots(S,V,P,ride);let n0=0;
  // 「往…」：字直立，跟月台平行，放在月台的同一端、各自對著自己的軌道（far＝遠的那側，字站在月台後面）；深度跟那段月台邊一樣，所以前面有東西就會被蓋住
  for(const g of lit(S,V,ride)){const t=who(S,g),hot=!ride||g.to==ride.from||g.to==ride.to||g.hot==ride.to,no=n0++,no0=no,sz=size(V,g,no,ride),G=P.glyphs[hot?'Bold':'Medium'],col=al1(rgb(hot?P.fg:P.muted),V.o.all?[]:at[no0],P),zz=S.floors[t.floor]*V.gap,[qx,qy,m,qw,al]=at[no];if(al!=null&&al<.04&&!V.o.all)continue;
    const e=V([...t.edge[1],zz]),e0=V([...t.edge[0],zz]),d=Math.sign(e[0]-e0[0]);
    const n1=L2.length;let W1=0;
    /* 車前方的字會疊在別的月台、手扶梯上：字的外圈描一圈底色，才讀得清楚 */
    const rim=g.front?rgb(P.day?'#ffffff':'#1d1f22'):null,ed=[];
    txt(g).forEach((tx,li)=>{const ch=[...tx],w=ch.reduce((a,c)=>a+G[c][0]*sz,0),W=w+(g.plain?0:22),dn=li*sz*1.3,D=g.front?g.end?-1:1:li?-d:d;W1=Math.max(W1,W);let x=g.end?-W:0;const pt=(a,b)=>[qx+a,qy+m*a-b+dn],put=c=>{if(rim)ed.push(c);L2.push({i:id(say(g)),col,cs:c,w:qw+(rim?.0004:0),no})},ar=x0=>{const h=sz*.36,a=x0+(D>0?0:17),b=x0+(D>0?17:0),n=b-D*6;put([[pt(a,h+.8),pt(n,h+.8),pt(n,h-.8),pt(a,h-.8)]]);put([[pt(b,h),pt(n-D*1,h+4.2),pt(n-D*1,h-4.2)]])};
    if(D<0&&!g.plain){ar(x);x+=22}for(const c of ch){const o=x;put(G[c][1].map(r=>r.map(p=>pt(o+p[0]*sz,p[1]*sz))));x+=G[c][0]*sz}if(D>0&&!g.plain)ar(x+5)});
    if(rim&&ed.length){const c9=al1(rim,V.o.all?[]:at[no0],P),h=[];for(let k=0;k<8;k++){const q=k*45*RAD,a=1.7*Math.cos(q),b=1.7*Math.sin(q);for(const c of ed)h.push({i:id(say(g)),col:c9,cs:c.map(r=>r.map(p=>[p[0]+a,p[1]+b])),w:qw,no})}L2.splice(n1,0,...h)}
    if(L2.length>n1)L2[L2.length-1].box=[[qx+(g.end?-W1:0),qy+m*(g.end?-W1:0)],W1,sz,m]}
  return L2}

/* 逐點畫：每一片是平面，深度在畫面上是線性的；同一個畫面點，z 越高越靠近看的人 */
function raster(M,V,box,K,keep){
  const W=Math.ceil(box[2]*K-1e-6),H=Math.ceil(box[3]*K-1e-6),B=keep&&keep.n==W*H?keep:Object.assign(keep||{},{n:W*H,Z:new Float32Array(W*H),I:new Int16Array(W*H),C:new Uint32Array(W*H)}),Z=B.Z.fill(-1e9),I=B.I.fill(-1),C=B.C.fill(0),px=p=>{const q=V(p);return[(q[0]-box[0])*K,(q[1]-box[1])*K,q[2]]};
  function fill(cs,a,b,c,i,col,bias,lut,sa,sb,sc){
    let y0=1e9,y1=-1e9,x0=1e9,x1=-1e9;for(const r of cs)for(const p of r){if(p[1]<y0)y0=p[1];if(p[1]>y1)y1=p[1];if(p[0]<x0)x0=p[0];if(p[0]>x1)x1=p[0]}
    if(x1<0||x0>W)return;const ink=pack(col);   // 整片都在畫面外就不畫
    for(let y=Math.max(0,Math.ceil(y0-.5));y<=Math.min(H-1,Math.floor(y1-.5));y++){const Y=y+.5,xs=[];
      for(const r of cs)for(let j=0;j<r.length;j++){const p=r[j],q=r[(j+1)%r.length];if(p[1]<=Y!=q[1]<=Y)xs.push(p[0]+(Y-p[1])/(q[1]-p[1])*(q[0]-p[0]))}
      xs.sort((a,b)=>a-b);
      for(let j=0;j+1<xs.length;j+=2)for(let x=Math.max(0,Math.ceil(xs[j]-.5)),e=Math.min(W-1,Math.ceil(xs[j+1]-.5)-1),o=y*W+x;x<=e;x++,o++){const zz=a*(x+.5)+b*Y+c+bias;if(zz>Z[o]){Z[o]=zz;I[o]=i;C[o]=lut?lut[Math.max(0,Math.min(99,sa*(x+.5)+sb*Y+sc|0))]:ink}}}}
  for(const f of M.F){if(f.nv&&!V.sees(f.c[0][0],f.nv))continue;const cs=(f.bb?[spin(V,f.bb,f.o)]:f.c).map(r=>r.map(px)),r=cs[0];let n=[0,0,0],xa=1e9,xb=-1e9;for(const p of r){if(p[0]<xa)xa=p[0];if(p[0]>xb)xb=p[0]}if(xb<0||xa>W)continue;
    for(let j=0;j<r.length;j++){const p=r[j],q=r[(j+1)%r.length];n[0]+=(p[1]-q[1])*(p[2]+q[2]);n[1]+=(p[2]-q[2])*(p[0]+q[0]);n[2]+=(p[0]-q[0])*(p[1]+q[1])}
    if(Math.abs(n[2])<1e-3*K*K)continue;const p=r[0];fill(cs,-n[0]/n[2],-n[1]/n[2],p[2]+(n[0]*p[0]+n[1]*p[1])/n[2],f.i,f.col,f.b||0,...f.lut?[f.lut,...tilt(r,f.sh)]:[])}
  /* 四個角的明暗攤成一個斜面 */
  function tilt(r,h){const[A,,C_]=r,B=r[1],E=r[3],p=[C_[0]-A[0],C_[1]-A[1],h[2]-h[0]],q=[E[0]-B[0],E[1]-B[1],h[3]-h[1]],d=p[0]*q[1]-p[1]*q[0];if(Math.abs(d)<1e-6)return[0,0,40.5+100*h[0]];const a=(p[2]*q[1]-p[1]*q[2])/d,b=(p[0]*q[2]-p[2]*q[0])/d;
    const m=k=>(r[0][k]+r[1][k]+r[2][k]+r[3][k])/4,c=(h[0]+h[1]+h[2]+h[3])/4;return[a*100,b*100,40.5+100*(c-a*m(0)-b*m(1))]}
  for(const l of M.L2||[])fill(l.cs.map(r=>r.map(p=>[(p[0]-box[0])*K,(p[1]-box[1])*K])),0,0,l.w+.001,l.i,l.col,0);
  for(const l of M.N){const p=px(l.p),q=px(l.q),L=hyp(p,q);if(L<1e-6)continue;const u=[(q[0]-p[0])/L,(q[1]-p[1])/L],w=l.w*K/2,x=[-u[1]*w,u[0]*w],e=[u[0]*w*.6,u[1]*w*.6],m=(q[2]-p[2])/L;
    fill([[[p[0]+x[0]-e[0],p[1]+x[1]-e[1]],[q[0]+x[0]+e[0],q[1]+x[1]+e[1]],[q[0]-x[0]+e[0],q[1]-x[1]+e[1]],[p[0]-x[0]-e[0],p[1]-x[1]-e[1]]]],m*u[0],m*u[1],p[2]-m*(u[0]*p[0]+u[1]*p[1]),l.i,l.col,.0012)}
  return{W,H,K,box,Z,I,C,at:(x,y)=>{const a=Math.floor((x-box[0])*K),b=Math.floor((y-box[1])*K);return a<0||b<0||a>=W||b>=H?-1:I[b*W+a]}}}
/* 要搭的車廂外圈：只畫在車子旁邊、比它遠的地方，前面有東西擋住就跟著被擋 */
function ring(R,M,V,col,w){const on=new Set(M.cars.filter(c=>c.on).map(c=>c.i)),{W,H,I,Z,C}=R,f=w*R.K,r=Math.ceil(f),inn=[],E=[],ink=pack(col);for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)if(x*x+y*y<=f*f)inn.push(y*W+x);
  let x0=W,x1=-1,y0=H,y1=-1;for(const c of M.cars)if(c.on)for(const k of c.span){const p=V(k),x=(p[0]-R.box[0])*R.K,y=(p[1]-R.box[1])*R.K;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  x0=Math.max(r,Math.floor(x0)-2);x1=Math.min(W-r-1,Math.ceil(x1)+2);y0=Math.max(r,Math.floor(y0)-2);y1=Math.min(H-r-1,Math.ceil(y1)+2);
  for(let y=y0;y<=y1;y++)for(let o=y*W+x0,e=y*W+x1;o<=e;o++){const i=I[o];if(i>=0&&on.has(i)&&!(I[o-1]==i&&I[o+1]==i&&I[o-W]==i&&I[o+W]==i))E.push(o,i)}
  for(let k=0;k<E.length;k+=2){const o=E[k],i=E[k+1],z=Z[o]+.002;for(const d of inn){const q=o+d;if(I[q]!=i&&Z[q]<z){I[q]=i;C[q]=ink}}}}
function shrink(R,n){const w=R.W/n|0,h=R.H/n|0,o=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let r=0,g=0,b=0,a=0;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const q=(y*n+j)*R.W+x*n+i;if(R.I[q]>=0){const c=R.C[q];a++;r+=c&255;g+=c>>8&255;b+=c>>16&255}}const p=4*(y*w+x);if(a){o[p]=r/a;o[p+1]=g/a;o[p+2]=b/a;o[p+3]=255*a/(n*n)}}return{w,h,data:o}}

/* 把一片（可以有洞）切成三角形：先看每一圈在第幾層，洞接到外圈，再一個角一個角剪下來。回傳點的編號，三個一組 */
function tri(R){
  const P=[],rs=R.map(r=>r.map(p=>P.push(p)-1)),ar=r=>r.reduce((s,a,i)=>{const p=P[a],q=P[r[(i+1)%r.length]];return s+p[0]*q[1]-q[0]*p[1]},0),
    has=(r,p)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=P[r[i]],b=P[r[j]];if(a[1]>p[1]!=b[1]>p[1]&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c},
    cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),out=[];
  const q=rs.map(r=>{const p=P[r[0]],k=rs.filter(o=>o!=r&&has(o,p));return{r,k,d:k.length,A:ar(r)}}).filter(k=>Math.abs(k.A)>1e-9);
  for(const k of q)if(k.d%2==0){let r=k.A>0?k.r.slice():k.r.slice().reverse();
    const hs=q.filter(h=>h.d==k.d+1&&h.k.includes(k.r)).map(h=>h.A<0?h.r.slice():h.r.slice().reverse()).map(h=>{let m=0;h.forEach((a,i)=>{if(P[a][0]>P[h[m]][0])m=i});return{h:h.slice(m).concat(h.slice(0,m)),x:P[h[m]][0]}}).sort((a,b)=>b.x-a.x);
    for(const{h}of hs){const a=P[h[0]];let best=-1,bx=1e9,bp;   // 從洞最右邊往右看，第一條碰到的邊
      r.forEach((e,i)=>{const p=P[e],n=P[r[(i+1)%r.length]];if(p[1]<=a[1]&&n[1]>a[1]){const x=p[0]+(a[1]-p[1])/(n[1]-p[1])*(n[0]-p[0]);if(x>=a[0]-1e-9&&x<bx){bx=x;const c=p[0]>n[0]?i:(i+1)%r.length;best=c;bp=[x,a[1]]}}});
      if(best<0)continue;let v=best,t=1e9;const m=P[r[best]];   // 中間有別的角擋住就改接最靠近水平線的那個角
      r.forEach((e,i)=>{const p=P[e];if(p[0]<a[0]||p[0]==m[0]&&p[1]==m[1])return;const s1=cr(a,bp,p),s2=cr(bp,m,p),s3=cr(m,a,p);if(s1>=0&&s2>=0&&s3>=0||s1<=0&&s2<=0&&s3<=0){const g=Math.abs(p[1]-a[1])/(p[0]-a[0]+1e-12),o=P[r[(i+r.length-1)%r.length]],n=P[r[(i+1)%r.length]],inn=cr(o,p,n)>=0?cr(o,p,a)>=0&&cr(p,n,a)>=0:cr(o,p,a)>=0||cr(p,n,a)>=0;if(g<t&&inn){t=g;v=i}}});
      r=[...r.slice(0,v+1),...h,h[0],...r.slice(v)]}
    let g=r.length*2;for(let i=0;r.length>3&&g-->0;){const n=r.length,a=r[(i+n-1)%n],b=r[i%n],c=r[(i+1)%n],s=cr(P[a],P[b],P[c]);
      if(Math.abs(s)<1e-10){r.splice(i%n,1);i=i%n;g=r.length*2;continue}
      if(s>0&&!r.some(e=>{const p=P[e];return!(p[0]==P[a][0]&&p[1]==P[a][1]||p[0]==P[b][0]&&p[1]==P[b][1]||p[0]==P[c][0]&&p[1]==P[c][1])&&cr(P[a],P[b],p)>=0&&cr(P[b],P[c],p)>=0&&cr(P[c],P[a],p)>=0})){out.push(a,b,c);r.splice(i%n,1);g=r.length*2;i=i%n}else i++}
    if(r.length==3)out.push(...r)}
  return out}

/* 洞壓到外圈時剪角會剪錯（少一大塊或多一角）：改成照高低切成一條一條，填的範圍跟一格一格畫的時候一樣。回傳點，三個一組；面積跟剪角的一樣就回傳 null */
function strips(R,t){const E=R.flatMap(r=>r.map((a,i)=>[a,r[(i+1)%r.length]])).filter(([a,b])=>a[1]!=b[1]),P=R.flat(),Y=P.map(p=>p[1]),out=[];let A=0,B=0;
  for(let i=0;i<t.length;i+=3){const[a,b,c]=[P[t[i]],P[t[i+1]],P[t[i+2]]];B+=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2}
  E.forEach(([a,b],i)=>{for(let j=0;j<i;j++){const[c,d]=E[j],u=[b[0]-a[0],b[1]-a[1]],v=[d[0]-c[0],d[1]-c[1]],k=u[0]*v[1]-u[1]*v[0];if(!k)continue;const s=((c[0]-a[0])*v[1]-(c[1]-a[1])*v[0])/k,w=((c[0]-a[0])*u[1]-(c[1]-a[1])*u[0])/k;if(s>0&&s<1&&w>0&&w<1)Y.push(a[1]+s*u[1])}});
  Y.sort((a,b)=>a-b);const X=([a,b],y)=>a[0]+(y-a[1])/(b[1]-a[1])*(b[0]-a[0]);
  for(let i=0;i+1<Y.length;i++){const y0=Y[i],y1=Y[i+1],m=(y0+y1)/2;if(y1-y0<1e-6)continue;const L=E.filter(([a,b])=>a[1]>m!=b[1]>m).sort((a,b)=>X(a,m)-X(b,m));
    for(let j=0;j+1<L.length;j+=2){const a=[X(L[j],y0),y0-.01],b=[X(L[j+1],y0),y0-.01],c=[X(L[j+1],y1),y1+.01],d=[X(L[j],y1),y1+.01];A+=(b[0]-a[0]+c[0]-d[0])/2*(y1-y0);out.push(a,b,c,a,c,d)}}   // 上下多疊一點點，接縫才不會透光
  return Math.abs(A-B)>.001*A+.001?out:null}

/* 用繪圖晶片畫：同一份模型、同一個鏡頭，前後遮擋交給晶片的深度。
   模型只送一次；滑動時每一格只換鏡頭位置，和每條方向字站的地方；字的形狀也只送一次 */
function gpu(g){
  const cam=`precision highp float;uniform vec4 A;uniform vec4 C;uniform vec4 E;uniform vec4 Z;uniform vec4 Q;
  vec3 q(vec3 p){vec2 d=vec2(p.x-C.x,C.y-p.y);return vec3(dot(d,A.xy),dot(d,A.zw),p.z);}
  vec4 at(vec3 p,float b){vec3 k=q(p);float W=1.+k.y/C.z,x=((k.x-C.w)+E.x*W)*E.y+Z.x*.5*W,y=E.z-k.z+E.w*W;return vec4((x*2./Z.x-W)*Q.x,W-(y*Q.x+Q.y*W)*2./Z.y,Z.z*W+Z.w*(1.+b*W),W);}`,
  fs=`precision mediump float;varying vec3 c;varying float h;void main(){gl_FragColor=vec4(h<0.?c*(1.+h):mix(c,vec3(1.),h),1.);}`,
  fa=`precision mediump float;varying vec3 c;varying float h;void main(){gl_FragColor=vec4(c*h,h);}`,   // 方向字：看不清楚的那段淡掉
 
  prog=(vs,at,f1=fs)=>{const p=g.createProgram();for(const[t,s]of[[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,f1]]){const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);g.attachShader(p,o)}at.forEach((a,i)=>g.bindAttribLocation(p,i,a[0]));g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error('gl '+g.getProgramInfoLog(p));
    const u={};for(const n of['A','C','E','Z','Q'])u[n]=g.getUniformLocation(p,n);return{p,at,u,n:at.reduce((s,a)=>s+a[1],0)}},
  solid=prog(cam+`attribute vec3 p;attribute float b;attribute float s;attribute vec3 k;varying vec3 c;varying float h;void main(){c=k;h=clamp(s,-.4,.59);gl_Position=at(p,b);}`,[['p',3],['b',1],['s',1],['k',3]]),
  // 牌子：中心跟著模型走，牌面一直正對鏡頭
  bill=prog(cam+`attribute vec3 p;attribute vec3 o;attribute float b;attribute vec3 k;varying vec3 c;varying float h;void main(){c=k;h=0.;vec2 r=o.x/E.y*A.xy-o.z*A.zw;gl_Position=at(p+vec3(r.x,-r.y,o.y),b);}`,[['p',3],['o',3],['b',1],['k',3]]),
  // 線：粗細固定（畫面像素）
  wire=prog(cam+`attribute vec3 p;attribute vec3 o;attribute vec3 t;attribute vec3 k;varying vec3 c;varying float h;void main(){c=k;h=0.;vec4 a=at(p,.0012),b=at(o,.0012);vec2 f=Z.xy*.5,d=(b.xy/b.w-a.xy/a.w)*f;float l=length(d);d=l>1e-6?d/l:vec2(0.);gl_Position=a+vec4((vec2(-d.y,d.x)*t.x-d*t.y)*t.z/f*a.w,0.,0.);}`,[['p',3],['o',3],['t',3],['k',3]]),
  // 外框：車身每個點沿著它在畫面上的朝向往外推，粗細固定
  edge=prog(cam+`uniform vec3 K;uniform float R;attribute vec3 p;attribute vec3 n;varying vec3 c;varying float h;void main(){c=K;h=0.;vec4 a=at(p,.002);vec3 k=q(p),m=vec3(n.x*A.x-n.y*A.y,n.x*A.z-n.y*A.w,n.z);float w=1./a.w,d=-w*w/C.z;
    vec3 X=E.y*vec3(w,(k.x-C.w)*d,0.),Y=vec3(0.,(E.z-k.z)*d,-w);float xx=dot(X,X),xy=dot(X,Y),yy=dot(Y,Y),x=dot(X,m),y=dot(Y,m);vec2 r=vec2(yy*x-xy*y,xx*y-xy*x);float l=length(r);r=l>1e-9?r/l:vec2(0.);
    gl_Position=a+vec4(r.x*R*2./Z.x*a.w,-r.y*R*2./Z.y*a.w,0.,0.);}`,[['p',3],['n',3]]),
  // 方向字：形狀只送一次（p＝字裡面的位置、第幾條），每一格只給每條字站的地方
  text=prog(cam+`uniform vec4 T[8];uniform float O[8];attribute vec3 p;attribute vec3 k;varying vec3 c;varying float h;void main(){c=k;int j=int(p.z+.5);h=O[j];vec4 t=T[j];gl_Position=vec4((t.x+p.x)*2./Z.x-1.,1.-(t.y+t.z*p.x-p.y)*2./Z.y,Z.z+Z.w*(t.w+.001),1.);}`,[['p',3],['k',3]],fa),
  loc=(P,n)=>g.getUniformLocation(P.p,n),uK=loc(edge,'K'),uR=loc(edge,'R'),uT=loc(text,'T[0]'),uO=loc(text,'O[0]');
  const B={},put=(n,a)=>{B[n]=B[n]||{b:g.createBuffer()};g.bindBuffer(g.ARRAY_BUFFER,B[n].b);g.bufferData(g.ARRAY_BUFFER,new Float32Array(a),g.STATIC_DRAW);B[n].n=a.length};
  let U,near,far,hot,ink,own=[];   // own＝每節亮的車廂在 hot、edge 裡從哪一點開始、幾點
  const T8=new Float32Array(32),O8=new Float32Array(8);
  /* L2＝這個鏡頭位置的方向字、at＝它們各站在哪 */
  function load(M,V,fg,L2,at){const s=[],hs={},es={},w=[],bl=[],on=new Set(M.cars.filter(c=>c.on).map(c=>c.i)),v=c=>c.map(x=>x/255);near=-1e9;far=1e9;hot=on.size;ink=v(fg);
    for(const f of M.F){const a=on.has(f.i)?hs[f.i]=hs[f.i]||[]:s,e=es[f.i]=es[f.i]||[],k=v(f.col),ps=f.c.flat();for(const p of ps){const z=V(p)[2];near=Math.max(near,z);far=Math.min(far,z)}
      if(f.bb){for(const j of tri([f.o]))bl.push(...f.bb,...f.o[j],f.b||0,...k);continue}
      const N=[0,0,0],r=f.c[0];r.forEach((p,j)=>{const q=r[(j+1)%r.length];for(let i=0;i<3;i++)N[i]+=(p[(i+1)%3]-q[(i+1)%3])*(p[(i+2)%3]+q[(i+2)%3])});
      const m=N.map(Math.abs),ax=m[0]>m[1]?m[0]>m[2]?0:2:m[1]>m[2]?1:2,R=f.c.map(r=>r.map(p=>[p[(ax+1)%3],p[(ax+2)%3]])),T=f.sh?[0,1,2,0,2,3]:tri(R),Q=f.c.length>1&&!f.vn&&strips(R,T);
      if(Q){const c=r[0],d=N[0]*c[0]+N[1]*c[1]+N[2]*c[2],b=(ax+1)%3,e=(ax+2)%3;for(const q of Q){const p=[];p[b]=q[0];p[e]=q[1];p[ax]=(d-N[b]*q[0]-N[e]*q[1])/N[ax];a.push(...p,f.b||0,0,...k)}continue}
      for(const j of T){a.push(...ps[j],f.b||0,f.sh?f.sh[j]:0,...k);if(f.vn)e.push(...ps[j],...f.vn[j])}}
    for(const l of M.N){const k=v(l.col);for(const[p,q,x]of[[l.p,l.q,1],[l.p,l.q,-1],[l.q,l.p,1],[l.p,l.q,1],[l.q,l.p,1],[l.q,l.p,-1]])w.push(...p,...q,x,.6,l.w/2,...k)}
    const x=[];for(const l of L2){const ps=l.cs.flat(),k=v(l.col),[X,Y,m]=at[l.no];for(const j of tri(l.cs)){const a=ps[j][0]-X;x.push(a,Y+m*a-ps[j][1],l.no,...k)}}put('text',x);
    const h=[],e=[];own=[...on].filter(i=>hs[i]).map(i=>{const q=[h.length/8,hs[i].length/8,e.length/6,(es[i]||[]).length/6];for(const x of hs[i])h.push(x);for(const x of es[i]||[])e.push(x);return q});put('solid',s);put('bill',bl);put('hot',h);put('wire',w);put('edge',e);const d=(near-far)*.4+.01,D=V.o.dist,[rx,ry]=V.o.ref,R=Math.max(...M.F.flatMap(f=>f.c[0].map(p=>Math.hypot(p[0]-rx,p[1]-ry))))+(V.o.orb?V.o.orb.m:0);near=Math.max(near+d,D/(D-Math.min(R,D*.8)));far=Math.min(far-d,D/(D+R))}   // 鏡頭繞圈時，模型兩端會比第一眼更近、更遠
  function pass(P,n){const b=B[n];if(!b||!b.n)return;g.useProgram(P.p);for(const k in U)g.uniform4fv(P.u[k],U[k]);g.bindBuffer(g.ARRAY_BUFFER,b.b);let o=0;for(let i=0;i<4;i++)i<P.at.length?g.enableVertexAttribArray(i):g.disableVertexAttribArray(i);P.at.forEach((a,i)=>{g.vertexAttribPointer(i,a[1],g.FLOAT,false,P.n*4,o*4);o+=a[1]});return(s=0,n=b.n/P.n)=>n&&g.drawArrays(g.TRIANGLES,s,n)}
  /* W、H 是畫布真正的像素，vw、vh 是版面大小 */
  function draw(V,at,W,H,vw,vh,rim){const o=V.o,k1=-2/(near-far),k0=1-k1*far;U={A:[...V.A,...V.B],C:[...refAt(o,o.u),o.dist,V.u+V.sh],E:[V.sh,o.s||1,o.eye+o.gap*o.top,o.y0||0],Z:[vw,vh,k0,k1],Q:[...V.zoom,0,0]};
    at.forEach((a,i)=>{const v=a[4]==null?1:a[4];T8.set(a.slice(0,4),i*4);O8[i]=v;if(v<.04)T8[i*4]=-9999});
    g.viewport(0,0,W,H);g.disable(g.CULL_FACE);g.disable(g.BLEND);g.enable(g.DEPTH_TEST);g.depthFunc(g.LESS);g.clearColor(0,0,0,0);g.clearDepth(1);g.clearStencil(0);g.stencilMask(255);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT|g.STENCIL_BUFFER_BIT);g.disable(g.STENCIL_TEST);
    const go=(P,n)=>{const f=pass(P,n);f&&f()};go(solid,'solid');go(bill,'bill');go(wire,'wire');
    if(hot){g.enable(g.STENCIL_TEST);g.stencilOp(g.KEEP,g.KEEP,g.REPLACE);let f=pass(solid,'hot');if(f)own.forEach((q,i)=>{g.stencilFunc(g.ALWAYS,i+1,255);f(q[0],q[1])});
      g.stencilOp(g.KEEP,g.KEEP,g.KEEP);f=pass(edge,'edge');if(f){g.uniform3fv(uK,ink);g.uniform1f(uR,rim);own.forEach((q,i)=>{g.stencilFunc(g.NOTEQUAL,i+1,255);f(q[2],q[3])})}g.disable(g.STENCIL_TEST)}
    {const f=pass(text,'text');if(f){g.uniform4fv(uT,T8);g.uniform1fv(uO,O8);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);g.depthMask(false);f();g.depthMask(true);g.disable(g.BLEND)}}}
  return{load,draw}}

function bounds(S,V,only){let b=[1e9,1e9,-1e9,-1e9];const add=p=>{const q=V(p);b=[Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[0]),Math.max(b[3],q[1])]};
  for(const p of S.plates)if(!only||p.floor==only)for(const q of p.poly){add([...q,S.floors[p.floor]*V.gap]);add([...q,S.floors[p.floor]*V.gap-5])}return b}
/* 每層樓在畫面上最高和最低：樓板、月台和車都算，樓梯和電梯不算 */
function bands(S,V,M){const R={};for(const f in S.floors){const b=bounds(S,V,f);R[f]=[b[1],b[3]]}
  for(const f of M.F){const n=M.ids[f.i],T=S.trains.find(t=>n.startsWith(t.to+' '));if(T)for(const p of f.c[0]){const y=V(p)[1],r=R[T.floor];r[0]=Math.min(r[0],y);r[1]=Math.max(r[1],y)}}return R}
/* 每一層最低的東西（樓板和月台的下緣、車底）。滑動時每一點的高低不變、只有左右會動，所以先算好 [沿線位置, 遠近, 高低] */
function lows(S,o,M){const V=view({...o,u:o.u0}),L={},add=(f,p)=>{const e=p[0]-o.ref[0],n=o.ref[1]-p[1],q=V(p);(L[f]=L[f]||[]).push([p[0],p[1],p[2]])};
  for(const p of S.plates){const t=S.floors[p.floor]*V.gap-(S.real?(p.kind=='hall'?S.real.slab:S.real.plat)/S.mPerPx*V.s:5);p.poly.forEach((a,j)=>{const b=p.poly[(j+1)%p.poly.length],n=Math.ceil(hyp(a,b)/6);for(let i=0;i<n;i++)add(p.floor,[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,t])})}
  for(const c of M.cars){const f=S.trains.find(t=>t.to==c.to).floor;let z=1e9;const P=[];for(const F of M.F)if(F.i==c.i&&F.sh)for(const p of F.c[0]){z=Math.min(z,p[2]);P.push(p)}for(const p of P)if(p[2]<z+.6)add(f,p)}
  if(S.thin)for(const f in S.thin){const H=L['^'+f]=[];for(const p of S.plates)if(p.floor==f&&!p.dim)p.poly.forEach((a,j)=>{const b=p.poly[(j+1)%p.poly.length],n=Math.ceil(hyp(a,b)/6);for(let i=0;i<n;i++)H.push([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,S.floors[f]*V.gap])})}
  if(S.sides)S.sides.forEach((D,d)=>D.rows.forEach((R,i)=>{const k='%'+d+'_'+i,H=[],put=(a,b,h)=>{const n=Math.max(1,Math.ceil(hyp(a,b)/6));for(let j=0;j<n;j++)H.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n,h])};
    for(const p of S.plates)if(R.plates.includes(p.id)){const t=S.floors[p.floor]*V.gap-(S.real?(p.kind=='hall'?S.real.slab:S.real.plat)/S.mPerPx*V.s:5);p.poly.forEach((a,j)=>{const b=p.poly[(j+1)%p.poly.length];if(R.x0==null||a[0]>=R.x0&&b[0]>=R.x0)put(a,b,t)})}
    if(R.cars)for(const c of M.cars)if(R.cars.includes(c.to)){let z=1e9;const P=[];for(const F of M.F)if(F.i==c.i&&F.sh)for(const p of F.c[0]){z=Math.min(z,p[2]);P.push(p)}for(const p of P)if(p[2]<z+.6)H.push([p[0],p[1],p[2]])}
    L[k]=H;if(R.thin)L['^'+k]=H.length?[]:H}));
  const Z=S.camera.alt;if(Z)Z.plates.forEach((I,i)=>{for(const p of S.plates)if(I.includes(p.id)){const f=p.floor;const t=S.floors[f]*V.gap-(S.real?(p.kind=='hall'?S.real.slab:S.real.plat)/S.mPerPx*V.s:5);p.poly.forEach((a,j)=>{const b=p.poly[(j+1)%p.poly.length],n=Math.ceil(hyp(a,b)/6);for(let k=0;k<n;k++)add('$'+i,[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,t])})}});
  return L}
/* alt＝滑到另一家公司的車站那一頭時，樓層欄換成那邊自己的樓層（層數一樣多）：since 到 till 之間帶子慢慢移過去；turn 給頁面換字用，0 到 1 */
const turn=(S,u)=>{const Z=S.camera.alt;if(!Z)return 0;if(S.side)return S.side(u);const k=Math.max(0,Math.min(1,(u-Z.since)/(Z.till-Z.since)));return k*k*(3-2*k)};
const levels=(S,o,u)=>{const A=levels0(S,o,u),k=turn(S,u);if(!k)return A;const V=view({...o,u}),l=o.cut||38;let top=o.head||42,t=top;return A.map((a,i)=>{let y=-1e9;for(const p of o.low['$'+i]){const[x,h]=V(p),d=x<l?l-x:x>o.vw?x-o.vw:0;y=Math.max(y,h-Math.min(S.bandEdge?1e9:26,d*(S.bandEdge||.25)))}y=Math.max(y+1.2,t+(S.camera.alt.min||22));t=y;y=a.y+(y-a.y)*k;const r={...a,top,y};if(k>.5)r.f=S.camera.alt.names[i].join('');top=y;return r})};
/* 每一層的帶子跟著視角變：下緣＝這一層現在畫面上最低的東西，下一層從那裡開始。還沒滑進畫面的東西，離邊越近越算數，所以帶子是慢慢動，不會跳；整層都不在畫面上時也留一條的高度 */
const levels0=(S,o,u)=>{const V=view({...o,u}),[zz,zy]=V.zoom,l=o.cut||38,Q=order(S),G=(S.floors[Q[0]]-(Q[1]?S.floors[Q[1]]:-60))*V.gap*zz;let top=(o.head||42)*zz+zy;return Q.flatMap(f=>{let y=-1e9;for(const p of o.low[f]){const[x,h]=V(p),d=x<l?l-x:x>o.vw?x-o.vw:0,q=h-(S.bandEdge?d*S.bandEdge:Math.min(26,d*.25));if(q>y)y=q}const r={f,top,y:Math.max(y+1.2,top+(S.bandMin?S.bandMin[f]:G*.8))};const N=S.thin&&S.thin[f],R=[];if(N){let m=1e9;for(const p of o.low['^'+f]){const[x,h]=V(p),d=x<l?l-x:x>o.vw?x-o.vw:0;m=Math.min(m,h+d*(S.bandEdge||.25))}m=Math.min(m,r.y-12);const k=Math.max(S.thinMin||8,(m-1.2-top)/N.length);for(const n of N){R.push({f:n,top,y:top+k,thin:1});top+=k}r.top=top;r.y=Math.max(r.y,top+12)}
  top=r.y;return[...R,r]})};
/* 樓層欄：頁面照這個寫字和鋪淡底。一般的站一欄；兩家公司共用的站（sides）或滑到另一家那頭（alt）有兩欄，看畫面上是哪一側就淡入哪一欄。
   字擠在一起時，公司名（中文）先淡掉，只留 B 幾，回到那層的正中間；扁樓層帶太窄時它的小字也淡掉。每樣都只看現在滑到哪，不會閃 */
const lin=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a))),soft=x=>x*x*(3-2*x);
const colRows=S=>S.sides?S.sides.flatMap((D,d)=>D.rows.map((r,i)=>({...r,col:d,i}))):[...rows(S).map((r,i)=>({n:r.f,...(S.names||{})[r.f],thin:r.thin,col:0,i})),...(S.camera.alt?S.camera.alt.names.map(([w,n],i)=>({w,n,col:1,i})):[])];
function sideAt(S,o){   // 哪一側的月台在畫面上露得比較多，整段滑動只換一次，換的地方避開第一眼；[換到第二欄前後各 10 px]，倒過來就是從第二欄換到第一欄
  const N=48,U=i=>o.min+(o.max-o.min)*i/N,f=u=>{const V=view({...o,u}),w=S.sides.map(D=>{let t=0;for(const p of S.plates)if(D.home.includes(p.id)){let a=1e9,b=-1e9;for(const q of p.poly){const x=V([...q,S.floors[p.floor]*V.gap])[0];a=Math.min(a,x);b=Math.max(b,x)}t=Math.max(t,Math.min(o.vw,b)-Math.max(o.cut||38,a))}return D.rows.some(r=>r.cars&&r.cars.includes(S.ride.from))?t*1.6:t});return w[1]>w[0]?1:-1};
  const F=[...Array(N+1)].map((_,i)=>f(U(i))),tot=F.reduce((a,b)=>a+b,0);let best=-1e9,at=null,l=0;
  for(let i=0;i<=N+1;i++){const g=tot-2*l;for(const[v,d]of[[g,1],[-g,-1]])if(v>best){best=v;at=[i?i>N?1e9:(U(i-1)+U(i))/2:-1e9,d]}l+=F[i]||0}
  let[u,d]=at;const s=o.start,r=S.sides.findIndex(D=>D.rows.some(r=>r.cars&&r.cars.includes(S.ride.from)));   // 第一眼一定是要下車的那一側
  if(s!=null)u=(r>0)==(d>0)?Math.min(u,s-34):Math.max(u,s+34);
  return d>0?[u-10,u+10]:[u+10,u-10]}
const TOPL=50;   // 跑到站名後面的樓層字不寫
/* 轉整圈時，樓層字對準圓心那裡的樓板高度：不管轉到哪，中間那塊樓板永遠跟字對齊。兩家公司樓層名稱不同時，圓心靠近哪一邊就寫哪一邊的 */
function columnOrb(S,o,u){const V=view({...o,u}),p=refAt(o,u),R=colRows(S),alt=S.camera.alt,Q=rows(S),two=alt||S.sides;
  const pf=id=>S.plates.find(q=>q.id==id),cols=[[],[]];R.forEach((r,j)=>cols[r.col].push({r,j,f:r.thin&&!r.guest?null:S.sides?pf(r.plates[0]).floor:r.col?S.plates.find(q=>alt.plates[r.i].includes(q.id)).floor:Q[r.i].f}));
  for(const c of cols){c.forEach((e,i)=>{e.y=e.f==null?null:V([...p,S.floors[e.f]*V.gap])[1]});
    c.forEach((e,i)=>{if(e.y!=null)return;let a=i-1,b=i+1;while(c[a].f==null)a--;while(c[b].f==null)b++;e.y=c[a].y+(c[b].y-c[a].y)*(i-a)/(b-a)})}
  let k=0;if(two){const far=L=>Math.min(...L.map(q=>{const X=q.poly.map(a=>a[0]),Y=q.poly.map(a=>a[1]);return Math.hypot(Math.max(0,Math.min(...X)-p[0],p[0]-Math.max(...X)),Math.max(0,Math.min(...Y)-p[1],p[1]-Math.max(...Y)))})),pl=S.plates.filter(q=>q.kind=='platform'),in1=q=>S.sides?S.sides[1].home.includes(q.id):alt.plates.some(a=>a.includes(q.id)),A=pl.filter(q=>!in1(q)),B=pl.filter(in1);k=A.length&&B.length?soft(lin(far(A)-far(B)-8,-6,6)):B.length?1:0}
  const labs=[],same=(a,b)=>a&&b&&a.r.n==b.r.n&&(a.r.w||'')==(b.r.w||'')&&Math.abs(a.y-b.y)<1;
  cols.forEach((c,d)=>c.forEach((e,i)=>{const r=e.r,g=Math.min(i?e.y-c[i-1].y:99,i<c.length-1?c[i+1].y-e.y:99),w=r.w?lin(i?e.y-c[i-1].y:99,24,30):0,tw=two&&same(e,cols[1-d][i]),a=!two?1:tw?d?0:1:lin(d?k:1-k,.5,1);
    labs[e.j]={n:r.n,w:r.w,thin:r.thin,col:d,y:e.y+6*w,h:g,a:a*(r.guest?lin(g,20,26):r.thin?lin(g,10,13):lin(i&&!c[i-1].r.guest&&!c[i-1].r.thin?e.y-c[i-1].y:99,11,14))*lin(e.y,TOPL,TOPL+8)*lin(o.H-e.y,4,12),c:w}}));
  const band=c=>c.map((e,i)=>({top:i?(c[i-1].y+e.y)/2:Math.min(o.head||42,e.y-10),y:i<c.length-1?(e.y+c[i+1].y)/2:e.y+(i?e.y-c[i-1].y:60)/2,odd:i%2,a:1}));
  const B=cols.filter(c=>c.length).map(band);
  return{labs,bands:S.sides?B.flatMap((b,d)=>b.map(q=>({...q,a:d?k:1-k}))):B[1]?B[0].map((b,i)=>({...b,top:b.top+(B[1][i].top-b.top)*k,y:b.y+(B[1][i].y-b.y)*k})):B[0],k}}

function column(S,o,u){if(o.orb)return columnOrb(S,o,u);const R=colRows(S),V=view({...o,u}),[zz,zy]=V.zoom;let B,k;
  if(S.sides){const Q=o.sideAt||(o.sideAt=sideAt(S,o));k=soft(lin(u,Q[0],Q[1]));const l=o.cut||38,e=S.bandEdge||.25,top0=(o.head||42)*zz+zy;
    const off=x=>x<l?l-x:x>o.vw?x-o.vw:0;
    B=S.sides.map((D,d)=>{let top=top0;const out=[];D.rows.forEach((r,i)=>{if(r.thin){out.push(null);return}let y=-1e9;for(const p of o.low['%'+d+'_'+i]||[]){const[x,h]=V(p);y=Math.max(y,h-off(x)*e)}const n=out.length&&out[out.length-1]===null,min=r.min||17;let b={top,y:Math.max(y+1.2,top+min+(n?12:0))};
        if(n){let m=1e9;for(const p of o.low['%'+d+'_'+i]||[]){const[x,h]=V(p);m=Math.min(m,h+off(x)*e)}const t=Math.max(12,Math.min(m-5-top,b.y-top-min));out[out.length-1]={top,y:top+t};b.top=top+t}
        top=b.y;out.push(b)});return out})}
  else{k=S.camera.alt?turn(S,u):0;const L=levels(S,o,u);B=[L,L]}
  const my=b=>o.zoom?(Math.min(b.y,Math.max(b.top,42))+Math.max(b.top,Math.min(b.y,o.H)))/2:(b.top+b.y)/2;   // 拉近時只露出一部分的樓層：字放在露出來那段的中間
  const show=[lin(1-k,.5,1),lin(k,.5,1)],two=B.length>1&&(S.sides||S.camera.alt);
  const c=[0,1].map(d=>{let m=1e9,q=null;for(const r of R)if(r.col==d&&!r.guest){const b=B[d][r.i],y=my(b);if(r.w)m=Math.min(m,b.y-b.top-25);if(q&&(r.w||q.w))m=Math.min(m,r.w?y-14.5-q.y-(q.w?13:5.5):y-5.5-q.y-13);q={y,w:r.w}}return m<1e9?soft(lin(m,1,6)):0});
  const labs=R.map(r=>{const b=B[r.col][r.i],h=b.y-b.top,a=two?show[r.col]:1;return{n:r.n,w:r.w,thin:r.thin,col:r.col,y:my(b)+(r.w?7*c[r.col]:0),h,a:a*(r.guest?c[r.col]*lin(h,29,34):r.thin?lin(h,8.5,12):1),c:c[r.col]}});
  if(o.zoom)labs.forEach(l=>{l.a*=lin(l.y-(l.w?7+13*l.c:l.thin?5:7),36,43)*lin(o.H-l.y-6,1,8)});   // 跟著圖移到標題後面或框外的樓層字不寫，不會在邊上露一半
  const bands=S.sides?B.flatMap((L,d)=>L.map((b,i)=>({top:b.top,y:b.y,odd:i%2,a:d?k:1-k}))):B[0].map((b,i)=>({top:b.top,y:b.y,odd:i%2,a:1}));
  return{labs,bands,k}}
/* 樓層欄由上到下有哪些字；thin＝手扶梯直接經過、不停的樓層，只有一條扁扁的帶子 */
const rows=S=>order(S).flatMap(f=>[...((S.thin||{})[f]||[]).map(n=>({f:n,thin:1})),{f}]);
/* half＝兩層中間的平台：畫出來，但樓層欄不寫、也不算一層 */
const order=S=>Object.keys(S.floors).filter(f=>!(S.half||[]).includes(f)).sort((a,b)=>S.floors[b]-S.floors[a]);
/* 樓層間隔：剛好讓每一層各佔一條、中間留 pad */
function fitGap(S,o,P,rides,pad){let lo=30,hi=400;const ok=g=>{const V=view({...o,gap:g});return rides.every(r=>{const B=bands(S,V,build(S,V,P,r)),q=order(S);return q.every((f,i)=>!i||B[f][0]-B[q[i-1]][1]>=pad)})};
  while(hi-lo>.5){const m=(lo+hi)/2;ok(m)?hi=m:lo=m}return Math.ceil(hi)}

/* 車廂號碼：找車身上整個看得到、離中間最近的位置；放不下回報 null */
function numbers(M,R){const w=9.5,h=13.5;return M.cars.map(c=>{const a=c.at(0),b=c.at(1),d=c.at(.5),X=b[0]-a[0],Y=b[1]-a[1],L=Math.hypot(X,Y),sl=X?Y/X:0;let best=null,top=0;
  if(Math.abs(X)>=w+7)for(let t=(w/2+3.5)/Math.abs(X);t<=1-(w/2+3.5)/Math.abs(X)+1e-6;t+=.02){const x=a[0]+X*t,y=a[1]+Y*t;let n=0,k=0;for(let i=-5;i<=5;i++)for(let j=-6;j<=6;j++){k++;if(R.at(x+i*w/10,y+i*w/10*sl+j*h/12)==c.i)n++}
    top=Math.max(top,n/k);if(n/k>=.99&&(!best||Math.abs(t-.5)<Math.abs(best.t-.5)))best={t,x,y,sl}}
  return{...c,pos:best,vis:top}})}
/* 滑到底的範圍：最左和最右的東西剛好進到畫面裡；fix＝直接用 lim */
function range(S,o,L2,L,Rr){const R=base(S,o,L2,L,Rr);return S.ride?ends(S,o,[Math.min(R[0],o.u0||0),Math.max(R[1],o.u0||0)],L,Rr):R}
/* 坐的車和要轉的車，頭一節和最後一節都要滑得到（整節在畫面裡）：範圍不夠就往外加。
   還不到大約兩次滑完（一次約 225 點）就再加長：一半繼續繞、一半平移；grow＝左右各加多少的比例 */
function ends(S,o,R0,L,Rr){const top=Math.max(...Object.values(S.floors)),need=[],pin=o.pin,G=(o.grow||[1,1]).slice(),gain=o.gain=Math.max(1,(R0[1]-R0[0])*o.s/(1.25*o.vw));o.ext=null;
  const ax=(u,d)=>{const t=aim(o,u)[0],r=d*RAD,c=Math.cos(r),i=Math.sin(r);return[t[0]*c-t[1]*i,t[0]*i+t[1]*c]},dir=S.trains.filter(T=>T.to==S.ride.from||T.to==S.ride.to).map(T=>{const[A,B]=T.edge,l=hyp(A,B);return[(B[0]-A[0])/l,(A[1]-B[1])/l]}),flat=a=>Math.min(...dir.map(d=>Math.abs(a[0]*d[0]+a[1]*d[1]))),sg=o.arc&&o.arc[2]<0?-1:1;
  if(o.arc){const cap=[-1,1].map((q,i)=>{const f0=flat(ax(R0[i],0)),m=Math.min(.42,f0);let d=0;while(d<(o.capm?o.capm[i]:24)&&flat(ax(R0[i],q*sg*(d+1)))>=m)d++;return d});o.ext=R0.slice();o.cap=cap;if(!o.grow){const lo=cap.map(c=>c<5);if(lo[0]!=lo[1]){G[0]=lo[0]?.5:1.5;G[1]=2-G[0]}}}
  for(const T of S.trains){if(T.to!=S.ride.from&&T.to!=S.ride.to)continue;const[A,B]=T.edge,l=hyp(A,B),e=[(B[0]-A[0])/l,(B[1]-A[1])/l],TL=(T.len||S.trainLen)/S.mPerPx,n=T.n||6,s0=l/2-TL/2+(T.off||0),w=2+(S.real?S.real.carW/S.mPerPx:8);
    for(const k of[0,n-1])need.push([k,k+1].flatMap(j=>[2,w].map(d=>[A[0]+e[0]*(s0+j*TL/n)+T.out[0]*d,A[1]+e[1]*(s0+j*TL/n)+T.out[1]*d,S.floors[T.floor]*o.gap])))}
  /* 最前面那節車和它前方的字，要能一起完整滑進畫面 */
  const FR=S.camera.front?front(S,{o:{}},S.ride).filter(g=>g.front).map(g=>{const T=who(S,g),N=nose(S,T);return{z:S.floors[T.floor]*o.gap,a:N.p(-N.cl),b:N.p(0),W:say(g).length*15+22+7}}):[];need.push(...FR);
  const ok=(c,u)=>{const V=view({...o,top,u});if(c.W){const a=V([...c.a,c.z])[0],b=V([...c.b,c.z])[0],d=b>a?1:-1,e=b+d*c.W,m=a+(b-a)*.4;return Math.abs(b-a)>14&&[b,e,m].every(x=>x>=L&&x<=o.vw-4)}return c.every(p=>{const x=V(p)[0];return x>=L+2&&x<=o.vw-Rr+6})};let out;if(o.tell)o.tell(need,ok);
  for(let w=0;;w+=6){const R=[R0[0]-w*G[0],R0[1]+w*G[1]];if(pin)o.pin=[pin[0]+w*G[0]*.5,pin[1]+w*G[1]*.5];out=R.slice();
    for(const c of need){let hit=ok(c,R[1]);for(let u=R[0];u<=R[1]&&!hit;u+=3)hit=ok(c,u);for(let k=1;k<700&&!hit;k++){if(hit=ok(c,R[0]-k))out[0]=Math.min(out[0],R[0]-k);else if(hit=ok(c,R[1]+k))out[1]=Math.max(out[1],R[1]+k)}}
    if(!pin||w>=(o.wmax==null?120:o.wmax)||(out[1]-out[0])*o.s/gain>=410)break}
  /* 字剛好在最邊邊才出現的：再多滑一小段，讓它停得住（tail＝最多多少） */
  for(const c of FR)for(const[i,d]of[[0,-1],[1,1]])if(ok(c,out[i])){const TA=o.tail==null?60:o.tail;let n=0;while(n<TA&&ok(c,out[i]-d*n))n++;while(n<TA&&ok(c,out[i]+d)){out[i]+=d;n++}}
  return out}
function base(S,o,L2,L,Rr){if(o.fix)return o.lim;const W=o.vw,find=(f,a,b)=>{const d=b>a?4:-4;let k=a;while(f(k)&&(b-k)*d>0)k+=d;b=k;a=k-d;for(let i=0;i<30;i++){const m=(a+b)/2;f(m)?a=m:b=m}return(a+b)/2},u0=o.u0||0,P=S.plates.filter(p=>!p.dim||(o.reach||[]).includes(p.id)).flatMap(p=>p.poly.map(q=>[...q,p.floor]));
  const xs=u=>{const V=view({...o,u});return P.map(q=>V([q[0],q[1],S.floors[q[2]]*V.gap])[0])};   // L2：給 u 回傳方向字
  const R=[find(u=>Math.min(...xs(u),...(o.signL&&L2?L2(u).filter(l=>l.box).map(l=>l.box[0][0]):[]))<L,u0,u0-2500),find(u=>Math.max(...xs(u),...(L2?L2(u).filter(l=>l.box).map(l=>l.box[0][0]+l.box[1]):[]))>W-Rr,u0,u0+2500)],m=o.lim;return m?[Math.max(R[0],m[0]),Math.min(R[1],m[1])]:R}   // lim：滑到這裡就停（再過去月台會變成正對鏡頭）

/* 每座樓梯兩端看得到幾成、中間被什麼擋 */
function audit(S,V,M,R){const z=f=>fz(S,f)*V.gap;return S.banks.map(b=>{const i=M.ids.indexOf(b.id),L=hyp(b.a,b.b),u=[(b.b[0]-b.a[0])/L,(b.b[1]-b.a[1])/L],w=(S.laneW||7.8)*(b.lanes.replace(/\|/g,'').length+.4*(b.lanes.split('|').length-1))*.45;
  const vis=(p,zz)=>{let n=0,k=0;for(let j=-8;j<=8;j++)for(const d of[1,3,5]){const q=V([p[0]-u[1]*w*j/8,p[1]+u[0]*w*j/8,zz+d]);k++;if(R.at(q[0],q[1])==i)n++}return+(n/k).toFixed(2)};
  const cov={};let k=0;for(let t=0;t<=1;t+=.02)for(let j=-8;j<=8;j++){const q=V([b.a[0]+u[0]*L*t-u[1]*w*j/8,b.a[1]+u[1]*L*t+u[0]*w*j/8,z(b.lo)+(z(b.up)-z(b.lo))*t+1]),h=R.at(q[0],q[1]);k++;if(h>=0&&h!=i)cov[M.ids[h]]=(cov[M.ids[h]]||0)+1}
  for(const n in cov){cov[n]=+(cov[n]/k).toFixed(2);if(cov[n]<.02)delete cov[n]}
  return{id:b.id,lo:b.lo,up:b.up,low:vis([b.a[0]-u[0]*2,b.a[1]-u[1]*2],z(b.lo)),top:vis([b.b[0]+u[0]*2,b.b[1]+u[1]*2],z(b.up)),cover:cov}})}

return{scene,view,gpu,tri,range,build,signs,spots,place,raster,ring,shrink,bounds,bands,fitGap,lows,levels,turn,rows,colRows,column,numbers,audit,order,rgb,mix}});


/* 頁面最上面的立體圖：選好站和方向就畫，手指左右滑換位置看；框多高由頁面決定，圖自己縮放、上下擺到中間 */
window.M3=(()=>{
const T=Station3D,$=i=>document.getElementById(i),box=$('m3Map'),bk=$('m3Bk'),gv=$('m3Cv'),sd=$('m3Sd'),fl=$('m3Fl');if(!box)return null;
const cv=gv.cloneNode();cv.removeAttribute('id');gv.after(cv);
const VW=361,TOP=42,PB=12,ZMAX=1.3,ZMIN=.5,PAL={day:{chip:'#dededa',fg:'#1a1c1f',muted:'#565a60'},night:{chip:'#3b3e43',fg:'#f2f2f0',muted:'#a9acb1'}};
const calm=matchMedia('(prefers-reduced-motion: reduce)');
let home=null,turned=null,PTS=null,key='',ST,S,RIDE,FIT,GLY,LAB=[],TINT=[],o=null,P,model,G=null,GL=null,kG=1.5,cx=null,img=null,k=1,W=0,H=0,u=0,lo=0,hi=0,shown=NaN,vel=0,last=0,drag=null,raf=0,moved=0,slow=false,cost=[],need=[],seen;
const useCPU=()=>{G=null;gv.hidden=true;cv.hidden=false};
function useGPU(){try{GL=GL||gv.getContext('webgl',{alpha:true,antialias:true,depth:true,stencil:true,premultipliedAlpha:true,powerPreference:'high-performance'});
  if(!GL||GL.isContextLost())return useCPU();G=T.gpu(GL);kG=GL.getParameter(GL.SAMPLES)>1?1:1.5;gv.hidden=false;cv.hidden=true}catch(e){useCPU()}}
gv.addEventListener('webglcontextlost',e=>{e.preventDefault();useCPU();if(o)draw(true)});
gv.addEventListener('webglcontextrestored',()=>{useGPU();if(o){load();draw(true)}});

/* 每個位置看得到的東西最高、最低在哪已經量好（fit.e）：照框的高度挑倍數，最多放大 1.3 倍，再抹平，滑動時慢慢變、不會碰到站名 */
function zoom(){if(o.orb)return orbit();const E0=FIT.e[0],E1=FIT.e[1],N=E0[0].length-1,w=3,at=(a,i)=>a[Math.max(0,Math.min(N,i))],room=o.H-TOP-PB,U=i=>o.min+(o.max-o.min)*i/N;
  const sm=(a,n)=>{for(let q=0;q<n;q++)a=a.map((_,i)=>(at(a,i-1)+2*at(a,i)+at(a,i+1))/4);return a};
  const E=E0[0].map((a,i)=>room>=E0[1][i]-a?[a,E0[1][i]]:[E1[0][i],E1[1][i]]);
  const need=E.map((e,i)=>Math.max(ZMIN,Math.min(Math.abs(U(i)-o.u0)<(o.max-o.min)/N?FIT.k:9,ZMAX,room/(e[1]-e[0])))),mn=need.map((_,i)=>{let m=9;for(let q=-w;q<=w;q++)m=Math.min(m,at(need,i+q));return m});
  let Z,mid;for(let t=0;t<12;t++){Z=sm(mn,w*w);const want=sm(E.map((e,i)=>(TOP+o.H-PB)/2-(e[0]+e[1])/2*Z[i]),w*w);mid=want.slice();
    for(let q=0;q<400;q++)mid=sm(mid,1).map((v,i)=>{v+=(want[i]-v)*.012;const a=TOP+1-E[i][0]*Z[i],b=o.H-7-E[i][1]*Z[i];return a>b?(a+b)/2:Math.max(a,Math.min(b,v))});
    mid=sm(mid,1);let bad=false;E.forEach((e,i)=>{if(e[0]*Z[i]+mid[i]<TOP-1.5||e[1]*Z[i]+mid[i]>o.H-4.5){bad=true;for(let q=-w;q<=w;q++)if(mn[i+q])mn[i+q]=Math.max(ZMIN,mn[i+q]-.02)}});if(!bad)break}
  o.zoom=[o.min,o.max,Z,mid]}
/* 指定起點角度的車站：[起點面對的方位, 圓心在路線上的位置]，位置 0＝下車月台的手扶梯、180＝要搭的線；不再自動找角度 */
const START={'七張':[-147,237],'北投':[-52,252],'北投|支北投':[128,72],'南港|頂埔':[-180,0]},EYE={'板橋':110,'南港':400};
/* 轉一圈：u＝0 圓心在下車月台要搭的手扶梯，轉到背面（180 度）圓心在要搭那條線的手扶梯，中間平滑移過去，所以一圈會沿著路線走一趟再回來。r＝手指滑 1 px 轉幾度 */
const ORB=(S,ride,cam)=>{const box=p=>[0,1].map(k=>{const a=p.poly.map(q=>q[k]);return[Math.min(...a),Math.max(...a)]}),mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],avg=L=>[0,1].map(k=>L.reduce((s,p)=>s+p[k],0)/L.length);
  const side=n=>{const t=S.trains.find(t=>t.to==n);let P;if(t){const m=mid(...t.edge),q=[m[0]-t.out[0]*3,m[1]-t.out[1]*3],d=p=>{const b=box(p);return Math.hypot(...[0,1].map(k=>Math.max(0,b[k][0]-q[k],q[k]-b[k][1])))};const on=S.plates.filter(p=>p.kind=='platform'&&p.floor==t.floor),own=on.filter(p=>p.line==t.line);P=(own.length?own:on).sort((a,b)=>d(a)-d(b)).slice(0,1)}
    else P=S.plates.filter(p=>p.kind=='platform'&&!p.dim&&p.line==(n=='台鐵'?'TRA':'THSR'));
    const hit=S.banks.filter(b=>b.hot&&P.some(p=>{const c=box(p),e=b.lo==p.floor?b.a:b.up==p.floor?b.b:null;return e&&e[0]>=c[0][0]-2&&e[0]<=c[0][1]+2&&e[1]>=c[1][0]-2&&e[1]<=c[1][1]+2}));
    if(!hit.length){const c=avg(P.map(p=>mid([box(p)[0][0],box(p)[1][0]],[box(p)[0][1],box(p)[1][1]]))),L=S.banks.filter(b=>b.hot&&P.some(p=>b.lo==p.floor||b.up==p.floor)).map(b=>({b,n:Math.hypot(mid(b.a,b.b)[0]-c[0],mid(b.a,b.b)[1]-c[1])})).sort((a,b)=>a.n-b.n);if(L.length)hit.push(L[0].b)}   // 月台旁邊的大廳才有手扶梯（環狀線）
    return{t,P,hit:hit.map(b=>b.id),at:avg((hit.length?hit:P.map(p=>({a:[box(p)[0][0],box(p)[1][0]],b:[box(p)[0][1],box(p)[1][1]]}))).map(b=>mid(b.a,b.b)))}},A=side(ride.from),B=side(ride.to);
  let x,y;if(A.t){[x,y]=A.t.out;x=-x;y=-y}else{   // 台鐵、高鐵沒畫列車，兩邊都可能開門：取面向捷運的那一邊
    const q=A.P[0].poly;let L=0,e;q.forEach((a,i)=>{const b=q[(i+1)%q.length];let l=0;const t=[b[0]-a[0],b[1]-a[1]],n=Math.hypot(...t);l=n;if(l>L){L=l;e=[t[0]/n,t[1]/n]}});if(q.length>4){let m=0;q.forEach(a=>q.forEach(b=>{const n=Math.hypot(b[0]-a[0],b[1]-a[1]);if(n>m){m=n;e=[(b[0]-a[0])/n,(b[1]-a[1])/n]}}))}
    x=-e[1];y=e[0];if(x*(B.at[0]-A.at[0])+y*(B.at[1]-A.at[1])<0){x=-x;y=-y}}
  const m=mid(A.at,B.at),d=[(A.at[0]-B.at[0])/2,(A.at[1]-B.at[1])/2];
  const t00=Math.atan2(x,-y)*180/Math.PI,st=START[S.name+'|'+ride.from]||START[S.name];
  return{first:A.hit,p:st?st[1]:0,fix:!!st,t0:st?st[0]:t00,b:st?st[0]-t00:0,at:m,d,m:Math.hypot(...d),eye:EYE[S.name]||cam.eye,dist:2000,r:.5,C:[20],rail:A.t?0:1}};   // t0＝起始時面對的方位
/* 每 5 度量一次畫面裡的東西最高、最低在哪，算出放多大、上下擺哪裡，再抹平，轉的時候慢慢變 */
function orbit(){const N=72,room=o.H-TOP-PB;
  if(!PTS){PTS=[];const z=f=>(f in S.floors?S.floors[f]:S.mids[f])*o.gap;for(const p of S.plates)p.poly.forEach((a,j)=>{const b=p.poly[(j+1)%p.poly.length],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/12);for(let i=0;i<n;i++)PTS.push([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,z(p.floor)-4])});
    for(const c of model.cars)for(const f of model.F)if(f.i==c.i&&f.sh)PTS.push(f.c[0][0])}
  const ext=(i,zz)=>{o.zoom=[[zz],[0]];const V=T.view({...o,u:i*360/N});let a=1e9,b=-1e9;for(const p of PTS){const q=V(p);if(q[0]>38&&q[0]<VW){a=Math.min(a,q[1]);b=Math.max(b,q[1])}}return[a,b]};
  const at=(a,i)=>a[(i+N)%N],sm=(a,n)=>{for(let q=0;q<n;q++)a=a.map((_,i)=>(at(a,i-1)+2*a[i]+at(a,i+1))/4);return a};
  let Z=[...Array(N)].map((_,i)=>{let zz=ZMAX;while(zz>ZMIN){const[a,b]=ext(i,zz);if(b-a<=room)break;zz-=.02}return zz});
  Z=Z.map((_,i)=>Math.min(...[-2,-1,0,1,2].map(d=>at(Z,i+d))));Z=sm(Z,6);
  /* 抹平以後再量一次：還會碰到站名或底邊的角度，附近一起再縮小一點 */
  let Y;for(let n=0;n<30;n++){const E=Z.map((zz,i)=>ext(i,zz));Y=sm(E.map(([a,b])=>(TOP+o.H-PB)/2-(a+b)/2),4);let bad=0;const D=E.map(([a,b],i)=>{const over=Math.max(TOP-1-a-Y[i],b+Y[i]-o.H+4);if(over>0){bad=1;return Math.min(.06,.01+over/600)}return 0});if(!bad)break;
    Z=Z.map((z,i)=>Math.max(.36,z-Math.max(...[-3,-2,-1,0,1,2,3].map(d=>at(D,i+d)))));Z=sm(Z,2)}
  o.fitbad=Z.map((zz,i)=>{const[a,b]=ext(i,zz);return Math.max(0,TOP-a-Y[i],b+Y[i]-o.H)}).reduce((a,b)=>Math.max(a,b));
  o.zoom=[Z,Y]}
/* 正對開門的方向時，第一座要搭的手扶梯被擋住：往左右各找最近的角度，轉到看得到六成為止，最多 45 度。回傳轉了幾度 */
function clear(){if(o.orb.fix)return 0;const q=o.orb,keep={at:q.at,d:q.d,t0:q.t0,C:q.C},id=new Set(q.first.map(n=>model.ids.indexOf(n)));if(!id.size)return 0;
  const solo={F:model.F.filter(f=>id.has(f.i)),N:[]},cnt=R=>{let n=0;for(let i=0;i<R.I.length;i++)if(id.has(R.I[i]))n++;return n},L=model.L2;model.L2=[];
  q.at=[keep.at[0]+keep.d[0],keep.at[1]+keep.d[1]];q.d=[0,0];o.zoom=null;let best=[-1,0];
  for(let a=0;a<=45;a+=5){let hit=0;for(const g of a?[-1,1]:[1]){const V=T.view({...o,u:a*g}),b=[0,0,VW,640],s=cnt(T.raster(solo,V,b,.4)),v=s?cnt(T.raster(model,V,b,.4))/s:0;if(v-a*.004>best[0]){best=[v-a*.004,a*g,v]}if(v>=.6)hit=1}if(hit)break}
  model.L2=L;Object.assign(q,keep);q.t0=keep.t0-best[1];q.seen=best[2];return q.off=best[1]}

/* 左右很長的車站：跟原本一樣左右滑、只轉一點弧度。板橋接成一座以後大小變了，所以現場重量每個位置最高、最低在哪（其他站用原本量好的） */
const ARC=new Set(['板橋','松山','南京復興','頭前庄','北門']);
function slide(){const own=S.name!='板橋';if(!own)FIT={...FIT,zoom:null,at:null};o.zoom=FIT.zoom;[o.min,o.max]=FIT.zoom||words(o);
  model=T.build(S,T.view({...o,u:o.u0}),P,RIDE);o.low=T.lows(S,o,model);o.at=(FIT.at||[]).map(a=>Object.assign([...a.o],{h:a.h,sz:a.z,a:a.v,e:a.e,dz:a.d,dy:a.y}));
  if(!own){const alt=S.camera.alt.plates.flat(),pl=S.plates.filter(p=>p.kind=='platform'&&p.line!='Y'),c=(38+VW)/2,gap=(u,L)=>{const V=T.view({...o,zoom:null,u});return Math.min(...L.map(p=>{const x=p.poly.map(a=>V([...a,0])[0]),a=Math.min(...x),b=Math.max(...x);return Math.max(0,a-c,c-b)+.2*Math.abs((a+b)/2-c)}))},A=pl.filter(p=>!alt.includes(p.id)),B=pl.filter(p=>alt.includes(p.id));
    const df=u=>gap(u,A)-gap(u,B),t0=S.trains.find(t=>t.to==RIDE.from),d0=df(o.u0),w=t0&&t0.line=='BL'?-1:t0?0:1,bias=w&&d0*w<14&&d0*w>-90?w*14-d0:0;   // 一打開先寫下車那一邊的樓層
    S.side=u=>{const k=Math.max(0,Math.min(1,(df(u)+bias+12)/24));return k*k*(3-2*k)};
    const N=48,Q=[],z=f=>(f in S.floors?S.floors[f]:S.mids[f])*o.gap,E=[[],[]];for(const p of S.plates)p.poly.forEach((a,j)=>{const b=p.poly[(j+1)%p.poly.length],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/12)||1;for(let i=0;i<n;i++)Q.push([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,z(p.floor)-4])});
    for(const c of model.cars)for(const f of model.F)if(f.i==c.i&&f.sh)Q.push(f.c[0][0]);
    for(let i=0;i<=N;i++){const V=T.view({...o,zoom:null,u:o.min+(o.max-o.min)*i/N});let a=1e9,b=-1e9;for(const p of Q){const q=V(p);if(q[0]>38&&q[0]<VW){a=Math.min(a,q[1]-6);b=Math.max(b,q[1]+4)}}E[0].push(a);E[1].push(b)}
    FIT.e=[E,E];FIT.k=9}}

const words=z=>T.range(S,z,v=>T.signs(S,T.view({...z,u:v,nohide:1}),P,RIDE,()=>0),TOP,14);
function setup(){  // 換站、換方向：模型蓋一次就好，滑動時只換看的位置
  const day=document.documentElement.classList.contains('lite');P={...PAL[day?'day':'night'],day,line:S.colors,digits:GLY.digits,glyphs:GLY.sign};
  o={...S.camera,y0:FIT.y0,H:FIT.H,gap:S.camera.s,top:Math.max(...Object.values(S.floors)),u0:S.camera.start,vw:VW,cut:38,zoom:FIT.zoom};
  if(ARC.has(S.name)){slide();load();return fit()}o.orb=ORB(S,RIDE,S.camera);o.ref=o.orb.at;o.eye=o.orb.eye;o.dist=o.orb.dist;o.y0=0;o.zoom=null;o.u0=0;[o.min,o.max]=[-1e9,1e9];need=[];o.gain=1;o.s0=o.s;S.camera={...S.camera,both:1};S.camera.side2=['N','E','S','W'].filter(d=>d!=S.camera.side);model=T.build(S,T.view({...o,u:o.orb.b}),P,RIDE);o.low=T.lows(S,o,model);o.at=[];PTS=null;clear();load();fit()}
function load(){if(G)try{const V=T.view({...o,u:o.u0,all:1});G.load(model,V,T.rgb(P.fg),T.signs(S,V,P,RIDE,()=>0),T.spots(S,V,P,RIDE))}catch(e){useCPU()}}
function fit(){W=box.clientWidth;H=box.clientHeight;if(!W||!H||!o)return;k=W/VW;o.H=H/k;sd.style.width=38*k+'px';zoom();[lo,hi]=[Math.min(o.min,o.u0),Math.max(o.max,o.u0)];
  for(const c of need){let ok=false,n=0;for(let q=lo;q<=hi&&!ok;q+=3)ok=seen(c,q);while(!ok&&n++<24)if(ok=seen(c,lo-n))lo-=n;else if(ok=seen(c,hi+n))hi+=n}
  if(!o.orb){const any=q=>{const V=T.view({...o,u:q});return S.plates.some(p=>{const x=p.poly.map(a=>V([...a,0])[0]);return Math.max(...x)>110&&Math.min(...x)<VW-70})};while(hi>o.u0+5&&!any(hi))hi-=5;while(lo<o.u0-5&&!any(lo))lo+=5}   // 滑到底不要變成一片空白
  img=null;clamp();draw(true)}   // 放大以後，頭尾的車廂和車頭前的字差一點點才滑得到的，往外多滑剛好的量
const clamp=()=>{const q=Math.max(lo,Math.min(hi,u)),c=q!=u;u=q;return c};
function floors(){const C=T.column(S,o,u);
  C.labs.forEach((l,i)=>{const e=LAB[i],s=e.style;s.opacity=l.a.toFixed(3);s.visibility=l.a>.01?'visible':'hidden';s.transform=`translateY(${(l.y*k-(l.thin?6:8.2)).toFixed(2)}px)`;if(l.w)e.firstChild.style.opacity=l.c.toFixed(3)});
  C.bands.forEach((b,i)=>{const e=C.bands[i+1],y=!e||e.top<b.top?Math.max(b.y,o.H):b.y;for(const t of TINT){const s=t[i].style;s.opacity=b.odd?b.a.toFixed(3):0;s.transform=`translateY(${(b.top*k).toFixed(2)}px) scaleY(${((y-b.top)*k/100).toFixed(4)})`}})}
function draw(sharp){if(!o||!W)return;shown=u;floors();turned&&turned(o.orb?u:0);const d=Math.min(devicePixelRatio||1,3),t0=performance.now(),V=T.view({...o,u});
  if(G)try{const q=(slow&&!sharp?2:Math.max(2,d))*kG,w=Math.round(W*q),h=Math.round(H*q);if(gv.width!=w||gv.height!=h){gv.width=w;gv.height=h}G.draw(V,T.spots(S,V,P,RIDE),w,h,VW,o.H,2.6);
    if(!sharp&&!slow){cost.push(performance.now()-t0);if(cost.length>40){cost.sort((a,b)=>a-b);slow=cost[20]>14;cost=[]}}return}catch(e){useCPU()}
  cx=cx||cv.getContext('2d');if(!cx)return;const n=sharp?2:1,M=model;M.L2=T.signs(S,V,P,RIDE,n=>M.ids.indexOf(n));const R=T.raster(M,V,[0,0,VW,o.H],(sharp?d:Math.min(d,1.5))*k*n);T.ring(R,M,V,T.rgb(P.fg),2.6);
  const w=R.W/n|0,h=R.H/n|0;if(cv.width!=w||cv.height!=h){cv.width=w;cv.height=h;img=null}img=img||cx.createImageData(w,h);if(n>1)img.data.set(T.shrink(R,n).data);else new Uint32Array(img.data.buffer).set(R.C);cx.putImageData(img,0,0)}

/* 手指在動或還在滑行時才每一格跑，停下來就完全不畫 */
const ask=()=>{moved=performance.now();if(drag&&drag.go||vel||home)box.classList.add('mv');if(!raf)raf=requestAnimationFrame(step)};
function step(t){raf=0;const now=performance.now(),g=o.gain||1;if(!drag&&vel){const dt=Math.min(40,t-last);if(dt>0){last=t;u+=vel*dt;vel*=Math.exp(-dt*g/220);if(clamp()||Math.abs(vel)<.008)vel=0}moved=now}
  if(home){const p=Math.min(1,(now-home.t)/home.d),e=p*p*(3-2*p);u=home.a+(home.b-home.a)*e;if(p==1){u=0;home=null}moved=now}
  if(u!=shown)draw(false);if(now-moved<120)raf=requestAnimationFrame(step);else{if(!drag)box.classList.remove('mv');if(!G||slow)draw(true)}}
box.addEventListener('pointerdown',e=>{if(!o||!e.isPrimary||e.button)return;vel=0;home=null;drag={id:e.pointerId,x:e.clientX,u,go:false,log:[[e.timeStamp,e.clientX]]}});
box.addEventListener('pointermove',e=>{if(!drag||e.pointerId!=drag.id)return;const dx=e.clientX-drag.x;
  if(!drag.go){if(Math.abs(dx)<4)return;drag.go=true;drag.x=e.clientX;try{box.setPointerCapture(e.pointerId)}catch(_){}return}
  u=drag.u-dx/k*(o.orb?o.orb.r:(o.gain||1)/o.s);if(clamp()){drag.u=u;drag.x=e.clientX}drag.log.push([e.timeStamp,e.clientX]);if(drag.log.length>12)drag.log.shift();ask()});
const end=e=>{if(!drag||e.pointerId!=drag.id)return;const d=drag;drag=null;if(!d.go)return ask();const now=e.timeStamp,a=d.log.find(q=>now-q[0]<90),b=d.log[d.log.length-1];
  if(e.type=='pointerup'&&a&&b[0]>a[0]&&!calm.matches){vel=-(b[1]-a[1])/(b[0]-a[0])/k*(o.orb?o.orb.r:(o.gain||1)/o.s);last=performance.now();if(Math.abs(vel)<.02)vel=0}ask()};
box.addEventListener('pointerup',end);box.addEventListener('pointercancel',end);
box.addEventListener('keydown',e=>{const d={ArrowLeft:-15,ArrowRight:15}[e.key];if(d&&o){e.preventDefault();vel=0;u+=d;clamp();ask()}});
const again=()=>{if(o&&!document.hidden&&box.clientWidth)draw(true)};addEventListener('pageshow',again);document.addEventListener('visibilitychange',again);
useGPU();
return{
  onTurn(f){turned=f},

  back(){if(!o||!o.orb)return;vel=0;const a=((u+180)%360+360)%360-180;if(calm.matches){u=0;draw(true);return}home={a,b:0,t:performance.now(),d:250+Math.abs(a)*3};ask()},
  show(st,n,gly,cars){const q=st.name+n+(cars||'');if(q==key)return true;box.classList.remove('mv');box.dataset.by=ARC.has(st.name)?'slide':'turn';   // 同一張就不重畫
    try{key=q;ST=st;GLY=gly;S=T.scene(st,n);RIDE=cars?{...st.views[n].ride,cars}:st.views[n].ride;FIT=st.views[n].fit;const cols=T.colRows(S),rows=T.rows(S);
      TINT=[bk,sd].map(e=>{e.innerHTML='<i></i>'.repeat(S.sides?cols.length:rows.length);return e.children});
      fl.innerHTML=cols.map(({n,w,thin},i)=>{if(!w&&!thin&&(i=/^([A-Z]\d+)([^ -~]+)$/.exec(n)))[,n,w]=i;return thin?`<b class="t">${n}</b>`:w?`<b class="n"><small>${w}</small>${n}</b>`:`<b${/[^ -~]/.test(n)?` class="k${n.length>2?' s':''}"`:''}>${n}</b>`}).join('');LAB=[...fl.children];
      box.setAttribute('aria-label',st.name+n+'的樓層立體圖，左右滑動可以換位置看');u=ARC.has(S.name)?S.camera.start:0;vel=0;drag=null;setup();return true}catch(e){key='';o=null;return false}},
  size(){if(o&&(box.clientWidth!=W||box.clientHeight!=H))fit()},
  low(st,n){const e=st.views[n].fit.e[1];return Math.ceil((Math.max(...e[0].map((a,i)=>e[1][i]-a))*ZMIN+TOP+PB)*innerWidth/VW)},   // 這個方向最少要多高，再矮就會疊到站名那行
  light(){if(o){setup()}}
}})();
