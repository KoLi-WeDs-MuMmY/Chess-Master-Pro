//! Chess Master native engine.
//! Pure Rust chess move generation + alpha-beta search.
//! Exposes a JNI function for Android (Kotlin WebView bridge) and a plain
//! Rust API that can be compiled to WASM for ultra-fast web play.

use std::sync::OnceLock;

const WHITE: u8 = 0;
const BLACK: u8 = 1;
const PAWN: u8 = 1;
const KNIGHT: u8 = 2;
const BISHOP: u8 = 3;
const ROOK: u8 = 4;
const QUEEN: u8 = 5;
const KING: u8 = 6;

const FILES: &[u8] = b"abcdefgh";
const KNIGHT_D: [(i32,i32);8] = [(1,2),(2,1),(2,-1),(1,-2),(-1,-2),(-2,-1),(-2,1),(-1,2)];
const KING_D: [(i32,i32);8] = [(1,0),(1,1),(0,1),(-1,1),(-1,0),(-1,-1),(0,-1),(1,-1)];
const BISHOP_D: [(i32,i32);4] = [(1,1),(1,-1),(-1,1),(-1,-1)];
const ROOK_D: [(i32,i32);4] = [(1,0),(-1,0),(0,1),(0,-1)];
const QUEEN_D: [(i32,i32);8] = [(1,1),(1,-1),(-1,1),(-1,-1),(1,0),(-1,0),(0,1),(0,-1)];
const VAL: [i32;7] = [0,100,320,330,500,900,20000];

#[derive(Clone, Copy, Debug)]
struct Move { from: usize, to: usize, promo: Option<u8>, castle: bool, ep: bool }
impl Move { fn new(from:usize,to:usize)->Self{Move{from,to,promo:None,castle:false,ep:false}} }

#[derive(Clone)]
struct Position {
    board: [Option<(u8,u8)>;64], // (color, type)
    turn: u8,
    castling: [bool;4], // wk,wq,bk,bq
    ep: Option<usize>,
}
impl Position {
    #[allow(dead_code)]
    fn start()->Self{
        let mut board=[None;64];
        let back=[ROOK,KNIGHT,BISHOP,QUEEN,KING,BISHOP,KNIGHT,ROOK];
        for f in 0..8 { board[f]=Some((BLACK,back[f])); board[8+f]=Some((BLACK,PAWN));
            board[48+f]=Some((WHITE,PAWN)); board[56+f]=Some((WHITE,back[f])); }
        Position{board,turn:WHITE,castling:[true;4],ep:None}
    }
    fn from_fen(fen:&str)->Option<Self>{
        let mut p=Position{board:[None;64],turn:WHITE,castling:[false;4],ep:None};
        let parts:Vec<&str>=fen.split_whitespace().collect();
        let rows:Vec<&str>=parts.get(0)?.split('/').collect();
        if rows.len()!=8{return None;}
        let map=|c:char|->Option<u8>{match c.to_ascii_lowercase(){'p'=>Some(PAWN),'n'=>Some(KNIGHT),'b'=>Some(BISHOP),'r'=>Some(ROOK),'q'=>Some(QUEEN),'k'=>Some(KING),_=>None}};
        for (r,row) in rows.iter().enumerate(){
            let mut f=0usize;
            for ch in row.chars(){
                if let Some(d)=ch.to_digit(10){ f+=d as usize; }
                else if let Some(t)=map(ch){ if f<8 { p.board[(7-r)*8+f]=Some((if ch.is_ascii_uppercase(){WHITE}else{BLACK},t)); } f+=1; }
            }
        }
        p.turn=if parts.get(1).copied().unwrap_or("w")=="b"{BLACK}else{WHITE};
        let c=parts.get(2).copied().unwrap_or("-");
        p.castling=[c.contains('K'),c.contains('Q'),c.contains('k'),c.contains('q')];
        if let Some(e)=parts.get(3){ if *e!="-" && e.len()>=2 {
            let fb=e.as_bytes()[0]; let rb=e.as_bytes()[1];
            let f=FILES.iter().position(|x|*x==fb); let r=(8u8).checked_sub(rb-b'0');
            if let (Some(f),Some(r))=(f,r){ p.ep=Some((r as usize)*8+f); }
        }}
        Some(p)
    }
    fn idx(f:i32,r:i32)->Option<usize>{ if (0..8).contains(&f)&&(0..8).contains(&r){Some((r*8+f) as usize)}else{None} }
    fn rc(sq:usize)->(i32,i32){((sq%8) as i32,(sq/8) as i32)}
    fn other(c:u8)->u8{ if c==WHITE{BLACK}else{WHITE} }

