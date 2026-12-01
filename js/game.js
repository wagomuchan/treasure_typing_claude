//お宝タイピング

const GAME_TIME=60;
const LONG_TIME=180;//長文は3分
const RANK_MAX=10;

const CATS=[
    {key:"all", name:"ぜんぶ"},
    {key:"word", name:"単語"},
    {key:"idiom", name:"熟語"},
    {key:"sentence", name:"名文"},
    {key:"code", name:"コード"},
    {key:"long", name:"長文"}
];
const CAT_LABEL={word:"WORD", idiom:"IDIOM", sentence:"SENTENCE", code:"CODE"};
//longは「ぜんぶ」にまぜない

function isLongMode()
{
    if(CATS[catIdx].key==="long"){
        return true;
    }else{
        return false;
    }
}

//コンボで豪華に
const TIERS=[
    {combo:0,   name:"銅貨",       kinds:["copper"]},
    {combo:20,  name:"銀貨",       kinds:["silver","silver","copper"], call:"SILVER RUSH!"},
    {combo:50,  name:"金貨",       kinds:["gold","gold","silver"], call:"GOLD RUSH!!"},
    {combo:100, name:"宝石",       kinds:["gold","ruby","emerald","sapphire"], call:"JEWEL STORM!!!"},
    {combo:200, name:"ダイヤ",     kinds:["gold","diamond","ruby","sapphire"], call:"DIAMOND TIDE!!!!"},
    {combo:300, name:"王冠",       kinds:["gold","diamond","crown","ruby"], call:"ROYAL TREASURE!!!!!"},
    {combo:500, name:"伝説の秘宝", kinds:["rainbow","diamond","crown","gold"], call:"LEGENDARY HOARD!!!!!!"}
];

const RANKS=[
    [0, "見習い甲板員"],
    [1e4, "甲板長"],
    [1e6, "航海士"],
    [1e8, "副船長"],
    [1e10, "船長"],
    [1e13, "大海賊"],
    [1e17, "七つの海の覇者"],
    [1e22, "伝説の大海賊"]
];

const UNITS=[
    ["無量大数",68],["不可思議",64],["那由他",60],["阿僧祇",56],["恒河沙",52],
    ["極",48],["載",44],["正",40],["澗",36],["溝",32],["穣",28],["秭",24],
    ["垓",20],["京",16],["兆",12],["億",8],["万",4]
];

const $=function(id){ return document.getElementById(id); };

let state="title";
let catIdx=0;
let rankCatIdx=0;
let game=null;
let bag=[];
let stateTime=0;
let countT=0;
let resultAnim=null;
let lastRankEntry=null;


//---------- 数字 ----------

function formatGold(v)
{
    if(!isFinite(v)){
        return "∞";
    }
    v=Math.floor(v);
    if(v<10000){
        return v.toLocaleString();
    }
    //上2つの単位だけ
    for(let i=0;i<UNITS.length;i++){
        const p=Math.pow(10,UNITS[i][1]);
        if(v>=p){
            const top=Math.floor(v/p);
            let s=top.toLocaleString()+UNITS[i][0];
            if(i+1<UNITS.length){
                const p2=Math.pow(10,UNITS[i+1][1]);
                let sub=Math.floor((v-top*p)/p2);
                sub=Math.min(9999,sub);//誤差よけ
                if(sub>0){
                    s+=sub+UNITS[i+1][0];
                }
            }
            return s;
        }
    }
    return v.toLocaleString();
}//finished

function formatShort(v)
{
    if(!isFinite(v)){ return "∞"; }
    v=Math.floor(v);
    for(let i=0;i<UNITS.length;i++){
        const p=Math.pow(10,UNITS[i][1]);
        if(v>=p){
            return Math.floor(v/p)+UNITS[i][0];
        }
    }
    return String(v);
}

function findRankName(gold)
{
    let name=RANKS[0][1];
    for(let i=0;i<RANKS.length;i++){
        if(gold>=RANKS[i][0]){
            name=RANKS[i][1];
        }
    }
    return name;
}

function findTierIdx(combo)
{
    let idx=0;
    for(let i=0;i<TIERS.length;i++){
        if(combo>=TIERS[i].combo){
            idx=i;
        }
    }
    return idx;
}


//---------- お題 ----------

function isTypable(s)
{
    if(typeof s!=="string" || s.length===0){
        return false;
    }
    return /^[\x20-\x7e]+$/.test(s);
}

function makeLongBag()
{
    let list=[];
    const src=window.LONG_TEXTS||[];
    for(let i=0;i<src.length;i++){
        const t=String(src[i].text||"").trim().replace(/\s+/g," ");
        if(isTypable(t)===false){
            continue;
        }
        list.push({text:t, ja:src[i].ja||"", title:src[i].title||"", cat:"long"});
    }
    if(list.length===0){
        list.push({text:"The long texts are lost at sea.", ja:"長文がないよ", title:"迷子", cat:"long"});
    }
    return list;
}

function makeBag(cat)
{
    let list=[];
    if(cat==="long"){
        list=makeLongBag();
    }
    const src=window.WORDS||{};
    for(const k in CAT_LABEL){
        if(cat==="long"){
            break;
        }
        if(cat!=="all" && cat!==k){
            continue;
        }
        const arr=src[k]||[];
        for(let i=0;i<arr.length;i++){
            const t=String(arr[i].text||"").trim().replace(/ +/g," ");
            if(isTypable(t)===false){
                continue;//変な文字 飛ばす
            }
            list.push({text:t, ja:arr[i].ja||"", cat:k});
        }
    }
    if(list.length===0){
        list.push({text:"yo ho ho", ja:"お題がないよ", cat:"word"});
    }
    //シャッフル
    for(let i=list.length-1;i>0;i=i-1){
        const j=Math.floor(Math.random()*(i+1));
        const tmp=list[i];
        list[i]=list[j];
        list[j]=tmp;
    }
    return list;
}

function pickPrompt()
{
    if(bag.length===0){
        bag=makeBag(CATS[catIdx].key);
    }
    return bag.pop();
}


//---------- 演出（canvas） ----------

const fx={
    canvas:null, ctx:null, w:0, h:0, dpr:1,
    parts:[], texts:[], chests:[], rings:[], sparks:[],
    pile:null, pileCtx:null, heights:[], sprites:{}
};
const COL=8;
const GRAV=1600;
const PART_MAX=900;

function makeCanvas(w,h)
{
    const c=document.createElement("canvas");
    c.width=w;
    c.height=h;
    return c;
}

