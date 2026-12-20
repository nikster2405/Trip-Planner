/* Live globe with orbiting flags. Draws a lit, cloud-covered Earth from world land outlines, per pixel. */
window.TripGlobe=(()=>{
  const TW=768,TH=384;
  let tex=null,isL=null,cld=null,readyP=null;
  const hash=(x,y)=>{let h=(x*374761393+y*668265263)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295};
  function vn(x,y,p){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),w=a=>((a%p)+p)%p;
    const a=hash(w(xi),yi),b=hash(w(xi+1),yi),c=hash(w(xi),yi+1),d=hash(w(xi+1),yi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
  function fbm(x,y,p,o){let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*vn(x*f,y*f,p*f);a*=.5;f*=2}return s/(1-Math.pow(.5,o))}
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  const sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
  const tick=()=>new Promise(r=>setTimeout(r,0));

  async function build(rings){
    const c=document.createElement('canvas');c.width=TW;c.height=TH;const g=c.getContext('2d');
    g.fillStyle='#000';g.fillRect(0,0,TW,TH);g.fillStyle='#fff';g.beginPath();
    for(const r of rings||[])r.forEach(([lo,la],i)=>{const x=(lo+180)/360*TW,y=(90-la)/180*TH;i?g.lineTo(x,y):g.moveTo(x,y)});
    g.fill();
    const m=g.getImageData(0,0,TW,TH).data;
    const s=document.createElement('canvas');s.width=96;s.height=48;const sg=s.getContext('2d');sg.imageSmoothingQuality='high';sg.drawImage(c,0,0,96,48);
    const b=document.createElement('canvas');b.width=TW;b.height=TH;const bg=b.getContext('2d');bg.imageSmoothingQuality='high';bg.drawImage(s,0,0,TW,TH);
    const bl=bg.getImageData(0,0,TW,TH).data;
    const T=new Uint8ClampedArray(TW*TH*3),L=new Uint8Array(TW*TH),C=new Uint8Array(TW*TH);
    for(let y=0;y<TH;y++){
      const lat=90-(y+.5)/TH*180,al=Math.abs(lat);
      for(let x=0;x<TW;x++){
        const i=y*TW+x,u=x/TW,v=y/TH,land=m[i*4]>127;
        const n=fbm(u*10,v*5,10,4),n2=fbm(u*6+3.1,v*3+7.7,6,3),fine=fbm(u*48,v*24,48,2);
        let col;
        if(land){
          if(al>64||lat<-60){col=mix([112,112,92],[232,238,244],sm(62,76,al+n*8))}
          else{
            col=mix([78,112,54],[118,104,66],sm(.35,.7,n));
            col=mix(col,[30,78,34],Math.exp(-(((al)/12)**2))*.85);
            col=mix(col,[44,70,46],sm(48,58,al)*.7);
            col=mix(col,[212,178,122],Math.exp(-(((al-23)/9)**2))*sm(.38,.6,n2));
            col=mix(col,[164,136,92],Math.exp(-(((al-38)/8)**2))*sm(.5,.7,n)*.6);
          }
          const k=.82+.36*fine;col=[col[0]*k,col[1]*k,col[2]*k];
        }else{
          const sh=Math.pow(bl[i*4]/255,1.3);
          col=mix([6,26,72],[24,98,148],Math.min(1,sh*1.6));
          if(al>74)col=mix(col,[200,216,230],sm(78,88,al+n*5)*.8);
          const k=.92+.16*n;col=[col[0]*k,col[1]*k,col[2]*k];
        }
        T[i*3]=col[0];T[i*3+1]=col[1];T[i*3+2]=col[2];L[i]=land?1:0;
        const cn=fbm(u*9+n*.35,v*4.5,9,5);
        C[i]=255*sm(.52,.78,cn)*(.85-.35*Math.exp(-(((al-5)/10)**2)));
      }
      if(y%24===0)await tick();
    }
    tex=T;isL=L;cld=C;
  }
  function ready(){return readyP||(readyP=(async()=>{
    let rings=window.TRIP_WORLD;
    if(!rings){try{rings=await (await fetch('world.json')).json()}catch(e){rings=[]}}
    await build(rings);
  })())}

  /* sphere pixel cache per diameter */
  const caches={};
  function cache(D){
    if(caches[D])return caches[D];
    const R=D/2,N=D*D,u0=new Float32Array(N),vy=new Int16Array(N),sh=new Float32Array(N),sp=new Float32Array(N),rim=new Float32Array(N),a=new Float32Array(N);
    const tilt=-.36,ct=Math.cos(tilt),st=Math.sin(tilt);
    const Lx=-.55,Ly=.5,Lz=.67,ll=Math.hypot(Lx,Ly,Lz),lx=Lx/ll,ly=Ly/ll,lz=Lz/ll;
    for(let py=0;py<D;py++)for(let px=0;px<D;px++){
      const i=py*D+px,x=(px+.5-R)/R,y=(R-py-.5)/R,d2=x*x+y*y;
      if(d2>1+2/R){a[i]=0;continue}
      const dd=Math.sqrt(d2);a[i]=Math.max(0,Math.min(1,(1-dd)*R+.5));
      const z=Math.sqrt(Math.max(0,1-Math.min(1,d2))),nx=x/Math.max(1,dd),ny=y/Math.max(1,dd);
      const X=d2>1?nx:x,Y=d2>1?ny:y;
      const gy=Y*ct-z*st,gz=Y*st+z*ct;
      const lat=Math.asin(Math.max(-1,Math.min(1,gy))),lon=Math.atan2(X,gz);
      u0[i]=(lon/(2*Math.PI)+.5)*TW;vy[i]=Math.min(TH-1,Math.max(0,((.5-lat/Math.PI)*TH)|0));
      const ndl=X*lx+Y*ly+z*lz;
      sh[i]=.05+.95*sm(-.18,.55,ndl);
      const rz=2*ndl*z-lz;sp[i]=Math.pow(Math.max(0,rz),36)*.75;
      rim[i]=Math.pow(1-z,2.6);
    }
    return caches[D]={u0,vy,sh,sp,rim,a,img:null,cv:null};
  }
  function sphere(D,rot,crot){
    const c=cache(D);
    if(!c.cv){c.cv=document.createElement('canvas');c.cv.width=c.cv.height=D;c.img=c.cv.getContext('2d').createImageData(D,D)}
    const o=c.img.data,N=D*D,off=rot%TW,coff=crot%TW;
    for(let i=0;i<N;i++){
      const al=c.a[i];if(!al){o[i*4+3]=0;continue}
      let r,g,b;
      if(tex){
        const v=c.vy[i],u=((c.u0[i]+off)%TW+TW)%TW|0,k=v*TW+u,uc=((c.u0[i]+coff)%TW+TW)%TW|0,ca=cld[v*TW+uc]/255;
        r=tex[k*3];g=tex[k*3+1];b=tex[k*3+2];
        r+= (245-r)*ca;g+=(248-g)*ca;b+=(255-b)*ca;
        const s=c.sh[i];r*=s;g*=s;b*=s;
        if(!isL[k]){const p=c.sp[i]*(1-ca);r+=255*p;g+=240*p;b+=220*p}
      }else{const s=c.sh[i];r=20*s;g=70*s;b=130*s}
      const rm=c.rim[i]*(.35+.65*c.sh[i]);
      r+= (110-r)*rm*.75;g+=(170-g)*rm*.75;b+=(255-b)*rm*.85;
      o[i*4]=r;o[i*4+1]=g;o[i*4+2]=b;o[i*4+3]=al*255;
    }
    c.cv.getContext('2d').putImageData(c.img,0,0);
    return c.cv;
  }

  /* flags */
  const FL={
    RS:{h:['#c6363c','#0c4076','#ffffff']},EE:{h:['#0072ce','#000000','#ffffff']},LV:{h:['#9e3039','#9e3039','#ffffff','#9e3039','#9e3039']},LT:{h:['#fdb913','#006a44','#c1272d']},PL:{h:['#ffffff','#dc143c']},
    DE:{h:['#000000','#dd0000','#ffce00']},FR:{v:['#0055a4','#ffffff','#ef4135']},IT:{v:['#009246','#ffffff','#ce2b37']},IE:{v:['#169b62','#ffffff','#ff883e']},BE:{v:['#000000','#fdda24','#ef3340']},
    NL:{h:['#ae1c28','#ffffff','#21468b']},AT:{h:['#c8102e','#ffffff','#c8102e']},HU:{h:['#ce2939','#ffffff','#477050']},UA:{h:['#0057b7','#ffd700']},ES:{h:['#aa151b','#f1bf00','#f1bf00','#aa151b']},
    FI:{x:['#ffffff','#002f6c']},SE:{x:['#006aa7','#fecc00']},DK:{x:['#c8102e','#ffffff']},NO:{x:['#ba0c2f','#ffffff','#00205b']},JP:{d:['#ffffff','#bc002d']},CH:{c:['#da291c','#ffffff']},GR:{gr:1}
  };
  const ORDER=['RS','EE','FR','LV','IT','LT','DE','PL','SE','JP','FI','ES','DK','NL','GR','IE','NO','AT','CH','UA','BE','HU'];
  const fimg={};
  function flagImg(code){
    if(fimg[code])return fimg[code];
    const W=96,H=64,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),f=FL[code];
    if(f.h)f.h.forEach((col,i,a)=>{g.fillStyle=col;g.fillRect(0,Math.floor(i*H/a.length),W,Math.ceil(H/a.length)+1)});
    if(f.v)f.v.forEach((col,i,a)=>{g.fillStyle=col;g.fillRect(Math.floor(i*W/a.length),0,Math.ceil(W/a.length)+1,H)});
    if(f.x){g.fillStyle=f.x[0];g.fillRect(0,0,W,H);const t=H*.24;g.fillStyle=f.x[1];g.fillRect(W*.3,0,t,H);g.fillRect(0,(H-t)/2,W,t);
      if(f.x[2]){const t2=t*.5;g.fillStyle=f.x[2];g.fillRect(W*.3+t/4,0,t2,H);g.fillRect(0,(H-t2)/2,W,t2)}}
    if(f.d){g.fillStyle=f.d[0];g.fillRect(0,0,W,H);g.fillStyle=f.d[1];g.beginPath();g.arc(W/2,H/2,H*.3,0,7);g.fill()}
    if(f.c){g.fillStyle=f.c[0];g.fillRect(0,0,W,H);g.fillStyle=f.c[1];const s=H*.16;g.fillRect(W/2-s/2,H*.2,s,H*.6);g.fillRect(W/2-H*.3,H/2-s/2,H*.6,s)}
    if(f.gr){for(let i=0;i<9;i++){g.fillStyle=i%2?'#ffffff':'#0d5eaf';g.fillRect(0,i*H/9,W,H/9+1)}const q=H*5/9;g.fillStyle='#0d5eaf';g.fillRect(0,0,q,q);g.fillStyle='#ffffff';g.fillRect(q*.4,0,q*.2,q);g.fillRect(0,q*.4,q,q*.2)}
    return fimg[code]=c;
  }
  const tmp=document.createElement('canvas');tmp.width=120;tmp.height=96;const tg=tmp.getContext('2d');
  function drawFlag(ctx,code,cx,cy,w,t,ph,alpha){
    const img=flagImg(code),W=96,H=64,cols=16,amp=7;
    tg.clearRect(0,0,120,96);
    for(let j=0;j<cols;j++){const sx=j*W/cols,k=j/cols,dy=Math.sin(t*.0042+j*.55+ph)*amp*k;tg.drawImage(img,sx,0,W/cols,H,sx+4,16+dy,W/cols+.7,H)}
    tg.globalCompositeOperation='source-atop';
    for(let j=0;j<cols;j++){const k=j/cols,sl=Math.cos(t*.0042+j*.55+ph)*k;tg.fillStyle=sl>0?`rgba(255,255,255,${sl*.28})`:`rgba(0,0,0,${-sl*.38})`;tg.fillRect(4+j*W/cols,0,W/cols+.7,96)}
    const gl=tg.createLinearGradient(0,16,0,80);gl.addColorStop(0,'rgba(255,255,255,.18)');gl.addColorStop(.5,'rgba(255,255,255,0)');gl.addColorStop(1,'rgba(0,0,0,.18)');tg.fillStyle=gl;tg.fillRect(0,0,120,96);
    tg.globalCompositeOperation='source-over';
    const s=w/W;ctx.save();ctx.globalAlpha=alpha;
    ctx.shadowColor='rgba(0,0,0,.35)';ctx.shadowBlur=w*.12;ctx.shadowOffsetY=w*.05;
    ctx.drawImage(tmp,0,0,120,96,cx-w/2-4*s,cy-48*s,120*s,96*s);
    ctx.shadowColor='transparent';
    ctx.strokeStyle='rgba(235,240,248,.9)';ctx.lineWidth=Math.max(1,w*.035);ctx.beginPath();ctx.moveTo(cx-w/2,cy-34*s);ctx.lineTo(cx-w/2,cy+40*s);ctx.stroke();
    ctx.fillStyle='#f4d36b';ctx.beginPath();ctx.arc(cx-w/2,cy-35*s,w*.04,0,7);ctx.fill();
    ctx.restore();
  }

  /* one full frame */
  function frame(ctx,W,H,t,o={}){
    const D=Math.min(560,Math.round(Math.min(W,H)*(o.scale||.5)))|1,R=D/2,cx=W/2,cy=H/2+(o.dy||0);
    if(o.bg){const g=ctx.createRadialGradient(cx,cy*.8,0,cx,cy,Math.max(W,H)*.75);g.addColorStop(0,'#14204a');g.addColorStop(.55,'#070b1f');g.addColorStop(1,'#02030a');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
      for(let i=0;i<Math.round(W*H/900);i++){const x=hash(i,7)*W,y=hash(i,9)*H,r=hash(i,3)*1.3+.2;ctx.globalAlpha=.25+.75*Math.abs(Math.sin(t*.0012+i));ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,r*(W/400),0,7);ctx.fill()}ctx.globalAlpha=1}
    const rot=t*.012,crot=t*.016;
    const codes=o.flags||ORDER,n=codes.length,rx=R*1.62,ry=rx*.3,ang=-.2,ca=Math.cos(ang),sa=Math.sin(ang),fw=R*.34;
    const items=codes.map((c,i)=>{const a=t*.00028+i*2*Math.PI/n,x=Math.cos(a)*rx,y=Math.sin(a)*ry,dep=Math.sin(a);return{c,i,x:cx+x*ca-y*sa,y:cy+x*sa+y*ca-R*.05,dep}}).sort((a,b)=>a.dep-b.dep);
    const draw=f=>drawFlag(ctx,f.c,f.x,f.y,fw*(.78+.32*(f.dep+1)/2),t,f.i,f.dep<0?.55+.45*(1+f.dep):1);
    items.filter(f=>f.dep<0).forEach(draw);
    const gl=ctx.createRadialGradient(cx,cy,R*.9,cx,cy,R*1.32);gl.addColorStop(0,'rgba(90,160,255,.55)');gl.addColorStop(.35,'rgba(70,130,255,.18)');gl.addColorStop(1,'rgba(40,90,255,0)');ctx.fillStyle=gl;ctx.beginPath();ctx.arc(cx,cy,R*1.32,0,7);ctx.fill();
    ctx.drawImage(sphere(D,rot,crot),cx-R,cy-R);
    items.filter(f=>f.dep>=0).forEach(draw);
  }

  function mount(cv,o={}){
    const ctx=cv.getContext('2d'),rm=matchMedia('(prefers-reduced-motion: reduce)').matches;let W=0,H=0,vis=true,run=true,t0=performance.now(),seed=o.t||8000;
    const size=()=>{const dpr=Math.min(2,devicePixelRatio||1);W=cv.clientWidth*dpr;H=cv.clientHeight*dpr;cv.width=W;cv.height=H};
    size();const ro=new ResizeObserver(size);ro.observe(cv);
    const io=new IntersectionObserver(e=>{vis=e[0].isIntersecting});io.observe(cv);
    ready().then(()=>{if(rm)paint(seed)});
    function paint(t){ctx.clearRect(0,0,W,H);frame(ctx,W,H,t,o)}
    function loop(now){if(!run)return;if(vis&&!document.hidden&&!rm)paint(seed+now-t0);requestAnimationFrame(loop)}
    if(rm)paint(seed);else requestAnimationFrame(loop);
    return()=>{run=false;ro.disconnect();io.disconnect()};
  }
  async function icon(size=256){
    await ready();
    const c=document.createElement('canvas');c.width=c.height=size;frame(c.getContext('2d'),size,size,9300,{scale:.52});
    return c.toDataURL('image/png');
  }
  return{ready,mount,icon,frame};
})();