    fn attacked(&self, sq:usize, by:u8)->bool{
        let (f,r)=Self::rc(sq);
        // pawns
        let dr=if by==WHITE{-1}else{1}; // attacker sits one rank "behind" the target
        for df in [-1i32,1]{
            if let Some(s)=Self::idx(f+df,r+dr){ if let Some((c,t))=self.board[s]{ if c==by && t==PAWN{return true;} } }
        }
        for (df,rd) in KNIGHT_D { if let Some(s)=Self::idx(f+df,r+rd){ if let Some((c,t))=self.board[s]{ if c==by&&t==KNIGHT{return true;} } } }
        for (df,rd) in KING_D { if let Some(s)=Self::idx(f+df,r+rd){ if let Some((c,t))=self.board[s]{ if c==by&&t==KING{return true;} } } }
        for dirs in [BISHOP_D,ROOK_D]{
            for (df,rd) in dirs{
                let (mut nf,mut nr)=(f+df,r+rd);
                while let Some(s)=Self::idx(nf,nr){
                    if let Some((c,t))=self.board[s]{
                        if c==by{
                            let diag=df.abs()==1&&rd.abs()==1;
                            if (diag&&(t==BISHOP||t==QUEEN))||(!diag&&(t==ROOK||t==QUEEN)){return true;}
                        }
                        break;
                    }
                    nf+=df;nr+=rd;
                }
            }
        }
        false
    }

    fn in_check(&self,c:u8)->bool{
        for s in 0..64{ if let Some((cc,t))=self.board[s]{ if cc==c&&t==KING{return self.attacked(s,Self::other(c));} } }
        false
    }

    fn pseudo(&self,c:u8)->Vec<Move>{
        let mut out=Vec::with_capacity(64);
        for s in 0..64{
            let (color,t)=match self.board[s]{Some(x)=>x,None=>continue};
            if color!=c{continue;}
            let (f,r)=Self::rc(s);
            match t{
                PAWN=>{
                    let dir=if c==WHITE{-1}else{1};
                    let start=if c==WHITE{6}else{1};
                    let promo_rank=if c==WHITE{0}else{7};
                    if let Some(to)=Self::idx(f,r+dir){
                        if self.board[to].is_none(){
                            if (r+dir) as usize==promo_rank{ for pt in [QUEEN,ROOK,BISHOP,KNIGHT]{ let mut m=Move::new(s,to);m.promo=Some(pt);out.push(m);} }
                            else{out.push(Move::new(s,to));}
                            if r==start{ if let Some(two)=Self::idx(f,r+2*dir){ if self.board[two].is_none(){out.push(Move::new(s,two));} } }
                        }
                        for df in [-1i32,1]{
                            if let Some(to2)=Self::idx(f+df,r+dir){
                                if let Some((oc,_))=self.board[to2]{ if oc!=c{
                                    if (r+dir) as usize==promo_rank{ for pt in [QUEEN,ROOK,BISHOP,KNIGHT]{let mut m=Move::new(s,to2);m.promo=Some(pt);out.push(m);} }
                                    else{out.push(Move::new(s,to2));}
                                }} else if self.ep==Some(to2){ let mut m=Move::new(s,to2);m.ep=true;out.push(m); }
                            }
                        }
                    }
                }
                KNIGHT=>{ for (df,rd) in KNIGHT_D{ if let Some(to)=Self::idx(f+df,r+rd){ let ok=self.board[to].map(|(oc,_)|oc!=c).unwrap_or(true); if ok{out.push(Move::new(s,to));} } } }
                KING=>{
                    for (df,rd) in KING_D{ if let Some(to)=Self::idx(f+df,r+rd){ let ok=self.board[to].map(|(oc,_)|oc!=c).unwrap_or(true); if ok{out.push(Move::new(s,to));} } }
                    let home=if c==WHITE{7}else{0};
                    if (r as usize)==home && (f as usize)==4 && !self.in_check(c){
                        let (ks,qs,kr,qr)=if c==WHITE{(self.castling[0],self.castling[1],56+7usize,56usize)}else{(self.castling[2],self.castling[3],7usize,0usize)};
                        if ks && self.board[home*8+5].is_none() && self.board[home*8+6].is_none() && self.board[kr]==Some((c,ROOK))
                           && !self.attacked(home*8+5,Self::other(c)) && !self.attacked(home*8+6,Self::other(c)){
                            let mut m=Move::new(s,home*8+6);m.castle=true;out.push(m);
                        }
                        if qs && self.board[home*8+3].is_none() && self.board[home*8+2].is_none() && self.board[home*8+1].is_none() && self.board[qr]==Some((c,ROOK))
                           && !self.attacked(home*8+3,Self::other(c)) && !self.attacked(home*8+2,Self::other(c)){
                            let mut m=Move::new(s,home*8+2);m.castle=true;out.push(m);
                        }
                    }
                }
                _=>{
                    let dirs: &[(i32,i32)] = match t{BISHOP=>&BISHOP_D,ROOK=>&ROOK_D,_=>&QUEEN_D};
                    for (df,rd) in dirs{
                        let (mut nf,mut nr)=(f+df,r+rd);
                        while let Some(to)=Self::idx(nf,nr){
                            match self.board[to]{None=>out.push(Move::new(s,to)),Some((oc,_))=>{if oc!=c{out.push(Move::new(s,to));}break;}}
                            nf+=df;nr+=rd;
                        }
                    }
                }
            }
        }
        out
    }

