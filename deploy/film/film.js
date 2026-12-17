
'use strict';
const scenes=[
["01   /   OVERVIEW", "How Parano1d|works", "You send 7 NOID. How does the network know you can spend it, and how does the recipient get paid?", "ONE PAYMENT  /  ILLUSTRATED EXAMPLE"],
["02   /   WALLET", "Prove the right|to spend", "Your wallet makes a zero-knowledge proof for this exact payment. The spending secret stays private. The amount is public.", "7 NOID  /  AUTHORIZATION"],
["03   /   OWNERSHIP", "Why no|signature?", "An ordinary address is a hash of a 256-bit secret. The wallet proves knowledge of that secret without an elliptic-curve signature.", "THE PROOF BINDS THIS EXACT PAYMENT"],
["04   /   POST-QUANTUM DESIGN", "Two kinds of|identity", "Hash-based spending proofs aim to resist quantum attacks. Nodes use Ed25519 signatures for peer identity. A peer key cannot spend NOID.", "SECURITY DEPENDS ON PROOF ASSUMPTIONS"],
["05   /   PEER NETWORK", "Relay the|payment", "Nodes check the payment’s format, proof and possible conflicts before relaying it. The payment is still pending.", "7 NOID  /  PENDING"],
["06   /   LIVE STATE", "Where the|money goes", "A miner groups compatible payments. In this example, spending 10 NOID frees one slot. Payment and change fill two empty slots.", "PROPOSED UPDATE  /  EXAMPLE FEE"],
["07   /   TRANSACTION FORMAT", "One payment,|one ID", "Our payment fits on one page. A page holds up to eight inputs and two outputs. A larger payment can span pages and still count as one transaction.", "323 BYTES PER PAGE  /  PROOF SEPARATE"],
["08   /   BLOCK ASSEMBLY", "How a block|fills", "A miner selects compatible payments by fee rate from its pending pool. Pages, inputs and calls have limits. Miners can also build partial blocks.", "EXAMPLE  /  NO EXTRA SYSTEM PAGE"],
["09   /   BLOCK CLASSES", "Three ways to|build a block", "Miners compare Small and Native blocks and can enable Large. They choose the candidate with the most claimable fees and build one proof.", "NATIVE ALSO SUPPORTS TOKENS AND NFTs"],
["10   /   THROUGHPUT", "How fast can|payments go?", "Divide one-page payments by the 30-second target interval. These are capacity estimates. Actual rates depend on demand, block mix and timing.", "TPS  /  TRANSACTIONS PER SECOND"],
["11   /   RECURSION", "Prove the|update", "The miner proves the proposed state change. The new proof also checks the previous proof, linking the update back to the first block.", "RECURSIVE PROOF  /  HistoryStep"],
["12   /   PROOF OF WORK", "Find a winning|nonce", "Once the proof is ready, miners vary a number called a nonce until the Poseidon2b header hash falls below the target.", "30 s  /  TARGET AVERAGE BLOCK INTERVAL"],
["13   /   VALIDATION", "Check the|block", "Peers announce the header first. Nodes fetch the body and verify the recursive proof, state change and proof of work.", "INDEPENDENT VERIFICATION"],
["14   /   CHAIN SELECTION", "Which chain|wins?", "Of the valid chains that preserve finalized history, the one with the most total work wins. Here it includes your 7 NOID payment.", "MAXIMUM ROLLBACK  /  17 BLOCKS"],
["15   /   PRUNING", "The forgotten|chain", "Nodes keep headers permanently. They can drop older block bodies because proofs carry forward the history of valid updates. Others may keep copies.", "42 BLOCKS  /  STANDARD SERVING WINDOW"],
["16   /   DATA COMPARISON", "What a node|can skip", "Compare 100,000 headers at 212 bytes each with 63 payment pages per block. A new node can skip the old pages. State and proofs still add data.", "ILLUSTRATION  /  PARTIAL BYTE COUNTS"],
["17   /   SYNCHRONIZATION", "A new node|joins", "A new node checks headers, a proven snapshot and recent blocks. Skipping old execution saves work. Sync time depends on data, bandwidth and hardware.", "RECENT HISTORY  /  UP TO 18 BLOCK BODIES"],
["18   /   MOBILE NODES", "A node on|your phone", "Parano1d World\u2019s apps for iPhone, Android and Mac each run their own node. In this example, Paramo1d runs its own node on a supported Android phone.", "Parano1dWorld.com"],
["19   /   RECEIPTS", "Check the|receipt offline", "The phone combines the payment with eight sibling hashes to rebuild the transaction root. A match proves inclusion under that root.", "THE OLD BLOCK BODY IS UNNECESSARY"],
["20   /   CHAIN CHECK", "Did the 7 NOID|arrive?", "The phone checks the recipient and amount, then matches the root to its verified header at that height. Finality comes 18 blocks later.", "18 MORE BLOCKS  /  ABOUT 9 MIN AT TARGET"]
];
const canvas=document.querySelector('canvas'),c=canvas.getContext('2d',{alpha:false}),play=document.querySelector('#play'),steps=document.querySelector('#steps'),clock=document.querySelector('time');
const PI=Math.PI,T=2*PI,{sin,cos,sqrt,abs,floor}=Math,G='#a5ff63',M='#40ffcd',V='#af90ff',B='#65cfff',W='#f1ffff',D='#040910';
const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>(x=clamp(x),x*x*(3-2*x)),mix=(a,b,t)=>a+(b-a)*t,lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
let seed=18;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function ctx(x,y,s=1,a=1){c.save();c.translate(x,y);c.scale(s,s);c.globalAlpha*=clamp(a)}
function end(){c.restore()}
function path(p){c.beginPath();for(let i=0;i<p.length;i++)c[i?'lineTo':'moveTo'](...p[i])}
function line(p,col,width=1,a=1){let old=c.globalAlpha;c.globalAlpha*=clamp(a);path(p);c.strokeStyle=col;c.lineWidth=width;c.stroke();c.globalAlpha=old}
function poly(p,col){path(p);c.closePath();c.fillStyle=col;c.fill()}
function dot(x,y,r,col){c.beginPath();c.arc(x,y,r,0,T);c.fillStyle=col;c.fill()}
function grad(x,y,u,v,...cols){let g=c.createLinearGradient(x,y,u,v);cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));return g}
const sprites={};
function glow(x,y,r,col,a=1,h=r){
 if(!sprites[col]){let e=document.createElement('canvas');e.width=e.height=384;let g=e.getContext('2d'),f=g.createRadialGradient(192,192,0,192,192,192);['ff','90','48','20','0c','03','00'].forEach((v,i)=>f.addColorStop(i/6,col+v));g.fillStyle=f;g.fillRect(0,0,384,384);sprites[col]=e}
 let old=c.globalAlpha;c.globalAlpha*=clamp(a);c.drawImage(sprites[col],x-r,y-h,2*r,2*h);c.globalAlpha=old
}
function spark(x,y,r,col){glow(x,y,r*7,col,.78);dot(x,y,r,col);dot(x,y,r*.54,W)}
function flare(x,y,r,col){glow(x,y,r,col,.6,r*.038);glow(x,y,r*.35,col,.4);glow(x,y,r*.06,W,.97)}
function txt(s,x,y,size,color=W,font='Mono',align='center',space=0){c.fillStyle=color;c.font=size+'px '+font;c.textAlign=align;c.letterSpacing=space+'px';c.fillText(s,x,y)}
function oval(x,y,r,h,rot,col,a,w=1,start=0,len=T){ctx(x,y,1,a);c.rotate(rot);c.beginPath();c.ellipse(0,0,r,h,0,start,start+len);c.strokeStyle=col;c.lineWidth=w;c.stroke();end()}
function pulse(p,q,t,col,r=4){
 if(t<=0||t>=1)return;let a=lerp(p,q,t),b=lerp(p,q,Math.max(0,t-.27));line([b,a],grad(...b,...a,col+'00',col),r*.75);spark(...a,r,col)
}
const dust=Array.from({length:1050},()=>[rand()*1840-920,rand()*1580-790,rand(),rand()*T]);
function sky(t){
 c.fillStyle=D;c.fillRect(-1200,-1000,2400,2000);
 glow(130,-140,940,'#145e64',.55);glow(-250,230,740,'#392570',.44);glow(310,370,700,'#0e4237',.38);
 for(let [x,y,z,k] of dust){c.globalAlpha=.16+z*.48*(.6+.4*sin(k+t*.83));c.fillStyle=z>.85?M:W;c.fillRect(x+14*sin(.18*t+k),y+18*cos(.18*t+k),z*2+.3,z*2+.3)}c.globalAlpha=1;
 for(let i=0;i<12;i++){
 let p=[];for(let j=0;j<=96;j++){let x=j*14-680;p.push([x,142+73*sin(x*.006+t*.4+i*.091)-.28*x+6*i])}
 line(p,i%4?B:M,1.1,.07);
 for(let j=1;j<96;j+=4){let [x,y]=p[j];c.globalAlpha=.32+.24*sin(j+t*.7+i*.36);dot(x,y,1.18,i%3?B:M)}
 c.globalAlpha=1
 }
 for(let i=0;i<18;i++)oval(80,10,530+i*15,275+i*9,-.51,i%3?B:V,.054,1)
}
function orbit(t,r=320){
 for(let j=0;j<3;j++){
 let rot=-.45+j*.39,r1=r+j*24,h=r*(.44+j*.06),k=t*(.39+j*.13)+j*2.1,col=[M,V,G][j];
 oval(0,0,r1,h,rot,col,.24);oval(0,0,r1,h,rot,col,.73,1.7,k-.53,.53);
 ctx(0,0);c.rotate(rot);spark(r1*cos(k),h*sin(k),3.7,col);end()
 }
}
const ink={};
function texture(col,side){
 let key=col+side;if(ink[key])return ink[key];
 let e=document.createElement('canvas');e.width=e.height=512;let g=e.getContext('2d');
 let f=g.createLinearGradient(0,0,340,540);
 [col+(side==0?'ac':'63'),'#09172aa6',col+'24','#061321a6',col+'80'].forEach((v,i)=>f.addColorStop(i/4,v));g.fillStyle=f;g.fillRect(0,0,512,512);
 g.lineWidth=1.5;g.strokeStyle=col+'39';
 for(let i=0;i<16;i++){g.strokeRect(0,i*32,512,32);g.strokeRect(i*32,0,32,512)}
 for(let i=0;i<185;i++){let x=floor(rand()*32)*16,y=floor(rand()*32)*16;g.fillStyle=col+(rand()<.09?'9b':'27');g.fillRect(x,y,rand()<.7?5:14,5)}
 for(let j=0;j<4;j++){
 g.translate(512,0);g.rotate(PI/2);g.strokeStyle=col+'a8';g.lineWidth=2;
 for(let i=0;i<6;i++){let y=27+i*8,x=52+rand()*138;g.beginPath();g.moveTo(20,y);g.lineTo(x,y);g.lineTo(x+32,y+32);g.stroke();g.fillStyle=W;g.fillRect(x+30,y+30,5,5)}
 g.fillStyle=col;g.fillRect(0,0,105,6);g.fillRect(0,0,6,105);for(let i=0;i<17;i++)g.fillRect(260+i*9,12,4,12)
 }
 ink[key]=e;return e
}
function cube(x,y,s,ang,col=M,tilt=.43,explode=0){
 ctx(x,y);let u=[cos(ang)*s,sin(ang)*s*sin(tilt)],v=[-sin(ang)*s,cos(ang)*s*sin(tilt)],h=s*cos(tilt);
 let P=(a,b,z)=>[u[0]*a+v[0]*b,u[1]*a+v[1]*b-z*h];
 const layer=z=>[P(-.5,-.5,z),P(.5,-.5,z),P(.5,.5,z),P(-.5,.5,z)];
 let top=layer(.5),bot=layer(-.5);
 glow(0,0,s*1.44,col,.32);
 poly(bot,'#081622');line([...bot,bot[0]],col,1.2,.74);
 for(let i=0;i<4;i++)line([top[i],bot[i]],col,1,.6);
 for(let k=-2;k<=2;k++){let l=layer(k*.155).map(([x,y])=>[x*.78,(y+h*k*.155)*.78-h*k*.155]);poly(l,col+'16');line([...l,l[0]],col,1.1,.52)}
 glow(0,0,s*.55,col,.96);glow(0,0,s*.26,W,.95);
 for(let i=0;i<3;i++){
 let a=i==0?top[0]:top[i],b=i==0?top[1]:top[i+1],d=i==0?top[3]:bot[i],e=i==0?top[2]:bot[i+1];
 ctx(i==1?explode:i==2?-explode:0,i==0?-explode:0);
 c.save();c.transform((b[0]-a[0])/512,(b[1]-a[1])/512,(d[0]-a[0])/512,(d[1]-a[1])/512,...a);c.drawImage(texture(col,i),0,0);
 if(s>77){
 let offset=270+520*sin(ang*4.2+i*.68);
 c.fillStyle=grad(offset-156,10,offset+160,100,'#ffffff00','#eaffff0c','#eaffff4a','#ffffff09','#ffffff00');c.fillRect(0,0,512,512);
 c.fillStyle=grad(0,0,0,512,'#eaffff34','#ffffff00','#03091940',col+'25');c.fillRect(0,0,512,512);
 }
 c.restore();
 let frame=[a,b,e,d,a];line(frame,col,s*.026,.22);line(frame,col,Math.max(1.25,s*.007),.94);line([a,b],W,1.25,.84);
 if(s>86){let mid=lerp(a,e,.5);line(frame.map(p=>lerp(p,mid,.055)),W,1,.45);for(let p of frame.slice(0,4))line([lerp(p,mid,.09),lerp(p,mid,.17)],W,1.3,.8)}
 end()
 }
 flare(...top[2],s*.8,col);if(s>100)flare(...top[3],s*.48,W);end()
}
function tag(s,x,y,col=M){let w=s.length*13+26;ctx(x,y);poly([[-w/2,-19],[w/2,-19],[w/2,19],[-w/2,19]],'#06141de8');line([[-w/2,-19],[-w/2,19]],col,3);txt(s,0,7,21,col);end()}
function hero(t){
 ctx(0,-12,.94+.08*cos(t*.52));chain(t);end();
 
 for(let i=0;i<16;i++){let k=i*T/16+t*.31;let x=295*cos(k),y=195*sin(k);pulse([x,y],[0,0],(t-i*.075-1.2)/2.5,G,2.7)}
 ctx(0,0,1,.92);tag('7 NOID',0,247,G);end()
}
function chain(t){
 orbit(t,345);
 for(let i=-2;i<2;i++){
 let p=[i*245,-i*82],q=[p[0]+245,p[1]-82];
 for(let k=-2;k<=2;k++){let a=[p[0],p[1]+k*10],b=[q[0],q[1]+k*10];line([a,b],M,1.3,.52);pulse(a,b,(t*.63+k*.12+2)%1,k%2?M:G,3)}
 }
 for(let i=2;i>=-2;i--){let j=abs(i);ctx(245*i,-82*i+sin(t*.9+i)*10,1,[1,.91,.22][j]);cube(0,0,[222,110,62][j],.76+.32*sin(t*.58+i),j?B:M,.46+.08*cos(t*.64));end()}
}
function wallet(t){
 let f=ease((t-1.6)/2.8),x=-136-42*f;
 ctx(x,0);for(let i=0;i<8;i++){let r=128+i*10;oval(0,0,r,r,0,i%3?M:V,.31,i==4?3:1,t*(i%2?.34:-.31)+i,4.7)}
 for(let i=0;i<96;i++){let a=i*T/96+t*.1,r=i%8?180:169;line([[r*cos(a),r*sin(a)],[188*cos(a),188*sin(a)]],M,2,.7)}
 glow(0,0,200,M,.45);
 for(let j=0;j<21;j++){
 let r=9+j*4.85,p=[];for(let i=0;i<=84;i++){let a=i*T/84-.72;let X=r*cos(a),Y=r*sin(a);p.push([X*cos(j*.24)-Y*.50*sin(j*.24),Y*.50*cos(j*.24)+X*sin(j*.24)])}
 line(p.slice(0,28+j%6*5),j%3?M:W,2.1,.85);line(p.slice(33+j%6*5),M,2.3,.9)
 }end();
 for(let i=0;i<36;i++){let k=i*.54,u=clamp((t-1.1-(i%10)*.13)/2.45),a=[x+111,78*sin(k)],b=[226+sin(k)*53,60*cos(k)];if(u>0&&u<1){let p=lerp(a,b,u);p[1]+=sin(u*PI)*sin(k)*39;spark(...p,2.8,G)}}
 ctx(230,0,.32+.68*f,.15+.85*f);cube(0,0,137,.78+.3*sin(t*.8),G);end();
 tag('LOCAL SECRET',x,244,M);if(f>.36)tag('SPEND PROOF',230,244,G);if(f>.8)flare(229,0,185,G)
}
const pts=Array.from({length:164},(_,i)=>{let y=(i+.5)/82-1,r=sqrt(1-y*y),a=i*2.399963;return [r*cos(a),y,r*sin(a)]});
const links=[];pts.forEach((p,i)=>pts.slice(0,i).forEach((q,j)=>{if(Math.hypot(...p.map((v,k)=>v-q[k]))<.354)links.push([i,j])}));
function network(t,block){
 let r=270,a=-t*.152+.84,source=85;
 let nodes=pts.map(([x,y,z],i)=>{let X=x*cos(a)-z*sin(a),Z=z*cos(a)+x*sin(a),d=Math.acos(clamp((x*pts[source][0]+y*pts[source][1]+z*pts[source][2]+1)/2)*2-1);return {p:[X*r,y*r],z:Z,delay:d*1.94}});
 let col=block?V:M;
 glow(0,0,437,col,.34);dot(0,0,r,'#051324');oval(0,0,r,r,0,col,.8,2);
 for(let i=0;i<7;i++)oval(0,0,r+i*2,r+i*2,0,col,.11,2);
 orbit(t,372);
 for(let [i,j] of links){
 let m=nodes[i],n=nodes[j];if(m.delay>n.delay)[m,n]=[n,m];
 let alpha=.12+.8*clamp((m.z+n.z)*.46+.16);
 ctx(0,0,1,alpha);let u=(t-.48-m.delay)/(.13+n.delay-m.delay);
 line([m.p,n.p],u>1?col:B,u>1?1.55:1.1,u>1?.8:.52);pulse(m.p,n.p,u,G,3.8);
 if(block)pulse(m.p,n.p,u-1.5,B,2.6);end()
 }
 nodes.sort((m,n)=>m.z-n.z);
 for(let {p,z,delay} of nodes){let u=ease((t-delay-.48)*3);ctx(...p,1,.13+.87*clamp(z+.23));spark(0,0,2.2+u*3.1+(delay<.1?4:0),u?G:col);if(u>0&&u<1)oval(0,0,22*u,22*u,0,G,1-u,2);end()}
 if(block){for(let i=0;i<3;i++){let k=t*.28+T*i/3;let x=346*cos(k),y=247*sin(k);cube(x,y,66,.66+.26*cos(k),t>2+i?G:V);if(t>2+i){ctx(x,y);dot(26,35,16,G);line([[18,35],[24,41],[34,29]],D,3);end()}}}
 else {let p=nodes.find(v=>v.delay<.1);if(p)flare(...p.p,150,G)}
}
function slots(t){
 const phase=ease((t-2.2)/2.6),a=.68+.13*sin(t*.71);
 function cell(x,y,size,col,f){
 ctx(x,y);
 for(let j=0;j<3;j++){
 let q=size*(.81+j*.094),k=12*j;
 let p=[[-q,k],[0,k+q*.45],[q,k],[0,k-q*.45],[-q,k]];
 poly(p,col+'0e');line(p,col,1.8,.77-j*.21)}
 if(f>.002){ctx(0,-size*.46*f,f,f);cube(0,0,size*.9,a,col);end()}
 end()}
 let p=[-219,-7],q=[191,-127],r=[191,156];
 for(let dest of [q,r]){
 let col=dest==q?G:B;
 for(let j=-1;j<2;j++){let A=[p[0],p[1]+j*9],D=[dest[0],dest[1]+j*9];line([A,D],col,2,.48);pulse(A,D,(t-1.3-j*.17)/3.15,col,4)}
 }
 cell(...p,131,V,1-phase);cell(...q,106,G,phase);cell(...r,87,B,phase);
 tag('INPUT  /  10 NOID',-222,-224,V);
 tag(phase>.65?'SLOT FREED':'SPENDABLE',-222,117,V);
 tag('RECIPIENT  /  7 NOID',190,-284,G);
 tag('CHANGE  /  2.97 NOID',192,261,B);
 tag('FEE  /  0.03 NOID',-222,261,W);
}
function validation(t){
 let lock=ease((t-5.3)/1.32);
 let center=-155+155*lock*lock*lock;
 ctx(center,0,1-.23*sin(PI*lock));
 for(let i=0;i<3;i++){
 let k=i-1,y=k*(169-91*lock),col=[B,M,V][i],visible=i===0?1:ease((t-1-i*.52)/.84);
 ctx(0,y,1,visible*(1-ease(lock*1.6)));
 for(let j=3;j>=0;j--){
 let r=171-j*3,h=66-j*2,y=j*9;
 let a=[[-r,y],[0,y+h],[r,y],[0,y-h],[-r,y]];
 poly(a,'#081824');poly(a,col+'2a');line(a,col,2,.94);
 if(j==0){for(let u=-4;u<=4;u++){let x=u*r/10,v=u*h/10;
 line([[x-r*.45,v+h*.45],[x+r*.45,v-h*.45]],col,1,.62);
 line([[x-r*.45,-v-h*.45],[x+r*.45,-v+h*.45]],col,1,.52)}
 glow(0,0,107,col,.67,45);flare(0,0,127,col)}
 }
 let ok=t>3.7+.46*i;
 line([[151,0],[218,0],[245,-24],[291,-24]],col,2);
 tag(['HEADER','BLOCK BODY','RECURSIVE PROOF'][i],405,-24,col);
 if(ok){dot(239,-18,16,G);line([[231,-18],[237,-12],[247,-24]],D,3)}
 end()
 }
 if(lock){ctx(0,0,.64+.36*lock,lock);orbit(t,302);cube(0,0,207,.7+.18*sin(t),G);tag('BLOCK VERIFIED',0,260,G);end()}
 end()
}
function proof(t){
 let f=ease((t-2)/2.7),g=ease((t-4)/2);
 orbit(t,342);
 for(let j of [-1,1]){let x=j*(218-218*f),col=j<0?V:B;
 ctx(x,0,1-f*.87,1-g);cube(0,0,121,.78+.21*sin(t+j),col);end();
 if(f<.95){ctx(0,0,1,1-f);tag(j<0?'PRIOR PROOF':'STATE CHANGE',218*j,162,col);end()}
}
 ctx(0,0,.2+g*.8,g);cube(0,0,211,.62+.24*sin(t),M,.51,75*(1-g));tag('NEW PROOF',0,230,M);end();
 glow(0,0,420,G,4*f*(1-f));if(f>.8&&g<1){ctx(0,0,1,1-g);flare(0,0,453,W);end()}
}
function mining(t){
 const found=t>=5.45,col=found?G:M;
 ctx(0,-51);for(let i=0;i<128;i++){let k=T*i/128+t*.12,l=i%8?233:218;line([[l*cos(k),l*sin(k)],[239*cos(k),239*sin(k)]],i%8?col:W,2,.65)}
 for(let j=0;j<5;j++)oval(0,0,248+j*6,248+j*6,0,j%2?V:col,.78,2,(j+1)*1.25+(j%2?-1:1)*Math.min(t,5.45)*1.7,.96);
 cube(0,0,183,.8+.32*sin(t*.82),col,.48,18*(1-ease(t/3)));
 if(!found){let y=148*sin(t*3);flare(0,y,275,M);line([[-188,y],[188,y]],M,1.6)}
 else{ctx(0,0,1,1-ease(t-5.45));flare(0,0,475,G);end()}end();
 tag(found?'HASH < TARGET   /   MATCH':'NONCE   +'+String(floor(t*113)).padStart(4,'0'),0,267,col)
}
function fork(t){
 let a=[-357,66],b=[-186,11],m=[0,-74],n=[177,-122],o=[342,-176],p=[6,148],q=[190,99],fade=ease((t-4.9)/1.35);
 for(let [x,y,s,col] of [[a,b,0,M],[b,m,.7,G],[b,p,1,V],[m,n,2,G],[p,q,2.3,V],[n,o,3.8,G]]){
 let f=ease((t-s)/.93);ctx(0,0,1,col===V?1-.67*fade:1);line([x,lerp(x,y,f)],col,3);pulse(x,y,(t-s)%1,col);end()}
 for(let [v,s,col] of [[a,-1,M],[b,-1,M],[m,.7,G],[p,1,V],[n,2,G],[q,2.3,V],[o,3.8,G]]){
 let f=ease((t-s)/.93);if(f){ctx(...v,f,col===V?1-.68*fade:1);cube(0,0,86,.74+.16*sin(t),col);end()}}
 tag('COMMON HISTORY',-201,-145,M);tag('EQUAL WORK PER BLOCK IN THIS EXAMPLE',0,308,W);if(fade){ctx(0,0,1,fade);tag('3 WORK UNITS',196,-269,G);tag('2 WORK UNITS',155,241,V);end()}
}
function sync(t){
 let f=ease((t-2.6)/3.3);
 ctx(0,0,.92);
 for(let i=0;i<18;i++){
 let k=T*i/18+t*.16,x=339*cos(k),y=220*sin(k);
 line([[x,y],[0,0]],B,1,.28);
 pulse([x,y],[0,0],(t-i*.11-1.6)/2.8,G,3.8);
 cube(x,y,36,.72+.24*sin(k),i%2?M:B)
 }
 cube(0,0,124+35*f,.76+.34*sin(t*.58),f>.88?G:M,.48,40*(1-f));
 end();
 tag(t<2.6?'01   CHECK HEADERS':t<5.4?'02   VERIFY SNAPSHOT + PROOF':t<7.6?'03   CHECK TIP PROOF + BLOCKS':'NODE IN SYNC',0,288,t>7.6?G:M);
}
for(let col of [M,B,G,V])for(let side=0;side<3;side++)texture(col,side);
function signature(t){
 let x=-225;orbit(t,316);
 for(let i=0;i<16;i++)for(let j=0;j<16;j++){
 let a=x+(j-7.5)*12,b=(i-7.5)*12;
 ctx(a,b,1,.29+.69*(.5+.5*sin(i*8+j*4.44+t*1.1)));c.fillStyle=M;c.fillRect(-4,-4,8,8);end()
 }
 for(let i=0;i<9;i++){
 let a=[-130,(i-4)*21],b=[161,(i-4)*8];line([a,b],B,1.3,.5);pulse(a,b,(i*.1+t*.55)%1,G,3)}
 cube(225,0,120,.7+.27*sin(t),G);tag('256-BIT SECRET',x,211,M);tag('OWNER ADDRESS',225,211,G);tag('Poseidon2b',8,-140,B)
}
function quantum(t){
 for(let side of [-1,1]){
 let col=side<0?G:V;ctx(side*201,0);glow(0,0,252,col,.27);
 for(let j=0;j<3;j++)oval(0,0,145+j*7,145+j*7,0,col,.6,1.6,j*2+t*.38,1.8);
 if(side<0){for(let i=0;i<12;i++)oval(0,0,121,45,i*PI/12+t*.28,col,.67,1.6);spark(0,0,9,G)}
 else{let p=Array.from({length:6},(_,i)=>[105*cos(i*T/6+t*.21),105*sin(i*T/6+t*.21)]);for(let i=0;i<6;i++){let b=p[(i+2)%6];line([p[i],b],V,2,.8);pulse(p[i],b,(i*.23+t*.46)%1,V);spark(...p[i],7,V)}}
 tag(side<0?'SPENDING PROOF':'PEER IDENTITY',0,-232,col);
 txt(side<0?'Zero knowledge':'Ed25519',0,228,34,W,'Display');end()}
}
function pages(t){
 let f=ease((t-1.6)/3);
 for(let i=2;i>=0;i--){
 ctx(-12,0,1,1);if(i){end();continue}
 let p=[[-284,-138],[252,-138],[284,-106],[284,138],[-284,138],[-284,-138]];
 poly(p,'#081d2b');line(p,B,2.1);txt('Tx8x2     /     323 BYTES',-244,-80,24,W,'Mono','left');
 for(let k=0;k<8;k++){let x=-215+k*40;dot(x,5,13,'#244458');if(k===0)spark(x,5,12,V)}
 line([[112,-30],[112,72]],B,1,.6);
 for(let k=0;k<2;k++){dot(172+k*56,5,16,'#244458');if(f>0)spark(172+k*56,5,14*f,k?B:G)}
 txt('1 OF 8 INPUTS',-78,88,23,V);txt('2 OUTPUTS',198,88,19,G);end()}
 tag('7 NOID + CHANGE  /  ONE PAGE',0,254,M)
}
function fill(t){
 let n=Math.min(63,1+floor(63*ease((t-.45)/6.7)));
 ctx(0,-29);let pos=i=>[(i%9-4)*63,(floor(i/9)-3)*54];
 for(let i=0;i<63;i++){
 let [x,y]=pos(i);
 ctx(x,y);let p=[[-26,-22],[26,-22],[26,22],[-26,22],[-26,-22]];
 let col=i===0?G:M;
 poly(p,i<n?col+'33':'#101e2b');line(p,i<n?col:'#3a586a',1.8);
 if(i<n){if(i===0){glow(0,0,62,G,.65);txt('7',0,10,29,W,'Display')}else{line([[-15,-7],[14,-7]],col,3);line([[-15,4],[4,4]],col,2);dot(15,9,3,W)}}
 end()}
 if(n<63){let [x,y]=pos(n);flare(x,y,126,G)}
 end();
 txt(String(n).padStart(2,'0')+' / 63 PAGES',0,246,43,W,'Display');
 tag('SMALL  /  ONE PAGE EACH',0,-291,M)
}
function bars(t,rate){
 let data=rate?[['SMALL',63,G],['LARGE',206,M]]:[['SMALL',63,G],['NATIVE',63,V],['LARGE',206,M]];
 data.forEach(([s,n,col],i)=>{
 let y=(i-(data.length-1)/2)*(rate?236:180),f=ease((t-.45-i*.58)/2.6);
 txt(s,-318,y-21,31,col,'Mono','left');txt(rate?(n/30).toFixed(2)+' TPS':n+' PAGES',316,y-19,rate?53:39,W,'Display','right');
 c.fillStyle='#192e38';c.fillRect(-318,y+7,636,18);
 let w=636*f*n/206;c.fillStyle=grad(-318,y,318,y,col+'77',col);c.fillRect(-318,y+7,w,18);flare(-318+w,y+16,72,col);
 if(rate)txt(n+' PAYMENTS  /  30 SECONDS',-318,y+71,23,'#bbd6e0','Mono','left');
 });
 tag(rate?'FULL BLOCKS  /  ONE PAGE PER PAYMENT':'504 LIVE INPUTS  /  63 CALLS MAX',0,291,B)
}
function forgotten(t){
 let k=ease((t-.7)/5.5);
 for(let i=0;i<7;i++){
 let x=(i-3)*104,y=-131,f=1-ease((k*6-i)/1.8);
 if(i)line([[x-100,y],[x,y]],M,2);
 spark(x,y,7,M);ctx(x,y+128+60*(1-f),1,f);
 line([[0,-115],[0,-40]],V,1.5);cube(0,0,59,.72+.22*sin(t+i),V);end();
 for(let j=0;j<44;j++){let v=k*6-i-j/44;if(v>0&&v<1){ctx(x+44*sin(j*4.1)+v*22,y+115+v*134+29*cos(j),1,1-v);dot(0,0,2,V);end()}}
 }
 tag('PERMANENT HEADERS',0,-222,M);tag('OLDER BODIES CAN BE PRUNED',0,241,V)
}
function volume(t){
 let f=ease((t-.4)/4);
 for(let i=0;i<100;i++){
 let x=(i%20-9.5)*31,y=floor(i/20)*27-204;
 ctx(x,y,1,i<100*f?1:.13);c.fillStyle=V+'bf';c.fillRect(-13,-10,26,20);line([[ -10,-7],[10,-7]],W,1,.8);end()}
 txt('2,034.9 MB',-306,-4,46,W,'Display','left');txt('USER PAGES',310,-8,24,V,'Mono','right');
 line([[-310,62],[310,62]],B,1,.5);
 c.fillStyle=M;c.fillRect(-308,125,616*21.2/2034.9*f,22);flare(-305,136,68,M);
 txt('21.2 MB',-306,218,46,W,'Display','left');txt('HEADERS',310,214,24,M,'Mono','right');
 tag('100,000 BLOCKS  /  63 PAGES EACH',0,-289,W)
}
function phone(t,final){
 ctx(-190,0);glow(0,0,344,B,.33);
 for(let i=6;i>=0;i--){c.beginPath();c.roundRect(-123+i,-243+i,246,486,38);c.fillStyle=i?'#1f374a':'#05121d';c.fill();c.strokeStyle=i?'#608496':W;c.lineWidth=2;c.stroke()}
 line([[-25,-219],[25,-219]],B,5,.53);line([[-40,217],[40,217]],W,3,.6);
 txt(final?'PAYMENT':'LOCAL NODE',0,-158,22,M);
 if(final){txt('7 NOID',0,-80,46,W,'Display');let f=ease((t-4)/.8);oval(0,14,54,54,0,G,.9,4,-PI/2,T*f);
 if(f>.9)line([[-25,12],[-4,32],[30,-5]],G,7);
 txt(f>.95?'INCLUDED':'CHECKING',0,148,22,f>.95?G:B)}
 else{ctx(0,-5,.34);network(t,false);end();txt('PARAMO1D',0,160,22,W)}
 end();
 for(let i=0;i<3;i++){let y=i*161-161,col=[M,B,G][i],s=(final?['RECEIPT ROOT','CHAIN HEADER','ROOT MATCH'] :['AUTHORIZE','HELPER RELAY','RECEIPT'])[i];
 let p=[-56,y],q=[84,y];line([p,q],col,1,.6);
 let u=clamp((t-i*1.42-.4)/1.78);pulse(...(i===0&&!final?[p,q]:[q,p]),u,col,4);
 ctx(94,y,1,.5+.5*u);tag(s,112,0,col);end()}
}
function receipt(t){
 let n=clamp((t-.4)/6)*8;
 for(let j=0;j<=8;j++){
 let y=236-58*j,x=j%2?34:-34,col=n>=j?G:B;
 if(j<8){let p=[x,y],q=[-x,y-58],b=[x>0?-180:180,y];line([p,q],col,2);line([b,q],V,2,.8);pulse(p,q,n-j,M);pulse(b,q,n-j,V);spark(...b,5,V)}
 spark(x,y,7,col)}
 tag('PAYMENT',-210,242,G);tag('ROOT',-176,-241,M);
 for(let i=0;i<8;i++)txt(String(i+1),267,211-i*58,24,n>=i+1?G:B);
 tag('8 MERKLE LEVELS',0,-306,W)
}

