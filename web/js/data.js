/** Static learning content: tips, lessons, puzzles, and review templates. */
(function(global){
  'use strict';

  const TIPS = [
    "Before every move, ask: what is my opponent threatening? Most blunders come from missing the other side's idea.",
    "Checks, captures, threats — in that order. Forcing moves limit your opponent's answers and reveal tactics.",
    "A piece defended once is often still hanging. Count attackers and defenders on every contested square.",
    "In the opening, develop a new piece with each move if you can. Moving one piece twice usually wastes a tempo.",
    "Castle early and connect your rooks. A king stuck in the center is a permanent tactical liability.",
    "When you're worse, trade pieces, not pawns. Fewer pieces means fewer tactics against your cramped position.",
    "Pawn structure is permanent; piece placement is temporary. Plan around the pawns.",
    "The best move is often the one your opponent doesn't want you to make — ask what they fear.",
    "In endgames, activate your king first. It becomes a strong piece once the queens are off.",
    "Calculate the whole line, then verify your move. A great idea played at the wrong time is still a blunder.",
    "Rooks belong on open files and behind passed pawns. Put them there before they are needed.",
    "After every game, review your losses first. Your mistakes teach more than your wins."
  ];

  const LESSONS = {
    openings:[
      {id:'o1', icon:'♞', tone:'green', tag:'Openings · 1400+', title:'The Italian Game', desc:'Develop, fight the center, and aim at f7. Learn why 3.Bc4 is a pressure move, not just a square.', mins:8, fen:'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3'},
      {id:'o2', icon:'♟', tone:'gold', tag:'Openings · 1500+', title:'Sicilian Defense: Najdorf', desc:'The most ambitious response to 1.e4. Understand the d5 break and the queenside majority.', mins:12, fen:'rnbqkb1r/pp3ppp/3p1n2/4p3/4P3/2NP1N2/PPP2PPP/R1BQKB1R w KQkq - 0 6'},
      {id:'o3', icon:'♝', tone:'clay', tag:'Openings · 1300+', title:'The London System', desc:'A solid universal setup: pawns on d4/f3, bishop on f4, and a safe king. Great for club players.', mins:9, fen:'rnbqkbnr/pppp1ppp/8/4p3/3P1B2/5P2/PPP1P1PP/RN1QKBNR b KQkq - 2 3'},
      {id:'o4', icon:'♜', tone:'green', tag:'Openings · 1600+', title:'Queen’s Gambit ideas', desc:'It’s not really a gambit — learn the d5 tension, the carlsbad structure, and the minority attack.', mins:11, fen:'rnbqkb1r/ppp1pppp/5n2/3p4/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 0 3'},
      {id:'o5', icon:'♛', tone:'gold', tag:'Openings · 1700+', title:'Caro-Kann structure', desc:'Solid but active: understand the famous Caro-Kann endgame and when the c-pawn break works.', mins:10, fen:'rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3'}
    ],
    tactics:[
      {id:'t1', icon:'✦', tone:'gold', tag:'Tactics · Key motif', title:'Forks', desc:'One piece attacks two or more at once. Knights are the masters — always scan their leaps.', mins:6, fen:'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R b KQkq - 2 3'},
      {id:'t2', icon:'⌖', tone:'clay', tag:'Tactics · Key motif', title:'Pins & skewers', desc:'A pinned piece cannot move without exposing something more valuable behind it.', mins:7, fen:'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4'},
      {id:'t3', icon:'⚡', tone:'green', tag:'Tactics · Key motif', title:'Discovered attacks', desc:'Moving one piece unleashes another. Look for pieces lined up against the enemy king.', mins:8, fen:'r1bqkbnr/pppp1ppp/2n5/8/3pP3/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 5'},
      {id:'t4', icon:'◎', tone:'gold', tag:'Tactics · Key motif', title:'Deflection & decoy', desc:'Drag a defender away or lure the king onto a fatal square. The tactic behind most combinations.', mins:9, fen:'6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1'},
      {id:'t5', icon:'⧉', tone:'clay', tag:'Tactics · Key motif', title:'Back rank weakness', desc:'A castled king with a pawn shield can still be mated by a rook on the back rank.', mins:5, fen:'6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1'}
    ],
    endgames:[
      {id:'e1', icon:'♔', tone:'green', tag:'Endgame · Essential', title:'King & pawn opposition', desc:'The single most important endgame skill. Learn who wins the race through direct opposition.', mins:7, fen:'8/8/8/4k3/8/4K3/4P3/8 w - - 0 1'},
      {id:'e2', icon:'♖', tone:'gold', tag:'Endgame · Essential', title:'Rook behind the passer', desc:'The classical rule: place your rook behind your passed pawn to maximize its power.', mins:8, fen:'8/8/8/8/4P3/8/4k3/R3K3 w - - 0 1'},
      {id:'e3', icon:'♙', tone:'clay', tag:'Endgame · Practical', title:'Convert a material edge', desc:'Trade pieces, not pawns. Advance the king, create a passer, and avoid stalemate traps.', mins:10, fen:'8/8/8/8/8/4k3/4P3/4K3 w - - 0 1'},
      {id:'e4', icon:'♚', tone:'green', tag:'Endgame · Practical', title:'Lucena & Philidor', desc:'Two rook endgame positions every 2000 player knows cold. Learn the bridge and the back-rank defense.', mins:14, fen:'8/8/8/8/4K3/3P4/8/r7 w - - 0 1'}
    ]
  };

  // Puzzles: each solution is a SAN sequence (engine validates legality).
  const PUZZLES = [
    {fen:'6rk/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', solution:['Re8'], rating:1180, theme:'mate', title:'Back rank mate', hint:'The black king has no luft. Force the rook to block on the back rank.', sub:'White to play · Force mate'},
    {fen:'4k3/8/8/8/8/8/5PPP/R3K2R w KQ - 0 1', solution:['O-O-O'], rating:1250, theme:'mate', title:'Castle long', hint:'Bring the king to safety and connect your rooks in one move.', sub:'White to play · Castle'},
    {fen:'8/8/8/4k3/8/8/4P3/4K3 w - - 0 1', solution:['Kf2'], rating:1280, theme:'endgame', title:'Opposition', hint:'Step back to take the direct opposition with your king.', sub:'White to play · King endgame'},
    {fen:'r1bqk1nr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 3', solution:['Qxf7+'], rating:1320, theme:'mate', title:'Attack f7', hint:'Two pieces aim at the weakest square. The queen can strike immediately.', sub:'White to play · Winning check'},
    {fen:'rnb1kbnr/pppp1ppp/8/4p3/5P2/6Pq/PPPPP2P/RNBQKBNR w KQkq - 1 3', solution:['Bxh3'], rating:1200, theme:'hanging', title:'Grab the hanging queen', hint:'Look for an undefended enemy piece inside your territory.', sub:'White to play · Win material'},
    {fen:'8/8/8/8/8/5k2/5p2/7K b - - 0 1', solution:['f1=Q+'], rating:1340, theme:'endgame', title:'Promote with check', hint:'Create a new queen with tempo.', sub:'Black to play · Promotion'},
    {fen:'r3k2r/ppp2ppp/8/8/8/8/PPP2PPP/R3K2R w KQkq - 0 1', solution:['O-O'], rating:1260, theme:'hanging', title:'Develop the king', hint:'Get your king out of the center before the middlegame begins.', sub:'White to play · Castle'},
    {fen:'6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', solution:['Re8'], rating:1300, theme:'mate', title:'Back rank, again', hint:'The rook can reach the eighth rank with check.', sub:'White to play · Forcing check'},
    {fen:'4k3/8/8/8/8/8/4P3/4K2R w K - 0 1', solution:['O-O'], rating:1220, theme:'endgame', title:'Activate the rook', hint:'Castling brings the rook into play while the king steps closer to the action.', sub:'White to play · Rook endgame'},
    {fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', solution:['e4'], rating:1300, theme:'all', title:'A good first move', hint:'Claim the center and open lines for your bishop and queen.', sub:'White to play · Opening'},
    {fen:'8/8/8/8/8/8/6p1/7K b - - 0 1', solution:['g1=Q+'], rating:1360, theme:'endgame', title:'Push the passer', hint:'Pawns want to promote — and with check even better.', sub:'Black to play · Pawn endgame'},
    {fen:'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 4 5', solution:['Nxe5'], rating:1400, theme:'fork', title:'Central capture', hint:'A knight in the center can strike multiple targets.', sub:'White to play · Fork idea'}
  ];

  const REVIEW_MOMENTS = [
    {move:12, side:'white', type:'blunder', san:'13. f4??', text:'You weakened the diagonal to your king. The pawn push gained space but allowed ...Bxg1 with a strong attack. Look at your king before advancing pawns near it.'},
    {move:16, side:'white', type:'inacc', san:'17. Qd3', text:'A natural move, but 17.Qe2 kept the option of ...Nd4 under control. Your queen became passive after the trade.'},
    {move:21, side:'white', type:'best', san:'22. Rfe1!', text:'Excellent — you took the open file and forced the rook trade. This was the moment you seized the initiative.'},
    {move:26, side:'black', type:'inacc', san:'26... h6', text:'Your opponent gave you a tempo. Instead of retreating, you could have played ...d4 with a strong central break.'},
    {move:31, side:'white', type:'best', san:'32. Nd5', text:'Beautiful outpost. The knight dominated the position and earned the material gain that followed.'},
    {move:35, side:'white', type:'good', san:'36. Rxf7', text:'You converted cleanly. Before capturing, you checked that no back-rank trick existed — exactly the right habit.'}
  ];

  const COACH_SUMMARY = `
    <p><strong>Overall:</strong> A hard-fought win with a clear turning point. You played a sound opening and reached a comfortable middlegame, but an ambitious pawn push on move 12 created unnecessary risk.</p>
    <h4>What you did well</h4>
    <ul><li>You developed naturally and castled on time.</li><li>You found the correct plan when the position simplified: trading into a favorable rook endgame.</li><li>Your conversion in the final phase was accurate and patient.</li></ul>
    <h4>What to fix next</h4>
    <ul><li>Before pushing pawns near your king, check the diagonals and files they open.</li><li>Spend 30 seconds each move identifying your opponent's threat — this would have caught move 12.</li><li>When you're better, look for the trade that simplifies into a winning endgame rather than play for more.</li></ul>
    <p><strong>Next step:</strong> Solve 10 back-rank and discovered-attack puzzles this week, then replay this game focusing only on moves 10–18.</p>`;

  global.ChessData={TIPS,LESSONS,PUZZLES,REVIEW_MOMENTS,COACH_SUMMARY};
})(window);
