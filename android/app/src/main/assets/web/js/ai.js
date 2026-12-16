/**
 * AI layer: chooses moves, difficulty-scaled randomness, and a built-in
 * rule-based chess coach with optional Gemini API integration.
 */
(function(global){
  'use strict';

  const { WHITE, BLACK, opposite, VAL } = global.ChessUtils;

  class ChessAI {
    constructor(engine){
      this.engine = engine;
      this.level = 5;
      this.geminiKey = '';
      this.geminiModel = 'gemini-2.0-flash';
      this.nativeBridge = global.ChessNative; // injected by Kotlin WebView
    }

    setLevel(level){ this.level = Math.max(1,Math.min(10,level)); }

    /** Depth + noise scale with level. */
    pickMove(){
      const depth = Math.max(1, Math.round(this.level/3.3)); // L1-3:1, L4-6:2, L7-10:3
      const noise = Math.max(0, (10-this.level)/10) * 180;   // weaker levels blunder more

      // Prefer native Rust engine via JS bridge when available.
      if (this.nativeBridge && typeof this.nativeBridge.bestMove === 'function'){
        try {
          const fen = this.engine.toFen();
          const san = this.nativeBridge.bestMove(fen, depth); // returns SAN string
          if (san){
            const m = this.engine.sanToMove(san);
            if (m) return m;
          }
        } catch(e){ console.warn('Native engine bridge failed, using JS engine', e); }
      }

      const moves = this.engine.legalMoves();
      if (!moves.length) return null;

      const scored = moves.map(m=>{
        const s = JSON.stringify({b:this.engine.board,c:this.engine.castling,e:this.engine.ep,h:this.engine.halfmove,f:this.engine.fullmove,t:this.engine.turn,r:this.engine.result});
        this.engine.makeMove(m,false);
        const score = -this.engine._nega(depth-1,-Infinity,Infinity,opposite(this.engine.turn));
        const o=JSON.parse(s);this.engine.board=o.b;this.engine.castling=o.c;this.engine.ep=o.e;this.engine.halfmove=o.h;this.engine.fullmove=o.f;this.engine.turn=o.t;this.engine.result=o.r;
        return {m, score: score + (Math.random()-.5)*2*noise};
      });
      scored.sort((a,b)=>b.score-a.score);
      return scored[0].m;
    }

    /** Explain the position without external API (offline coach). */
    localCoach(question, context={}){
      const q=question.toLowerCase();
      const { lastMoveSan, turn, material, phase } = context;
      if (/opening|sicilian|caro|french|italian|ruy|london/.test(q)){
        return "<strong>Opening idea:</strong> Don't memorize move numbers — understand the <em>plan</em>. In most openings you want to (1) develop minor pieces, (2) fight for the center, (3) castle safely, and (4) avoid moving the same piece twice. Ask me about a specific opening for its typical pawn structure and middlegame plan.";
      }
      if (/plan|what now|strategy/.test(q)){
        return phase==='opening'
          ? "<strong>Your plan:</strong> Finish development, castle, and connect your rooks. Look for the pawn break that fits your structure. Avoid queen sorties too early — they get chased and cost tempi."
          : phase==='endgame'
          ? "<strong>Your plan:</strong> Activate your king first — in endgames the king is a fighting piece. Create a passed pawn, keep your rook behind it, and don't rush: conversion is about restricting the enemy king."
          : "<strong>Your plan:</strong> Identify the weakest square in your opponent's camp, improve your worst piece, and only then consider a tactical shot. Tactics flow from good positions.";
      }
      if (/threat|danger|blunder|last move|analy/.test(q)){
        return lastMoveSan
          ? `<strong>About ${lastMoveSan}:</strong> Ask what it attacks and what it abandons. Every move has a cost — a piece leaving one square stops covering another. Look for checks, captures, and threats in that order (CCT).`
          : "<strong>Position check:</strong> Scan for loose pieces (undefended), king safety, and any opponent move that creates a double attack. Most club-level blunders are hanging pieces or missed checks.";
      }
      if (/tactic|fork|pin|skewer|pattern/.test(q)){
        return "<strong>Tactical checklist:</strong> 1) Checks — forcing and loud. 2) Captures — especially with check. 3) Threats — quiet but dangerous. Then look for forks, pins, skewers, discovered attacks, and deflection. Calculate the <em>whole</em> line before you move.";
      }
      if (/endgame|rook|pawn/.test(q)){
        return "<strong>Endgame essentials:</strong> King activity, opposition, passed pawns, and rook behind the passer. In rook endgames, the ‘back rank cut’ and avoiding pawn grabs on the queenside are classic themes. Practice converting simple K+P positions until it's automatic.";
      }
      if (/elo|2000|rating|improve|study/.test(q)){
        return "<strong>Road to 2000:</strong> 1) Solve 20 tactics daily, focusing on one theme per week. 2) Play slower games and review every move. 3) Build a small, solid opening repertoire (10–15 moves deep with ideas). 4) Learn basic endgames. 5) Review your losses twice as often as your wins. Consistency beats intensity.";
      }
      return "<strong>Coach's take:</strong> Slow down and name your opponent's threats before choosing your move. Chess mastery is built from accurate calculation plus pattern recognition — both come from deliberate practice. Try the puzzles section to drill a specific motif, and use game review to find your recurring mistakes.";
    }

    /** Attempt Gemini; falls back to local coach if no key/network. */
    async coach(question, context={}){
      if (!this.geminiKey){
        await this._fakeDelay(650);
        return this.localCoach(question, context);
      }
      try {
        const prompt = `You are Maestro, a world-class but warm chess coach. The student is training toward 2000 Elo. Be concise (under 120 words), practical, and explain ideas in plain language. Format with short bold headings and <em> for emphasis using simple HTML. Never use markdown headings.\n\nPosition context: ${context.fen||'starting position'}\nLast move: ${context.lastMoveSan||'none'}\nPhase: ${context.phase||'opening'}\n\nStudent asks: ${question}`;
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${this.geminiModel}:generateContent?key=${encodeURIComponent(this.geminiKey)}`,{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:.6,maxOutputTokens:220}})
        });
        if(!res.ok) throw new Error('Gemini HTTP '+res.status);
        const data=await res.json();
        const text=data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if(!text) throw new Error('Empty response');
        return this._toHtml(text);
      } catch(e){
        console.warn('Gemini unavailable:',e);
        return this.localCoach(question,context)+'<p><small><em>(Gemini unavailable — offline coach used)</em></small></p>';
      }
    }

    _toHtml(text){
      return text
        .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
        .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')
        .replace(/\n{2,}/g,'</p><p>').replace(/\n/g,'<br>');
    }
    _fakeDelay(ms){ return new Promise(r=>setTimeout(r,ms)); }
  }

  global.ChessAI = ChessAI;
})(window);