function drawCoinSprite(g,s,c1,c2,c3)
{
    const r=s/2;
    const grd=g.createRadialGradient(s*0.35,s*0.32,s*0.04,r,r,r);
    grd.addColorStop(0,c1);
    grd.addColorStop(0.55,c2);
    grd.addColorStop(1,c3);
    g.fillStyle=grd;
    g.beginPath();
    g.arc(r,r,r-1,0,Math.PI*2);
    g.fill();
    g.strokeStyle=c3;
    g.lineWidth=s*0.07;
    g.beginPath();
    g.arc(r,r,r*0.68,0,Math.PI*2);
    g.stroke();
    //ドクロのかわりに星
    g.fillStyle=c3;
    g.beginPath();
    for(let i=0;i<10;i++){
        const a=-Math.PI/2+i*Math.PI/5;
        let rr=r*0.38;
        if(i%2===1){
            rr=r*0.16;
        }
        g.lineTo(r+Math.cos(a)*rr,r+Math.sin(a)*rr);
    }
    g.fill();
    g.fillStyle="rgba(255,255,255,0.55)";
    g.beginPath();
    g.ellipse(r*0.7,r*0.6,r*0.25,r*0.12,-0.6,0,Math.PI*2);
    g.fill();
}

function drawGemSprite(g,s,light,mid,dark)
{
    const r=s/2;
    const pts=[];
    for(let i=0;i<6;i++){
        const a=Math.PI/6+i*Math.PI/3;
        pts.push([r+Math.cos(a)*(r-1),r+Math.sin(a)*(r-1)]);
    }
    g.fillStyle=mid;
    g.beginPath();
    for(let i=0;i<6;i++){
        g.lineTo(pts[i][0],pts[i][1]);
    }
    g.fill();
    //面
    const cols=[light,mid,dark,dark,mid,light];
    for(let i=0;i<6;i++){
        const a=pts[i];
        const b=pts[(i+1)%6];
        g.fillStyle=cols[i];
        g.beginPath();
        g.moveTo(r,r);
        g.lineTo(a[0],a[1]);
        g.lineTo(b[0],b[1]);
        g.fill();
    }
    g.fillStyle=light;
    g.beginPath();
    for(let i=0;i<6;i++){
        g.lineTo(r+(pts[i][0]-r)*0.5,r+(pts[i][1]-r)*0.5);
    }
    g.fill();
    g.fillStyle="rgba(255,255,255,0.8)";
    g.beginPath();
    g.arc(r*0.75,r*0.7,r*0.12,0,Math.PI*2);
    g.fill();
}

function drawDiamondSprite(g,s)
{
    const w=s, top=s*0.3;
    g.fillStyle="#d9f6ff";
    g.beginPath();
    g.moveTo(w*0.25,s*0.08);
    g.lineTo(w*0.75,s*0.08);
    g.lineTo(w*0.98,top);
    g.lineTo(w*0.5,s*0.96);
    g.lineTo(w*0.02,top);
    g.closePath();
    g.fill();
    g.fillStyle="#9fe3ff";
    g.beginPath();
    g.moveTo(w*0.02,top);
    g.lineTo(w*0.5,s*0.96);
    g.lineTo(w*0.35,top);
    g.fill();
    g.fillStyle="#6cc8f0";
    g.beginPath();
    g.moveTo(w*0.65,top);
    g.lineTo(w*0.5,s*0.96);
    g.lineTo(w*0.98,top);
    g.fill();
    g.strokeStyle="rgba(255,255,255,0.9)";
    g.lineWidth=1.2;
    g.beginPath();
    g.moveTo(w*0.02,top);
    g.lineTo(w*0.98,top);
    g.moveTo(w*0.35,top);
    g.lineTo(w*0.5,s*0.08);
    g.lineTo(w*0.65,top);
    g.stroke();
}

function drawCrownSprite(g,s)
{
    const grd=g.createLinearGradient(0,0,0,s);
    grd.addColorStop(0,"#fff4b0");
    grd.addColorStop(0.5,"#ffcc33");
    grd.addColorStop(1,"#a86b08");
    g.fillStyle=grd;
    g.beginPath();
    g.moveTo(s*0.06,s*0.82);
    g.lineTo(s*0.06,s*0.3);
    g.lineTo(s*0.3,s*0.55);
    g.lineTo(s*0.5,s*0.12);
    g.lineTo(s*0.7,s*0.55);
    g.lineTo(s*0.94,s*0.3);
    g.lineTo(s*0.94,s*0.82);
    g.closePath();
    g.fill();
    g.strokeStyle="#7a4a05";
    g.lineWidth=1.5;
    g.stroke();
    const gems=[[0.5,0.68,"#ff3b5c"],[0.25,0.7,"#3bd16f"],[0.75,0.7,"#3b8bff"]];
    for(let i=0;i<gems.length;i++){
        g.fillStyle=gems[i][2];
        g.beginPath();
        g.arc(s*gems[i][0],s*gems[i][1],s*0.07,0,Math.PI*2);
        g.fill();
    }
}

function makeSprites()
{
    const S=48;
    const list={
        copper:function(g){ drawCoinSprite(g,S,"#ffd2a8","#d07a3c","#7a3e14"); },
        silver:function(g){ drawCoinSprite(g,S,"#ffffff","#c4ccd6","#6c7682"); },
        gold:function(g){ drawCoinSprite(g,S,"#fff6c0","#ffc928","#a26a05"); },
        ruby:function(g){ drawGemSprite(g,S,"#ff9aa8","#e8173c","#8a0820"); },
        emerald:function(g){ drawGemSprite(g,S,"#a8ffc8","#18c860","#076a2e"); },
        sapphire:function(g){ drawGemSprite(g,S,"#a8ccff","#2266ee","#0a2a80"); },
        diamond:function(g){ drawDiamondSprite(g,S); },
        crown:function(g){ drawCrownSprite(g,S); },
        rainbow:function(g){
            const tmp=makeCanvas(S,S);
            drawCoinSprite(tmp.getContext("2d"),S,"#ffffff","#ffd700","#8a4a00");
            g.drawImage(tmp,0,0);
            g.globalCompositeOperation="source-atop";
            const grd=g.createLinearGradient(0,0,S,S);
            const hue=["#ff4d6d","#ffb84d","#fff04d","#4dff88","#4dc3ff","#b84dff"];
            for(let i=0;i<hue.length;i++){
                grd.addColorStop(i/(hue.length-1),hue[i]);
            }
            g.globalAlpha=0.55;
            g.fillStyle=grd;
            g.fillRect(0,0,S,S);
        }
    };
    for(const k in list){
        const c=makeCanvas(S,S);
        list[k](c.getContext("2d"));
        fx.sprites[k]=c;
    }
}

