/* 만세력 엔진 (DOM 없음) — 천을 만세력·오행 이름 짓기가 함께 씁니다.
 * 이 파일을 고치면 두 페이지의 사주 계산이 함께 바뀝니다. */
const STEMS='甲乙丙丁戊己庚辛壬癸', STEMS_K='갑을병정무기경신임계';
const BRS='子丑寅卯辰巳午未申酉戌亥', BRS_K='자축인묘진사오미신유술해';
const ANIMAL=['쥐','소','호랑이','토끼','용','뱀','말','양','원숭이','닭','개','돼지'];
const EL=['목','화','토','금','수'], EL_H='木火土金水';
const BR_EL=[4,2,0,0,2,1,1,2,3,3,2,4];
const BR_MAIN=[9,5,0,1,4,2,3,5,6,7,4,8];
const UNSEONG=['장생','목욕','관대','건록','제왕','쇠','병','사','묘','절','태','양'];
const JANGSAENG=[11,6,2,9,2,9,5,0,8,3];
const GWIIN=[[1,7],[0,8],[11,9],[11,9],[1,7],[0,8],[1,7],[2,6],[5,3],[5,3]];
const SAL={0:{do:9,yeok:2,hwa:4},1:{do:6,yeok:11,hwa:1},2:{do:3,yeok:8,hwa:10},3:{do:0,yeok:5,hwa:7}};
const JEOL=['입춘','경칩','청명','입하','망종','소서','입추','백로','한로','입동','대설','소한'];
const mod=(a,n)=>((a%n)+n)%n;
const rad=x=>x*Math.PI/180;

function jdn(y,m,d){const a=Math.floor((14-m)/12),y2=y+4800-a,m2=m+12*a-3;
  return d+Math.floor((153*m2+2)/5)+365*y2+Math.floor(y2/4)-Math.floor(y2/100)+Math.floor(y2/400)-32045;}
function fromJD(jd){const z=Math.floor(jd+0.5),f=jd+0.5-z;let a=z;
  if(z>=2299161){const al=Math.floor((z-1867216.25)/36524.25);a=z+1+al-Math.floor(al/4);}
  const b=a+1524,c=Math.floor((b-122.1)/365.25),d=Math.floor(365.25*c),e=Math.floor((b-d)/30.6001);
  const day=b-d-Math.floor(30.6001*e)+f,m=e<14?e-1:e-13,y=m>2?c-4716:c-4715,dd=Math.floor(day);
  const mins=Math.min(1439,Math.round((day-dd)*1440));return {y,m,d:dd,h:Math.floor(mins/60),mi:mins%60};}
/* 태양 겉보기 황경 (Meeus 25장 저정밀식, 약 0.01°) */
function sunLon(jdTT){const T=(jdTT-2451545)/36525;
  const L0=280.46646+36000.76983*T+0.0003032*T*T, M=rad(357.52911+35999.05029*T-0.0001537*T*T);
  const C=(1.914602-0.004817*T-0.000014*T*T)*Math.sin(M)+(0.019993-0.000101*T)*Math.sin(2*M)+0.000289*Math.sin(3*M);
  const om=rad(125.04-1934.136*T);return mod(L0+C-0.00569-0.00478*Math.sin(om),360);}
function deltaT(y){const t=(y-2000);return y<1950?29: y<2005? 63.86+0.3345*t-0.060374*t*t : 62.92+0.32217*t+0.005589*t*t;}
const lonAtUT=(jd)=>sunLon(jd+deltaT(fromJD(jd).y)/86400);
function solveLon(target,jd){for(let i=0;i<40;i++){const diff=mod(target-lonAtUT(jd)+180,360)-180;jd+=diff*365.2422/360;if(Math.abs(diff)<1e-7)break;}return jd;}
const idx60=(s,b)=>{for(let i=0;i<60;i++) if(i%10===s&&i%12===b) return i;};
const pillar=(i)=>({s:i%10,b:i%12});

const DST=[[1948,6,1,9,13],[1949,4,3,9,11],[1950,4,1,9,10],[1951,5,6,9,9],[1955,5,5,9,9],[1956,5,20,9,30],
  [1957,5,5,9,22],[1958,5,4,9,21],[1959,5,3,9,20],[1960,5,1,9,18],[1987,5,10,10,11],[1988,5,8,10,9]];
function isDST(y,m,d){const r=DST.find(x=>x[0]===y);if(!r)return false;const v=m*100+d;return v>=r[1]*100+r[2]&&v<r[3]*100+r[4];}

/* 양력 순간(UT JD) → 연·월주 */
function yearMonthAt(jdUT){const lon=lonAtUT(jdUT);const c=fromJD(jdUT+9/24);
  let sy=c.y;if(c.m<=2&&lon>=270&&lon<315)sy=c.y-1;
  const yS=mod(sy-4,10),yB=mod(sy-4,12),mIdx=Math.floor(mod(lon-315,360)/30);
  return {sy,yS,yB,mIdx,mS:mod((yS%5)*2+2+mIdx,10),mB:mod(2+mIdx,12),lon};}
function monthBounds(jdUT){const ym=yearMonthAt(jdUT),pa=mod(315+30*ym.mIdx,360),na=mod(pa+30,360);
  return {prev:solveLon(pa,jdUT-mod(ym.lon-pa,360)*365.2422/360),next:solveLon(na,jdUT+mod(na-ym.lon,360)*365.2422/360),mIdx:ym.mIdx};}
const dayPillarOf=(y,m,d)=>pillar(mod(jdn(y,m,d)+49,60));