    fn legal(&self)->Vec<Move>{
        let mut out=Vec::new();
        for m in self.pseudo(self.turn){
            let mut n=self.clone();n.apply(m);
            if !n.in_check(self.turn){out.push(m);}
        }
        out
    }

    fn apply(&mut self,m:Move){
        let (color,moving_type)=match self.board[m.from]{Some(x)=>x,None=>return};
        if m.ep{ let (f,_)=Self::rc(m.to); let (_,rf)=Self::rc(m.from); self.board[(rf*8+f) as usize]=None; }
        self.board[m.from]=None;
        let moving=if let Some(pt)=m.promo{(color,pt)}else{(color,moving_type)};
        self.board[m.to]=Some(moving);
        if m.castle{
            let home=(m.from/8)*8;
            if m.to%8==6{ self.board[home+5]=self.board[home+7];self.board[home+7]=None; }
            else{ self.board[home+3]=self.board[home+0];self.board[home+0]=None; }
        }
        if (m.from%8,m.from/8)==(4,7){self.castling[0]=false;self.castling[1]=false;}
        if (m.from%8,m.from/8)==(4,0){self.castling[2]=false;self.castling[3]=false;}
        if m.from==56||m.to==56{self.castling[1]=false;}
        if m.from==63||m.to==63{self.castling[0]=false;}
        if m.from==0||m.to==0{self.castling[3]=false;}
        if m.from==7||m.to==7{self.castling[2]=false;}
        self.ep=None;
        let (ff,fr)=Self::rc(m.from);let (_tf,tr)=Self::rc(m.to);
        let t=self.piece_type_at(m.to);
        if t==PAWN && (fr-tr).abs()==2{ self.ep=Some(((fr+tr) as usize/2)*8+ff as usize); }
        self.turn=Self::other(color);
    }

    fn piece_type_at(&self,sq:usize)->u8{ self.board[sq].map(|x|x.1).unwrap_or(PAWN) }

    fn evaluate(&self)->i32{
        let mut score=0;
        for s in 0..64{
            if let Some((c,t))=self.board[s]{
                let f=(s%8) as i32; let r=(s/8) as i32;
                // small central/development bonus (white perspective)
                let center=3-(f-3).abs()-(r-3).abs();
                let bonus=match t{PAWN=>r*2,KNIGHT=>center*4,BISHOP=>center*3,ROOK=>r/2,QUEEN=>center,KING=>0,_=>0};
                let v=VAL[t as usize]+bonus;
                score+=if c==WHITE{v}else{-v};
            }
        }
        score
    }