function resizeFx()
{
    fx.dpr=Math.min(2,window.devicePixelRatio||1);
    fx.w=window.innerWidth;
    fx.h=window.innerHeight;
    fx.canvas.width=Math.floor(fx.w*fx.dpr);
    fx.canvas.height=Math.floor(fx.h*fx.dpr);
    //fx.pile=makeCanvas(fx.canvas.width,fx.canvas.height);
    //↑山が文字をかくす 奥のcanvasに分けた
    fx.pile=$("pilecv");
    fx.pile.width=fx.canvas.width;
    fx.pile.height=fx.canvas.height;
    fx.pileCtx=fx.pile.getContext("2d");
    clearPile();
}

function clearPile()
{
    const n=Math.ceil(fx.w/COL)+1;
    fx.heights=[];
    for(let i=0;i<n;i++){
        fx.heights.push(0);
    }
    if(fx.pileCtx){
        fx.pileCtx.clearRect(0,0,fx.pile.width,fx.pile.height);
    }
}

function pickKind(tierIdx)
{
    const ks=TIERS[tierIdx].kinds;
    return ks[Math.floor(Math.random()*ks.length)];
}

function emitTreasure(x,y,n,power,tierIdx)
{
    for(let i=0;i<n;i++){
        if(fx.parts.length>=PART_MAX){
            fx.parts.shift();//古いの消す
        }
        const kind=pickKind(tierIdx);
        let size=20+Math.random()*10;
        if(kind==="crown"){
            size=34;
        }else if(kind==="diamond"){
            size=26;
        }
        fx.parts.push({
            x:x+(Math.random()-0.5)*16,
            y:y,
            vx:(Math.random()-0.5)*520*power,
            vy:-(380+Math.random()*620)*power,
            spin:Math.random()*6,
            spinV:(Math.random()*12+6)*(Math.random()<0.5?-1:1),
            kind:kind,
            size:size
        });
    }
}

function rainTreasure(n,tierIdx)
{
    for(let i=0;i<n;i++){
        if(fx.parts.length>=PART_MAX){
            fx.parts.shift();
        }
        fx.parts.push({
            x:Math.random()*fx.w,
            y:-40-Math.random()*fx.h*0.8,
            vx:(Math.random()-0.5)*60,
            vy:Math.random()*200,
            spin:Math.random()*6,
            spinV:(Math.random()*10+4)*(Math.random()<0.5?-1:1),
            kind:pickKind(tierIdx),
            size:20+Math.random()*12
        });
    }
}

function colAt(x)
{
    let c=Math.floor(x/COL);
    if(c<0){ c=0; }
    if(c>=fx.heights.length){ c=fx.heights.length-1; }
    return c;
}

function landPart(p)
{
    let c=colAt(p.x);
    const H=fx.heights;
    //なだれ
    while(true){
        let hl=Infinity;
        let hr=Infinity;
        if(c-1>=0){ hl=H[c-1]; }
        if(c+1<H.length){ hr=H[c+1]; }
        const low=Math.min(hl,hr);
        if(H[c]-low<=10){
            break;
        }
        if(hl===hr){
            c=c+(Math.random()<0.5?-1:1);
        }else if(hl<hr){
            c=c-1;
        }else{
            c=c+1;
        }
    }
    const maxH=fx.h*0.3;
    if(H[c]>maxH){
        addSpark(c*COL+COL/2,fx.h-H[c],"#fff6c0");
        return;//もう積めない
    }
    const g=fx.pileCtx;
    const d=fx.dpr;
    const x=c*COL+COL/2+(Math.random()-0.5)*6;
    const y=fx.h-H[c]-p.size*0.3;
    g.save();
    g.setTransform(d,0,0,d,0,0);
    g.translate(x,y);
    g.rotate((Math.random()-0.5)*1.2);
    if(p.kind==="copper"||p.kind==="silver"||p.kind==="gold"||p.kind==="rainbow"){
        g.scale(1,0.45+Math.random()*0.55);
    }
    g.drawImage(fx.sprites[p.kind],-p.size/2,-p.size/2,p.size,p.size);
    g.restore();

    const add=p.size*0.28;
    H[c]+=add;
    if(c-1>=0){ H[c-1]+=add*0.45; }
    if(c+1<H.length){ H[c+1]+=add*0.45; }
    if(c-2>=0){ H[c-2]+=add*0.15; }
    if(c+2<H.length){ H[c+2]+=add*0.15; }
}

function addSpark(x,y,color)
{
    fx.sparks.push({x:x, y:y, t:0, life:0.5+Math.random()*0.4, size:6+Math.random()*8, color:color});
}

function addFloat(x,y,text,color,size)
{
    fx.texts.push({x:x, y:y, vy:-90, t:0, life:0.7, text:text, color:color, size:size});
}

function addChest(x,y,big)
{
    fx.chests.push({x:x, y:y, t:0, big:big});
    fx.rings.push({x:x, y:y, t:0});
}

function updateFx(dt)
{
    //財宝
    for(let i=fx.parts.length-1;i>=0;i=i-1){
        const p=fx.parts[i];
        p.vy+=GRAV*dt;
        p.x+=p.vx*dt;
        p.y+=p.vy*dt;
        p.spin+=p.spinV*dt;
        if(p.x<10){
            p.x=10;
            p.vx=Math.abs(p.vx)*0.6;
        }else if(p.x>fx.w-10){
            p.x=fx.w-10;
            p.vx=-Math.abs(p.vx)*0.6;
        }
        if(p.vy>0){
            const gy=fx.h-fx.heights[colAt(p.x)];
            if(p.y+p.size*0.3>=gy){
                landPart(p);
                fx.parts.splice(i,1);
            }
        }
    }
    for(let i=fx.texts.length-1;i>=0;i=i-1){
        const t=fx.texts[i];
        t.t+=dt;
        t.y+=t.vy*dt;
        t.vy*=0.94;
        if(t.t>=t.life){
            fx.texts.splice(i,1);
        }
    }
    for(let i=fx.sparks.length-1;i>=0;i=i-1){
        fx.sparks[i].t+=dt;
        if(fx.sparks[i].t>=fx.sparks[i].life){
            fx.sparks.splice(i,1);
        }
    }
    for(let i=fx.chests.length-1;i>=0;i=i-1){
        fx.chests[i].t+=dt;
        if(fx.chests[i].t>1.0){
            fx.chests.splice(i,1);
        }
    }
    for(let i=fx.rings.length-1;i>=0;i=i-1){
        fx.rings[i].t+=dt;
        if(fx.rings[i].t>0.5){
            fx.rings.splice(i,1);
        }
    }
    //山がキラキラ
    let total=0;
    for(let i=0;i<fx.heights.length;i+=6){
        total+=fx.heights[i];
    }
    if(total>0 && Math.random()<Math.min(0.9,total/3000)){
        const c=Math.floor(Math.random()*fx.heights.length);
        if(fx.heights[c]>4){
            addSpark(c*COL,fx.h-fx.heights[c]*Math.random(),"#ffffff");
        }
    }
}

