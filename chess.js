import { Chess } from "https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm";

(() => {
"use strict";
const $ = id => document.getElementById(id);
const glyph = {w:{k:"♔",q:"♕",r:"♖",b:"♗",n:"♘",p:"♙"},b:{k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"}};
let game=new Chess(),mode="pvp",difficulty="medium",selected=null,lastMove=null,worker=null,engineReady=false,engineBusy=false,engineBooting=false;
let clock={w:300,b:300},clockTimer=null,activeGame=false,gameFinished=false,pendingPromotion=null;
const setText=(id,value)=>{const el=$(id);if(el)el.textContent=value;};
const fmt=n=>{n=Math.max(0,Math.ceil(n));return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");};

function openChess(){
 const games=$("gamesSection");
 if(games)games.querySelectorAll("#gameMenu,#ticTacToeGame,#circleGame,#flappyBirdGame,#mathChallengeGame,#brickBreakerGame").forEach(el=>el.style.display="none");
 $("souhardoChess").style.display="block";$("scModeScreen").style.display="block";$("scPlayScreen").style.display="none";
 if(typeof window.stopTicMusic==="function")window.stopTicMusic();
}
function closeChess(){
 stopClock();stopSearch();activeGame=false;$("souhardoChess").style.display="none";
 ["ticTacToeGame","circleGame","flappyBirdGame","mathChallengeGame","brickBreakerGame"].forEach(id=>{const el=$(id);if(el)el.style.display="none";});
 const menu=$("gameMenu");if(menu)menu.style.display="grid";
}
function startChess(nextMode){
 mode=nextMode;difficulty=$("scDifficulty").value;game=new Chess();selected=null;lastMove=null;pendingPromotion=null;
 clock={w:300,b:300};activeGame=true;gameFinished=false;engineBusy=false;
 $("scModeScreen").style.display="none";$("scPlayScreen").style.display="grid";
 setText("scLoad",mode==="ai"?"Loading Stockfish engine…":"Two-player game");
 $("scWhiteName").textContent="White";$("scBlackName").textContent=mode==="ai"?"Stockfish":"Black";
 render();startClock();if(mode==="ai")initEngine();
}
function kingSquare(color){const b=game.board();for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(b[r][c]?.type==="k"&&b[r][c]?.color===color)return "abcdefgh"[c]+(8-r);return null;}
function renderBoard(){
 const board=$("scBoard");board.innerHTML="";const rows=game.board(),checked=game.isCheck()?kingSquare(game.turn()):null;
 const legal=selected?game.moves({square:selected,verbose:true}):[];
 for(let r=0;r<8;r++)for(let c=0;c<8;c++){
  const sq="abcdefgh"[c]+(8-r),piece=rows[r][c],btn=document.createElement("button");
  btn.type="button";btn.className="sc-square "+((r+c)%2===0?"sc-light":"sc-dark");btn.dataset.square=sq;
  btn.setAttribute("aria-label",sq+(piece?", "+piece.color+" "+piece.type:""));
  if(lastMove&&(lastMove.from===sq||lastMove.to===sq))btn.classList.add("last");
  if(selected===sq)btn.classList.add("selected");if(checked===sq)btn.classList.add("check");
  if(piece){const span=document.createElement("span");span.className="sc-piece "+(piece.color==="w"?"white":"black");span.dataset.piece=piece.type;span.dataset.color=piece.color;span.textContent=glyph[piece.color][piece.type];btn.appendChild(span);}
  if(legal.some(m=>m.to===sq)){const marker=document.createElement("span");marker.className=piece?"sc-capture":"sc-dot";btn.appendChild(marker);}
  if(c===0){const x=document.createElement("span");x.className="sc-coord rank";x.textContent=8-r;btn.appendChild(x);}
  if(r===7){const x=document.createElement("span");x.className="sc-coord file";x.textContent="abcdefgh"[c];btn.appendChild(x);}
  btn.addEventListener("click",()=>squareClick(sq));
  btn.draggable=!!piece&&piece.color===game.turn()&&!gameFinished;
  btn.addEventListener("dragstart",e=>{if(!btn.draggable){e.preventDefault();return;}selected=sq;btn.classList.add("selected");e.dataTransfer.setData("text/plain",sq);});
  btn.addEventListener("dragover",e=>e.preventDefault());
  btn.addEventListener("drop",e=>{e.preventDefault();const from=e.dataTransfer.getData("text/plain");if(from)tryMove(from,sq);});
  board.appendChild(btn);
 }
}
function renderPanel(){
 const turn=game.turn();
 $("scWhitePlayer").classList.toggle("active",turn==="w"&&!gameFinished);
 $("scBlackPlayer").classList.toggle("active",turn==="b"&&!gameFinished);
 $("scWhiteClock").classList.toggle("running",turn==="w"&&activeGame&&!gameFinished);
 $("scBlackClock").classList.toggle("running",turn==="b"&&activeGame&&!gameFinished);
 setText("scWhiteClock",fmt(clock.w));setText("scBlackClock",fmt(clock.b));
 const history=game.history(),list=$("scHistory");list.innerHTML="";
 for(let i=0;i<history.length;i+=2){const row=document.createElement("div");row.className="sc-history-row";[Math.floor(i/2)+1+".",history[i]||"",history[i+1]||""].forEach(t=>{const span=document.createElement("span");span.textContent=t;row.appendChild(span);});list.appendChild(row);}
 list.scrollTop=list.scrollHeight;
 const caps=game.history({verbose:true}).reduce((a,m)=>{if(m.captured)a[m.color].push(glyph[m.color==="w"?"b":"w"][m.captured]);return a;},{w:[],b:[]});
 setText("scCapturedWhite",caps.w.join(" "));setText("scCapturedBlack",caps.b.join(" "));
 if(!gameFinished)setText("scStatus",(turn==="w"?"White":"Black")+" to move"+(game.isCheck()?" — CHECK!":""));
}
function render(){renderBoard();renderPanel();}
function squareClick(sq){
 if(!activeGame||gameFinished||engineBusy||(mode==="ai"&&game.turn()==="b"))return;
 const p=game.get(sq);if(selected&&tryMove(selected,sq))return;
 selected=p&&p.color===game.turn()?sq:null;renderBoard();
}
function tryMove(from,to){
 const candidates=game.moves({square:from,verbose:true}).filter(m=>m.to===to);if(!candidates.length)return false;
 if(candidates.some(m=>m.promotion)){pendingPromotion={from,to};showPromotion();return true;}
 return commit({from,to});
}
function showPromotion(){
 const color=game.turn(),modal=$("scPromotion");modal.style.display="flex";
 modal.querySelectorAll("[data-promotion]").forEach(btn=>{btn.textContent=glyph[color][btn.dataset.promotion];btn.onclick=()=>{const move=pendingPromotion;pendingPromotion=null;modal.style.display="none";commit({...move,promotion:btn.dataset.promotion});};});
}
function commit(move){
 try{const m=game.move(move);if(!m)return false;lastMove={from:m.from,to:m.to};selected=null;render();if(game.isGameOver()){finish();return true;}if(mode==="ai"&&game.turn()==="b")requestAI();return true;}
 catch(e){console.warn("Illegal chess move",e);return false;}
}
function finish(message){
 gameFinished=true;activeGame=false;stopClock();engineBusy=false;
 let result=message;
 if(!result){if(game.isCheckmate())result=(game.turn()==="w"?"Black":"White")+" wins by checkmate!";else if(game.isStalemate())result="Draw by stalemate.";else if(game.isThreefoldRepetition())result="Draw by threefold repetition.";else if(game.isInsufficientMaterial())result="Draw — insufficient material.";else result="Draw.";}
 setText("scStatus",result);renderBoard();renderPanel();setText("scStatus",result);
}
function startClock(){stopClock();clockTimer=setInterval(()=>{if(!activeGame||gameFinished)return;const side=game.turn();clock[side]=Math.max(0,clock[side]-1);setText(side==="w"?"scWhiteClock":"scBlackClock",fmt(clock[side]));if(clock[side]<=0)finish((side==="w"?"White":"Black")+" ran out of time.");},1000);}
function stopClock(){if(clockTimer){clearInterval(clockTimer);clockTimer=null;}}
function initEngine(){
 if(worker&&engineReady){setText("scLoad","Stockfish ready · "+difficulty.toUpperCase());return;}
 if(engineBooting)return;engineBooting=true;
 try{
  worker=new Worker(difficulty==="maximum"?"./chess-engine-full-worker.js":"./chess-engine-worker.js");
  worker.onmessage=e=>{
   const line=String(e.data||"").trim();
   if(line==="uciok"){worker.postMessage("setoption name Hash value 128");worker.postMessage("isready");}
   else if(line==="readyok"){engineReady=true;engineBooting=false;setText("scLoad","Stockfish 19 Lite ready · "+difficulty.toUpperCase());if(mode==="ai"&&game.turn()==="b"&&!gameFinished)requestAI();}
   else if(line.startsWith("bestmove ")){const uci=line.split(/\s+/)[1];engineBusy=false;if(uci&&uci!=="(none)"&&mode==="ai"&&game.turn()==="b"&&!gameFinished){try{const m=game.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]||"q"});if(m){lastMove={from:m.from,to:m.to};render();if(game.isGameOver())finish();}}catch(err){console.error("Engine move rejected",err);setText("scLoad","Engine returned an invalid move. Restart the game.");}}}
   else if(line.startsWith("info depth")){const d=line.match(/\bdepth (\d+)/);if(d)setText("scLoad","Stockfish thinking · depth "+d[1]);}
  };
  worker.onerror=e=>{
   engineBooting=false;
   engineReady=false;
   engineBusy=false;
   setText("scLoad","Stockfish could not load. Refresh the page and check your internet connection.");
   console.error("Souhardo Chess engine error:",e);
  };
  worker.postMessage("uci");
 }catch(e){engineBooting=false;setText("scLoad","Could not start Stockfish.");console.error(e);}
}
function requestAI(){
 if(!worker||!engineReady||engineBusy||gameFinished)return;engineBusy=true;
 const opts={easy:{elo:1350,ms:900},medium:{elo:1900,ms:1800},hard:{elo:2600,ms:3500},maximum:{elo:null,ms:7000}}[difficulty]||{elo:1900,ms:1800};
 worker.postMessage("stop");worker.postMessage("ucinewgame");worker.postMessage("position fen "+game.fen());
 worker.postMessage("setoption name UCI_LimitStrength value "+(opts.elo?"true":"false"));
 if(opts.elo)worker.postMessage("setoption name UCI_Elo value "+opts.elo);
 worker.postMessage("go movetime "+opts.ms);
 setText("scLoad",difficulty==="maximum"?"Stockfish maximum strength is thinking…":"Stockfish is thinking…");
}
function stopSearch(){if(worker){worker.terminate();worker=null;}engineReady=false;engineBooting=false;engineBusy=false;}
function undo(){
 const history=game.history({verbose:true});
 if(!history.length||engineBusy)return;

 // In AI mode, undo the computer reply and the player's previous move together.
 if(mode==="ai"&&history.length>=2){
  game.undo();
  game.undo();
 }else{
  game.undo();
 }

 pendingPromotion=null;
 $("scPromotion").style.display="none";
 lastMove=null;
 const remaining=game.history({verbose:true});
 if(remaining.length){
  const previous=remaining[remaining.length-1];
  lastMove={from:previous.from,to:previous.to};
 }
 gameFinished=false;
 activeGame=true;
 render();
 if(!clockTimer)startClock();
 if(mode==="ai"&&game.turn()==="b"&&engineReady)requestAI();
}
function restart(){stopSearch();startChess(mode);}
function resign(){if(activeGame&&!gameFinished)finish((game.turn()==="w"?"White":"Black")+" resigned.");}
function back(){stopSearch();closeChess();}
function changeDifficulty(){difficulty=$("scDifficulty").value;if(engineReady)setText("scLoad","Stockfish ready · "+difficulty.toUpperCase());}
window.openSouhardoChess=openChess;window.startSouhardoChess=startChess;window.backFromSouhardoChess=back;
window.restartSouhardoChess=restart;window.undoSouhardoChess=undo;window.resignSouhardoChess=resign;window.changeChessDifficulty=changeDifficulty;
})();