    fn negamax(&self,depth:i32,mut alpha:i32,beta:i32)->i32{
        if depth==0{return self.evaluate()*if self.turn==WHITE{1}else{-1};}
        let mut moves=self.legal();
        if moves.is_empty(){return if self.in_check(self.turn){-30000+depth}else{0};}
        moves.sort_by_key(|m|{
            let victim=self.board[m.to].map(|(_,t)|VAL[t as usize]).unwrap_or(0);
            std::cmp::Reverse(victim + if m.promo.is_some(){800}else{0})
        });
        let mut best=i32::MIN;
        for m in moves{
            let mut n=self.clone();n.apply(m);
            let score=-n.negamax(depth-1,-beta,-alpha);
            best=best.max(score); alpha=alpha.max(score);
            if alpha>=beta{break;}
        }
        best
    }

    fn best_move(&self,depth:i32)->Option<Move>{
        let mut moves=self.legal(); if moves.is_empty(){return None;}
        let mut best=moves[0]; let mut best_score=i32::MIN;
        for m in moves.drain(..){
            let mut n=self.clone();n.apply(m);
            let score=-n.negamax(depth-1,i32::MIN,i32::MAX);
            if score>best_score{best_score=score;best=m;}
        }
        Some(best)
    }

    fn move_to_san(&self,m:Move)->String{
        let (color,t)=match self.board[m.from]{Some(x)=>x,None=>return String::new()};
        if m.castle{return if m.to%8==6{"O-O".into()}else{"O-O-O".into()};}
        let (ff,_fr)=Self::rc(m.from);let (tf,tr)=Self::rc(m.to);
        let dest=format!("{}{}",FILES[tf as usize] as char,8-tr);
        let mut san=String::new();
        if t==PAWN{
            if ff!=tf{san.push(FILES[ff as usize] as char);san.push('x');}
            san.push_str(&dest);
            if let Some(p)=m.promo{san.push('=');san.push(match p{QUEEN=>'Q',ROOK=>'R',BISHOP=>'B',_=>'N'});}
        }else{
            san.push(match t{KNIGHT=>'N',BISHOP=>'B',ROOK=>'R',QUEEN=>'Q',KING=>'K',_=>'P'});
            if self.board[m.to].is_some(){san.push('x');}
            san.push_str(&dest);
        }
        let mut n=self.clone();n.apply(m);
        if n.in_check(n.turn){san.push(if n.legal().is_empty(){'#'}else{'+'});}
        let _=color;
        san
    }
}

/// Public API used by the Kotlin bridge and WASM wrapper.
pub fn best_move_san(fen:&str, depth:i32)->String{
    let pos=match Position::from_fen(fen){Some(p)=>p,None=>return String::new()};
    let d=depth.clamp(1,4);
    match pos.best_move(d){Some(m)=>pos.move_to_san(m),None=>String::new()}
}

/// Evaluate a position from the side-to-move's perspective (centipawns).
pub fn evaluate(fen:&str)->i32{
    match Position::from_fen(fen){Some(p)=>p.evaluate()*if p.turn==WHITE{1}else{-1},None=>0}
}

/// C ABI for JNI/WASM consumers. Writes the SAN move into `out` and returns its length.
/// Kotlin can call this through the JNI wrapper in ChessNative.kt.
#[no_mangle]
pub extern "C" fn cm_best_move_san(fen_ptr: *const u8, fen_len: usize, depth: i32, out: *mut u8, out_cap: usize) -> usize {
    if fen_ptr.is_null()||out.is_null()||out_cap==0{return 0;}
    let fen=unsafe{std::slice::from_raw_parts(fen_ptr,fen_len)};
    let fen=String::from_utf8_lossy(fen);
    let san=best_move_san(&fen,depth);
    let bytes=san.as_bytes();
    let n=bytes.len().min(out_cap);
    unsafe{std::ptr::copy_nonoverlapping(bytes.as_ptr(),out,n);}
    n
}

#[cfg(target_arch="wasm32")]
#[no_mangle]
pub extern "C" fn cm_version()->u32{ 0x010000 }

static VERSION:OnceLock<String>=OnceLock::new();
pub fn version()->&'static str{VERSION.get_or_init(||"1.0.0".into())}

/// Evaluate a position from the side-to-move's perspective (C ABI).
#[no_mangle]
pub extern "C" fn cm_evaluate(fen_ptr: *const u8, fen_len: usize) -> i32 {
    if fen_ptr.is_null() { return 0; }
    let fen = unsafe { std::slice::from_raw_parts(fen_ptr, fen_len) };
    evaluate(&String::from_utf8_lossy(fen))
}