function drawStar(g,x,y,r)
{
    g.beginPath();
    g.moveTo(x,y-r);
    g.quadraticCurveTo(x,y,x+r,y);
    g.quadraticCurveTo(x,y,x,y+r);
    g.quadraticCurveTo(x,y,x-r,y);
    g.quadraticCurveTo(x,y,x,y-r);
    g.fill();
}

function drawChest(g,c)
{
    let a=1;
    if(c.t>0.6){
        a=1-(c.t-0.6)/0.4;
    }
    const sc=1+c.big*0.4;
    const open=Math.min(1,c.t/0.18);
    g.save();
    g.globalAlpha=Math.max(0,a);
    g.translate(c.x,c.y+40);
    g.scale(sc,sc);
    //光
    const rays=g.createRadialGradient(0,-22,2,0,-22,90);
    rays.addColorStop(0,"rgba(255,240,160,"+(0.8*open)+")");
    rays.addColorStop(1,"rgba(255,200,60,0)");
    g.fillStyle=rays;
    g.beginPath();
    g.arc(0,-22,90,0,Math.PI*2);
    g.fill();
    //箱
    g.fillStyle="#6b3a14";
    g.fillRect(-36,-22,72,40);
    g.fillStyle="#d9a030";
    g.fillRect(-36,-22,72,6);
    g.fillRect(-36,12,72,6);
    g.fillRect(-5,-22,10,40);
    //ふた
    g.save();
    g.translate(-36,-22);
    g.rotate(-open*1.9);
    g.fillStyle="#7a4418";
    g.beginPath();
    g.moveTo(0,0);
    g.lineTo(72,0);
    g.quadraticCurveTo(72,-26,36,-26);
    g.quadraticCurveTo(0,-26,0,0);
    g.fill();
    g.fillStyle="#d9a030";
    g.fillRect(31,-26,10,26);
    g.restore();
    g.restore();
}

function drawFx()
{
    const g=fx.ctx;
    const d=fx.dpr;
    g.setTransform(1,0,0,1,0,0);
    g.clearRect(0,0,fx.canvas.width,fx.canvas.height);
    //g.drawImage(fx.pile,0,0);
    g.setTransform(d,0,0,d,0,0);

    for(let i=0;i<fx.rings.length;i++){
        const r=fx.rings[i];
        const k=r.t/0.5;
        g.strokeStyle="rgba(255,220,120,"+(1-k)+")";
        g.lineWidth=6*(1-k)+1;
        g.beginPath();
        g.arc(r.x,r.y,20+k*180,0,Math.PI*2);
        g.stroke();
    }
    for(let i=0;i<fx.chests.length;i++){
        drawChest(g,fx.chests[i]);
    }
    for(let i=0;i<fx.parts.length;i++){
        const p=fx.parts[i];
        const sp=fx.sprites[p.kind];
        g.save();
        g.translate(p.x,p.y);
        if(p.kind==="copper"||p.kind==="silver"||p.kind==="gold"||p.kind==="rainbow"){
            let sx=Math.cos(p.spin);
            if(Math.abs(sx)<0.12){
                sx=0.12;//消えないように
            }
            g.scale(sx,1);
        }else{
            g.rotate(p.spin*0.3);
        }
        g.drawImage(sp,-p.size/2,-p.size/2,p.size,p.size);
        g.restore();
    }
    for(let i=0;i<fx.sparks.length;i++){
        const s=fx.sparks[i];
        const k=s.t/s.life;
        g.globalAlpha=Math.sin(k*Math.PI);
        g.fillStyle=s.color;
        drawStar(g,s.x,s.y,s.size*(0.5+Math.sin(k*Math.PI)*0.5));
    }
    g.globalAlpha=1;
    g.textAlign="center";
    for(let i=0;i<fx.texts.length;i++){
        const t=fx.texts[i];
        g.globalAlpha=Math.max(0,1-t.t/t.life);
        g.font="900 "+t.size+"px sans-serif";
        g.lineWidth=4;
        g.strokeStyle="rgba(40,20,0,0.9)";
        g.strokeText(t.text,t.x,t.y);
        g.fillStyle=t.color;
        g.fillText(t.text,t.x,t.y);
    }
    g.globalAlpha=1;
}


//---------- 画面きりかえ ----------

function showScreen(name)
{
    const list=["title","play","result","ranking"];
    for(let i=0;i<list.length;i++){
        $(list[i]).classList.add("hidden");
    }
    $(name).classList.remove("hidden");
    if(name==="play"){
        $("hud").classList.remove("hidden");
    }else{
        $("hud").classList.add("hidden");
    }
}

function retrigger(el,cls)
{
    el.classList.remove(cls);
    void el.offsetWidth;//アニメやり直し
    el.classList.add(cls);
}

function showBanner(text,sub)
{
    const b=$("banner");
    b.innerHTML="";
    b.appendChild(document.createTextNode(text));
    if(sub){
        const s=document.createElement("span");
        s.className="sub";
        s.textContent=sub;
        b.appendChild(s);
    }
    retrigger(b,"on");
}

function setHeat(v)
{
    document.documentElement.style.setProperty("--heat",String(v));
}


//---------- タイトル ----------

function renderCats()
{
    const box=$("cats");
    box.innerHTML="";
    for(let i=0;i<CATS.length;i++){
        const b=document.createElement("button");
        b.className="cat-btn";
        if(i===catIdx){
            b.classList.add("on");
        }
        b.textContent=(i+1)+". "+CATS[i].name;
        b.addEventListener("click",function(){
            Sound.initAudio();
            catIdx=i;
            renderCats();
        });
        box.appendChild(b);
    }
    const top=loadRanking(CATS[catIdx].key);
    let txt="まだ記録なし。最初の伝説になれ";
    if(top.length>0){
        txt="じぶんの最高 "+formatGold(top[0].gold)+" G";
    }
    if(worldCache!==null){
        const w=worldCache[CATS[catIdx].key];
        if(Array.isArray(w) && w.length>0){
            txt+="　／　🌏世界1位 "+formatGold(Number(w[0].gold)||0)+" G（"+String(w[0].name)+"）";
        }
    }
    $("best").textContent=txt;
}

