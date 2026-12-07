export type Match={a:string|null;b:string|null;winner:string|null;resolved:boolean};
export type Bracket={players:string[];rounds:Match[][]};
export function createBracket(players:string[]):Bracket{
 if(players.length<2||players.length>32||new Set(players).size!==players.length)throw Error("Se requieren entre 2 y 32 participantes distintos");
 const size=2**Math.ceil(Math.log2(players.length)),rounds:Match[][]=[];
 const first:Match[]=[];const pairs=size/2;
 for(let i=0;i<pairs;i++){const a=players[i],b=players[size-1-i]??null;first.push({a,b,winner:b?null:a,resolved:!b});}
 rounds.push(first);
 for(let count=pairs/2;count>=1;count/=2)rounds.push(Array.from({length:count},()=>({a:null,b:null,winner:null,resolved:false})));
 const bracket={players:[...players],rounds};advance(bracket);return bracket;
}
function advance(b:Bracket){
 for(let r=1;r<b.rounds.length;r++)for(let m=0;m<b.rounds[r].length;m++){
  const left=b.rounds[r-1][m*2],right=b.rounds[r-1][m*2+1],match=b.rounds[r][m];
  if(!match.resolved){match.a=left.resolved?left.winner:null;match.b=right.resolved?right.winner:null;}
 }
}
export function recordWinner(b:Bracket,round:number,index:number,winner:string):Bracket{
 const m=b.rounds[round]?.[index];if(!m||m.resolved||!m.a||!m.b||![m.a,m.b].includes(winner))throw Error("Partido no disponible o ganador inválido");
 const next:Bracket=JSON.parse(JSON.stringify(b));const target=next.rounds[round][index];target.winner=winner;target.resolved=true;advance(next);return next;
}
export function champion(b:Bracket){return b.rounds[b.rounds.length-1]?.[0]?.winner??null;}
