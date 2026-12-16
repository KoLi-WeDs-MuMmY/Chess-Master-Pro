/**
 * Chess engine core — pure JavaScript, zero dependencies.
 * Fast enough for smooth WebView play; the Rust engine (rust-engine/)
 * handles deep analysis through the native bridge when available.
 */
(function (global) {
  'use strict';

  const WHITE = 'w', BLACK = 'b';
  const PAWN='p', KNIGHT='n', BISHOP='b', ROOK='r', QUEEN='q', KING='k';
  const PIECE_CHAR = { p:'♟', n:'♞', b:'♝', r:'♜', q:'♛', k:'♚' };
  const FILES = 'abcdefgh';
  const KNIGHT_DELTAS = [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
  const KING_DELTAS = [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
  const BISHOP_DIRS = [[1,1],[1,-1],[-1,1],[-1,-1]];
  const ROOK_DIRS = [[1,0],[-1,0],[0,1],[0,-1]];
  const VAL = { p:100, n:320, b:330, r:500, q:900, k:20000 };

  const PST = {
    p:[0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5,
       0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    n:[-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30,
       -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30,
       -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    b:[-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10,
       -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10,
       -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    r:[0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
       -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    q:[-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10,
       -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10,
       -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    k:[20,30,10,0,0,10,30,20, 20,20,0,0,0,0,20,20, -10,-20,-20,-20,-20,-20,-20,-10,
       -20,-30,-30,-40,-40,-30,-30,-20, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
       -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30]
  };

  function opposite(c){ return c === WHITE ? BLACK : WHITE; }
  function onBoard(f,r){ return f>=0 && f<8 && r>=0 && r<8; }
  function coord(f,r){ return FILES[f] + (8-r); }
  function parseCoord(s){
    if (!s || s.length < 2) return null;
    const f = FILES.indexOf(s[0].toLowerCase());
    const r = 8 - parseInt(s[1],10);
    return onBoard(f,r) ? {f, r} : null;
  }

  class ChessEngine {
    constructor(){
      this.reset();
    }

    reset(){
      this.board = [
        ['r','n','b','q','k','b','n','r'],
        ['p','p','p','p','p','p','p','p'],
        [null,null,null,null,null,null,null,null],
        [null,null,null,null,null,null,null,null],
        [null,null,null,null,null,null,null,null],
        [null,null,null,null,null,null,null,null],
        ['P','P','P','P','P','P','P','P'],
        ['R','N','B','Q','K','B','N','R']
      ];
      this.turn = WHITE;
      this.castling = { wk:true, wq:true, bk:true, bq:true };
      this.ep = null;
      this.halfmove = 0;
      this.fullmove = 1;
      this.history = [];
      this.result = null;
    }

    pieceAt(f,r){ return this.board[r][f]; }
    static colorOf(piece){ return !piece ? null : (piece === piece.toUpperCase() ? WHITE : BLACK); }
    static typeOf(piece){ return piece ? piece.toLowerCase() : null; }

    setPosition(fen){
      this.reset();
      // Clear every square before placing FEN pieces (reset only sets the start layout).
      for (let r=0;r<8;r++) for (let f=0;f<8;f++) this.board[r][f]=null;
      const parts = fen.trim().split(/\s+/);
      const rows = parts[0].split('/');
      for (let r=0;r<8;r++){
        let f=0;
        for (const ch of rows[r]){
          if (/\d/.test(ch)) f += parseInt(ch,10);
          else { this.board[r][f] = ch; f++; }
        }
      }
      this.turn = parts[1] || WHITE;
      const cast = parts[2] || '-';
      this.castling = { wk:cast.includes('K'), wq:cast.includes('Q'), bk:cast.includes('k'), bq:cast.includes('q') };
      this.ep = parts[3] && parts[3] !== '-' ? parseCoord(parts[3]) : null;
      this.halfmove = parseInt(parts[4]||'0',10);
      this.fullmove = parseInt(parts[5]||'1',10);
      return this;
    }

    toFen(){
      let rows=[];
      for (let r=0;r<8;r++){
        let row='', empty=0;
        for (let f=0;f<8;f++){
          const p=this.board[r][f];
          if(!p) empty++;
          else { if(empty){row+=empty;empty=0;} row+=p; }
        }
        if(empty) row+=empty;
        rows.push(row);
      }
      let cast = (this.castling.wk?'K':'')+(this.castling.wq?'Q':'')+(this.castling.bk?'k':'')+(this.castling.bq?'q':'') || '-';
      return `${rows.join('/')} ${this.turn} ${cast} ${this.ep?coord(this.ep.f,this.ep.r):'-'} ${this.halfmove} ${this.fullmove}`;
    }

    isSquareAttacked(f,r,byColor){
      // Pawns
      const dir = byColor === WHITE ? 1 : -1; // from target looking back toward attacker
      for (const df of [-1,1]){
        const af=f+df, ar=r+dir;
        if (onBoard(af,ar)){
          const p=this.board[ar][af];
          if (p && ChessEngine.colorOf(p)===byColor && ChessEngine.typeOf(p)===PAWN) return true;
        }
      }
      // Knights
      for (const [df,dr] of KNIGHT_DELTAS){
        const af=f+df, ar=r+dr;
        if (onBoard(af,ar)){
          const p=this.board[ar][af];
          if (p && ChessEngine.colorOf(p)===byColor && ChessEngine.typeOf(p)===KNIGHT) return true;
        }
      }
      // King
      for (const [df,dr] of KING_DELTAS){
        const af=f+df, ar=r+dr;
        if (onBoard(af,ar)){
          const p=this.board[ar][af];
          if (p && ChessEngine.colorOf(p)===byColor && ChessEngine.typeOf(p)===KING) return true;
        }
      }
      // Sliding: bishop/queen diagonals, rook/queen straights
      for (const dirs of [BISHOP_DIRS, ROOK_DIRS]){
        for (const [df,dr] of dirs){
          let af=f+df, ar=r+dr;
          while (onBoard(af,ar)){
            const p=this.board[ar][af];
            if (p){
              if (ChessEngine.colorOf(p)===byColor){
                const t=ChessEngine.typeOf(p);
                if (dirs===BISHOP_DIRS ? (t===BISHOP||t===QUEEN) : (t===ROOK||t===QUEEN)) return true;
              }
              break;
            }
            af+=df; ar+=dr;
          }
        }
      }
      return false;
    }

    findKing(color){
      const target=(color===WHITE?'K':'k');
      for (let r=0;r<8;r++) for (let f=0;f<8;f++){
        if (this.board[r][f]===target) return {f,r};
      }
      return null;
    }
    inCheck(color){
      const k=this.findKing(color||this.turn);
      return k ? this.isSquareAttacked(k.f,k.r,opposite(color||this.turn)) : false;
    }

    pseudoMoves(color=this.turn){
      const moves=[];
      const add=(from,to,extra={})=>moves.push(Object.assign({from,to},extra));
      for (let r=0;r<8;r++) for (let f=0;f<8;f++){
        const p=this.board[r][f];
        if (!p || ChessEngine.colorOf(p)!==color) continue;
        const t=ChessEngine.typeOf(p);
        const from={f,r};
        if (t===PAWN){
          const dir = color===WHITE?-1:1;
          const startRow = color===WHITE?6:1;
          const promoRow = color===WHITE?0:7;
          const nr=r+dir;
          if (onBoard(f,nr) && !this.board[nr][f]){
            if (nr===promoRow){ for(const pr of [QUEEN,ROOK,BISHOP,KNIGHT]) add(from,{f,r:nr},{promotion:pr}); }
            else add(from,{f,r:nr});
            if (r===startRow && !this.board[r+2*dir][f]){
              add(from,{f,r:r+2*dir},{enPassant:true});
            }
          }
          for (const df of [-1,1]){
            const nf=f+df;
            if (!onBoard(nf,nr)) continue;
            const target=this.board[nr][nf];
            if (target && ChessEngine.colorOf(target)!==color){
              if (nr===promoRow){ for(const pr of [QUEEN,ROOK,BISHOP,KNIGHT]) add(from,{f:nf,r:nr},{promotion:pr}); }
              else add(from,{f:nf,r:nr});
            } else if (this.ep && this.ep.f===nf && this.ep.r===nr){
              add(from,{f:nf,r:nr},{ep:true});
            }
          }
        } else if (t===KNIGHT){
          for (const [df,dr] of KNIGHT_DELTAS){
            const nf=f+df,nr=r+dr;
            if (onBoard(nf,nr) && (!this.board[nr][nf] || ChessEngine.colorOf(this.board[nr][nf])!==color)) add(from,{f:nf,r:nr});
          }
        } else if (t===KING){
          for (const [df,dr] of KING_DELTAS){
            const nf=f+df,nr=r+dr;
            if (onBoard(nf,nr) && (!this.board[nr][nf] || ChessEngine.colorOf(this.board[nr][nf])!==color)) add(from,{f:nf,r:nr});
          }
          // Castling
          const home = color===WHITE?7:0;
          if (r===home && f===4){
            const kSide = color===WHITE?this.castling.wk:this.castling.bk;
            const qSide = color===WHITE?this.castling.wq:this.castling.bq;
            if (kSide && !this.board[home][5] && !this.board[home][6] &&
                this.board[home][7]===(color===WHITE?'R':'r') &&
                !this.isSquareAttacked(4,home,opposite(color)) && !this.isSquareAttacked(5,home,opposite(color)) && !this.isSquareAttacked(6,home,opposite(color))){
              add(from,{f:6,r:home},{castle:'k'});
            }
            if (qSide && !this.board[home][3] && !this.board[home][2] && !this.board[home][1] &&
                this.board[home][0]===(color===WHITE?'R':'r') &&
                !this.isSquareAttacked(4,home,opposite(color)) && !this.isSquareAttacked(3,home,opposite(color)) && !this.isSquareAttacked(2,home,opposite(color))){
              add(from,{f:2,r:home},{castle:'q'});
            }
          }
        } else {
          const dirs = t===BISHOP?BISHOP_DIRS : t===ROOK?ROOK_DIRS : [...BISHOP_DIRS,...ROOK_DIRS];
          for (const [df,dr] of dirs){
            let nf=f+df,nr=r+dr;
            while (onBoard(nf,nr)){
              const target=this.board[nr][nf];
              if (!target) add(from,{f:nf,r:nr});
              else {
                if (ChessEngine.colorOf(target)!==color) add(from,{f:nf,r:nr});
                break;
              }
              nf+=df;nr+=dr;
            }
          }
        }
      }
      return moves;
    }

    legalMoves(color=this.turn){
      const out=[];
      const enemy=opposite(color);
      for (const m of this.pseudoMoves(color)){
        let safe;
        if (m.castle){
          // Castling legality is already checked in pseudoMoves (king not in check,
          // transit squares safe). The destination square must also be safe.
          safe = !this.isSquareAttacked(m.to.f, m.to.r, enemy);
        } else {
          const snap=JSON.stringify({b:this.board,c:this.castling,e:this.ep,h:this.halfmove,f:this.fullmove,t:this.turn,r:this.result});
          this.makeMove(m,false);
          safe=!this.inCheck(color);
          const o=JSON.parse(snap);
          this.board=o.b;this.castling=o.c;this.ep=o.e;this.halfmove=o.h;this.fullmove=o.f;this.turn=o.t;this.result=o.r;
        }
        if(safe) out.push(m);
      }
      return out;
    }

    movesFrom(f,r,color=this.turn){
      return this.legalMoves(color).filter(m=>m.from.f===f && m.from.r===r);
    }

    makeMove(m, updateHistory=true){
      const moving=this.board[m.from.r][m.from.f];
      const captured=this.board[m.to.r][m.to.f];
      const color=ChessEngine.colorOf(moving);
      const undo={
        moving, captured, m,
        castling:{...this.castling}, ep:this.ep, halfmove:this.halfmove, fullmove:this.fullmove,
        turn:this.turn, result:this.result,
        rookFrom:null, rookTo:null, epCaptured:null
      };
      // en passant capture
      if (m.ep){
        const capRow = m.from.r;
        undo.epCaptured = this.board[capRow][m.to.f];
        this.board[capRow][m.to.f]=null;
      }
      this.board[m.from.r][m.from.f]=null;
      let placed = m.promotion ? (color===WHITE?m.promotion.toUpperCase():m.promotion.toLowerCase()) : moving;
      this.board[m.to.r][m.to.f]=placed;
      // castling rook
      if (m.castle){
        const home=m.from.r;
        if(m.castle==='k'){
          undo.rookFrom={f:7,r:home};undo.rookTo={f:5,r:home};
          this.board[home][5]=this.board[home][7];this.board[home][7]=null;
        } else {
          undo.rookFrom={f:0,r:home};undo.rookTo={f:3,r:home};
          this.board[home][3]=this.board[home][0];this.board[home][0]=null;
        }
      }
      // rights
      if (ChessEngine.typeOf(moving)===KING){ if(color===WHITE){this.castling.wk=false;this.castling.wq=false;}else{this.castling.bk=false;this.castling.bq=false;} }
      if (m.from.f===0 && m.from.r===0) this.castling.bq=false;
      if (m.from.f===7 && m.from.r===0) this.castling.bk=false;
      if (m.from.f===0 && m.from.r===7) this.castling.wq=false;
      if (m.from.f===7 && m.from.r===7) this.castling.wk=false;
      if (m.to.f===0 && m.to.r===0) this.castling.bq=false;
      if (m.to.f===7 && m.to.r===0) this.castling.bk=false;
      if (m.to.f===0 && m.to.r===7) this.castling.wq=false;
      if (m.to.f===7 && m.to.r===7) this.castling.wk=false;
      // ep square
      this.ep = null;
      if (ChessEngine.typeOf(moving)===PAWN && Math.abs(m.to.r-m.from.r)===2){
        this.ep={f:m.from.f, r:(m.from.r+m.to.r)/2};
      }
      this.halfmove = (ChessEngine.typeOf(moving)===PAWN || captured || m.ep) ? 0 : this.halfmove+1;
      if (color===BLACK) this.fullmove++;
      this.turn=opposite(this.turn);
      // game end detection (skipped inside search for speed)
      if (updateHistory){
        this._detectEnd();
        this.history.push(undo);
      }
      return undo;
    }

    unmakeMove(undo){
      if (!undo) return;
      const m=undo.m;
      const color=ChessEngine.colorOf(undo.moving);
      this.board[m.from.r][m.from.f]=undo.moving;
      this.board[m.to.r][m.to.f]=undo.captured;
      if (m.ep && undo.epCaptured){
        this.board[m.from.r][m.to.f]=undo.epCaptured;
      }
      if (m.castle){
        if(m.castle==='k'){ this.board[undo.rookFrom.r][7]=this.board[undo.rookTo.r][5]; this.board[undo.rookTo.r][5]=null; }
        else { this.board[undo.rookFrom.r][0]=this.board[undo.rookTo.r][3]; this.board[undo.rookTo.r][3]=null; }
      }
      // restore rook squares robustly
      if (m.castle){
        const home=m.from.r;
        if(m.castle==='k'){ this.board[home][7]=this.board[home][5]; this.board[home][5]=null; }
        else { this.board[home][0]=this.board[home][3]; this.board[home][3]=null; }
      }
      this.castling=undo.castling;
      this.ep=undo.ep;
      this.halfmove=undo.halfmove;
      this.fullmove=undo.fullmove;
      this.turn=undo.turn;
      this.result=undo.result;
      if (this.history.length) this.history.pop();
    }

    _detectEnd(){
      const moves=this.legalMoves(this.turn);
      if (moves.length===0){
        if (this.inCheck(this.turn)) this.result = {type:'checkmate', winner:opposite(this.turn)};
        else this.result={type:'stalemate', winner:null};
      } else if (this.halfmove>=100) this.result={type:'fifty', winner:null};
    }

    isGameOver(){ return !!this.result; }

    // Static evaluation from white's perspective (centipawns)
    evaluate(){
      let score=0;
      let material={w:0,b:0};
      for (let r=0;r<8;r++) for (let f=0;f<8;f++){
        const p=this.board[r][f];
        if(!p) continue;
        const color=ChessEngine.colorOf(p);
        const t=ChessEngine.typeOf(p);
        const idx = color===WHITE ? r*8+f : (7-r)*8+f;
        const pst = PST[t][idx];
        const value = VAL[t]+pst;
        if(color===WHITE) score+=value; else score-=value;
        material[color]+=VAL[t];
      }
      // simple bishop pair
      let wb=0,bb=0;
      for(let r=0;r<8;r++)for(let f=0;f<8;f++){
        const p=this.board[r][f];
        if(p && ChessEngine.typeOf(p)===BISHOP){ ChessEngine.colorOf(p)===WHITE?wb++:bb++; }
      }
      if(wb>=2) score+=30; if(bb>=2) score-=30;
      return score;
    }

    // Negamax + alpha-beta. Backed by _nega (safe full-state snapshots).
    search(depth=2, alpha=-Infinity, beta=Infinity, searchingColor=this.turn){
      return this._nega(depth, alpha, beta, searchingColor);
    }

    // Safe search implementation using full state snapshots
    bestMove(depth=2){
      const moves=this.legalMoves(this.turn);
      if(!moves.length) return null;
      const color=this.turn;
      let bestMove=moves[0], bestScore=-Infinity;
      const snapshot=()=>JSON.stringify({b:this.board,c:this.castling,e:this.ep,h:this.halfmove,f:this.fullmove,t:this.turn,r:this.result});
      const restore=(s)=>{const o=JSON.parse(s);this.board=o.b;this.castling=o.c;this.ep=o.e;this.halfmove=o.h;this.fullmove=o.f;this.turn=o.t;this.result=o.r;};
      for (const m of moves){
        const s=snapshot();
        this.makeMove(m,false);
        const score=-this._nega(depth-1,-Infinity,Infinity,opposite(color));
        restore(s);
        if(score>bestScore){bestScore=score;bestMove=m;}
      }
      return bestMove;
    }

    _nega(depth, alpha, beta, color){
      if (depth<=0 || this.isGameOver()) return this.evaluate()*(color===WHITE?1:-1);
      const moves=this.legalMoves(this.turn);
      moves.sort((a,b)=>{
        const sc=m=>{const v=this.board[m.to.r][m.to.f];return (m.promotion?800:0)+(v?VAL[ChessEngine.typeOf(v)]:0);};
        return sc(b)-sc(a);
      });
      let best=-Infinity;
      for(const m of moves){
        const s=JSON.stringify({b:this.board,c:this.castling,e:this.ep,h:this.halfmove,f:this.fullmove,t:this.turn,r:this.result});
        this.makeMove(m,false);
        const val=-this._nega(depth-1,-beta,-alpha,opposite(color));
        const o=JSON.parse(s);this.board=o.b;this.castling=o.c;this.ep=o.e;this.halfmove=o.h;this.fullmove=o.f;this.turn=o.t;this.result=o.r;
        if(val>best)best=val;
        if(best>alpha)alpha=best;
        if(alpha>=beta)break;
      }
      return best;
    }

    moveToSan(m){
      const moving=this.board[m.from.r][m.from.f];
      const t=ChessEngine.typeOf(moving);
      const dest=coord(m.to.f,m.to.r);
      let san='';
      if(m.castle) return m.castle==='k'?'O-O':'O-O-O';
      if(t===PAWN){
        if(m.from.f!==m.to.f) san+=FILES[m.from.f]+'x';
        san+=dest;
        if(m.promotion) san+='='+m.promotion.toUpperCase();
      } else {
        san+=t.toUpperCase();
        // disambiguation
        const same=this.legalMoves(this.turn).filter(x=>
          x.to.f===m.to.f && x.to.r===m.to.r &&
          (x.from.f!==m.from.f || x.from.r!==m.from.r) &&
          ChessEngine.typeOf(this.board[x.from.r][x.from.f])===t);
        if(same.length){
          const sameFile=same.some(x=>x.from.f===m.from.f);
          const sameRank=same.some(x=>x.from.r===m.from.r);
          if(!sameFile) san+=FILES[m.from.f];
          else if(!sameRank) san+=String(8-m.from.r);
          else san+=coord(m.from.f,m.from.r);
        }
        if(this.board[m.to.r][m.to.f]) san+='x';
        san+=dest;
      }
      // check / mate after applying
      const s=JSON.stringify({b:this.board,c:this.castling,e:this.ep,h:this.halfmove,f:this.fullmove,t:this.turn,r:this.result});
      this.makeMove(m,false);
      if(this.inCheck(this.turn)) san += this.pseudoMoves(this.turn).length===0?'#':'+';
      const o=JSON.parse(s);this.board=o.b;this.castling=o.c;this.ep=o.e;this.halfmove=o.h;this.fullmove=o.f;this.turn=o.t;this.result=o.r;
      return san;
    }

    sanToMove(san){
      const strip=s=>s.replace(/[+#?!]/g,'').trim();
      const clean=strip(san);
      for(const m of this.legalMoves(this.turn)){
        if(strip(this.moveToSan(m))===clean) return m;
      }
      return null;
    }

    static pieceChar(p){ return p ? PIECE_CHAR[ChessEngine.typeOf(p)] : ''; }
  }

  global.ChessEngine = ChessEngine;
  global.ChessUtils = { WHITE, BLACK, PIECE_CHAR, coord, parseCoord, opposite, VAL };
})(window);