const art=[hero,wallet,signature,quantum,t=>network(t,false),slots,pages,fill,t=>bars(t,false),t=>bars(t,true),proof,mining,validation,fork,forgotten,volume,sync,t=>phone(t,false),receipt,t=>phone(t,true)];
let portrait=false,S=10,L=S*scenes.length,now=0,run=!matchMedia('(prefers-reduced-motion: reduce)').matches,seen=true,last=0;
const notes=[
['A payment in context','The film follows a hypothetical 7 NOID payment. The lights, nonce counter, peer layout and time scale are illustrative. No live chain data or wallet connection is required.','architecture/overview'],
['What stays private','The wallet creates a fresh authorization proof for this transaction. It hides the spending secret. Addresses, amounts, fees and references to prior outputs are public. The miner separately proves the inputs are still spendable.','concepts/signatureless-ownership'],
['A hash in place of a public key','The wallet derives an owner secret for each address. Poseidon2b hashes that secret into the address. The proof binds the owner to the complete payment ID. Changing an output or fee invalidates the authorization. Ordinary spends use no elliptic-curve signature.','concepts/signatureless-ownership'],
['The quantum security boundary','A sufficiently capable quantum computer running Shor’s algorithm could undermine elliptic-curve signatures. Ordinary Parano1d spending avoids that assumption. It relies on Poseidon2b and a proof system using binary-field arithmetic, including FROST-GKR and FRI-Binius. The project’s Category 1 assessment is conditional. It carries no NIST certification. Ed25519 still authenticates network peers and has no spending authority.','protocol/security-model'],
['Pending is a local decision','Each node applies its own admission policy and checks authorization and conflicts. A payment can enter one node’s pending pool, or mempool, without entering a block. Relay time, block inclusion and finality measure different events.','architecture/networking'],
['The payment balances','10.00 NOID in = 7.00 to the recipient + 2.97 back to the sender + 0.03 in fees. The example creates one net new slot. Its growth charge is burned. The miner may claim the rest of the fee. The fee shown is illustrative. Actual minimums depend on input and output counts and state occupancy.','protocol/transactions'],
['Counting a payment once','A 323-byte Tx8x2 page can describe up to eight inputs and two outputs. An ordinary payment can span up to 128 pages if it fits the selected block limits. The pages share one transaction ID, one fee and one separate authorization capsule. The whole payment succeeds or fails together.','protocol/transactions'],
['What takes up space','The first highlighted page carries our payment. The Small example fills 63 user pages with one-page payments. The primary mining reward is separate. An extra required system page reduces user room to 62 pages in Small or Native and 205 in Large. Inputs, calls, state and other proof limits can bind earlier.','protocol/parameters'],
['One proof class per block','Small and Native each allow 63 pages. Native adds operations such as token trades and NFTs. Optional Large allows 206 pages for ordinary payments and ABI 3 calls. Each class limits ordinary live inputs to 504 and calls to 63. A call uses one page and one input. Large can fit 63 calls plus 143 one-page payments if the other limits allow.','reference/performance'],
['Capacity and real traffic','At the 30-second target, 63 ÷ 30 = 2.10 and 206 ÷ 30 ≈ 6.87 one-page payments per second. These examples assume full blocks, enough inputs and no extra system page. Actual TPS requires counting included logical transactions over elapsed time. Multi-page payments count once. The figures here are calculated capacity estimates.','reference/performance'],
['How history travels forward','HistoryStep checks the prior recursive proof while proving the new transition. For a fixed proof profile, checking the most recent proof takes bounded work as history grows. Reading headers and downloading the current state still take time.','protocol/consensus'],
['The 30-second clock','The node fixes the proven block contents before trying a 128-bit nonce. A valid Poseidon2b digest must be strictly below the target. ASERT adjusts difficulty toward a mean of 30 seconds for the whole interval, including preparation, proving, search and propagation. A specific payment has no guaranteed inclusion time.','architecture/mining'],
['What nodes check','For a new block, a node obtains the matching body and recursive proof after the header announcement. It checks parent linkage, timestamp, exact target, proof of work, payment and reward rules, resulting state and proof. A successful hash alone cannot make invalid data valid.','protocol/consensus'],
['Work decides between valid branches','For clarity each pictured block adds the same work. In the protocol, each block’s contribution depends on the target. When work ties, the lexicographically smaller tip hash wins. Nodes reject forks that alter finalized history. A rollback must be less than 18 blocks.','protocol/consensus'],
['What gets forgotten','Nodes keep permanent headers and the current state. The standard serving window covers 42 recent blocks. Old bodies can leave active storage. Local caches, independent archives and saved receipts can outlast the window. Pruning never guarantees global deletion or anonymity.','architecture/overview'],
['A like-for-like history span','For 100,000 hypothetical blocks, 100,000 × 212 header bytes = 21.2 MB. With 63 payment pages each, 100,000 × 63 × 323 bytes = 2,034.9 MB of page data. These are separate components measured in decimal MB. A real sync also includes state, proofs, recent blocks, verification data and network overhead. These numbers do not predict total bandwidth or a fixed speedup.','protocol/parameters'],
['Why a new node can catch up','In deep sync the node validates headers and total work, checks a proof at the finalized boundary, verifies snapshot segments and reconstructs the state root. It then verifies the tip proof and applies up to 18 recent linked bodies. A node at most 18 blocks behind can take the shorter path. Sync duration depends on chain height, live state, peers and hardware.','architecture/synchronization'],
['Parano1d World and mobile nodes','Parano1d World includes web, mobile and desktop wallets. The relay illustrated here uses a separate app. Paramo1d for supported Android phones verifies chain evidence locally. Its normal mode uses a configured RPC service for transport. Paranoid mode talks directly to peers. Offline, Bluetooth can deliver an authorized packet to a nearby helper who has internet access. The helper can return a receipt but cannot decide whether the payment is valid. Other wallet apps may work differently.','https://github.com/ignotusnemo/paramo1d/blob/main/android/README.md'],
['What a receipt proves offline','The receipt supplies the payment, its position and count, eight sibling hashes, claimed root and height. The phone rebuilds the root through a 256-leaf tree. A match proves inclusion relative to the supplied root. It still needs an independently verified header. Save receipts separately because restoring a spending secret alone cannot recreate them.','concepts/receipts'],
['Inclusion and finality','Paramo1d checks the expected transaction ID or the invoice recipient and amount. It verifies inclusion against the header at the claimed height, including the root and timestamp. If the phone is behind, it must catch up. A payment in block H reaches the app’s finalized boundary at H + 18 if it remains on that chain. At target pace those 18 additional blocks take about nine minutes after inclusion.','https://github.com/ignotusnemo/paramo1d/blob/b2952cae609c274b9dee52dda1b8d438de1f79c1/src/courier_api.rs#L357-L415']
];
const modal=document.querySelector('dialog'),choice=document.querySelector('select'),learn=document.querySelector('#learn'),seek=document.querySelector('input');
const music=document.getElementById('music'),sound=document.getElementById('sound');
let enabled=false,readyToPlay=false,resume=false,generation=0;
function markSound(){sound.setAttribute('aria-pressed',String(enabled));sound.title=enabled?'Turn sound off':'Turn sound on'}
function audioSync(){
 const id=++generation;
 readyToPlay=false;
 if(!enabled||!run||document.hidden||!seen){music.pause();return}
 music.currentTime=now;
 music.play().then(()=>{if(id===generation)readyToPlay=true}).catch(()=>{
 if(id===generation){enabled=false;markSound();sound.title='Sound unavailable. Tap to retry';schedule()}
 })
}
sound.onclick=()=>{enabled=!enabled;markSound();audioSync()};
function setFrame(t){
 now=t;last=0;draw(now);
 if(enabled){music.currentTime=now;if(run&&music.paused)audioSync()}
}