function goTitle()
{
    state="title";
    stateTime=0;
    game=null;
    setHeat(0);
    $("countdown").textContent="";
    $("imehint").classList.add("hidden");
    renderCats();
    showScreen("title");
}


//---------- プレイ ----------

function startCountdown()
{
    Sound.initAudio();
    bag=makeBag(CATS[catIdx].key);
    clearPile();
    fx.parts=[];
    let total=GAME_TIME;
    if(isLongMode()){
        total=LONG_TIME;
    }
    game={
        long:isLongMode(),
        total:total,
        finished:false,
        timeBonus:0,
        gold:0,
        shown:0,
        combo:0,
        maxCombo:0,
        keys:0,
        miss:0,
        timeLeft:total,
        tier:0,
        cur:null,
        next:null,
        pos:0,
        wordGold:0,
        lastEnd:0,
        charEls:[],
        lastSec:total
    };
    game.cur=pickPrompt();
    if(game.long){
        game.next=null;
    }else{
        game.next=pickPrompt();
    }
    renderPrompt();
    updateHud();
    showScreen("play");
    state="countdown";
    countT=3.0;
    $("countdown").textContent="3";
    Sound.playBeep(false);
}

function renderPrompt()
{
    const box=$("text");
    box.innerHTML="";
    game.charEls=[];
    const t=game.cur.text;
    for(let i=0;i<t.length;i++){
        const s=document.createElement("span");
        s.textContent=t[i];
        box.appendChild(s);
        game.charEls.push(s);
    }
    if(game.long){
        box.classList.add("long");
        box.style.fontSize="";
        box.scrollTop=0;
        $("cat").textContent="LONG";
        $("ja").textContent="「"+game.cur.title+"」　"+game.cur.ja;
    }else{
        box.classList.remove("long");
        //長いのは小さく
        const w=Math.min(1100,window.innerWidth*0.9)-80;
        let fs=Math.floor(w/(t.length*0.62));
        fs=Math.max(22,Math.min(48,fs));
        box.style.fontSize=fs+"px";
        $("cat").textContent=CAT_LABEL[game.cur.cat];
        $("ja").textContent=game.cur.ja;
    }
    game.pos=0;
    game.wordGold=0;
    showNext();
    markCur();
}

function showNext()
{
    if(game.long){
        const n=game.cur.text.length;
        const per=Math.floor(game.pos/n*100);
        $("next").textContent="進み具合 "+game.pos+" / "+n+" 文字（"+per+"%）";
    }else{
        $("next").textContent="NEXT ▸ "+game.next.text;
    }
}

//今の行が見えるように
function scrollLong()
{
    const box=$("text");
    const el=game.charEls[Math.min(game.pos,game.charEls.length-1)];
    //const lh=el.offsetHeight;
    //↑spanの高さ 行の高さとちがう
    const lh=parseFloat(getComputedStyle(box).lineHeight)||40;
    const line=Math.floor((el.offsetTop+2)/lh);
    let top=(line-1)*lh;//1行前から見せる
    if(top<0){
        top=0;
    }
    if(Math.abs(box.scrollTop-top)>2){
        box.scrollTop=top;
    }
}

function markCur()
{
    for(let i=0;i<game.charEls.length;i++){
        const el=game.charEls[i];
        if(i<game.pos){
            el.className="done";
        }else if(i===game.pos){
            el.className="cur";
        }else{
            el.className="";
        }
    }
}

function getCharPos(i)
{
    let el=game.charEls[Math.min(i,game.charEls.length-1)];
    const r=el.getBoundingClientRect();
    return {x:r.left+r.width/2, y:r.top+r.height/2};
}

function getKeyGold(combo)
{
    //1.05倍ずつインフレ
    return Math.floor(10*Math.pow(1.05,combo));
}

function typeOk()
{
    const p=getCharPos(game.pos);
    game.combo++;
    game.keys++;
    if(game.combo>game.maxCombo){
        game.maxCombo=game.combo;
    }
    const v=getKeyGold(game.combo);
    game.gold+=v;
    game.wordGold+=v;

    const tIdx=findTierIdx(game.combo);
    let n=1+Math.floor(tIdx/2);
    emitTreasure(p.x,p.y,n,0.7,tIdx);
    addFloat(p.x,p.y-30,"+"+formatShort(v),"#ffe58a",16+tIdx*2);
    Sound.playCoin(game.combo,tIdx);

    if(tIdx>game.tier){
        tierUp(tIdx);
    }
    game.tier=tIdx;

    game.pos++;
    if(game.long){
        const t=game.cur.text;
        const ch=t[game.pos-1];
        //文のおわりで宝箱
        if((ch==="." || ch==="!" || ch==="?") && (game.pos>=t.length || t[game.pos]===" ")){
            openChest(game.pos-game.lastEnd);
            game.lastEnd=game.pos;
        }
        if(game.pos>=t.length){
            finishLong();
            return;
        }
        markCur();
        scrollLong();
        showNext();
    }else if(game.pos>=game.cur.text.length){
        clearWord();
    }else{
        markCur();
    }
    retrigger($("combo"),"pop");
    updateHud();
}

//長文 完走
function getTimeBonus(gold,left)
{
    //残り60秒で2倍
    return Math.floor(gold*left/60);
}

function finishLong()
{
    game.finished=true;
    game.timeBonus=getTimeBonus(game.gold,game.timeLeft);
    game.gold+=game.timeBonus;
    markCur();
    showNext();
    retrigger($("flash"),"on");
    rainTreasure(80+game.tier*20+Math.floor(game.timeLeft),game.tier);
    updateHud();
    endGame();
}

function clearWord()
{
    openChest(game.cur.text.length);
    game.cur=game.next;
    game.next=pickPrompt();
    renderPrompt();
}

function openChest(len)
{
    const c=$("scroll").getBoundingClientRect();
    const x=c.left+c.width/2;
    //const y=c.top+c.height*0.45;
    //↑ふたでお題が見えない 板の下で開ける
    let y=c.bottom+100;
    y=Math.min(y,fx.h-90);
    //ボーナス 打った分もう一回
    const bonus=game.wordGold;
    game.gold+=bonus;
    game.wordGold=0;
    let n=Math.min(80,Math.floor(10+len*0.7+game.tier*6));
    if(game.long){
        n=Math.min(n,30);//長文は読みにくくなる
    }
    emitTreasure(x,y+20,n,1.2,game.tier);
    addChest(x,y,Math.min(1,len/40));
    addFloat(x,y+10,"BONUS +"+formatShort(bonus),"#ffffff",26+game.tier*3);
    Sound.playChest(Math.min(1,len/40));
}

