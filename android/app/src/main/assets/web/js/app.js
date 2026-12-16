/**
 * Chess Master — UI controller.
 * Handles screens, board rendering, input, gameplay, puzzles, review, and AI chat.
 */
(function(){
  'use strict';
  const { WHITE, BLACK, PIECE_CHAR, coord, opposite } = ChessUtils;
  const $=(s,root=document)=>root.querySelector(s);
  const $$=(s,root=document)=>Array.from(root.querySelectorAll(s));

  const state = {
    engine:new ChessEngine(),
    ai:null,
    sound:new SoundKit(),
    mode:'ai',            // ai | human | coach
    playerColor:WHITE,
    flipped:false,
    selected:null,
    legalForSelected:[],
    lastMove:null,
    lastMoveSan:'',
    moveLog:[],           // {san, fen, color}
    clocks:{w:600,b:600},
    clockTimer:null,
    activeClock:WHITE,
    puzzleIndex:0,
    puzzleEngine:new ChessEngine(),
    puzzleSolved:0,
    puzzleStreak:0,
    puzzleRating:1200,
    puzzleHinted:false,
    reviewIndex:0,
    profile:{elo:1200, solved:0, streak:3, tactics:12, openings:5, endgames:0, accuracy:0},
    reviewAvailable:false
  };
  state.ai = new ChessAI(state.engine);

  /* ---------------- Boot ---------------- */
  function boot(){
    loadProfile();
    buildMiniBoard();
    renderCoords('ranks');renderCoords('files');
    renderCoords('ranks','pRanks');renderCoords('files','pFiles');
    renderBoard();renderPuzzleBoard();renderReviewBoard();
    bindNav();bindTopbar();bindPlay();bindPuzzles();bindReview();bindCoach();
    bindLearn();bindTracks();bindSettings();bindPromotion();bindDrag();
    bindNativeBridge();
    showScreen('home');
    renderHome();renderMoves();buildPuzzle();renderReview();initCoachChats();
    setInterval(tickClocks,1000);
    greet();
  }

  function greet(){
    const h=new Date().getHours();
    $('#greeting').textContent = h<12?'Good morning':h<17?'Good afternoon':'Good evening';
  }

  function loadProfile(){
    try{
      const p=JSON.parse(localStorage.getItem('chessmaster_profile')||'null');
      if(p) Object.assign(state.profile,p);
      const s=JSON.parse(localStorage.getItem('chessmaster_settings')||'{}');
      if(s.geminiKey){state.ai.geminiKey=s.geminiKey;}
      if(s.geminiModel){state.ai.geminiModel=s.geminiModel;}
      if(s.level){state.ai.setLevel(s.level);$('#levelSlider').value=s.level;$('#levelVal').textContent=s.level+' / 10';}
      if(s.sound===false){state.sound.enabled=false;$('#soundIcon').style.opacity=.4;}
    }catch(e){}
  }
  function saveProfile(){
    localStorage.setItem('chessmaster_profile',JSON.stringify(state.profile));
  }
  function saveSettings(){
    localStorage.setItem('chessmaster_settings',JSON.stringify({
      geminiKey:state.ai.geminiKey, geminiModel:state.ai.geminiModel,
      level:state.ai.level, sound:state.sound.enabled
    }));
  }

  /* ---------------- Navigation ---------------- */
  const TITLES={home:'Your training hall',play:'Play & learn',learn:'Study center',puzzles:'Tactics trainer',review:'Game review',coach:'AI coach'};
  function showScreen(name){
    const screen=$('#screen-'+name);
    if(!screen)return;
    $$('.screen').forEach(s=>s.classList.toggle('is-active',s===screen));
    $$('.nav__btn').forEach(b=>b.classList.toggle('is-active',b.dataset.go===name));
    $('#screenTitle').textContent=TITLES[name]||'Chess Master';
    state.sound.ui();
    if(name==='play'){renderBoard();}
    if(name==='review'){renderReview();}
  }
  function bindNav(){
    $$('[data-go]').forEach(btn=>btn.addEventListener('click',()=>{
      state.sound.ui(); showScreen(btn.dataset.go);
    }));
  }
  function bindTopbar(){
    $('#soundToggle').addEventListener('click',()=>{
      const on=state.sound.toggle();
      $('#soundIcon').style.opacity=on?1:.4;
      saveSettings();toast(on?'Sound on':'Sound muted');
    });
    $('#settingsBtn').addEventListener('click',openSettingsModal);
    $('#modalClose').addEventListener('click',closeModal);
    $('#modalOverlay').addEventListener('click',e=>{if(e.target.id==='modalOverlay')closeModal();});
  }
  function openModal(html){$('#modalContent').innerHTML=html;$('#modalOverlay').classList.add('is-open');}
  function closeModal(){$('#modalOverlay').classList.remove('is-open');}
  function openSettingsModal(){
    openModal(`
      <h3>Settings</h3>
      <p class="modal__sub">Tune your training experience. Your API key stays on this device.</p>
      <div class="settings-row"><div><label>Gemini API key</label><small>For deeper AI coaching while you play</small></div>
        <input type="password" id="geminiKeyInput" value="${escapeHtml(state.ai.geminiKey)}" placeholder="AIza..." /></div>
      <div class="settings-row"><div><label>Gemini model</label><small>Flash is fast and affordable</small></div>
        <input type="text" id="geminiModelInput" value="${escapeHtml(state.ai.geminiModel)}" /></div>
      <div class="settings-row"><div><label>Sound effects</label><small>Wooden piece sounds and chimes</small></div>
        <div class="toggle ${state.sound.enabled?'is-on':''}" id="soundToggleModal"></div></div>
      <div class="settings-row"><div><label>Reset progress</label><small>Clear rating, puzzles, and stats</small></div>
        <button class="btn btn--ghost btn--sm" id="resetBtn">Reset</button></div>
      <button class="btn btn--primary btn--full" id="saveSettingsBtn" style="margin-top:18px">Save settings</button>
    `);
    $('#soundToggleModal').addEventListener('click',e=>{
      const on=state.sound.toggle();e.currentTarget.classList.toggle('is-on',on);
    });
    $('#saveSettingsBtn').addEventListener('click',()=>{
      state.ai.geminiKey=$('#geminiKeyInput').value.trim();
      state.ai.geminiModel=$('#geminiModelInput').value.trim()||'gemini-2.0-flash';
      saveSettings();closeModal();toast(state.ai.geminiKey?'Gemini connected':'Saved — using offline coach');
    });
    $('#resetBtn').addEventListener('click',()=>{
      state.profile={elo:1200,solved:0,streak:3,tactics:0,openings:0,endgames:0,accuracy:0};
      saveProfile();renderHome();closeModal();toast('Progress reset');
    });
  }

  /* ---------------- Home ---------------- */
  function buildMiniBoard(){
    const el=$('#heroBoard');let html='';
    const setup={ '1':['r',null,null,'q','k',null,null,'r'],'2':['p','p','p',null,'p','p','p','p'],
      '5':[null,null,'P',null,null,null,null,null],'6':['N',null,null,null,'P',null,null,null],
      '7':['P','P','P',null,null,'P','P','P'],'8':['R','N','B','Q','K',null,null,'R'] };
    for(let row=0;row<8;row++){
      const rank=8-row;
      for(let f=0;f<8;f++){
        const p=setup[String(rank)]?.[f];
        html+=`<div class="sq sq--${(f+row)%2?'d':'l'}">${p?`<span>${PIECE_CHAR[p.toLowerCase()]}</span>`:''}</div>`;
      }
    }
    el.innerHTML=html;
  }
  function renderHome(){
    const p=state.profile;
    $('#navElo').textContent=p.elo;$('#statRating').textContent=p.elo;
    $('#statPuzzles').textContent=p.solved;
    $('#statAccuracy').textContent=p.accuracy?Math.round(p.accuracy)+'%':'--%';
    $('#streakCount').textContent=p.streak;
    setProgress('tactics',p.tactics);setProgress('openings',p.openings);setProgress('endgames',p.endgames);
  }
  function setProgress(key,val){
    const bar=$('#bar-'+key), label=$('#prog-'+key);
    if(bar){bar.style.width=Math.min(100,val)+'%';}
    if(label){label.textContent=Math.min(100,val)+'%';}
  }
  function bindTracks(){
    $$('[data-track]').forEach(b=>b.addEventListener('click',()=>{
      const t=b.dataset.track; showScreen('learn');
      const tab={tactics:'tactics',openings:'openings',endgames:'endgames'}[t];
      $$('#learnTabs [data-learn-tab]').forEach(x=>x.classList.toggle('is-active',x.dataset.learnTab===tab));
      renderLessons(tab);
    }));
    let tip=0;
    $('#nextTipBtn').addEventListener('click',()=>{
      tip=(tip+1)%ChessData.TIPS.length;
      const el=$('#tipOfDay');el.style.opacity=0;
      setTimeout(()=>{el.textContent=ChessData.TIPS[tip];el.style.opacity=1;},180);
    });
  }

  /* ---------------- Board rendering ---------------- */
  function renderCoords(ranksId, customId){
    const el=$(customId?'#'+customId:'#'+ranksId);
    if(!el)return;
    if(ranksId==='ranks') el.innerHTML=Array.from({length:8},(_,i)=>`<span>${8-i}</span>`).join('');
    else el.innerHTML='abcdefgh'.split('').map(c=>`<span>${c}</span>`).join('');
  }
  function boardOrientation(){ return state.flipped?BLACK:WHITE; }
  function squareAt(f,r){ return {f,r}; }
  function renderBoard(){
    const board=$('#board');if(!board)return;
    const flip=boardOrientation()===BLACK;
    let html='';
    for(let row=0;row<8;row++){
      const r=flip?7-row:row;
      for(let col=0;col<8;col++){
        const f=flip?7-col:col;
        const p=state.engine.board[r][f];
        const dark=(f+r)%2===1;
        const cls=['sq',dark?'sq--d':'sq--l'];
        if(state.lastMove && ((state.lastMove.from.f===f&&state.lastMove.from.r===r)||(state.lastMove.to.f===f&&state.lastMove.to.r===r)))cls.push('sq--last');
        if(state.selected&&state.selected.f===f&&state.selected.r===r)cls.push('sq--sel');
        if(state.legalForSelected.some(m=>m.to.f===f&&m.to.r===r))cls.push(p?'sq--cap':'sq--dot');
        const k=state.engine.findKing(ChessEngine.colorOf(p)===BLACK?BLACK:WHITE);
        if(p&&ChessEngine.typeOf(p)===KING){
          const col2=ChessEngine.colorOf(p);
          if(state.engine.inCheck(col2))cls.push('sq--check');
        }
        const coordLabel = (col===7?`<span class="sq__coord sq__coord--file">${'abcdefgh'[f]}</span>`:'')+
          (row===0?`<span class="sq__coord sq__coord--rank">${8-r}</span>`:'');
        const piece=p?`<span class="sq__piece piece--${ChessEngine.colorOf(p)}" data-f="${f}" data-r="${r}">${PIECE_CHAR[p.toLowerCase()]}</span>`:'';
        html+=`<div class="${cls.join(' ')}" data-f="${f}" data-r="${r}" role="gridcell">${coordLabel}${piece}</div>`;
      }
    }
    board.innerHTML=html;
    // animate last moved piece
    if(state.lastMove){
      const pieceEl=board.querySelector(`[data-f="${state.lastMove.to.f}"][data-r="${state.lastMove.to.r}"] .sq__piece`);
      if(pieceEl)pieceEl.classList.add('piece-move');
    }
    updateStatusUI();
  }

  function renderPuzzleBoard(){
    const board=$('#puzzleBoard');if(!board)return;
    let html='';
    for(let row=0;row<8;row++)for(let col=0;col<8;col++){
      const r=row,f=col;
      const p=state.puzzleEngine.board[r][f];
      const dark=(f+r)%2===1;
      const cls=['sq',dark?'sq--d':'sq--l'];
      if(state.puzzleSel&&state.puzzleSel.f===f&&state.puzzleSel.r===r)cls.push('sq--sel');
      if(state.puzzleLegal&&state.puzzleLegal.some(m=>m.to.f===f&&m.to.r===r))cls.push(p?'sq--cap':'sq--dot');
      const coordLabel=(col===7?`<span class="sq__coord sq__coord--file">${'abcdefgh'[f]}</span>`:'')+
        (row===0?`<span class="sq__coord sq__coord--rank">${8-r}</span>`:'');
      const piece=p?`<span class="sq__piece piece--${ChessEngine.colorOf(p)}" data-f="${f}" data-r="${r}">${PIECE_CHAR[p.toLowerCase()]}</span>`:'';
      html+=`<div class="${cls.join(' ')}" data-f="${f}" data-r="${r}">${coordLabel}${piece}</div>`;
    }
    board.innerHTML=html;
  }

  function renderReviewBoard(){
    const board=$('#reviewBoard');if(!board)return;
    const snap=reviewSnapshot();
    let html='';
    for(let r=0;r<8;r++)for(let f=0;f<8;f++){
      const p=snap.board[r][f];
      const dark=(f+r)%2===1;
      const cls=['sq',dark?'sq--d':'sq--l'];
      if(snap.lastMove&&((snap.lastMove.from.f===f&&snap.lastMove.from.r===r)||(snap.lastMove.to.f===f&&snap.lastMove.to.r===r)))cls.push('sq--last');
      const piece=p?`<span class="sq__piece piece--${ChessEngine.colorOf(p)}">${PIECE_CHAR[p.toLowerCase()]}</span>`:'';
      html+=`<div class="${cls.join(' ')}" data-f="${f}" data-r="${r}">${piece}</div>`;
    }
    board.innerHTML=html;
  }

  /* ---------------- Gameplay ---------------- */
  function bindPlay(){
    $('#board').addEventListener('click',onBoardClick);
    $('#btnUndo').addEventListener('click',undoMove);
    $('#btnFlip').addEventListener('click',()=>{state.flipped=!state.flipped;renderBoard();state.sound.ui();});
    $('#btnHint').addEventListener('click',hintMove);
    $('#btnResign').addEventListener('click',()=>endGame('resign'));
    $('#btnNewGame').addEventListener('click',()=>newGame(true));
    $('#applySetupBtn').addEventListener('click',()=>{newGame(true);showScreen('play');toast('New game started');});
    $$('.side-tab').forEach(t=>t.addEventListener('click',()=>{
      const pane=t.dataset.sideTab;
      $$('.side-tab').forEach(x=>x.classList.toggle('is-active',x===t));
      $$('.side-pane').forEach(p=>p.classList.toggle('is-active',p.id==='pane-'+pane));
      state.sound.ui();
    }));
    $('#movesList').addEventListener('click',e=>{
      const cell=e.target.closest('[data-ply]');
      if(!cell)return;
      const ply=parseInt(cell.dataset.ply,10);
      const eng=new ChessEngine();
      for(let i=0;i<=ply&&i<state.moveLog.length;i++){
        const m=eng.sanToMove(state.moveLog[i].san);
        if(m)eng.makeMove(m,false);
      }
      state.lastMove=eng.history.length?eng.history[eng.history.length-1].m:null;
      renderBoard();
      toast(`Position after ${state.moveLog[ply]?.san||''}`);
    });
  }

  function onBoardClick(e){
    const sq=e.target.closest('.sq');if(!sq)return;
    const f=+sq.dataset.f,r=+sq.dataset.r;
    const engine=state.engine;
    const piece=engine.pieceAt(f,r);
    const color=ChessEngine.colorOf(piece);

    if(state.selected){
      const move=state.legalForSelected.find(m=>m.to.f===f&&m.to.r===r);
      if(move){ makePlayerMove(move);return; }
      if(color===engine.turn && isHumanTurn()){ selectSquare(f,r);return; }
      state.selected=null;state.legalForSelected=[];renderBoard();return;
    }
    if(color===engine.turn && isHumanTurn()) selectSquare(f,r);
  }
  function isHumanTurn(){
    if(state.mode==='human')return true;
    return state.engine.turn===state.playerColor;
  }
  function selectSquare(f,r){
    state.selected={f,r};
    state.legalForSelected=state.engine.movesFrom(f,r);
    state.sound.select();
    renderBoard();
  }

  function makePlayerMove(move){
    if(move.promotion && !move._promoChosen){
      showPromotion(move);return;
    }
    const san=state.engine.moveToSan(move);
    const wasCapture=!!state.engine.pieceAt(move.to.f,move.to.r)||!!move.ep;
    const wasCastle=!!move.castle;
    const givesCheck=false;
    state.engine.makeMove(move,true);
    state.lastMove=move;state.lastMoveSan=san;
    state.moveLog.push({san,fen:state.engine.toFen(),color:ChessEngine.colorOf(move.moving||state.engine.board[move.to.r][move.to.f])});
    state.selected=null;state.legalForSelected=[];
    if(wasCastle)state.sound.castle();
    else if(wasCapture)state.sound.capture();
    else state.sound.move();
    if(state.engine.inCheck(state.engine.turn))setTimeout(()=>state.sound.check(),120);
    renderBoard();renderMoves();updateEval();updateCaptured();
    if(state.engine.isGameOver()){ setTimeout(()=>handleGameEnd(),350);return; }
    if(!isHumanTurn() && state.mode!=='human') scheduleAIMove();
  }

  function scheduleAIMove(){
    $('#moveStatusText').textContent='Maestro is thinking...';
    const delay=380+Math.random()*420;
    setTimeout(()=>{
      if(state.engine.isGameOver())return;
      const m=state.ai.pickMove();
      if(!m)return;
      const san=state.engine.moveToSan(m);
      const capture=!!state.engine.pieceAt(m.to.f,m.to.r)||!!m.ep;
      state.engine.makeMove(m,true);
      state.lastMove=m;state.lastMoveSan=san;
      state.moveLog.push({san,fen:state.engine.toFen(),color:opposite(state.playerColor)});
      if(m.castle)state.sound.castle();else if(capture)state.sound.capture();else state.sound.move();
      if(state.engine.inCheck(state.engine.turn))setTimeout(()=>state.sound.check(),120);
      renderBoard();renderMoves();updateEval();updateCaptured();
      if(state.engine.isGameOver())setTimeout(()=>handleGameEnd(),350);
      else{
        const idea=coachIdeaAfter(san);
        postChat('ai',idea,'play');
      }
    },delay);
  }

  function coachIdeaAfter(san){
    return `<strong>${san}</strong> — ${state.engine.inCheck(state.engine.turn)?'Check! Look for a blocking piece or king escape.':'I would now look at improving my least active piece and checking what my opponent threatens next.'}`;
  }

  function showPromotion(move){
    const modal=$('#promotionModal');
    const color=ChessEngine.colorOf(state.engine.pieceAt(move.from.f,move.from.r));
    $('#promotionOpts').innerHTML=['q','r','b','n'].map(t=>{
      const p=color===WHITE?t.toUpperCase():t;
      return `<button data-piece="${t}">${PIECE_CHAR[p]}</button>`;
    }).join('');
    modal.classList.add('is-open');
    $$('#promotionOpts button').forEach(b=>b.addEventListener('click',()=>{
      modal.classList.remove('is-open');
      makePlayerMove(Object.assign({},move,{promotion:b.dataset.piece,_promoChosen:true}));
    }));
  }
  function bindPromotion(){
    const modal=$('#promotionModal');
    modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.remove('is-open');});
  }

  function undoMove(){
    // Undo back to the human's turn (two plies vs AI).
    let plies=state.mode==='ai'?2:1;
    if(state.playerColor===BLACK && state.mode==='ai')plies=1;
    let count=0;
    while(state.engine.history.length && count<plies){
      state.engine.unmakeMove(state.engine.history[state.engine.history.length-1]);
      state.moveLog.pop();count++;
    }
    state.lastMove=state.engine.history.length?state.engine.history[state.engine.history.length-1].m:null;
    state.lastMoveSan='';
    if(state.moveLog.length)state.lastMoveSan=state.moveLog[state.moveLog.length-1].san;
    state.selected=null;state.legalForSelected=[];
    state.engine.result=null;
    state.sound.ui();renderBoard();renderMoves();updateCaptured();updateEval();
    toast('Move undone');
  }

  function hintMove(){
    if(!isHumanTurn()){toast('Wait for your turn');return;}
    const m=state.ai.pickMove();
    if(!m)return;
    const from=coord(m.from.f,m.from.r),to=coord(m.to.f,m.to.r);
    state.selected={f:m.from.f,r:m.from.r};
    state.legalForSelected=[m];renderBoard();
    state.sound.success();
    toast(`Try ${from}–${to}`);
    postChat('ai',`<strong>Hint:</strong> Consider ${from}→${to}. Ask me why if you want the idea.`,'play');
  }

  function newGame(announce){
    stopClocks();
    state.engine.reset();state.ai.engine=state.engine;
    state.lastMove=null;state.lastMoveSan='';state.moveLog=[];
    state.selected=null;state.legalForSelected=[];
    state.flipped=state.playerColor===BLACK;
    const t=parseInt($('#timeSeg .is-active')?.dataset.time||'600',10);
    state.clocks={w:t,b:t};state.activeClock=WHITE;
    if(t>0)startClock();
    renderBoard();renderMoves();updateCaptured();updateEval();clearChat('play');
    postChat('ai',"New game. Play a move or ask me anything — I'll coach you through the ideas.",'play');
    if(announce)state.sound.move();
  }

  function bindSettings(){
    $$('#modeSeg .segmented__btn').forEach(b=>b.addEventListener('click',()=>{
      $$('#modeSeg .segmented__btn').forEach(x=>x.classList.remove('is-active'));b.classList.add('is-active');
      state.mode=b.dataset.mode;state.sound.ui();
    }));
    const slider=$('#levelSlider');
    slider.addEventListener('input',()=>{
      $('#levelVal').textContent=slider.value+' / 10';
      state.ai.setLevel(+slider.value);saveSettings();
    });
    $$('#colorSeg .segmented__btn').forEach(b=>b.addEventListener('click',()=>{
      $$('#colorSeg .segmented__btn').forEach(x=>x.classList.remove('is-active'));b.classList.add('is-active');
      state.playerColor=b.dataset.color==='r'?(Math.random()<.5?WHITE:BLACK):b.dataset.color;
      state.sound.ui();
    }));
    $$('#timeSeg .segmented__btn').forEach(b=>b.addEventListener('click',()=>{
      $$('#timeSeg .segmented__btn').forEach(x=>x.classList.remove('is-active'));b.classList.add('is-active');
      state.sound.ui();
    }));
  }

  function updateStatusUI(){
    const status=$('#moveStatusText');if(!status)return;
    if(state.engine.isGameOver()){
      status.textContent=state.engine.result.type==='checkmate'?'Checkmate':'Draw';
    } else {
      const turn=state.engine.turn===WHITE?'White':'Black';
      const chk=state.engine.inCheck(state.engine.turn)?' · in check':'';
      status.textContent=turn+' to move'+chk;
    }
    $('#playerMeta').textContent=state.mode==='ai'?`Level ${state.ai.level} · ${state.ai.level*150+300}`:state.mode==='human'?'Local game':'Guided by Maestro';
    $('#opponentName').textContent=state.mode==='human'?'Player 2':state.mode==='coach'?'Maestro (coach)':'Maestro (AI)';
    $('#opponentMeta').textContent=`Level ${state.ai.level} · ${state.ai.level*150+300}`;
    updateClockUI();
  }

  function renderMoves(){
    const list=$('#movesList');if(!list)return;
    if(!state.moveLog.length){list.innerHTML='<p class="moves-empty">Moves will appear here. Make your first move!</p>';return;}
    let html='';
    for(let i=0;i<state.moveLog.length;i+=2){
      const w=state.moveLog[i],b=state.moveLog[i+1];
      html+=`<div class="move-row"><span class="move-row__num">${i/2+1}.</span>
        <span class="move-row__white ${i===state.moveLog.length-1?'is-current':''}" data-ply="${i}">${w.san}</span>
        <span class="move-row__black ${i+1===state.moveLog.length-1?'is-current':''}" data-ply="${i+1}">${b?b.san:''}</span></div>`;
    }
    list.innerHTML=html;list.scrollTop=list.scrollHeight;
  }

  function jumpToPly(ply){
    toast(`Move ${Math.floor(ply/2)+1}${ply%2? '...':'.'} — ${state.moveLog[ply]?.san||''}`);
  }

  function updateEval(){
    const cp=state.engine.evaluate();
    const pawns=cp/100;
    const pct=Math.max(2,Math.min(98,50+pawns*3.2));
    $('#evalFill').style.width=pct+'%';
    $('#evalText').textContent=(pawns>0?'+':'')+pawns.toFixed(1);
  }

  function updateCaptured(){
    const counts={w:[],b:[]};
    const start={p:8,n:2,b:2,r:2,q:1,k:0};
    for(let r=0;r<8;r++)for(let f=0;f<8;f++){
      const p=state.engine.board[r][f];
      if(!p)continue;
      const c=ChessEngine.colorOf(p),t=ChessEngine.typeOf(p);
      if(t!=='k' && start[t]>0){ /* placeholder */ }
    }
    // derive captures from material difference
    const initial={p:8,n:2,b:2,r:2,q:1};
    const now={w:{p:0,n:0,b:0,r:0,q:0},b:{p:0,n:0,b:0,r:0,q:0}};
    for(let r=0;r<8;r++)for(let f=0;f<8;f++){
      const p=state.engine.board[r][f];if(!p)continue;
      const t=ChessEngine.typeOf(p);if(t==='k')continue;
      now[ChessEngine.colorOf(p)][t]++;
    }
    const lost={w:[],b:[]};
    for(const c of ['w','b'])for(const t of ['p','n','b','r','q']){
      const diff=initial[t]-now[c][t];
      for(let i=0;i<diff;i++) lost[c].push(PIECE_CHAR[c===WHITE?t:t.toUpperCase()]);
    }
    // capturedTop = pieces white captured (black pieces lost); capturedBottom = black captured white pieces
    $('#capturedTop').textContent=lost.b.join('');
    $('#capturedBottom').textContent=lost.w.join('');
  }

  function startClock(){stopClocks();state.clockTimer=setInterval(tickClocks,1000);}
  function stopClocks(){if(state.clockTimer)clearInterval(state.clockTimer);state.clockTimer=null;}
  function tickClocks(){
    const total=parseInt($('#timeSeg .is-active')?.dataset.time||'600',10);
    if(!total||state.engine.isGameOver())return;
    if(!isHumanTurn()&&state.mode!=='human')return; // AI thinks on its own time
    if(state.clocks[state.engine.turn]>0)state.clocks[state.engine.turn]--;
    updateClockUI();
    if(state.clocks[state.engine.turn]<=0)endGame('timeout');
  }
  function updateClockUI(){
    const fmt=s=>`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
    const top=$('#clockTop'),bottom=$('#clockBottom');
    const topColor=state.flipped?WHITE:BLACK;
    const bottomColor=state.flipped?BLACK:WHITE;
    if(top){top.textContent=fmt(state.clocks[topColor]);top.classList.toggle('is-low',state.clocks[topColor]<30);
      top.classList.toggle('player-chip__clock--active',state.engine.turn===topColor&&!state.engine.isGameOver());}
    if(bottom){bottom.textContent=fmt(state.clocks[bottomColor]);bottom.classList.toggle('is-low',state.clocks[bottomColor]<30);
      bottom.classList.toggle('player-chip__clock--active',state.engine.turn===bottomColor&&!state.engine.isGameOver());}
  }

  function handleGameEnd(){
    stopClocks();
    const r=state.engine.result;
    let title,desc,eyebrow='Game complete';
    if(r.type==='checkmate'){
      const win=r.winner===state.playerColor;
      title=state.mode==='human'?(r.winner===WHITE?'White wins':'Black wins'):(win?'Victory':'Defeat');
      desc=win?'Brilliant. Review the game to see exactly where you gained the advantage.':'Good effort. Your coach has marked the key moments where the game turned.';
      if(win)state.profile.elo+=12;else state.profile.elo=Math.max(100,state.profile.elo-8);
      sparkle();
    } else {title='Draw';desc=r.type==='stalemate'?'Stalemate — the king was not in check but had no legal moves.':'The game ended in a draw.';}
    state.profile.accuracy=Math.max(60,Math.min(96,70+state.moveLog.length/3));
    state.reviewAvailable=true;saveProfile();renderHome();
    $('#gameOverTitle').textContent=title;$('#gameOverDesc').textContent=desc;$('#gameOverEyebrow').textContent=eyebrow;
    $('#gameOverOverlay').classList.add('is-open');state.sound.gameEnd();
  }
  function endGame(reason){
    state.engine.result=reason==='resign'?{type:'resignation',winner:opposite(state.playerColor)}:{type:'timeout',winner:opposite(state.engine.turn)};
    handleGameEnd();
  }
  function bindGameOver(){
    $('#gameOverAgain').addEventListener('click',()=>{$('#gameOverOverlay').classList.remove('is-open');newGame(true);showScreen('play');});
    $('#gameOverReview').addEventListener('click',()=>{$('#gameOverOverlay').classList.remove('is-open');showScreen('review');});
  }

  /* ---------------- Puzzles ---------------- */
  function buildPuzzle(){
    const p=ChessData.PUZZLES[state.puzzleIndex%ChessData.PUZZLES.length];
    state.puzzleEngine=new ChessEngine().setPosition(p.fen);
    state.currentPuzzle=p;state.puzzleSel=null;state.puzzleLegal=[];state.puzzleStep=0;state.puzzleHinted=false;
    $('#puzzleTitle').textContent=p.title;
    $('#puzzleSubtitle').textContent=p.sub;
    $('#puzzleRating').textContent=p.rating;
    $('#puzzleFeedback').className='puzzle-feedback';
    $('#puzzleFeedbackText').textContent=p.hint?'Find the strongest continuation.':'Find the best move.';
    renderPuzzleBoard();
    $('#pzSolved').textContent=state.puzzleSolved;
    $('#pzStreak').textContent=state.puzzleStreak;
    $('#pzRating').textContent=state.puzzleRating;
  }
  function bindPuzzles(){
    $('#puzzleBoard').addEventListener('click',onPuzzleClick);
    $('#puzzleHintBtn').addEventListener('click',()=>{
      state.puzzleHinted=true;
      const p=state.currentPuzzle;
      $('#puzzleFeedback').className='puzzle-feedback';
      $('#puzzleFeedbackText').textContent=p.hint;
      state.sound.select();
    });
    $('#puzzleResetBtn').addEventListener('click',()=>{buildPuzzle();state.sound.ui();toast('Puzzle reset');});
    $('#puzzleNextBtn').addEventListener('click',()=>{
      state.puzzleIndex++;buildPuzzle();state.sound.ui();
    });
    $$('#themeList .theme-item').forEach(b=>b.addEventListener('click',()=>{
      $$('#themeList .theme-item').forEach(x=>x.classList.remove('is-active'));b.classList.add('is-active');
      const theme=b.dataset.theme;
      const pool=ChessData.PUZZLES.filter(p=>theme==='all'||p.theme===theme);
      if(pool.length){state.puzzleIndex=ChessData.PUZZLES.indexOf(pool[Math.floor(Math.random()*pool.length)]);buildPuzzle();}
      state.sound.ui();
    }));
  }
  function onPuzzleClick(e){
    const sq=e.target.closest('.sq');if(!sq)return;
    const f=+sq.dataset.f,r=+sq.dataset.r;
    const eng=state.puzzleEngine,p=eng.pieceAt(f,r),color=ChessEngine.colorOf(p);
    if(state.puzzleSel){
      const m=state.puzzleLegal.find(x=>x.to.f===f&&x.to.r===r);
      if(m){solvePuzzleStep(m);return;}
      if(color===eng.turn){selectPuzzleSquare(f,r);return;}
      state.puzzleSel=null;state.puzzleLegal=[];renderPuzzleBoard();return;
    }
    if(color===eng.turn)selectPuzzleSquare(f,r);
  }
  function selectPuzzleSquare(f,r){
    state.puzzleSel={f,r};
    state.puzzleLegal=state.puzzleEngine.movesFrom(f,r);
    state.sound.select();renderPuzzleBoard();
  }
  function solvePuzzleStep(m){
    const expected=state.currentPuzzle.solution[state.puzzleStep];
    let san;
    try{san=state.puzzleEngine.moveToSan(m);}catch(e){san='';}
    const ok=san.replace(/[+#]/g,'')===expected.replace(/[+#]/g,'');
    if(!ok){
      state.puzzleStreak=0;state.puzzleRating=Math.max(100,state.puzzleRating-10);
      state.sound.error();
      $('#puzzleFeedback').className='puzzle-feedback is-error';
      $('#puzzleFeedbackText').textContent=`Not quite — ${expected.replace(/[+#]/g,'')} was stronger. Try again!`;
      renderPuzzleBoard();
      return;
    }
    state.puzzleEngine.makeMove(m,true);state.puzzleStep++;
    state.sound.success();sparkleAt(e?e.clientX:window.innerWidth/2,e?e.clientY:window.innerHeight/2);
    if(state.puzzleStep>=state.currentPuzzle.solution.length){
      state.puzzleSolved++;state.puzzleStreak++;state.puzzleRating+=12;
      state.profile.solved++;state.profile.tactics=Math.min(100,state.profile.tactics+3);
      saveProfile();renderHome();
      $('#puzzleFeedback').className='puzzle-feedback is-success';
      $('#puzzleFeedbackText').textContent=`Correct! ${state.currentPuzzle.title} — well calculated.`;
      $('#pzSolved').textContent=state.puzzleSolved;
      $('#pzStreak').textContent=state.puzzleStreak;
      $('#pzRating').textContent=state.puzzleRating;
      setTimeout(()=>{if(state.puzzleStep>=state.currentPuzzle.solution.length){state.puzzleIndex++;buildPuzzle();}},1500);
    } else {
      $('#puzzleFeedback').className='puzzle-feedback is-success';
      $('#puzzleFeedbackText').textContent='Good — continue the line.';
    }
    state.puzzleSel=null;state.puzzleLegal=[];renderPuzzleBoard();
  }

  /* ---------------- Review ---------------- */
  function reviewSnapshot(){
    // Reconstruct position at reviewIndex from a stored game or demo line.
    const eng=new ChessEngine();
    const moves=state.reviewMoves||demoReviewMoves();
    let last=null;
    for(let i=0;i<=state.reviewIndex && i<moves.length;i++){
      const san=moves[i];
      const m=eng.sanToMove(san);
      if(m){eng.makeMove(m,false);last=m;}
    }
    return {board:eng.board,lastMove:last,engine:eng};
  }
  function demoReviewMoves(){
    return ['e4','e5','Nf3','Nc6','Bc4','Bc5','c3','Nf6','d3','d6','O-O','O-O','Bb3','a6','Nbd2','Ba7','Re1','Re8','Nf1','h6','Ng3','Be6','Bc2','Ne7','d4','exd4','cxd4','d5','e5','Ne4','Nd2','Nxd2','Qxd2','Qd7','Qf4','Rac8','Qxf7+'];
  }
  function renderReview(){
    const snap=reviewSnapshot();
    renderReviewBoard();
    $('#revMoveLabel').textContent=`Move ${Math.floor(state.reviewIndex/2)+1}${state.reviewIndex%2?'...':'.'}`;
    const moments=ChessData.REVIEW_MOMENTS;
    $('#keyMoments').innerHTML=moments.map((m,i)=>`
      <div class="key-moment" data-km="${i}">
        <span class="key-moment__badge km--${m.type}">${m.type==='best'?'★':m.type==='good'?'✓':m.type==='inacc'?'!':'?'}</span>
        <div><p class="key-moment__title">${m.san} · Move ${m.move}</p><p class="key-moment__text">${m.text}</p></div>
      </div>`).join('');
    $$('.key-moment').forEach(el=>el.addEventListener('click',()=>{
      state.reviewIndex=Math.min(demoReviewMoves().length-1,ChessData.REVIEW_MOMENTS[+el.dataset.km].move*2-2);
      renderReview();state.sound.ui();
    }));
    $('#coachSummary').innerHTML=ChessData.COACH_SUMMARY;
    // accuracy ring
    const acc=state.profile.accuracy||71;
    $('#accuracyVal').textContent=Math.round(acc)+'%';
    $('#accuracyRingFill').style.strokeDashoffset=String(314-314*acc/100);
    $('#reviewGameTitle').textContent=state.reviewAvailable?'Your last game':'Sample game review';
    $('#reviewScore').textContent='1–0';
    $('#reviewMeta').textContent='Win vs Maestro · 10 min · 38 moves';
    $('#reviewBest').textContent=Math.max(1,Math.round(state.moveLog.length*.35));
    $('#reviewGood').textContent=Math.max(1,Math.round(state.moveLog.length*.4));
  }
  function bindReview(){
    $('#revFirst').addEventListener('click',()=>{state.reviewIndex=0;renderReview();state.sound.ui();});
    $('#revPrev').addEventListener('click',()=>{state.reviewIndex=Math.max(0,state.reviewIndex-1);renderReview();state.sound.ui();});
    $('#revNext').addEventListener('click',()=>{state.reviewIndex=Math.min(demoReviewMoves().length-1,state.reviewIndex+1);renderReview();state.sound.ui();});
    $('#revLast').addEventListener('click',()=>{state.reviewIndex=demoReviewMoves().length-1;renderReview();state.sound.ui();});
    $$('[data-review-tab]').forEach(t=>t.addEventListener('click',()=>{
      $$('[data-review-tab]').forEach(x=>x.classList.toggle('is-active',x===t));
      $$('.review-pane').forEach(p=>p.classList.toggle('is-active',p.id==='revPane-'+t.dataset.reviewTab));
      state.sound.ui();
    }));
  }

  /* ---------------- Learn ---------------- */
  function bindLearn(){
    $$('#learnTabs [data-learn-tab]').forEach(b=>b.addEventListener('click',()=>{
      $$('#learnTabs [data-learn-tab]').forEach(x=>x.classList.toggle('is-active',x===b));
      renderLessons(b.dataset.learnTab);state.sound.ui();
    }));
  }
  function renderLessons(tab='openings'){
    const grid=$('#lessonGrid');
    grid.innerHTML=(ChessData.LESSONS[tab]||[]).map(l=>`
      <button class="lesson-card card" data-lesson="${l.id}">
        <div class="lesson-card__icon" style="background:var(--${l.tone}-soft);color:var(--${l.tone})">${l.icon}</div>
        <p class="lesson-card__tag">${l.tag}</p>
        <h4 class="lesson-card__title">${l.title}</h4>
        <p class="lesson-card__desc">${l.desc}</p>
        <div class="lesson-card__foot"><span>${l.mins} min</span><div class="progress"><div class="progress__bar" style="width:${l.tone==='gold'?35:l.tone==='green'?60:20}%"></div></div></div>
      </button>`).join('');
    $$('[data-lesson]').forEach(b=>b.addEventListener('click',()=>{
      const id=b.dataset.lesson;
      let lesson=null;
      Object.values(ChessData.LESSONS).forEach(arr=>arr.forEach(l=>{if(l.id===id)lesson=l;}));
      if(!lesson)return;
      openModal(`<h3>${lesson.title}</h3><p class="modal__sub">${lesson.tag} · ${lesson.mins} min lesson</p>
        <p class="muted">${lesson.desc}</p>
        <div style="margin:18px 0;padding:14px;border-radius:12px;background:rgba(232,200,106,.07);border:1px solid var(--line);font-size:12px;line-height:1.7" class="muted">
          <strong style="color:var(--gold)">Key takeaway:</strong> ${lesson.desc}
        </div>
        <button class="btn btn--primary btn--full" id="lessonPracticeBtn">Practice on the board</button>`);
      $('#lessonPracticeBtn').addEventListener('click',()=>{closeModal();showScreen('play');});
      state.sound.ui();
    }));
  }

  /* ---------------- Coach / chat ---------------- */
  function initCoachChats(){
    $('#coachChat').innerHTML='';
    $('#coachChatMain').innerHTML=`
      <div class="chat-msg chat-msg--ai">
        <div class="chat-msg__avatar">M</div>
        <div class="chat-msg__bubble"><p class="chat-msg__name">Maestro</p>
        <p>Hello! I'm your chess coach. I can build a study plan, explain an opening, analyze a move, or answer anything tactical. Ask away.</p></div>
      </div>`;
    $('#chatForm').addEventListener('submit',e=>{
      e.preventDefault();const v=$('#chatInput').value.trim();if(!v)return;
      $('#chatInput').value='';sendCoachMessage(v,'play');
    });
    $('#coachForm').addEventListener('submit',e=>{
      e.preventDefault();const v=$('#coachInput').value.trim();if(!v)return;
      $('#coachInput').value='';sendCoachMessage(v,'coach');
    });
    $$('[data-ask]').forEach(b=>b.addEventListener('click',()=>{
      const screen=b.closest('.screen')?.id==='screen-coach'?'coach':'play';
      sendCoachMessage(b.dataset.ask,screen);
    }));
    $('#clearChatBtn').addEventListener('click',()=>{clearChat('coach');initCoachChats();state.sound.ui();});
  }
  function sendCoachMessage(text,screen){
    postChat('user',escapeHtml(text),screen);
    const typing=postChat('ai','<div class="typing-dots"><span></span><span></span><span></span></div>',screen);
    const context={
      fen:state.engine.toFen(),
      lastMoveSan:state.lastMoveSan,
      phase:state.moveLog.length<10?'opening':state.moveLog.length<45?'middlegame':'endgame'
    };
    state.ai.coach(text,context).then(reply=>{
      if(typing&&typing.parentNode)typing.innerHTML=`<p class="chat-msg__name">Maestro</p><p>${reply}</p>`;
    });
  }
  function postChat(who,html,screen){
    const container=screen==='coach'?$('#coachChatMain'):$('#coachChat');
    if(!container)return null;
    const el=document.createElement('div');
    el.className='chat-msg chat-msg--'+(who==='user'?'user':'ai');
    el.innerHTML=`<div class="chat-msg__avatar">${who==='user'?'Y':'M'}</div><div class="chat-msg__bubble">${who==='user'?`<p>${html}</p>`:html}</div>`;
    container.appendChild(el);container.scrollTop=container.scrollHeight;
    return el.querySelector('.chat-msg__bubble');
  }
  function clearChat(screen){
    const c=screen==='coach'?$('#coachChatMain'):$('#coachChat');if(c)c.innerHTML='';
  }

  /* ---------------- Drag & drop + native bridge ---------------- */
  function bindDrag(){
    $$('.board').forEach(board=>{
      let dragging=null,ghost=null;
      board.addEventListener('pointerdown',e=>{
        const piece=e.target.closest('.sq__piece');if(!piece)return;
        const isPuzzle=board.id==='puzzleBoard';
        const eng=isPuzzle?state.puzzleEngine:state.engine;
        const f=+piece.dataset.f,r=+piece.dataset.r;
        if(ChessEngine.colorOf(eng.pieceAt(f,r))!==eng.turn)return;
        if(!isPuzzle&&!isHumanTurn())return;
        dragging={f,r,isPuzzle,startX:e.clientX,startY:e.clientY,moved:false};
      });
      window.addEventListener('pointermove',e=>{
        if(!dragging)return;
        if(!dragging.moved && Math.hypot(e.clientX-dragging.startX,e.clientY-dragging.startY)<6)return;
        if(!dragging.moved){
          dragging.moved=true;
          const eng=dragging.isPuzzle?state.puzzleEngine:state.engine;
          const p=eng.pieceAt(dragging.f,dragging.r);
          ghost=document.createElement('div');ghost.className='piece-ghost';
          ghost.textContent=PIECE_CHAR[p.toLowerCase()];
          document.body.appendChild(ghost);
          // show legal squares
          if(dragging.isPuzzle){state.puzzleSel={f:dragging.f,r:dragging.r};state.puzzleLegal=eng.movesFrom(dragging.f,dragging.r);renderPuzzleBoard();}
          else{state.selected={f:dragging.f,r:dragging.r};state.legalForSelected=eng.movesFrom(dragging.f,dragging.r);renderBoard();}
        }
        ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
      });
      window.addEventListener('pointerup',e=>{
        if(!dragging)return;
        const d=dragging;dragging=null;
        if(ghost){ghost.remove();ghost=null;}
        if(!d.moved)return;
        const el=document.elementFromPoint(e.clientX,e.clientY);
        const sq=el?el.closest('.sq'):null;
        if(!sq)return;
        const tf=+sq.dataset.f,tr=+sq.dataset.r;
        const eng=d.isPuzzle?state.puzzleEngine:state.engine;
        const m=eng.movesFrom(d.f,d.r).find(x=>x.to.f===tf&&x.to.r===tr);
        if(m){
          if(d.isPuzzle){state.puzzleSel=null;state.puzzleLegal=[];solvePuzzleStep(m);}
          else{makePlayerMove(m);}
        } else {
          if(d.isPuzzle){state.puzzleSel=null;state.puzzleLegal=[];renderPuzzleBoard();}
          else{state.selected=null;state.legalForSelected=[];renderBoard();}
        }
      });
    });
  }
  function bindNativeBridge(){
    window.ChessAppReady=true;
    window.chessMasterNative=(action,payload)=>{
      try{
        if(action==='newGame'){newGame(true);showScreen('play');return 'ok';}
        if(action==='screen'){showScreen(payload);return 'ok';}
        if(action==='fen'){return state.engine.toFen();}
        if(action==='geminiKey'){
          state.ai.geminiKey=payload||'';
          saveSettings();
          if(payload) toast('Gemini connected via AI Studio');
          return 'ok';
        }
        return 'unknown';
      }catch(e){return 'error:'+e.message;}
    };
  }

  /* ---------------- Utilities ---------------- */
  function toast(msg){
    const stack=$('#toastStack');
    const el=document.createElement('div');el.className='toast';el.textContent=msg;
    stack.appendChild(el);
    setTimeout(()=>{el.classList.add('is-out');setTimeout(()=>el.remove(),300);},2600);
  }
  function sparkle(){
    for(let i=0;i<14;i++){
      setTimeout(()=>sparkleAt(window.innerWidth/2+(Math.random()-.5)*260,window.innerHeight/2+(Math.random()-.5)*160),i*60);
    }
  }
  function sparkleAt(x,y){
    const el=document.createElement('div');el.className='sparkle';el.textContent=['✦','★','✧','✨'][Math.floor(Math.random()*4)];
    el.style.left=x+'px';el.style.top=y+'px';document.body.appendChild(el);
    setTimeout(()=>el.remove(),850);
  }
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

  document.addEventListener('DOMContentLoaded',()=>{
    bindGameOver();
    boot();
  });
})();
