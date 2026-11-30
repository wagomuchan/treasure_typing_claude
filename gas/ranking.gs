//財宝ザックザク ランキング受付
//スプレッドシートの 拡張機能 → Apps Script に貼る

const SHEET_NAME="ranking";
const CATS=["all","word","idiom","sentence","code"];
const TOP=10;

function getSheet()
{
    const ss=SpreadsheetApp.getActiveSpreadsheet();
    let sh=ss.getSheetByName(SHEET_NAME);
    if(!sh){
        sh=ss.insertSheet(SHEET_NAME);
        sh.appendRow(["日時","お題","名前","お宝","最大コンボ","正確さ","正しく打った数","ミス","id"]);
        sh.setFrozenRows(1);
    }
    return sh;
}

function makeJson(obj)
{
    return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function readRanking()
{
    const res={};
    for(let i=0;i<CATS.length;i++){
        res[CATS[i]]=[];
    }
    const sh=getSheet();
    const n=sh.getLastRow();
    if(n<2){
        return res;
    }
    const rows=sh.getRange(2,1,n-1,9).getValues();
    for(let i=0;i<rows.length;i++){
        const r=rows[i];
        const cat=String(r[1]);
        if(!res[cat]){
            continue;
        }
        res[cat].push({
            date:new Date(r[0]).getTime(),
            name:String(r[2]),
            gold:Number(r[3])||0,
            combo:Number(r[4])||0,
            acc:Number(r[5])||0,
            id:String(r[8])
        });
    }
    for(const k in res){
        res[k].sort(function(a,b){ return b.gold-a.gold; });
        res[k]=res[k].slice(0,TOP);
    }
    return res;
}//finished

function doGet(e)
{
    return makeJson({ok:true, ranking:readRanking()});
}

function isInt(v,min,max)
{
    if(typeof v!=="number" || Math.floor(v)!==v){
        return false;
    }
    if(v<min || v>max){
        return false;
    }else{
        return true;
    }
}

//ありえないスコアはじく
function checkScore(d)
{
    if(!d || typeof d!=="object"){ return "bad data"; }
    if(CATS.indexOf(d.cat)<0){ return "bad cat"; }
    if(typeof d.name!=="string"){ return "bad name"; }
    if(isInt(d.keys,0,2400)===false){ return "bad keys"; }//60秒で40打/秒まで
    if(isInt(d.miss,0,100000)===false){ return "bad miss"; }
    if(isInt(d.combo,0,d.keys)===false){ return "bad combo"; }
    if(typeof d.acc!=="number" || !(d.acc>=0 && d.acc<=100)){ return "bad acc"; }
    if(typeof d.gold!=="number" || !isFinite(d.gold) || d.gold<0){ return "bad gold"; }
    if(typeof d.id!=="string" || /^[a-z0-9]{1,24}$/.test(d.id)===false){ return "bad id"; }
    //1打の最大 10*1.05^combo それにボーナスで2倍
    const max1=2*10*Math.pow(1.05,d.combo)*d.keys;
    if(d.gold>max1*1.01+1){
        return "too rich";
    }
    return "";
}

function cleanName(s)
{
    let name=s.replace(/[\u0000-\u001f\u007f]/g,"").trim().slice(0,12);
    if(name===""){
        name="名無しの海賊";
    }
    //=で始まると式になる
    if(/^[=+\-@']/.test(name)){
        name="'"+name;
    }
    return name;
}

function doPost(e)
{
    let d=null;
    try{
        d=JSON.parse(e.postData.contents);
    }catch(err){
        return makeJson({ok:false, error:"bad json"});
    }
    const err=checkScore(d);
    if(err!==""){
        return makeJson({ok:false, error:err});
    }
    const lock=LockService.getScriptLock();
    lock.waitLock(10000);
    try{
        getSheet().appendRow([new Date(), d.cat, cleanName(d.name), d.gold, d.combo, d.acc, d.keys, d.miss, d.id]);
    }finally{
        lock.releaseLock();
    }
    return makeJson({ok:true});
}