function typeMiss()
{
    game.miss++;
    const el=game.charEls[game.pos];
    el.classList.add("bad");
    $("scroll").classList.remove("glory");
    retrigger($("scroll"),"miss");
    const p=getCharPos(game.pos);
    if(game.combo>=20){
        addFloat(p.x,p.y-40,"COMBO BREAK...","#ff8a7a",24);
        Sound.playBreak();
    }else{
        addFloat(p.x,p.y-30,"×","#ff5a4a",26);
        Sound.playMiss();
    }
    game.combo=0;
    game.tier=0;
    updateHud();
}

function tierUp(idx)
{
    const t=TIERS[idx];
    showBanner(t.call,t.combo+" COMBO ─ "+t.name+"ラッシュ");
    retrigger($("flash"),"on");
    //retrigger($("app"),"shake");
    //↑ミスとまぎらわしい 光ってふくらむ方に
    $("scroll").classList.remove("miss");
    retrigger($("scroll"),"glory");
    rainTreasure(30+idx*15,idx);
    Sound.playTierUp(idx);
}

function updateHud()
{
    $("combo").textContent=game.combo;
    $("tiername").textContent=TIERS[findTierIdx(game.combo)].name;
    setHeat(Math.min(1,findTierIdx(game.combo)/(TIERS.length-1)));
}

function updatePlay(dt)
{
    game.timeLeft-=dt;
    if(game.timeLeft<=0){
        game.timeLeft=0;
        endGame();
        return;
    }
    const sec=Math.ceil(game.timeLeft);
    if(sec!==game.lastSec){
        game.lastSec=sec;
        if(sec<=10){
            Sound.playClock();
        }
    }
    $("timetext").textContent=game.timeLeft.toFixed(1);
    $("timefill").style.width=(game.timeLeft/game.total*100)+"%";
    if(game.timeLeft<=10){
        $("timefill").classList.add("low");
    }else{
        $("timefill").classList.remove("low");
    }
}

function updateGoldText()
{
    if(game===null){
        return;
    }
    //じわっと追いかける
    game.shown+=(game.gold-game.shown)*0.18;
    if(Math.abs(game.gold-game.shown)<1){
        game.shown=game.gold;
    }
    $("gold").textContent=formatGold(game.shown);
}


//---------- リザルト ----------

function endGame()
{
    state="result";
    stateTime=0;
    game.shown=game.gold;
    $("gold").textContent=formatGold(game.gold);
    Sound.playHorn();
    if(game.long && game.finished){
        showBanner("完走！","TIME BONUS +"+formatShort(game.timeBonus)+" G");
    }else{
        showBanner("TIME UP!","");
    }
    if(game.long){
        const n=game.cur.text.length;
        let msg=Math.floor(game.pos/n*100)+"%";
        if(game.finished){
            msg="完走！ 残り "+game.timeLeft.toFixed(1)+" 秒";
        }
        $("r-prog").textContent=msg;
        $("r-prog-row").classList.remove("hidden");
        if(game.finished){
            const mul=1+game.timeLeft/60;
            $("r-bonus").textContent="+"+formatGold(game.timeBonus)+" G（×"+mul.toFixed(2)+"）";
            $("r-bonus-row").classList.remove("hidden");
        }else{
            $("r-bonus-row").classList.add("hidden");
        }
        $("r-title").textContent="「"+game.cur.title+"」";
        $("r-title").classList.remove("hidden");
    }else{
        $("r-prog-row").classList.add("hidden");
        $("r-bonus-row").classList.add("hidden");
        $("r-title").classList.add("hidden");
    }

    const total=game.keys+game.miss;
    let acc=0;
    if(total>0){
        acc=game.keys/total*100;
    }
    $("r-gold").textContent="0 G";
    $("r-rank").textContent="";
    $("r-combo").textContent=game.maxCombo;
    $("r-keys").textContent=game.keys;
    $("r-miss").textContent=game.miss;
    $("r-acc").textContent=acc.toFixed(1)+"%";
    $("r-new").classList.add("hidden");
    $("r-entry").classList.add("hidden");
    $("r-keys-help").classList.remove("hidden");
    $("timefill").classList.remove("low");

    resultAnim={t:0, dur:2.2, lastTick:0, done:false, acc:acc};
    lastRankEntry=null;
    showScreen("result");
}

function finishResultAnim()
{
    resultAnim.done=true;
    $("r-gold").textContent=formatGold(game.gold)+" G";
    $("r-rank").textContent="称号：「"+findRankName(game.gold)+"」";

    const cat=CATS[catIdx].key;
    const list=loadRanking(cat);
    if(list.length===0 || game.gold>list[0].gold){
        if(game.gold>0){
            $("r-new").classList.remove("hidden");
        }
    }
    const rIdx=Math.min(RANKS.length-1,findRankIdx(game.gold));
    rainTreasure(20+rIdx*25,Math.min(TIERS.length-1,rIdx));
    Sound.playTierUp(rIdx);

    //世界ありなら毎回きく
    if(isRankIn(list,game.gold) || (isWorldOn() && game.gold>0)){
        $("r-entry").classList.remove("hidden");
        $("r-keys-help").classList.add("hidden");
        const nm=$("r-name");
        nm.value=loadLastName();
        nm.focus();
        nm.select();
    }
}

function findRankIdx(gold)
{
    let idx=0;
    for(let i=0;i<RANKS.length;i++){
        if(gold>=RANKS[i][0]){
            idx=i;
        }
    }
    return idx;
}

function updateResult(dt)
{
    if(resultAnim===null || resultAnim.done===true){
        return;
    }
    resultAnim.t+=dt;
    let k=Math.min(1,resultAnim.t/resultAnim.dur);
    k=1-Math.pow(1-k,3);
    //桁がふえる感じ logで
    const v=Math.exp(Math.log(game.gold+1)*k)-1;
    $("r-gold").textContent=formatGold(v)+" G";
    if(resultAnim.t-resultAnim.lastTick>0.05){
        resultAnim.lastTick=resultAnim.t;
        Sound.playTick();
    }
    if(resultAnim.t>=resultAnim.dur){
        finishResultAnim();
    }
}


//---------- ランキング（このブラウザだけ） ----------

function loadAllRanking()
{
    try{
        const s=localStorage.getItem("zakuzaku_rank_v1");
        if(s){
            const obj=JSON.parse(s);
            if(obj && typeof obj==="object"){
                return obj;
            }
        }
    }catch(e){
        //console.log("よめない",e);
    }
    return {};
}