function calcChart(inp){
  const {y,m,d,hh,mm,timeKnown,lonDeg,zi,gender}=inp;
  const localMin=timeKnown?hh*60+mm:12*60, dst=timeKnown&&isDST(y,m,d);
  const jdUT=jdn(y,m,d)-0.5+localMin/1440-9/24-(dst?1/24:0);
  const ym=yearMonthAt(jdUT);
  const lonCorr=Math.round((lonDeg-135)*4);
  let cm=localMin-(dst?60:0)+(timeKnown?lonCorr:0);
  let dj=jdn(y,m,d)+Math.floor(cm/1440);cm=mod(cm,1440);
  const late=timeKnown&&cm>=23*60;
  if(late&&zi==='jo')dj+=1;
  const D=pillar(mod(dj+49,60));
  let H=null;
  if(timeKnown){const hB=Math.floor(mod(cm+60,1440)/120);const base=(late&&zi==='ya')?(D.s+1):D.s;H={s:mod((base%5)*2+hB,10),b:hB};}
  const P={hour:H,day:D,month:{s:ym.mS,b:ym.mB},year:{s:ym.yS,b:ym.yB}};
  // 대운
  const mb=monthBounds(jdUT);const yang=ym.yS%2===0,male=gender==='M';
  const forward=(yang&&male)||(!yang&&!male);
  const days=forward?mb.next-jdUT:jdUT-mb.prev, startY=days/3;
  const mp=idx60(ym.mS,ym.mB);
  const daeun=[];for(let k=1;k<=10;k++){const p=pillar(mod(mp+(forward?k:-k),60));daeun.push({...p,age:startY+10*(k-1)});}
  return {P,jdUT,sy:ym.sy,dst,lonCorr,cm,forward,days,startY,daeunNum:Math.max(1,Math.round(days/3)),daeun,
    jeolPrev:mb.prev,jeolNext:mb.next,jeolPrevName:JEOL[mb.mIdx],jeolNextName:JEOL[(mb.mIdx+1)%12],gender,birth:{y,m,d}};
}

/* 십신·운성·관계 */
function sipsin(d,o){const r=mod(Math.floor(o/2)-Math.floor(d/2),5),same=d%2===o%2;
  return [['비견','겁재'],['식신','상관'],['편재','정재'],['편관','정관'],['편인','정인']][r][same?0:1];}
const relOfEl=(dEl,el)=>mod(el-dEl,5); // 0비겁 1식상 2재 3관 4인
function unseong(s,b){const st=JANGSAENG[s];return UNSEONG[s%2===0?mod(b-st,12):mod(st-b,12)];}
const isChung=(a,b)=>Math.abs(a-b)===6, isHap=(a,b)=>(a+b)%12===1, stemHap=(a,b)=>Math.abs(a-b)===5;

function analyze(C){
  const P=C.P, ds=P.day.s, de=Math.floor(ds/2);
  const items=[];const push=(pos,kind,v,w)=>items.push({pos,kind,v,w,el:kind==='s'?Math.floor(v/2):BR_EL[v]});
  push('year','s',P.year.s,1);push('year','b',P.year.b,1);push('month','s',P.month.s,1);push('month','b',P.month.b,2);
  push('day','s',P.day.s,0);push('day','b',P.day.b,1);
  if(P.hour){push('hour','s',P.hour.s,1);push('hour','b',P.hour.b,1);}
  const counts=[0,0,0,0,0];items.forEach(i=>counts[i.el]++);
  let sup=0,tot=0;items.forEach(i=>{if(!i.w)return;tot+=i.w;const r=relOfEl(de,i.el);if(r===0||r===4)sup+=i.w;});
  const ratio=sup/tot;
  const E=r=>mod(de+r,5);
  let favor,avoid,state;
  const byCount=(arr,asc=true)=>arr.slice().sort((a,b)=>asc?counts[a]-counts[b]:counts[b]-counts[a]);
  if(ratio>=0.55){state='신강';favor=byCount([E(1),E(2),E(3)]).slice(0,2);avoid=byCount([E(4),E(0)],false);}
  else if(ratio<=0.42){state='신약';favor=byCount([E(4),E(0)]);avoid=byCount([E(2),E(3),E(1)],false).slice(0,2);}
  else{state='중화';const order=[0,1,2,3,4].sort((a,b)=>counts[a]-counts[b]);favor=order.slice(0,2);avoid=[order[4]];}
  const winter=[11,0,1].includes(P.month.b), summer=[5,6,7].includes(P.month.b);
  let johu=null;
  if(winter&&counts[1]===0)johu={el:1,txt:'한겨울에 태어났는데 불(火) 기운이 없어 사주가 차갑습니다. 따뜻한 화 기운이 조후(기후 조절)의 핵심입니다.'};
  if(summer&&counts[4]===0)johu={el:4,txt:'한여름에 태어났는데 물(水) 기운이 없어 사주가 메마릅니다. 수 기운이 조후의 핵심입니다.'};
  if(johu&&!favor.includes(johu.el)&&!avoid.includes(johu.el))favor=[favor[0],johu.el];
  const gw=GWIIN[ds], gwY=GWIIN[P.year.s];
  const salBases=[P.year.b,P.day.b];
  const salOf=b=>{const t=[];salBases.forEach(base=>{const s=SAL[base%4];if(s.do===b)t.push('도화');if(s.yeok===b)t.push('역마');if(s.hwa===b)t.push('화개');});return [...new Set(t)];};
  const ssCount={};items.forEach(i=>{if(i.pos==='day'&&i.kind==='s')return;const n=sipsin(ds,i.kind==='s'?i.v:BR_MAIN[i.v]);ssCount[n]=(ssCount[n]||0)+1;});
  return {counts,ratio,state,favor,avoid,johu,gw,gwY,salOf,ssCount,items,de};
}