function jump(i){setFrame(((i+20)%20)*S+(run?.42:8.1))}
notes.forEach(([title],i)=>choice.add(new Option(String(i+1).padStart(2,'0')+'  '+title,i)));
function panel(i){
 choice.value=i;
 let [title,copy,url]=notes[i];
 modal.querySelector('h2').textContent=title;
 modal.querySelector('p').textContent=copy;
 let link=modal.querySelector('a');
 link.href=url.startsWith('http')?url:'https://docs.parano1d.org/'+url;
 link.textContent=(i===19?'Paramo1d receipt code':i===17?'Paramo1d relay guide':'Read protocol documentation')+' ↗';
}
choice.onchange=()=>{let n=+choice.value;panel(n);now=n*S+.65;draw(now)};
learn.onclick=()=>{resume=run;run=false;control();panel(floor(now/S));modal.showModal()};
modal.querySelector('button').onclick=()=>modal.close();
modal.onclose=()=>{run=resume;control();schedule()};
seek.oninput=()=>{let u=+seek.value;setFrame(!run&&u%10<.36?u-u%10+.4:u)};
document.querySelector('#prev').onclick=()=>jump(floor(now/S)-1);
document.querySelector('#next').onclick=()=>jump(floor(now/S)+1);

function resize(){
 let d=Math.min(2,devicePixelRatio,2200/canvas.clientWidth);canvas.width=Math.round(canvas.clientWidth*d);canvas.height=Math.round(canvas.clientHeight*d);portrait=canvas.width<canvas.height;draw(now)
}
function draw(time,film=false){
 let i=floor(time/S)%20,t=time%S,[k,title,body,label]=scenes[i],w=portrait?720:1600,h=portrait?1200:900;
 c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);c.lineJoin='round';c.lineCap='round';
 let x=portrait?360:1125,y=portrait?405:425;
 ctx(x,y);sky(time);end();
 let f=ease(t/.39),out=ease((t-S+.4)/.4),opacity=(1-out)*(i?f:1);
 ctx(x,y,(portrait?.80:1)*(.945+.055*ease(t/3)+.09*out),opacity);
 art[i](t);end();
 if(!portrait){c.fillStyle=grad(0,0,804,0,D,D+'f4',D+'dc',D+'00');c.fillRect(0,0,805,h)}
 let left=portrait?41:85;
 txt('PARANO1D',left,portrait?59:80,portrait?29:32,W,'Display','left',1);
 txt('/   NOID',left+(portrait?171:188),portrait?58:79,portrait?20:22,G,'Mono','left',1);
 txt((portrait?'':'PROTOCOL  FILM     /     ')+String(i+1).padStart(2,'0')+'   OF   20',w-left,portrait?56:77,portrait?19:18,'#b3c9d4','Mono','right',1);
 ctx(0,(1-f)*(i?20:0)-out*15,1,opacity);
 let Y=portrait?762:227;
 line([[left,Y-7],[left+40,Y-7]],G,3);
 txt(k,left+58,Y,portrait?21:20,G,'Mono','left',2);
 let rows=title.split('|');rows.forEach((v,j)=>txt(v,left,Y+(portrait?70:108)+j*(portrait?63:86),portrait?63:80,W,'Display','left',-2.7));
 let yy=Y+(portrait?181:260),small=portrait?27:30;c.font=small+'px Body';c.letterSpacing='0px';
 let str='';for(let word of body.split(' ')){if(c.measureText(str+word).width>(portrait?650:565)){txt(str,left,yy,small,'#c4d5dd','Body','left');yy+=portrait?35:42;str=''}str+=word+' '}
 txt(str,left,yy,small,'#c4d5dd','Body','left');
 txt(label,x,portrait?695:787,portrait?20:21,'#c1e6e2','Mono','center',portrait?1:1.25);
 end();
 if(film){for(let j=0;j<20;j++){let u=left+72*j;line([[u,850],[u+62,850]],'#223443',4);let p=clamp(time/S-j);if(p)line([[u,850],[u+62*p,850]],G,4)}}
 else{seek.value=time;seek.setAttribute('aria-valuetext',stamp(time)+' '+title.replace('|',' '));clock.textContent=stamp(time)+' / '+stamp(L)}
}
function stamp(t){return floor(t/60)+':'+String(floor(t%60)).padStart(2,'0')}
function playIcon(on){const n='http://www.w3.org/2000/svg',v=document.createElementNS(n,'svg'),p=document.createElementNS(n,'path');v.setAttribute('viewBox','0 0 24 24');p.setAttribute('d',on?'M5 4h5v16H5z M14 4h5v16h-5z':'M6 3L21 12L6 21Z');v.append(p);return v}
function control(){audioSync();play.setAttribute('aria-label',run?'Pause':'Play');play.replaceChildren(playIcon(run));last=0}
play.onclick=()=>{run=!run;control();schedule()};
scenes.forEach(([k,title,body,label],i)=>{let b={title:title.replace('|',' ')};let p=document.createElement('p');p.textContent=k+' — '+b.title+'. '+body+' '+label;document.querySelector('#desc').append(p)});
let raf=0;
function schedule(){if(!raf&&run&&seen&&!document.hidden)raf=requestAnimationFrame(tick)}
function tick(ms){raf=0;if(!run||!seen||document.hidden)return;if(!last)last=ms;if(ms-last>=1000/60-1){now=enabled?(readyToPlay?music.currentTime%L:now):(now+Math.min(.15,(ms-last)/1000))%L;last=ms;draw(now)}schedule()}
document.addEventListener('visibilitychange',()=>{last=0;audioSync();schedule()});
new IntersectionObserver(([e])=>{seen=e.isIntersecting;last=0;audioSync();schedule()}).observe(canvas);
new ResizeObserver(resize).observe(canvas);
control();Promise.all(['Display','Body','Mono'].map(n=>document.fonts.load('24px '+n))).then(()=>{resize();schedule()});

addEventListener('message',e=>{if(e.origin===location.origin&&e.data&&e.data.type==='p1w-film-chapter'&&Number.isInteger(e.data.i))jump(e.data.i)});