function loadRanking(cat)
{
    const all=loadAllRanking();
    const list=all[cat];
    if(Array.isArray(list)===false){
        return [];
    }
    return list.filter(function(r){
        return r && typeof r.gold==="number" && typeof r.name==="string";
    });
}

function isRankIn(list,gold)
{
    if(gold<=0){
        return false;
    }
    if(list.length<RANK_MAX){
        return true;
    }
    if(gold>list[list.length-1].gold){
        return true;
    }else{
        return false;
    }
}

function saveRanking(cat,entry)
{
    const all=loadAllRanking();
    let list=loadRanking(cat);
    list.push(entry);
    list.sort(function(a,b){ return b.gold-a.gold; });
    list=list.slice(0,RANK_MAX);
    all[cat]=list;
    try{
        localStorage.setItem("zakuzaku_rank_v1",JSON.stringify(all));
        localStorage.setItem("zakuzaku_name",entry.name);
    }catch(e){
        //保存できない 仕方ない
    }
}

function loadLastName()
{
    try{
        return localStorage.getItem("zakuzaku_name")||"";
    }catch(e){
        return "";
    }
}

function submitName()
{
    let name=$("r-name").value.trim().slice(0,12);
    if(name===""){
        name="名無しの海賊";
    }
    lastRankEntry={
        name:name,
        gold:game.gold,
        combo:game.maxCombo,
        acc:Math.round(resultAnim.acc*10)/10,
        date:Date.now(),
        id:makeId()
    };
    const cat=CATS[catIdx].key;
    if(isRankIn(loadRanking(cat),game.gold)){
        saveRanking(cat,lastRankEntry);
    }else{
        saveLastName(name);
    }
    if(isWorldOn()){
        sendWorld(cat,lastRankEntry,game.keys,game.miss);
        rankScope="world";
    }else{
        rankScope="local";
    }
    $("r-name").blur();
    $("r-entry").classList.add("hidden");
    rankCatIdx=catIdx;
    goRanking();
}

function saveLastName(name)
{
    try{
        localStorage.setItem("zakuzaku_name",name);
    }catch(e){
    }
}

function formatDate(t)
{
    const d=new Date(Number(t)||0);
    const pad=function(v){ return String(v).padStart(2,"0"); };
    return (d.getMonth()+1)+"/"+d.getDate()+" "+pad(d.getHours())+":"+pad(d.getMinutes());
}

function makeId()
{
    return Date.now().toString(36)+Math.random().toString(36).slice(2,8);
}

//同じ人は同じID 名前かえても
let playerId="";

function loadPlayerId()
{
    if(playerId!==""){
        return playerId;
    }
    let pid="";
    try{
        pid=localStorage.getItem("zakuzaku_pid")||"";
    }catch(e){
    }
    if(/^[a-z0-9]{8,32}$/.test(pid)===false){
        pid=makeId()+Math.random().toString(36).slice(2,8);
        try{
            localStorage.setItem("zakuzaku_pid",pid);
        }catch(e){
            //保存できない その場かぎり
        }
    }
    playerId=pid;
    return pid;
}


//---------- 世界ランキング（スプレッドシート） ----------

let rankScope="local";
let worldCache=null;
let worldState="none";//none loading ok error

function isWorldOn()
{
    if(typeof RANKING_URL==="string" && RANKING_URL.indexOf("https://")===0){
        return true;
    }else{
        return false;
    }
}

function fetchWorld()
{
    if(isWorldOn()===false){
        return;
    }
    worldState="loading";
    if(state==="ranking"){ renderRanking(); }
    fetch(RANKING_URL+"?pid="+loadPlayerId()+"&t="+Date.now())
        .then(function(r){ return r.json(); })
        .then(function(d){
            if(d && d.ok===true && d.ranking){
                worldCache=d.ranking;
                worldState="ok";
            }else{
                worldState="error";
            }
        })
        .catch(function(e){
            //console.log("とれない",e);
            worldState="error";
        })
        .then(function(){
            if(state==="ranking"){
                renderRanking();
            }else if(state==="title"){
                renderCats();
            }
        });
}

function sendWorld(cat,entry,keys,miss)
{
    worldState="loading";
    const body={
        cat:cat,
        name:entry.name,
        gold:entry.gold,
        combo:entry.combo,
        acc:entry.acc,
        keys:keys,
        miss:miss,
        id:entry.id,
        pid:loadPlayerId()
    };
    //text/plainで送る（プリフライトよけ）
    fetch(RANKING_URL,{method:"POST", body:JSON.stringify(body)})
        .then(function(r){ return r.json(); })
        .then(function(d){
            if(d && d.ok===false){
                console.warn("ランキング送信NG",d.error);
            }
        })
        .catch(function(e){
            console.warn("ランキング送信できない",e);
        })
        .then(function(){
            fetchWorld();
        });
}

function goRanking()
{
    state="ranking";
    stateTime=0;
    if(isWorldOn() && rankScope==="world" && worldState!=="loading"){
        fetchWorld();
    }
    renderRanking();
    showScreen("ranking");
}

function renderRanking()
{
    const sc=$("rk-scope");
    if(isWorldOn()){
        if(rankScope==="world"){
            sc.innerHTML="<b>🌏 世界</b>（1人1枠）　／　じぶん";
        }else{
            sc.innerHTML="🌏 世界　／　<b>じぶん</b>（このPCの記録）";
        }
    }else{
        sc.textContent="じぶんの記録（このPC）";
    }
    const tabs=$("rk-tabs");
    tabs.innerHTML="";
    for(let i=0;i<CATS.length;i++){
        const b=document.createElement("button");
        b.className="cat-btn";
        if(i===rankCatIdx){
            b.classList.add("on");
        }
        b.textContent=CATS[i].name;
        b.addEventListener("click",function(){
            rankCatIdx=i;
            renderRanking();
        });
        tabs.appendChild(b);
    }
    const box=$("rk-list");
    box.innerHTML="";
    let list=[];
    let msg="まだ誰もいない海…";
    if(isWorldOn() && rankScope==="world"){
        if(worldState==="loading"){
            msg="伝書オウムが飛んでます…";
        }else if(worldState==="error"){
            msg="ランキングに届かない…（通信エラー）";
        }else if(worldCache!==null && Array.isArray(worldCache[CATS[rankCatIdx].key])){
            list=worldCache[CATS[rankCatIdx].key];
        }
        if(worldState==="loading" || worldState==="error"){
            list=[];
        }
    }else{
        list=loadRanking(CATS[rankCatIdx].key);
    }
    if(list.length===0){
        const li=document.createElement("li");
        li.className="empty";
        li.textContent=msg;
        box.appendChild(li);
        return;
    }
    for(let i=0;i<list.length;i++){
        const r=list[i];
        const li=document.createElement("li");
        const isWorld=(isWorldOn() && rankScope==="world");
        if(isWorld){
            if(r.mine===true){
                li.classList.add("me");
            }
        }else if(lastRankEntry!==null){
            if(r.id && r.id===lastRankEntry.id){
                li.classList.add("me");
            }else if(!r.id && r.date===lastRankEntry.date && r.gold===lastRankEntry.gold){
                li.classList.add("me");
            }
        }
        const nm=document.createElement("span");
        nm.className="rk-name";
        if(isWorld){
            nm.textContent=String(r.name);//textContentで入れる
        }else{
            nm.textContent=formatDate(r.date);//じぶんのは日付
        }
        const gd=document.createElement("span");
        gd.className="rk-gold";
        gd.textContent=formatGold(Number(r.gold)||0)+" G";
        const sub=document.createElement("span");
        sub.className="rk-sub";
        sub.textContent=(r.combo||0)+"コンボ / "+(r.acc||0)+"%";
        li.appendChild(nm);
        li.appendChild(gd);
        li.appendChild(sub);
        box.appendChild(li);
    }
}


