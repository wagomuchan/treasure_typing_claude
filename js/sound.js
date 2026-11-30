//音 ぜんぶ合成

const Sound = (function()
{
    let ctx=null;
    let master=null;
    let noiseBuf=null;
    let muted=false;
    const SCALE=[0,2,4,7,9];//ペンタ

    function initAudio()
    {
        if(ctx!==null){
            if(ctx.state==="suspended"){
                ctx.resume();
            }
            return;
        }
        const AC=window.AudioContext||window.webkitAudioContext;
        if(!AC){
            return;
        }
        ctx=new AC();
        master=ctx.createGain();
        master.gain.value=0.35;
        const comp=ctx.createDynamicsCompressor();//音割れよけ
        master.connect(comp);
        comp.connect(ctx.destination);

        const n=ctx.sampleRate*0.5;
        noiseBuf=ctx.createBuffer(1,n,ctx.sampleRate);
        const d=noiseBuf.getChannelData(0);
        for(let i=0;i<n;i++){
            d[i]=Math.random()*2-1;
        }
    }

    function isReady()
    {
        if(ctx===null || muted===true){
            return false;
        }else{
            return true;
        }
    }

    function playTone(freq, when, dur, type, vol, freqEnd)
    {
        const o=ctx.createOscillator();
        const g=ctx.createGain();
        o.type=type;
        o.frequency.setValueAtTime(freq,when);
        if(freqEnd){
            o.frequency.exponentialRampToValueAtTime(freqEnd,when+dur);
        }
        g.gain.setValueAtTime(0.0001,when);
        g.gain.exponentialRampToValueAtTime(vol,when+0.006);
        g.gain.exponentialRampToValueAtTime(0.0001,when+dur);
        o.connect(g);
        g.connect(master);
        o.start(when);
        o.stop(when+dur+0.03);
    }

    function playNoise(when, dur, vol, hz)
    {
        const s=ctx.createBufferSource();
        s.buffer=noiseBuf;
        const f=ctx.createBiquadFilter();
        f.type="highpass";
        f.frequency.value=hz;
        const g=ctx.createGain();
        g.gain.setValueAtTime(vol,when);
        g.gain.exponentialRampToValueAtTime(0.0001,when+dur);
        s.connect(f);
        f.connect(g);
        g.connect(master);
        s.start(when);
        s.stop(when+dur+0.03);
    }

    //チャリン
    function playCoin(combo, tier)
    {
        if(isReady()===false){ return; }
        const t=ctx.currentTime;
        const step=combo%10;
        const semi=SCALE[step%5]+12*Math.floor(step/5)+Math.min(tier,4)*2;
        const f=880*Math.pow(2,semi/12);
        playTone(f,t,0.22,"sine",0.22);
        playTone(f*2.76,t,0.1,"sine",0.06);
        playTone(f*1.5,t+0.035,0.2,"triangle",0.1);
        //console.log("coin",f);
    }//finished

    //宝箱パカッ
    function playChest(big)
    {
        if(isReady()===false){ return; }
        const t=ctx.currentTime;
        playTone(160,t,0.18,"triangle",0.3,55);
        playNoise(t+0.02,0.35+big*0.1,0.12,5000);
        let k=6+Math.floor(big*4);
        for(let i=0;i<k;i++){
            const f=1400+Math.random()*1800;
            playTone(f,t+0.04+i*0.045+Math.random()*0.02,0.15,"sine",0.08);
        }
    }

    function playTierUp(tier)
    {
        if(isReady()===false){ return; }
        const t=ctx.currentTime;
        const notes=[0,4,7,12,16,19];
        const base=392*Math.pow(2,Math.min(tier,6)/12);
        for(let i=0;i<notes.length;i++){
            const f=base*Math.pow(2,notes[i]/12);
            let len=0.14;
            if(i===notes.length-1){
                len=0.7;
            }
            playTone(f,t+i*0.07,len,"square",0.07);
            playTone(f*2,t+i*0.07,len,"sine",0.05);
        }
        playNoise(t+0.4,0.8,0.08,7000);
    }

    function playMiss()
    {
        if(isReady()===false){ return; }
        const t=ctx.currentTime;
        playTone(150,t,0.16,"sawtooth",0.08,70);
    }

    function playBreak()
    {
        if(isReady()===false){ return; }
        const t=ctx.currentTime;
        playTone(330,t,0.25,"triangle",0.15,110);
        playTone(220,t+0.12,0.35,"triangle",0.12,70);
    }

    function playBeep(high)
    {
        if(isReady()===false){ return; }
        const t=ctx.currentTime;
        if(high===true){
            playTone(1320,t,0.35,"square",0.08);
        }else{
            playTone(660,t,0.15,"square",0.07);
        }
    }

    //出航の汽笛
    function playHorn()
    {
        if(isReady()===false){ return; }
        const t=ctx.currentTime;
        playTone(196,t,0.9,"sawtooth",0.07);
        playTone(294,t,0.9,"sawtooth",0.05);
        playTone(392,t+0.05,0.8,"triangle",0.06);
    }

    function playTick()
    {
        if(isReady()===false){ return; }
        playTone(2200+Math.random()*600,ctx.currentTime,0.04,"sine",0.06);
    }

    function playClock()
    {
        if(isReady()===false){ return; }
        playTone(1000,ctx.currentTime,0.05,"square",0.05);
    }

    function toggleMute()
    {
        muted=!muted;
        return muted;
    }

    return {
        initAudio: initAudio,
        playCoin: playCoin,
        playChest: playChest,
        playTierUp: playTierUp,
        playMiss: playMiss,
        playBreak: playBreak,
        playBeep: playBeep,
        playHorn: playHorn,
        playTick: playTick,
        playClock: playClock,
        toggleMute: toggleMute
    };
})();