//---------- 入力 ----------

function onKeyDown(e)
{
    Sound.initAudio();

    //名前入力中は邪魔しない
    if(document.activeElement===$("r-name")){
        if(e.key==="Enter" && e.isComposing===false){
            e.preventDefault();
            submitName();
        }
        return;
    }
    if(e.ctrlKey || e.metaKey || e.altKey){
        return;
    }

    if(e.key==="Escape"){
        if(state!=="title"){
            e.preventDefault();
            goTitle();
        }
        return;
    }

    if(state==="title"){
        if(e.key===" " || e.key==="Enter"){
            e.preventDefault();
            startCountdown();
        }else if(e.key==="ArrowLeft"){
            catIdx=(catIdx+CATS.length-1)%CATS.length;
            renderCats();
        }else if(e.key==="ArrowRight"){
            catIdx=(catIdx+1)%CATS.length;
            renderCats();
        }else if(e.key>="1" && e.key<=String(CATS.length)){
            catIdx=Number(e.key)-1;
            renderCats();
        }else if(e.key==="r" || e.key==="R"){
            rankCatIdx=catIdx;
            lastRankEntry=null;
            if(isWorldOn()){
                rankScope="world";
            }
            goRanking();
        }else if(e.key==="m" || e.key==="M"){
            Sound.toggleMute();
        }
        return;
    }

    if(state==="ranking"){
        e.preventDefault();
        if(e.key===" " || e.key==="Enter"){
            goTitle();
        }else if(e.key==="ArrowLeft"){
            rankCatIdx=(rankCatIdx+CATS.length-1)%CATS.length;
            renderRanking();
        }else if(e.key==="ArrowRight"){
            rankCatIdx=(rankCatIdx+1)%CATS.length;
            renderRanking();
        }else if((e.key==="ArrowUp" || e.key==="ArrowDown") && isWorldOn()){
            if(rankScope==="world"){
                rankScope="local";
            }else{
                rankScope="world";
                if(worldState!=="loading"){
                    fetchWorld();
                }
            }
            renderRanking();
        }
        return;
    }

    if(state==="result"){
        e.preventDefault();
        if(stateTime<0.8){
            return;//うっかり防止
        }
        if(resultAnim!==null && resultAnim.done===false){
            finishResultAnim();
            return;
        }
        if(e.key===" " || e.key==="Enter"){
            startCountdown();
        }else if(e.key==="r" || e.key==="R"){
            rankCatIdx=catIdx;
            if(isWorldOn()){
                rankScope="world";
            }
            goRanking();
        }
        return;
    }

    if(state==="countdown"){
        e.preventDefault();
        return;
    }

    if(state==="play"){
        if(e.isComposing || e.key==="Process" || e.keyCode===229){
            showHint("日本語入力をOFF（半角英数）にしてね");
            return;
        }
        if(e.key.length!==1){
            return;//shiftとか
        }
        e.preventDefault();
        if(e.repeat){
            return;
        }
        const k=toHankaku(e.key);
        if(/^[\x20-\x7e]$/.test(k)===false){
            showHint("日本語入力をOFF（半角英数）にしてね");
            return;//あ とか ミスにしない
        }
        const want=game.cur.text[game.pos];
        if(k===want){
            hideHint();
            typeOk();
        }else{
            if(isCapsMiss(e,k,want)){
                showHint("Caps Lock がオンかも");
            }
            typeMiss();
        }
    }
}

//全角→半角 ＷとかもOKにする
function toHankaku(k)
{
    const c=k.charCodeAt(0);
    if(c>=0xFF01 && c<=0xFF5E){
        return String.fromCharCode(c-0xFEE0);
    }
    if(c===0x3000){
        return " ";
    }
    return k;
}

function isCapsMiss(e,k,want)
{
    if(typeof e.getModifierState!=="function"){
        return false;
    }
    if(e.getModifierState("CapsLock")===false){
        return false;
    }
    if(k!==want && k.toLowerCase()===want.toLowerCase()){
        return true;
    }else{
        return false;
    }
}

function showHint(msg)
{
    const h=$("imehint");
    h.textContent=msg;
    h.classList.remove("hidden");
}

function hideHint()
{
    $("imehint").classList.add("hidden");
}


//---------- ループ ----------

let lastT=0;

function loop(now)
{
    let dt=(now-lastT)/1000;
    lastT=now;
    if(dt>0.05 || dt<0){
        dt=0.05;
    }
    stateTime+=dt;

    if(state==="countdown"){
        const before=Math.ceil(countT);
        countT-=dt;
        const after=Math.ceil(countT);
        if(countT<=0){
            $("countdown").textContent="";
            showBanner("出航！","Anchors aweigh!");
            Sound.playHorn();
            state="play";
            stateTime=0;
        }else if(after!==before){
            $("countdown").textContent=String(after);
            Sound.playBeep(false);
        }
    }else if(state==="play"){
        updatePlay(dt);
    }else if(state==="result"){
        updateResult(dt);
    }

    updateGoldText();
    updateFx(dt);
    drawFx();
    requestAnimationFrame(loop);
}

function main()
{
    fx.canvas=$("fx");
    fx.ctx=fx.canvas.getContext("2d");
    makeSprites();
    resizeFx();
    window.addEventListener("resize",resizeFx);
    window.addEventListener("keydown",onKeyDown);
    goTitle();
    fetchWorld();
    requestAnimationFrame(function(t){
        lastT=t;
        loop(t);
    });
}

main();
